"""Films the guided-tour video of Scam-Sentinel: screens of the real app, a spoken script and captions.

Run:    python tools/make_tour_video.py VOICE.onnx [--stills]
Needs:  ffmpeg, pip install playwright piper-tts, and a Piper voice (the tour uses en-gb-alan-low).
Output: media/scam-sentinel-tour.mp4 and its cover picture. --stills only takes the pictures, for checking.
Run it again after changing the screens, so that the video always matches the app.
"""
import functools, html, http.server, pathlib, subprocess, sys, threading, wave
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
WORK = pathlib.Path("/tmp/scam-tour"); WORK.mkdir(exist_ok=True)
VOICE, STILLS = sys.argv[1], "--stills" in sys.argv
LINK = "github.com/Muthuuk/Scam-Sentinel"
W, H, BAR = 1280, 720, 104  # filmed at 1.5x, which gives 1920 x 1080

# Each shot: (step number, heading, words spoken and shown, part of the page to show, part to outline in red)
# A step number of None is a title card. "do" steps are carried out before the picture is taken.
SHOTS = [
    dict(card=("Scam-Sentinel", "Pause, then check through a contact you already trust"), say="Welcome to Scam-Sentinel, a free check for suspicious messages."),
    dict(step=1, head="Before you start", say="The app looks for known warning signs in a message. It can never prove that a message is genuine."),
    dict(step=1, head="Before you start", say="Read the notice, tick the box, and press Continue. What you paste stays in your browser.", do=[("check", "#consentOk")], box="#consentGo"),
    dict(step=2, head="Check a message", say="Start with Check a message. Paste a text, email or chat message, or choose a made-up example.", do=[("click", "#consentGo")], box=".tile[data-id=check]"),
    dict(step=2, head="Check a message", say="This fake bank text gets a red result: strong warning signs. The app then gives one next step.", do=[("select", "#ss_example", "Bank \"fraud team\" text")], top="#checkResult", box="#checkResult .result"),
    dict(step=2, head="Check a message", say="It explains each warning sign. This message asks for a security code, and uses a copycat web address.", top="#checkResult .card", box="#checkResult .sign"),
    dict(step=2, head="Check a message", say="This one has no links and no spelling mistakes. It is still red: a new number, plus a request for money.", do=[("select", "#ss_example", "\"Hi Mum\" message")], top="#ss_message", box="#checkResult .result"),
    dict(step=2, head="Check a message", say="A genuine code message shows no known warning signs. But the app never says that a message is safe.", do=[("select", "#ss_example", "Genuine: one-time code")], top="#ss_message", box="#checkResult .result"),
    dict(step=3, head="Check a web address", say="Paste a web address to see which website it really belongs to. This one uses a bank's name, but belongs to someone else.", do=[("click", ".tile[data-id=address]"), ("click", "[data-count=address-example]")], top="#panel", box="#addressResult .result"),
    dict(step=4, head="I may have been scammed", say="The red button is on every screen. It tells you who to contact first. If you sent money, phone your bank straight away.", do=[("click", "#btnHelp")], top="#panel", box="#panel .result.red"),
    dict(step=5, head="Before you pay", say="Before you pay is for small firms and charities. Answer seven questions about a payment.", do=[("click", ".tile[data-id=pay]")], top="#panel"),
    dict(step=5, head="Before you pay", say="New bank details, with no call-back on a number you trust, is always red. The app then gives a call-back checklist.",
         do=[("check", "#pay_changed_yes"), ("check", "#pay_channel_yes"), ("check", "#pay_rush_no"), ("check", "#pay_unusual_no"), ("check", "#pay_callback_no"), ("check", "#pay_name_unsure"), ("check", "#pay_second_no")], top="#payResult", box="#payResult .result"),
    dict(step=6, head="Guard your web", say="Guard your web lists seven habits for you and your family, and seven steps to protect an organisation's website and email.", do=[("click", ".tile[data-id=guard]")], top="#panel"),
    dict(step=7, head="Facts and figures", say="Facts and figures shows official fraud figures for the United Kingdom, and how the app scored in its own tests.", do=[("click", ".tile[data-id=facts]")], top="#panel figure.chart"),
    dict(step=8, head="Ask a question", say="Ask a question in your own words, and get an answer that was checked in advance. It is not a chatbot, and nothing you type leaves your device.",
         do=[("click", ".tile[data-id=ask]"), ("fill", "#ss_question", "How do I report a scam text?"), ("click", "#btnAsk")], top="#askResult", box="#askResult .answer"),
    dict(step=9, head="Tricks explained", say="Almost every scam uses four tricks: trust, authority, urgency and secrecy.", do=[("click", ".tile[data-id=tricks]")], top="#panel .card:nth-child(2)"),
    dict(step=9, head="Tricks explained", say="One habit beats them all. Pause. Then check through a contact you already trust.", top="#panel", box="#panel .habit"),
    dict(card=("Thank you", "Try Scam-Sentinel, and share your feedback"), say="Thank you for watching. Please try it, and share your feedback."),
]
STEPS = max(s.get("step", 0) for s in SHOTS)
FONT = "font-family:'Liberation Sans',Arial,sans-serif"


def card_html(title, sub):
    return f"""<body style="margin:0;height:{H}px;background:#1B2E4B;color:#fff;{FONT};text-align:center;box-sizing:border-box;border-bottom:8px solid #EA580C;position:relative">
    <div style="position:absolute;top:220px;width:100%"><div style="font-size:62px;font-weight:700">{title}</div><div style="font-size:30px;color:#DCE4EE;margin:26px auto;max-width:860px;line-height:1.4;text-wrap:balance">{sub}</div></div>
    <div style="position:absolute;bottom:100px;width:100%;font-size:21px;color:#B8C5D6">{LINK} &nbsp;·&nbsp; Research prototype</div></body>"""


def bar_html(s):
    return f"""<body style="margin:0;height:{BAR}px;background:#1B2E4B;color:#fff;{FONT};display:flex;align-items:center;gap:24px;padding:0 24px;box-sizing:border-box">
    <div style="flex:none;width:215px"><span style="background:#EA580C;border-radius:16px;padding:4px 13px;font-weight:700;font-size:16px">Step {s['step']} of {STEPS}</span><div style="font-size:17px;font-weight:700;margin-top:9px">{s['head']}</div></div>
    <div style="font-size:25px;line-height:1.32">{html.escape(s['say'])}</div></body>"""


def run(*cmd):
    subprocess.run(cmd, check=True)


def take_pictures():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        app = b.new_page(viewport={"width": W, "height": H - BAR}, device_scale_factor=1.5)
        extra = b.new_page(viewport={"width": W, "height": H}, device_scale_factor=1.5)
        app.route("https://**", lambda r: r.abort())
        app.goto(f"http://127.0.0.1:{server.server_port}/")
        # Hide the video player itself, and stop movement so that every picture is sharp.
        app.add_style_tag(content=".tour-video{display:none!important}*{animation-play-state:paused!important;transition:none!important}html{scroll-behavior:auto!important}")
        app.evaluate("window.scrollTo=(o)=>{}")
        for i, s in enumerate(SHOTS):
            out = WORK / f"{i:02d}.png"
            if "card" in s:
                extra.set_viewport_size({"width": W, "height": H}); extra.set_content(card_html(*s["card"])); extra.screenshot(path=out)
                continue
            for act, sel, *v in s.get("do", []):
                {"check": app.check, "click": lambda x: app.locator(x).first.click()}[act](sel) if act in ("check", "click") else app.select_option(sel, v[0]) if act == "select" else app.fill(sel, v[0])
            app.evaluate("""([top, bottom]) => { document.activeElement && document.activeElement.blur(); const d = document.scrollingElement;
              d.scrollTop = top ? document.querySelector(top).getBoundingClientRect().top + d.scrollTop - 14 : 0;
              if (bottom) d.scrollTop = document.querySelector(bottom).getBoundingClientRect().bottom + d.scrollTop - innerHeight + 60; }""", [s.get("top"), s.get("bottom")])
            app.evaluate("""(sel) => { document.querySelectorAll('.tourbox').forEach((x) => x.remove()); if (!sel) return;
              const r = [...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect()), l = Math.min(...r.map((x) => x.left)), t = Math.min(...r.map((x) => x.top)), R = Math.max(...r.map((x) => x.right)), B = Math.max(...r.map((x) => x.bottom));
              const d = document.createElement('div'); d.className = 'tourbox'; d.style.cssText = `position:fixed;z-index:99;left:${l - 6}px;top:${t - 6}px;width:${R - l + 12}px;height:${B - t + 12}px;border:4px solid #DC2626;border-radius:10px;box-sizing:border-box;pointer-events:none`; document.body.append(d);
              if (t < 0 || B > innerHeight) console.warn('box is partly off the picture: ' + sel); }""", s.get("box"))
            app.screenshot(path=WORK / "app.png")
            extra.set_viewport_size({"width": W, "height": BAR}); extra.set_content(bar_html(s)); extra.screenshot(path=WORK / "bar.png")
            run("ffmpeg", "-v", "error", "-y", "-i", str(WORK / "app.png"), "-i", str(WORK / "bar.png"), "-filter_complex", "vstack", str(out))
        b.close()


def speak(i, text):
    """Returns the length in seconds of one spoken line, saved as a wav file."""
    f = WORK / f"{i:02d}.wav"
    # Spelling changes that help the voice; the captions keep the normal spelling.
    for a, b in (("Scam-Sentinel", "Scam Sentinel"), ("call-back", "call back"), ("chatbot", "chat bot")):
        text = text.replace(a, b)
    subprocess.run([sys.executable, "-W", "ignore", "-m", "piper", "-m", VOICE, "-f", str(f), "--length-scale", "1.05"], input=text.encode(), check=True, capture_output=True)
    with wave.open(str(f)) as w:
        return w.getnframes() / w.getframerate()


def main():
    take_pictures()
    if STILLS:
        return
    parts, sounds = [], []
    for i, s in enumerate(SHOTS):
        frames = round((speak(i, s["say"]) + (1.4 if "card" in s else 0.8)) * 30)
        d, tmp, out = frames / 30, WORK / f"{i:02d}.tmp.mp4", WORK / f"{i:02d}.mp4"
        fade = f",fade=t=in:d=0.5" if i == 0 else f",fade=t=out:st={d - 0.6:.3f}:d=0.6" if i == len(SHOTS) - 1 else ""
        run("ffmpeg", "-v", "error", "-y", "-framerate", "30", "-i", str(WORK / f"{i:02d}.png"), "-vf", f"format=yuv420p,loop=-1:1,trim=end_frame={frames}{fade}", "-c:v", "libx264", "-crf", "20", "-preset", "veryfast", "-pix_fmt", "yuv420p", str(tmp))
        tmp.rename(out); parts.append(out)
        run("ffmpeg", "-v", "error", "-y", "-i", str(WORK / f"{i:02d}.wav"), "-af", f"aresample=44100,adelay=300,apad,atrim=0:{d:.4f}", "-ac", "1", str(WORK / f"{i:02d}.a.wav"))
        sounds.append(WORK / f"{i:02d}.a.wav")
    (WORK / "v.txt").write_text("".join(f"file '{p}'\n" for p in parts)); (WORK / "a.txt").write_text("".join(f"file '{p}'\n" for p in sounds))
    media = ROOT / "media"; media.mkdir(exist_ok=True)
    tmp, out = WORK / "tour.tmp.mp4", media / "scam-sentinel-tour.mp4"
    run("ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(WORK / "v.txt"), "-f", "concat", "-safe", "0", "-i", str(WORK / "a.txt"), "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af", "loudnorm=I=-17:TP=-1.5:LRA=11", "-ar", "44100", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", str(tmp))
    out.write_bytes(tmp.read_bytes())
    run("ffmpeg", "-v", "error", "-y", "-i", str(WORK / "00.png"), "-vf", "scale=1280:720", "-q:v", "4", str(media / "scam-sentinel-tour-poster.jpg"))


main()
