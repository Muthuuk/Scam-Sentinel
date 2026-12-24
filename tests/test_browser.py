"""Opens the app in a real browser and uses every screen. Run: python tests/test_browser.py
Needs: pip install playwright && playwright install chromium"""
import functools, http.server, os, pathlib, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = os.environ.get("SHOTS")  # optional folder for screenshots


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{server.server_port}/"
# A message that tries to attack the app itself, and carries a marker that must never leave the browser.
SECRET = "Zebra<img src=x onerror=window.hacked=1> pay the fee of £3 at https://royalmail-fee.example/pay and call 07700 900123"

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for label, size in {"desktop": (1280, 900), "phone": (390, 844)}.items():
        page = browser.new_page(viewport={"width": size[0], "height": size[1]}, accept_downloads=True)
        errors, requests = [], []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" and "ERR_" not in m.text else None)
        page.on("request", lambda r: requests.append(r.url + (r.post_data or "")))
        page.route("https://**", lambda r: r.abort())  # nothing outside is needed for the app to work
        page.goto(URL)
        assert page.locator("#consentGo").is_disabled()
        page.check("#consentOk")
        page.click("#consentGo")

        # The red help button is in the page header, so it is there on every screen.
        for tile in ["check", "address", "help", "pay", "tricks", "guard", "facts", "ask", "feedback", "about"]:
            page.click(f'.tile[data-id="{tile}"]')
            assert page.locator("#btnHelp").is_visible(), tile
            assert page.locator("#panel .card").count() >= 1, tile
            # Nothing may be wider than the screen.
            assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), f"{label}: {tile} is wider than the screen"
            if SHOTS:
                page.screenshot(path=f"{SHOTS}/{label}-{tile}.png", full_page=True)

        # 1. Check a message: each example gives the expected level.
        page.click('.tile[data-id="check"]')
        for name, want in [("Bank \"fraud team\" text", "Strong warning signs"), ("\"Hi Mum\" message", "Strong warning signs"),
                           ("Supplier changed bank details", "Check first"), ("Genuine: one-time code", "No known warning signs")]:
            page.select_option("#ss_example", name)
            assert page.locator("#checkResult .pill").first.inner_text() == want, name
        assert "safe" not in page.locator("#checkResult .result").first.inner_text().lower().replace("unsafe", "")
        assert page.locator("#checkResult .pill.green").count() == 0

        # A hostile message is shown as text, never run, and its link cannot be pressed.
        page.fill("#ss_message", SECRET)
        page.click("#btnCheck")
        assert page.locator("#checkResult .pill").first.inner_text() == "Strong warning signs"
        assert page.evaluate("window.hacked") is None
        assert page.locator("#checkResult img").count() == 0 and page.locator("#checkResult .message a").count() == 0
        assert "royalmail-fee.example" in page.locator("#checkResult table").inner_text()
        if SHOTS:
            page.screenshot(path=f"{SHOTS}/{label}-result.png", full_page=True)

        # The report hides the phone number and can be downloaded.
        with page.expect_download() as d:
            page.click("#btnReport")
        report = pathlib.Path(d.value.path()).read_text(encoding="utf-8")
        assert "900123" not in report and "[number hidden]" in report and "<img src=x" not in report and "Strong warning signs" in report

        # An empty box gives a gentle prompt, not a result.
        page.click("button:text-is(\"Clear\")")
        page.click("#btnCheck")
        assert page.locator("#checkResult .pill").count() == 0

        # 2. I may have been scammed: opened from the header button; the bank comes first.
        page.click("#btnHelp")
        assert "phone your bank" in page.locator("#panel").inner_text().lower()
        page.select_option("#ss_help", "device")
        assert "Disconnect" in page.locator("#helpSteps li").first.inner_text()
        assert "0300 123 2040" in page.locator("#panel").inner_text() and "7726" in page.locator("#panel").inner_text()

        # 3. Before you pay: changed details with no call-back is red; everything checked is grey.
        page.click('.tile[data-id="pay"]')
        for q, v in {"changed": "yes", "channel": "yes", "rush": "no", "unusual": "no", "callback": "no", "name": "unsure", "second": "no"}.items():
            page.check(f"#pay_{q}_{v}")
        assert page.locator("#payResult .pill").inner_text() == "Strong warning signs"
        for q, v in {"changed": "no", "channel": "no", "callback": "yes", "name": "yes", "second": "yes"}.items():
            page.check(f"#pay_{q}_{v}")
        assert page.locator("#payResult .pill").inner_text() == "No known warning signs"

        # Check a web address: a copycat is red and names the real website; a real address is never called safe.
        page.click('.tile[data-id="address"]')
        page.fill("#ss_address", "hsbc.secure-check.example/login")
        page.click("#btnAddress")
        assert page.locator("#addressResult .pill").inner_text() == "Strong warning signs"
        assert "secure-check.example" in page.locator("#addressResult").inner_text()
        page.fill("#ss_address", "www.royalmail.com")
        page.keyboard.press("Enter")
        assert page.locator("#addressResult .pill").inner_text() == "No known warning signs"
        page.fill("#ss_address", "<img src=x onerror=window.hacked=1>")
        page.click("#btnAddress")
        assert page.evaluate("window.hacked") is None and page.locator("#addressResult img").count() == 0

        # Guard your web and Facts and figures: both lists, five charts, each with a table of the same numbers.
        page.click('.tile[data-id="guard"]')
        assert page.locator("#panel .guard-item").count() == 14
        page.click('.tile[data-id="facts"]')
        assert page.locator("#panel figure.chart").count() == 5 and page.locator("#panel figure.chart details table").count() == 5
        assert "£1,279.8m" in page.locator("#panel").inner_text() and "Investment scams" in page.locator("#panel").inner_text()
        page.locator("#panel .chart-row").first.focus()
        assert page.locator("#panel .chart-tip").first.is_visible()

        # Ask a question: a plain question gets a checked answer; an unrelated one gets none; a pasted message is redirected.
        page.click('.tile[data-id="ask"]')
        page.fill("#ss_question", "how do I report a scam text")
        page.click("#btnAsk")
        assert "7726" in page.locator("#askResult .answer").first.inner_text()
        page.fill("#ss_question", "what is the weather tomorrow")
        page.keyboard.press("Enter")
        assert page.locator("#askResult .answer").count() == 0 and "no checked answer" in page.locator("#askResult").inner_text().lower()
        page.fill("#ss_question", "Royal Mail: pay the £1.45 fee at https://royalmail-fee.example/pay today")
        page.click("#btnAsk")
        page.click("text=Check it as a message")
        assert page.locator("#checkResult .pill").first.inner_text() == "Strong warning signs"
        assert "Second opinion" in page.locator("#checkResult").inner_text() and "Guard your web" in page.locator("#checkResult").inner_text()

        # Guided tour runs to the end, and every screen works by keyboard alone.
        page.click("#btnTour")
        for _ in range(9):
            page.click("#tour button:text-is(\"Next\")")
        assert "four tricks" in page.locator("#tour").inner_text().lower()
        page.click("#tour button:text-is(\"Close\")")
        page.focus('.tile[data-id="check"]')
        page.keyboard.press("Enter")
        page.focus("#ss_message")
        page.keyboard.type("Send me the code now")
        page.focus("#btnCheck")
        page.keyboard.press("Enter")
        assert page.locator("#checkResult .pill").first.inner_text() == "Strong warning signs"

        # The guide page opens, and its red button leads to the help screen.
        page.goto(URL + "guide.html")
        page.click("text=I may have been scammed")
        page.wait_for_selector("#ss_help")

        assert not errors, errors
        # Privacy: what was typed never appears in anything the page tried to send.
        assert not any("Zebra" in r or "900123" in r or "royalmail-fee" in r for r in requests), "typed text left the browser"
        outside = [r for r in requests if not r.startswith(URL)]
        assert all(r.startswith("https://gc.zgo.at/") or r.startswith("https://muthu-ai-apps.goatcounter.com/") for r in outside), outside
        page.close()
        print(f"{label}: all screens work")
    browser.close()
server.shutdown()
print("All browser tests passed.")
