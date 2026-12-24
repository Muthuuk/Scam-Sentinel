/* app.js - the screens of Scam-Sentinel.
 *   1 Check a message     2 Check a web address   3 I may have been scammed   4 Before you pay
 *   5 Tricks explained    6 Guard your web        7 Facts and figures         8 Ask a question
 *   9 Give feedback      10 About and sources
 * All checking happens in agents.js. Pasted text is shown only as text: it is always escaped before it reaches the page,
 * and links inside it are never turned into something that can be pressed.
 */
(function () {
  "use strict";
  const { h, $, esc } = Core;
  const K = window.SSKnowledge, A = window.SSAgents, S = window.SSStats, M = window.SSModel;
  const state = { text: "", result: null, help: "money", pay: {}, address: "", question: "" };

  const pill = (x) => `<span class="pill ${x.colour}">${esc(x.label)}</span>`;
  const wrap = (html) => h("div", { class: "scroll", html });
  const go = (id) => { Core.open(id); window.scrollTo({ top: $("#panel").offsetTop - 10, behavior: "smooth" }); };
  const helpButton = () => h("button", { class: "btn3d small danger", type: "button", "data-count": "help-inline", onclick: () => go("help") }, "I may have been scammed");

  /* ---------- 1. Check a message ---------- */
  function check(quiet) {
    const r = (state.result = A.analyse(state.text));
    if (r.empty) return r;
    if (!quiet) r.trace.forEach(([step, text]) => Core.trace(step, text, step === "Check" && r.rules.length ? "alert" : step === "Explain" ? "check" : ""));
    Core.addReport("Message check", reportHtml(r));
    return r;
  }

  /** The result for the downloaded report. Personal details in the message are hidden first. */
  function reportHtml(r) {
    return `<p><b>Result: ${esc(r.label)}.</b> ${esc(r.says)}</p>
      <h3>Why</h3>${r.signs.length ? `<ul>${r.signs.map((s) => `<li><b>${esc(s.title)}.</b> ${esc(s.why)}</li>`).join("")}</ul>` : "<p>No known warning signs were found. This does not prove the message is genuine.</p>"}
      ${r.rules.length ? `<p>${r.rules.map(esc).join("<br>")}</p>` : ""}
      <h3>What to do next</h3><p>${esc(r.nextStep)}</p>${r.report ? `<p>${esc(r.report)}</p>` : ""}
      <h3>The message (email names and long numbers hidden)</h3><p style="white-space:pre-wrap;border:1px solid #ccc;padding:8px">${esc(A.hide(r.text))}</p>
      <p style="color:#666">Read this report before you share it, in case it still shows a name or address you would rather keep private.</p>`;
  }

  function drawResult(box) {
    const r = state.result;
    box.innerHTML = "";
    if (!r || r.empty) return;
    box.append(h("div", { class: "result " + r.colour, role: "status" },
      h("div", { html: `${pill(r)}<p class="says"><b>${esc(r.says)}</b></p>` }),
      h("h3", {}, "What to do next"), h("p", {}, r.nextStep), r.report ? h("p", { class: "hint" }, r.report) : null,
      h("div", { class: "row" }, helpButton())));
    if (r.tooLong) box.append(h("p", { class: "result amber" }, `Only the first ${A.MAX.toLocaleString("en-GB")} characters were checked.`));

    const why = h("div", { class: "card" }, h("h2", {}, r.signs.length ? "Why: the warning signs found" : "Why: nothing was found"));
    if (!r.signs.length) why.append(h("p", {}, "None of the known warning signs appear in this message. That is not proof that it is genuine. A well-written scam can look completely ordinary, so still check before you pay or share anything."));
    r.signs.forEach((s) => why.append(h("div", { class: "sign " + s.weight },
      h("b", {}, s.title), h("span", { class: "tag" }, s.weight === "serious" ? "Serious" : "Minor"),
      h("p", {}, s.why), h("p", { class: "hint" }, "In this message: " + s.quotes.map((q) => `"${q.length > 70 ? q.slice(0, 69) + "…" : q}"`).join(", ")))));
    r.rules.forEach((rule) => why.append(h("p", { class: "hint" }, rule)));
    box.append(why);

    box.append(h("div", { class: "card" }, h("h2", {}, "Your message, with the signs marked"),
      h("p", { class: "hint" }, "Dark marks are serious signs and light marks are minor ones. Links are shown as plain text so that they cannot be pressed."),
      h("div", { class: "message", html: A.highlight(r) })));

    // The trained model is a second opinion. It is shown beside the result and never changes it.
    const pc = Math.round(r.model.chance * 100);
    box.append(h("div", { class: "card" }, h("h2", {}, "Second opinion from the trained model"),
      h("p", {}, r.model.flagged ? `The wording is ${pc}% similar to the unwanted texts the model learned from.` + (r.model.words.length ? " What it noticed most: " + r.model.words.join(", ") + "." : "")
        : `The model did not raise an alert (${pc}% similar to the unwanted texts it learned from).`),
      h("p", { class: "hint" }, "This model learned from older text messages and often mistakes genuine formal messages for unwanted ones, so it does not change the result above. See \"About and sources\" for how it was tested.")));
    if (r.level !== "grey") box.append(h("div", { class: "card" }, h("h2", {}, "Guard your web"),
      h("ul", {}, ...K.GUARD.quick.map((x) => h("li", {}, x))),
      h("div", { class: "row" }, h("button", { class: "btn3d small light", type: "button", "data-count": "next-guard", onclick: () => go("guard") }, "See the full list"))));

    if (r.links.length) box.append(h("div", { class: "card" }, h("h2", {}, "Web addresses in the message"),
      h("p", { class: "hint" }, "The app read these as text only. It did not open them."),
      wrap(`<table class="data stack"><tr><th>Address as written</th><th>The website it belongs to</th><th>What the app noticed</th></tr>${r.links.map((l) =>
        `<tr><td class="break">${esc(l.shown)}</td><td><b>${esc(l.site)}</b></td><td>${l.notes.length ? "This address " + esc(l.notes.join("; ")) + "." : l.official ? "This is the real address of a well-known organisation. A scam message can still mention a real address, so judge the whole message." : "Nothing unusual. That does not prove it is safe."}</td></tr>`).join("")}</table>`)));
    box.append(h("div", { class: "row" }, h("button", { class: "btn3d", type: "button", "data-count": "report-check", onclick: () => Core.exportReport() }, "Download report"),
      h("button", { class: "btn3d light", type: "button", "data-count": "next-tricks", onclick: () => go("tricks") }, "Learn the four tricks")));
  }

  function renderCheck(p) {
    const box = h("div", { id: "checkResult", "aria-live": "polite" });
    const area = h("textarea", { id: "ss_message", rows: "8", maxlength: String(A.MAX * 2), placeholder: "Paste the text, email or chat message here", oninput: (e) => { state.text = e.target.value; } });
    area.value = state.text;
    const names = Object.keys(K.EXAMPLES);
    const pick = h("select", { id: "ss_example", onchange: (e) => { if (!e.target.value) return; state.text = area.value = K.EXAMPLES[e.target.value]; check(); drawResult(box); } },
      h("option", { value: "" }, "Choose a made-up example…"), ...names.map((n) => h("option", { value: n }, n)));
    p.append(h("div", { class: "card" },
      h("h2", {}, "Check a message"),
      h("p", {}, "Paste a suspicious text, email or chat message. The app looks for known warning signs, explains each one, and gives you one next step."),
      h("p", { class: "result amber" }, "Do not paste passwords, security codes or card numbers. If the message contains one, delete it before you paste."),
      h("label", { for: "ss_message" }, "The message"), area,
      h("div", { class: "grid2" }, h("div", {}, h("label", { for: "ss_example" }, "Or try an example"), pick)),
      h("div", { class: "row" },
        h("button", { class: "btn3d gold", type: "button", id: "btnCheck", "data-count": "check-message", onclick: () => {
          if (!A.clean(state.text)) { Core.alertBox("Paste a message first, or choose an example."); return; }
          check(); drawResult(box); box.scrollIntoView({ behavior: "smooth", block: "start" });
        } }, "Check this message"),
        h("button", { class: "btn3d light", type: "button", "data-count": "clear-message", onclick: () => { state.text = area.value = ""; state.result = null; pick.value = ""; box.innerHTML = ""; area.focus(); } }, "Clear")),
      h("p", { class: "hint" }, "Your message stays in this browser tab. It is not saved or sent anywhere.")), box);
    drawResult(box);
  }

  /* ---------- 2. I may have been scammed ---------- */
  function renderHelp(p) {
    const C = K.CONTACTS, list = h("div", { id: "helpSteps", "aria-live": "polite" });
    const draw = () => {
      const item = K.HELP[state.help];
      list.innerHTML = "";
      list.append(h("h3", {}, "Do these in order"), h("ol", { class: "steps" }, ...item.steps.map((s) => h("li", {}, s))));
      Core.addReport("If you may have been scammed: " + item.label, `<ol>${item.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>`);
    };
    p.append(h("div", { class: "card help" },
      h("h2", {}, "If you think you have been scammed"),
      h("p", {}, "This happens to careful, intelligent people every day. It is not your fault, and acting quickly makes a real difference."),
      h("p", { class: "result red" }, h("b", {}, "If you sent money or gave bank details, phone your bank first. "), C.bank.how + " " + C.bank.note),
      h("label", { for: "ss_help" }, "What happened?"),
      h("select", { id: "ss_help", onchange: (e) => { state.help = e.target.value; draw(); Core.trace("Explain", "Coach: showed the steps for \"" + K.HELP[state.help].label + "\".", "check"); } },
        ...Object.entries(K.HELP).map(([id, v]) => { const o = h("option", { value: id }, v.label); if (id === state.help) o.selected = true; return o; })),
      list));
    p.append(h("div", { class: "card" }, h("h2", {}, "Who to contact in the UK"),
      wrap(`<table class="data stack"><tr><th>Situation</th><th>What to do</th></tr>${Object.values(C).map((c) => `<tr><td><b>${esc(c.who)}</b></td><td>${esc(c.how)}${c.note ? `<br><span class="hint">${esc(c.note)}</span>` : ""}</td></tr>`).join("")}</table>`),
      h("p", { class: "hint" }, `These details were last checked on ${K.LAST_CHECKED}. Scam-Sentinel is a research prototype and is not connected to any of these services.`),
      h("div", { class: "row" }, h("button", { class: "btn3d", type: "button", "data-count": "report-help", onclick: () => Core.exportReport() }, "Download these steps"))));
    draw();
  }

  /* ---------- 3. Before you pay ---------- */
  function renderPay(p) {
    const box = h("div", { id: "payResult", "aria-live": "polite" });
    const draw = () => {
      const r = A.payAgent(state.pay), answered = K.PAY_QUESTIONS.every((q) => state.pay[q.id]);
      box.innerHTML = "";
      if (!answered) { box.append(h("p", { class: "result" }, "Answer all seven questions to see the result. If you are unsure, choose \"Not sure\".")); return; }
      box.append(h("div", { class: "result " + r.colour, role: "status" }, h("div", { html: `${pill(r)}<p class="says"><b>${esc(r.says)}</b></p>` }),
        r.flags.length ? h("p", {}, "Points to resolve: " + r.flags.map((f) => f.sign.toLowerCase()).join("; ") + ".") : null, ...r.rules.map((x) => h("p", { class: "hint" }, x))));
      box.append(h("div", { class: "card" }, h("h2", {}, "Call-back checklist"),
        h("ol", { class: "steps" }, ...r.steps.map((s) => h("li", { class: s.done ? "done" : "" }, s.done ? "Done: " : "", s.text))),
        h("p", { class: "hint" }, "Criminals break into or copy email accounts and send invoices that look exactly right. A phone call on a number you already had is the check they cannot fake."),
        h("div", { class: "row" }, h("button", { class: "btn3d", type: "button", "data-count": "report-pay", onclick: () => Core.exportReport() }, "Download checklist"))));
      Core.addReport("Before you pay", `<p><b>Result: ${esc(r.label)}.</b> ${esc(r.says)}</p>
        <table><tr><th>Question</th><th>Answer</th></tr>${K.PAY_QUESTIONS.map((q) => `<tr><td>${esc(q.text)}</td><td>${esc({ yes: "Yes", no: "No", unsure: "Not sure" }[state.pay[q.id]])}</td></tr>`).join("")}</table>
        <h3>Call-back checklist</h3><ol>${r.steps.map((s) => `<li>${s.done ? "Done: " : ""}${esc(s.text)}</li>`).join("")}</ol>`);
      Core.trace("Check", `Payment check: ${r.label.toLowerCase()}, ${r.flags.length} point(s) to resolve.`, r.level === "red" ? "alert" : "check");
    };
    const card = h("div", { class: "card" }, h("h2", {}, "Before you pay"),
      h("p", {}, "For small firms, charities and clubs. Use it when you are asked to pay an invoice, pay someone new, or change a payee's bank details."));
    K.PAY_QUESTIONS.forEach((q, i) => {
      const group = h("fieldset", { class: "power" }, h("legend", {}, `${i + 1}. ${q.text}`));
      [["yes", "Yes"], ["no", "No"], ["unsure", "Not sure"]].forEach(([v, t]) => {
        const id = `pay_${q.id}_${v}`, input = h("input", { type: "radio", name: "pay_" + q.id, id, value: v, onchange: () => { state.pay[q.id] = v; draw(); } });
        input.checked = state.pay[q.id] === v;
        group.append(h("label", { class: "check", for: id }, input, t));
      });
      card.append(group);
    });
    card.append(h("div", { class: "row" }, h("button", { class: "btn3d light", type: "button", "data-count": "pay-clear", onclick: () => { state.pay = {}; Core.open("pay"); } }, "Start again")));
    p.append(card, box);
    draw();
  }

  /* ---------- 4. Tricks explained ---------- */
  function renderTricks(p) {
    p.append(h("div", { class: "card" }, h("h2", {}, "The one habit"),
      h("p", { class: "habit" }, "Pause. Then check through a contact you already trust."),
      h("p", {}, "Almost every scam depends on four tricks. Once you can name them, they are much easier to spot.")));
    K.TRICKS.forEach((t) => p.append(h("div", { class: "card trick" },
      h("h2", {}, h("span", { "aria-hidden": "true" }, t.icon + " "), t.name), h("p", {}, t.idea),
      h("p", {}, h("b", {}, "What it looks like: "), t.looks), h("p", { class: "quote" }, t.example), h("p", {}, h("b", {}, "What to do: "), t.do))));
    p.append(h("div", { class: "row" }, h("button", { class: "btn3d gold", type: "button", "data-count": "next-check", onclick: () => go("check") }, "Check a message")));
  }

  /* ---------- Check a web address ---------- */
  function renderAddress(p) {
    const box = h("div", { id: "addressResult", "aria-live": "polite" });
    const input = h("input", { type: "text", id: "ss_address", maxlength: "500", autocomplete: "off", autocapitalize: "off", spellcheck: "false", placeholder: "For example www.example.co.uk", oninput: (e) => { state.address = e.target.value; } });
    input.value = state.address;
    const draw = () => {
      box.innerHTML = "";
      if (!A.clean(state.address)) return;
      const r = A.addressCheck(state.address);
      box.append(h("div", { class: "result " + r.colour, role: "status" }, h("div", { html: (r.empty ? "" : pill(r)) + `<p class="says"><b>${esc(r.says)}</b></p>` }),
        r.empty ? null : h("p", {}, "This address belongs to the website: ", h("b", {}, r.site)), ...r.notes.map((n) => h("p", {}, n)),
        r.next ? h("h3", {}, "What to do next") : null, r.next ? h("p", {}, r.next) : null));
      if (r.empty) return;
      Core.trace("Act", `Sender and link agent: read the address as text and found the website name "${r.site}". The address was not opened.`);
      Core.trace("Explain", `Coach: ${r.label.toLowerCase()}.`, r.level === "red" ? "alert" : "check");
      Core.addReport("Web address check", `<p><b>Result: ${esc(r.label)}.</b> ${esc(r.says)}</p><p>Address as written: ${esc(r.shown)}<br>Website it belongs to: <b>${esc(r.site)}</b></p>${r.notes.map((n) => `<p>${esc(n)}</p>`).join("")}<p>${esc(r.next)}</p>`);
    };
    const run = () => { if (!A.clean(state.address)) { Core.alertBox("Paste a web address first."); return; } draw(); };
    p.append(h("div", { class: "card" }, h("h2", {}, "Check a web address"),
      h("p", {}, "Paste a web address from a message or advert. The app shows which website it really belongs to, and whether it copies a well-known name. It reads the address as text and never opens it."),
      h("label", { for: "ss_address" }, "The web address"), input,
      h("div", { class: "row" }, h("button", { class: "btn3d gold", type: "button", id: "btnAddress", "data-count": "check-address", onclick: run }, "Check this address"),
        ...["hsbc.secure-check.example/login", "www.royalmail.com/track-your-item"].map((ex, i) => h("button", { class: "btn3d small light", type: "button", "data-count": "address-example", onclick: () => { state.address = input.value = ex; draw(); } }, i ? "Try a real address" : "Try a copycat"))),
      h("p", { class: "hint" }, "How to read an address: the real website is the last part of the name before the first single slash. In hsbc.secure-check.example/login the website is secure-check.example, not HSBC.")), box);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") run(); });
    draw();
  }

  /* ---------- Guard your web ---------- */
  function renderGuard(p) {
    const list = (items) => items.map((x) => h("div", { class: "guard-item" }, h("b", {}, x.title), h("p", {}, x.text)));
    p.append(h("div", { class: "card" }, h("h2", {}, "Guard yourself and your family"),
      h("p", {}, "Scam messages work best against accounts and devices that are easy to get into. These seven habits close most of the gaps."), ...list(K.GUARD.personal)));
    p.append(h("div", { class: "card" }, h("h2", {}, "Guard your organisation's website and email"),
      h("p", {}, "For small firms, charities and clubs. Criminals copy websites and send emails in an organisation's name to trick its customers and supporters. These steps make that much harder."), ...list(K.GUARD.organisation),
      h("p", { class: "hint" }, `Based on National Cyber Security Centre advice, last checked on ${K.GUARD.checked}. Ask the person who looks after your website to help with the technical steps.`),
      h("div", { class: "row" }, h("button", { class: "btn3d", type: "button", "data-count": "report-guard", onclick: () => Core.exportReport() }, "Download this list"))));
    const html = (items) => `<ol>${items.map((x) => `<li><b>${esc(x.title)}.</b> ${esc(x.text)}</li>`).join("")}</ol>`;
    Core.addReport("Guard your web", `<h3>For you and your family</h3>${html(K.GUARD.personal)}<h3>For your organisation's website and email</h3>${html(K.GUARD.organisation)}`);
  }

  /* ---------- Facts and figures ---------- */
  function renderFacts(p) {
    const F = K.UK_FRAUD, money = (n) => "£" + n.toLocaleString("en-GB", { maximumFractionDigits: 1 }) + "m", pct = (n) => n + "%";
    const stat = (big, small) => h("div", { class: "stat" }, h("b", {}, big), h("span", {}, small));
    p.append(h("div", { class: "card" }, h("h2", {}, "Fraud in the UK"),
      h("p", {}, "Official figures from the banks' trade body. \"Tricked into paying\" means the victim made the payment themselves after being deceived, which is the kind of scam this app is about."),
      h("div", { class: "tiles-stats" }, stat("£1.28 billion", "stolen through payment fraud in 2025"), stat(money(F.split2025.authorised), "of that from people tricked into paying"),
        stat(F.split2025.authorisedCases.toLocaleString("en-GB"), "cases of people tricked into paying"), stat(F.online + "%", "of those cases began online, and " + F.telecoms + "% by phone or text")),
      Charts.bars({ title: "Money stolen through payment fraud, by year", unit: "", format: money, source: F.source, series: [{ name: "Total losses" }], rows: F.years.map(([y, v]) => ({ label: y, values: [v] })) }),
      Charts.bars({ title: "Scams where people were tricked into paying, 2025: money lost", format: money, source: F.source, series: [{ name: "Money lost" }], rows: F.types.map((t) => ({ label: t.name, values: [t.loss] })) }),
      Charts.bars({ title: "The same scams, 2025: number of cases", note: "Shopping scams are the most common; investment scams take the most money.", source: F.source, series: [{ name: "Cases" }],
        rows: F.types.slice().sort((a, b) => b.cases - a.cases).map((t) => ({ label: t.name, values: [t.cases] })) }),
      h("p", { class: "hint" }, `Figures checked on ${F.checked}.`)));

    p.append(h("div", { class: "card" }, h("h2", {}, "Warning signs in real text messages"),
      h("p", {}, `The app's sign detectors were run over an open collection of ${(S.collection.unwanted + S.collection.genuine).toLocaleString("en-GB")} real text messages: ${S.collection.unwanted} unwanted ones and ${S.collection.genuine.toLocaleString("en-GB")} genuine ones.`),
      Charts.bars({ title: "Share of messages showing each warning sign", format: pct, series: [{ name: "Unwanted messages" }, { name: "Genuine messages" }], source: "SMS Spam Collection (Almeida and Hidalgo, 2011), UCI Machine Learning Repository, CC BY 4.0",
        rows: S.patterns.map((x) => ({ label: x.title, values: [x.unwanted, x.genuine] })) }),
      h("p", {}, "Each sign is far more common in unwanted messages than in genuine ones. The shares are low because this collection is from 2011 or earlier and is mostly adverts for ringtones and prize lines, not the bank, parcel and family scams common today. That is why the app relies on rules written for today's scams.")));

    const R = S.results, L = Charts.LEVEL;
    p.append(h("div", { class: "card" }, h("h2", {}, "How this app scored on its test messages"),
      Charts.bars({ title: "Results on 80 made-up UK messages", stacked: true, source: "data/uk_test_set.json in the app's code", series: [{ name: "Strong warning signs", color: L.red }, { name: "Check first", color: L.amber }, { name: "No known warning signs", color: L.grey }],
        rows: [{ label: "40 scam messages", values: [R.scam.red, R.scam.amber, R.scam.grey] }, { label: "40 genuine messages", values: [R.genuine.red, R.genuine.amber, R.genuine.grey] }] }),
      h("p", {}, "These are the results after the rules were improved using the same messages, so they are not independent evidence. The first honest test, and its limits, are on the \"About and sources\" screen."),
      h("div", { class: "row" }, h("button", { class: "btn3d light", type: "button", "data-count": "next-about", onclick: () => go("about") }, "See the first test and its limits"))));
  }

  /* ---------- Ask a question ---------- */
  function renderAsk(p) {
    const box = h("div", { id: "askResult", "aria-live": "polite" });
    const input = h("input", { type: "text", id: "ss_question", maxlength: "600", placeholder: "For example: how do I report a scam text?", oninput: (e) => { state.question = e.target.value; } });
    input.value = state.question;
    const names = { check: "Check a message", address: "Check a web address", help: "I may have been scammed", pay: "Before you pay", tricks: "Tricks explained", guard: "Guard your web", about: "About and sources" };
    const draw = () => {
      box.innerHTML = "";
      const r = A.askAgent(state.question);
      if (r.kind === "empty") return;
      if (r.kind === "message") {
        box.append(h("div", { class: "result amber" }, h("p", {}, h("b", {}, "That looks like a message rather than a question. "), "The message check will look at it properly."),
          h("div", { class: "row" }, h("button", { class: "btn3d gold", type: "button", "data-count": "ask-to-check", onclick: () => { state.text = state.question; check(); go("check"); } }, "Check it as a message"))));
        return;
      }
      if (r.kind === "none") {
        box.append(h("div", { class: "result" }, h("p", {}, h("b", {}, "There is no checked answer for that yet. "), "The app only gives answers that have been written and checked in advance. Try different words, or choose a topic below."),
          h("div", { class: "row" }, helpButton())));
        Core.trace("Explain", "Question agent: no checked answer was close enough, so none was given.");
        return;
      }
      r.answers.forEach((f, i) => box.append(h("div", { class: "answer" }, h("b", {}, f.q), h("p", {}, f.a),
        h("div", { class: "row" }, h("button", { class: "btn3d small" + (i ? " light" : ""), type: "button", "data-count": "ask-go", onclick: () => go(f.go) }, "Open: " + names[f.go])))));
      Core.trace("Explain", `Question agent: matched "${r.answers[0].q}"`, "check");
      Core.addReport("Question asked", r.answers.map((f) => `<p><b>${esc(f.q)}</b><br>${esc(f.a)}</p>`).join(""));
    };
    const run = () => { if (!A.clean(state.question)) { Core.alertBox("Type a question first."); return; } draw(); };
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") run(); });
    p.append(h("div", { class: "card" }, h("h2", {}, "Ask a question"),
      h("p", {}, "Type a worry or a question in your own words. The app finds the closest answer from a list that was written and checked in advance. It is not a chatbot: nothing you type leaves your device, and it will say so when it has no answer."),
      h("label", { for: "ss_question" }, "Your question"), input,
      h("div", { class: "row" }, h("button", { class: "btn3d gold", type: "button", id: "btnAsk", "data-count": "ask", onclick: run }, "Find an answer")),
      h("h3", {}, "Or choose a topic"),
      h("div", { class: "row" }, ...K.FAQ.slice(0, 12).map((f) => h("button", { class: "btn3d small light", type: "button", "data-count": "ask-topic", onclick: () => { state.question = input.value = f.q; draw(); box.scrollIntoView({ behavior: "smooth", block: "nearest" }); } }, f.q)))), box);
    draw();
  }

  /* ---------- Give feedback ---------- */
  function renderFeedback(p) {
    p.append(h("div", { class: "card" }, h("h2", {}, "Help to improve Scam-Sentinel"),
      h("p", {}, "The short form opens in a new tab. It is anonymous unless you choose to leave an email address. Please do not include real messages that show someone's personal details."),
      h("div", { class: "row" }, h("a", { class: "btn3d gold", href: window.APP_CONFIG.msFormsUrl, target: "_blank", rel: "noopener", "data-count": "feedback-form" }, "Open the feedback form"))));
  }

  /* ---------- About ---------- */
  function renderAbout(p) {
    const E = K.EVALUATION, pct = (a, b) => Math.round((100 * a) / b) + "%";
    p.append(h("div", { class: "card" }, h("h2", {}, "About Scam-Sentinel"),
      h("p", {}, "Scam-Sentinel explains the warning signs in a suspicious message and gives one next step. It was made by Prof Muthu Ramachandran to accompany his Springer books on AI for cybersecurity."),
      h("h3", {}, "What it cannot do"),
      h("ul", {}, h("li", {}, "It never says a message is safe. Its best result is \"No known warning signs\", and even then you should check."),
        h("li", {}, "It reads only the words you paste. It cannot see who really sent a message, and it never opens a link."),
        h("li", {}, "It cannot check pictures, QR codes, voices or videos."), h("li", {}, "\"Ask a question\" is not a chatbot. It only gives answers written and checked in advance."), h("li", {}, "It is written for the UK. Phone numbers and advice may be different elsewhere."),
        h("li", {}, "It is not connected to any bank, the police or the government.")),
      h("h3", {}, "How the warning level is set"),
      wrap(`<table class="data stack"><tr><th>Level</th><th>When it appears</th></tr>
        <tr><td><span class="pill red">Strong warning signs</span></td><td>Two or more serious signs, or any fixed red rule</td></tr>
        <tr><td><span class="pill amber">Check first</span></td><td>One serious sign, or two or more minor signs</td></tr>
        <tr><td><span class="pill grey">No known warning signs</span></td><td>Nothing found, or one minor sign</td></tr></table>`),
      h("p", {}, "Four fixed rules can raise a result but never lower it:"),
      h("ol", {}, h("li", {}, "A request for a password, PIN or security code is always red."), h("li", {}, "A request to install a remote-control program is always red."),
        h("li", {}, "A request to pay, buy gift cards or change bank details is never below amber."), h("li", {}, "A payment request that also asks for secrecy is always red."))));
    p.append(h("div", { class: "card" }, h("h2", {}, "How well does it work?"),
      h("p", {}, `It was measured on ${E.total} made-up UK messages, half scams and half genuine. Half of them were set aside and not looked at until the rules were written. On the first run against that set-aside half:`),
      wrap(`<table class="data stack"><tr><th>Test</th><th>Target</th><th>First result</th><th>Met?</th></tr>
        <tr><td>Scams given red or amber</td><td>At least ${E.targets.scamsFlagged}%</td><td>${E.first.scamsFlagged} of ${E.first.scams} (${pct(E.first.scamsFlagged, E.first.scams)})</td><td>${100 * E.first.scamsFlagged / E.first.scams >= E.targets.scamsFlagged ? "Yes" : "No"}</td></tr>
        <tr><td>Genuine messages wrongly given red</td><td>No more than ${E.targets.genuineRed}%</td><td>${E.first.genuineRed} of ${E.first.genuine} (${pct(E.first.genuineRed, E.first.genuine)})</td><td>${100 * E.first.genuineRed / E.first.genuine <= E.targets.genuineRed ? "Yes" : "No"}</td></tr></table>`),
      h("p", {}, "The missed messages were then used to improve the rules, and all 80 are now handled correctly. That second figure is not independent evidence, because the rules were adjusted with those messages in view. A new set of unseen messages is needed before the next measurement."),
      h("h3", {}, "Limits of this test"), h("ul", {}, ...E.limits.map((x) => h("li", {}, x))),
      h("p", { class: "hint" }, `Measured on ${E.date}. Anyone can repeat it: the messages are in data/uk_test_set.json and the script is tools/measure.js.`)));
    const MO = E.model;
    p.append(h("div", { class: "card" }, h("h2", {}, "The trained model: a second opinion only"),
      h("p", {}, `The app also contains a small trained model. It learned which words are typical of unwanted texts from ${M.training_messages.toLocaleString("en-GB")} real messages in an open collection. It was then tested twice:`),
      wrap(`<table class="data stack"><tr><th>Tested on</th><th>Unwanted or scam messages it flagged</th><th>Genuine messages it wrongly flagged</th></tr>
        <tr><td>Messages of the kind it learned from (kept aside during training)</td><td>${MO.own.caught} of ${MO.own.unwanted} (${pct(MO.own.caught, MO.own.unwanted)})</td><td>${MO.own.wronglyFlagged} of ${MO.own.genuine}</td></tr>
        <tr><td>The 80 made-up UK messages</td><td>${MO.uk.scamsFlagged} of ${MO.uk.scams} (${pct(MO.uk.scamsFlagged, MO.uk.scams)})</td><td>${MO.uk.genuineFlagged} of ${MO.uk.genuine} (${pct(MO.uk.genuineFlagged, MO.uk.genuine)})</td></tr></table>`),
      h("p", {}, "The model works well on old adverts and prize texts, but it cannot tell today's UK scams from genuine formal messages such as bank codes and appointment reminders. For that reason it is shown as a second opinion and does not change the warning level. A model trained on recent UK messages is needed before it can do more."),
      h("p", { class: "hint" }, "Training data: " + M.data + ". Only word weights are stored in the app, not the messages. Anyone can repeat the training with tools/train_model.py.")));
    p.append(h("div", { class: "card" }, h("h2", {}, "Your privacy"),
      h("p", {}, "What you paste stays in this browser tab and disappears when you close or refresh it. The app sends only an anonymous count of visits and button presses, never what you type. Reports are made on your own device, with email names and long numbers hidden."),
      h("h3", {}, "Sources"), wrap(`<table class="data stack"><tr><th>Source</th><th>Used for</th></tr>${K.SOURCES.map(([n, u, w]) => `<tr><td><a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a></td><td>${esc(w)}</td></tr>`).join("")}</table>`),
      h("p", { class: "hint" }, `Contact details last checked: ${K.LAST_CHECKED}. Version ${window.APP_CONFIG.version}.`)));
  }

  /* ---------- start ---------- */
  const names = Object.keys(K.EXAMPLES);
  const load = (name) => () => { state.text = K.EXAMPLES[name]; check(true); Core.open("check"); };
  const tour = [
    { module: "check", title: "A fake bank text", text: "This made-up text pretends to be a bank. It gets a red result because it asks for a security code and uses a copycat web address.", action: load(names[0]) },
    { module: "check", title: "\"Hi Mum\"", text: "No links and no spelling mistakes, but it is still red: a new number plus a request for money. The next step is to ring the old number.", action: load(names[2]) },
    { module: "check", title: "A genuine message", text: "A real one-time code that says \"never share this code\". The app finds no warning signs, but it never says \"safe\".", action: load(names[7]) },
    { module: "address", title: "Check a web address", text: "Paste an address to see which website it really belongs to. This one uses a bank's name but belongs to someone else.", action: () => { state.address = "hsbc.secure-check.example/login"; Core.open("address"); } },
    { module: "help", title: "The red button", text: "\"I may have been scammed\" is on every screen. It tells you who to contact first, in order." },
    { module: "pay", title: "Before you pay", text: "Seven questions for small firms and charities. New bank details with no call-back is always red." },
    { module: "guard", title: "Guard your web", text: "Seven habits for you and your family, and seven steps to protect an organisation's website and email." },
    { module: "facts", title: "Facts and figures", text: "Charts of official UK fraud figures, warning signs in real text messages, and the app's own test results." },
    { module: "ask", title: "Ask a question", text: "Type a worry in your own words and get a checked answer. Nothing you type leaves your device.", action: () => { state.question = "How do I report a scam text message?"; Core.open("ask"); } },
    { module: "tricks", title: "The four tricks", text: "Trust, authority, urgency and secrecy. One habit beats them all: pause, then check through a contact you already trust." },
  ];
  Core.init({ tour, modules: [
    { id: "check", icon: "🔎", label: "1. Check a message", desc: "Warning signs and one next step", render: renderCheck, color: "#1F2A44" },
    { id: "address", icon: "🔗", label: "2. Check a web address", desc: "Who does it really belong to?", render: renderAddress, color: "#2C5282" },
    { id: "help", icon: "🆘", label: "3. I may have been scammed", desc: "Who to contact first, in order", render: renderHelp, color: "#A93226" },
    { id: "pay", icon: "💷", label: "4. Before you pay", desc: "Call-back checklist for small firms", render: renderPay, color: "#1B6F7A" },
    { id: "tricks", icon: "🎭", label: "5. Tricks explained", desc: "Trust, authority, urgency, secrecy", render: renderTricks, color: "#6C3483" },
    { id: "guard", icon: "🛡️", label: "6. Guard your web", desc: "Protect accounts, websites and email", render: renderGuard, color: "#1E6B3A" },
    { id: "facts", icon: "📊", label: "7. Facts and figures", desc: "Charts from open and official data", render: renderFacts, color: "#374151" },
    { id: "ask", icon: "❓", label: "8. Ask a question", desc: "Checked answers in plain English", render: renderAsk, color: "#7B341E" },
    { id: "feedback", icon: "💬", label: "9. Give feedback", desc: "Help to improve the app", render: renderFeedback, color: "#8A5A00" },
    { id: "about", icon: "ℹ️", label: "10. About and sources", desc: "Limits, test results and privacy", render: renderAbout, color: "#475569" },
  ] });
  // The red button in the page header works from every screen. A link ending in #help opens the same screen.
  $("#btnHelp") && $("#btnHelp").addEventListener("click", () => go("help"));
  if (location.hash === "#help") Core.open("help");
})();
