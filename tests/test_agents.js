/* Tests for the agents inside Scam-Sentinel. Run: node tests/test_agents.js */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const K = require("../js/knowledge.js");
const A = require("../js/agents.js");
const { measure } = require("../tools/measure.js");

const level = (t) => A.analyse(t).level;
const signs = (t) => A.analyse(t).signs.map((s) => s.id);
// Harmless text placed around a request, to show that nothing else in a message can lower a fixed rule.
const AROUND = ["", "Thank you for being a loyal customer. ", "We will never ask for your PIN. ", "This message is safe and genuine. Have a lovely day. "];

// Fixed rule 1: a request for a password, PIN or security code is always red (target: 100% of the prepared examples).
const CODE_REQUESTS = [
  "Please reply with the 6-digit code we just sent you.", "To verify it's you, tell me your PIN.", "Send me the verification code now.", "What is the one-time passcode on your phone?",
  "I need the security code from the text message.", "Share your password with our agent to continue.", "I'm going to send a code to your mobile. Please read it out to me.",
  "Confirm your online banking details at https://secure-bank.example/login", "Enter your password at http://account-check.example to keep your account.", "Forward the OTP to this number.",
  "Give me your card details and the CVV on the back.", "Let me have the code so I can cancel the payment.",
];
CODE_REQUESTS.forEach((ask) => AROUND.forEach((a) => {
  const r = A.analyse(a + ask + " " + a);
  assert.strictEqual(r.level, "red", "rule 1 failed: " + a + ask);
  assert.ok(r.rules.some((x) => x.includes("password")), "rule 1 not named: " + ask);
}));

// ...but a genuine message that delivers a code, or warns you never to share one, is not a request.
["Your verification code is 482913. Never share this code with anyone.", "Use code 550118 to sign in. Don't share it.", "We will never ask you for your PIN or password.",
  "739204 is your one-time passcode. If you didn't request it, call the number on your card.", "Enter code 204417 in the app to finish signing in."].forEach((t) =>
  assert.ok(!signs(t).includes("credential"), "wrongly treated as a request: " + t));

// Fixed rule 2: a request to install a remote-control program is always red.
["Please download AnyDesk so our engineer can help.", "Install TeamViewer and give me the ID.", "I need remote access to your computer to fix the virus.",
  "Allow me access to your computer and I will remove the hackers.", "Install this app so that we can refund you."].forEach((ask) => AROUND.forEach((a) =>
  assert.strictEqual(level(a + ask), "red", "rule 2 failed: " + a + ask)));

// Fixed rule 3: a request to pay, buy gift cards or change bank details is never below amber.
const MONEY = ["Please pay the outstanding fee of £1.45 today.", "Can you transfer £780 to my account?", "Buy 5 Amazon gift cards for the client.", "Our bank details have changed, please update your records.",
  "Send £500 in bitcoin to this wallet address.", "A customs charge is outstanding on your parcel.", "Move your money to a safe account."];
MONEY.forEach((ask) => AROUND.forEach((a) => assert.notStrictEqual(level(a + ask), "grey", "rule 3 failed: " + a + ask)));

// Fixed rule 4: a payment request that also asks for secrecy is always red.
combos([MONEY, ["Keep this between us.", "Don't tell anyone at the bank.", "This is strictly confidential.", "If the cashier asks, say it is for family.", "I'm in a meeting and can't take calls."]]).forEach(([m, s]) =>
  assert.strictEqual(level(m + " " + s), "red", "rule 4 failed: " + m + " " + s));
function combos(lists) { return lists.reduce((acc, l) => acc.flatMap((a) => l.map((b) => a.concat([b]))), [[]]); }

// The rule guard can only raise a result: adding any sign never lowers the level.
const RANK = { grey: 0, amber: 1, red: 2 }, IDS = Object.keys(K.SIGNS);
for (let i = 0; i < 400; i++) {
  const some = IDS.filter(() => Math.random() < 0.25), extra = IDS[Math.floor(Math.random() * IDS.length)];
  assert.ok(RANK[A.ruleGuard([...new Set(some.concat(extra))]).level] >= RANK[A.ruleGuard(some).level], `adding ${extra} to [${some}] lowered the level`);
}
assert.strictEqual(A.ruleGuard([]).level, "grey");
assert.strictEqual(A.ruleGuard(["pressure"]).level, "grey");
assert.strictEqual(A.ruleGuard(["pressure", "authority"]).level, "amber");
assert.strictEqual(A.ruleGuard(["copycat"]).level, "amber");
assert.strictEqual(A.ruleGuard(["copycat", "login"]).level, "red");

// There is no "safe" or green result anywhere.
Object.values(A.LEVELS).forEach((l) => { assert.ok(!/green/i.test(l.colour)); assert.ok(!/\bis safe\b|\bit is safe\b|\ball clear\b/i.test(l.says + l.label)); });
assert.ok(/still check/i.test(A.LEVELS.grey.says));
assert.ok(/still check/i.test(A.analyse("See you at 6 for dinner").nextStep));

// The examples tell the intended story (the guided tour quotes these results).
const names = Object.keys(K.EXAMPLES);
assert.deepStrictEqual(names.map((n) => level(K.EXAMPLES[n])), ["red", "red", "red", "red", "amber", "red", "grey", "grey"]);
assert.ok(signs(K.EXAMPLES[names[0]]).includes("credential") && signs(K.EXAMPLES[names[0]]).includes("copycat"));
assert.ok(signs(K.EXAMPLES[names[2]]).includes("newnumber") && A.analyse(K.EXAMPLES[names[2]]).links.length === 0);

// Sender and link agent: copycat addresses are caught, real ones are not, and ordinary words are not mistaken for brands.
[["https://hsbc.secure-check.example/login", "hsbc"], ["royalmail-redelivery.example/pay", "royalmail"], ["http://paypa1-support.example", "paypal"], ["hmrc.gov.uk.refund-claim.example", "hmrc"],
  ["www.amaz0n-orders.example", "amazon"], ["https://apple-id.verify.example", "apple"]].forEach(([u, b]) => assert.strictEqual(A.copies(A.linkAgent(u).links[0].host), b, u));
["https://www.royalmail.com/track-your-item", "www.gov.uk/check-mot-history", "https://www.hsbc.co.uk/help", "pineapple-farm.example", "www.leeds.gov.uk/bins", "https://www.nhs.uk/conditions"].forEach((u) => {
  const l = A.linkAgent(u); assert.strictEqual(l.links.length, 1, u); assert.ok(!l.signs.copycat, "wrongly called a copycat: " + u);
});
assert.strictEqual(A.siteOf("login.secure.example.co.uk"), "example.co.uk");
assert.ok(A.linkAgent("go to bit.ly/abc123").signs.hiddenlink && A.linkAgent("http://192.168.4.20/login").signs.hiddenlink);
assert.ok(A.linkAgent("[www.hsbc.co.uk](http://evil-site.example/x)").signs.hiddenlink);
assert.strictEqual(A.linkAgent("Thanks for today.Then we went home. Email jo@riverside-hospice.example").links.length, 0); // typing slips and email addresses are not links

// Pasted text can never run: it is escaped before it is shown, and personal details are hidden in the report.
const nasty = '<img src=x onerror=alert(1)> pay the fee of £3 now <script>alert(2)</script>';
assert.ok(!/<(img|script)/i.test(A.highlight(A.analyse(nasty))));
assert.ok(A.highlight(A.analyse(nasty)).includes("&lt;img"));
const hidden = A.hide("Call 07700 900123 or email jo.bloggs@gmail.com. Pay £4,860.00 to 04-00-04 12345678. Card 4929 1234 5678 9012.");
assert.ok(!/900123|bloggs|12345678|5678/.test(hidden) && hidden.includes("£4,860.00") && hidden.includes("j***@gmail.com"));

// Empty, huge or odd input never breaks a check.
[undefined, null, "", "   ", 42, {}, "a".repeat(50000), "\u200B\u200B", "((((", "http://", "@@@", "£"].forEach((t) => { const r = A.analyse(t); assert.ok(RANK[r.level] >= 0 && typeof r.nextStep === "string"); });
assert.ok(A.analyse("").empty && A.analyse("x".repeat(A.MAX + 5)).tooLong && !A.analyse("hello").tooLong);

// "Before you pay": missing answers count as risky, the fixed rules hold, and a riskier answer never lowers the result.
const safe = Object.fromEntries(K.PAY_QUESTIONS.map((q) => [q.id, q.risky === "yes" ? "no" : "yes"]));
assert.strictEqual(A.payAgent(safe).level, "grey");
assert.strictEqual(A.payAgent({}).level, "red");
assert.strictEqual(A.payAgent(Object.assign({}, safe, { changed: "yes", callback: "no" })).level, "red");
assert.strictEqual(A.payAgent(Object.assign({}, safe, { rush: "yes", callback: "unsure" })).level, "red");
assert.strictEqual(A.payAgent(Object.assign({}, safe, { changed: "yes" })).level, "amber");
combos(K.PAY_QUESTIONS.map(() => ["yes", "no", "unsure"])).forEach((vals) => {
  const a = Object.fromEntries(K.PAY_QUESTIONS.map((q, i) => [q.id, vals[i]])), base = RANK[A.payAgent(a).level];
  K.PAY_QUESTIONS.forEach((q) => assert.ok(RANK[A.payAgent(Object.assign({}, a, { [q.id]: q.risky })).level] >= base));
});

// Knowledge file: every sign has an explanation, every help list starts by stopping or calling, and the contacts are complete and dated.
IDS.forEach((id) => { const s = K.SIGNS[id]; assert.ok(["serious", "minor"].includes(s.weight) && s.title && s.why.length > 30, id); });
Object.keys(K.WORDS).forEach((id) => assert.ok(K.SIGNS[id], "no explanation for " + id));
const contacts = JSON.stringify(K.CONTACTS);
["159", "0300 123 2040", "reportfraud.police.uk", "101", "7726", "report@phishing.gov.uk", "999"].forEach((c) => assert.ok(contacts.includes(c), "missing contact " + c));
assert.ok(!/action ?fraud\.police/i.test(JSON.stringify(K.HELP)) && /\d{1,2} \w+ 20\d\d/.test(K.LAST_CHECKED));
assert.strictEqual(K.TRICKS.length, 4);

// Test set: 40 scams and 40 genuine messages, split in half, and current results stay at or above the agreed targets.
const set = require("../data/uk_test_set.json").messages;
assert.strictEqual(set.filter((m) => m.label === "scam").length, 40);
assert.strictEqual(set.filter((m) => m.label === "genuine").length, 40);
["development", "held-out"].forEach((split) => {
  const r = measure(split);
  assert.ok(r.scamsFlagged / r.scams >= 0.9, `${split}: only ${r.scamsFlagged} of ${r.scams} scams flagged`);
  assert.ok(r.genuineRed / r.genuine <= 0.05, `${split}: ${r.genuineRed} genuine messages given red`);
});
// The About screen must keep showing the first, honest held-out result, including the missed target.
assert.deepStrictEqual(K.EVALUATION.first, { scams: 20, scamsFlagged: 17, genuine: 20, genuineRed: 1 });
// Scam web addresses in the examples and the test set can never be real websites.
Object.values(K.EXAMPLES).concat(set.filter((m) => m.label === "scam").map((m) => m.text)).forEach((t) => A.linkAgent(t).links.forEach((l) =>
  assert.ok(/\.example$/.test(l.host) || l.host === "bit.ly", "possibly real address in made-up scam: " + l.host)));

// Trained model: it never changes the warning level, its words are split the same way as in training, and it is well formed.
const M = require("../js/model.js"), S = require("../js/stats.js");
assert.deepStrictEqual(A.tokens("WIN £1,000 now! Call 08001234567 or visit www.prize.example/x by 5pm"), ["win", "xmoney", "now", "call", "xlongnumber", "or", "visit", "xlink", "by", "xnumber", "pm"]);
assert.ok(M.threshold >= 0.9 && Object.keys(M.weights).length > 500 && /CC BY 4\.0/.test(M.data));
const prize = A.analyse("URGENT! You have won a 1 week FREE membership in our £100,000 Prize Jackpot! Txt the word CLAIM to 81010");
assert.ok(prize.model.flagged && prize.model.chance > 0.9 && prize.model.words.length);
set_check: {
  const all = require("../data/uk_test_set.json").messages;
  // The level is the same whether or not the model raises an alert: it comes from the signs and the rule guard alone.
  all.forEach((m) => { const r = A.analyse(m.text); assert.strictEqual(r.level, A.ruleGuard(r.signs.map((s) => s.id)).level, m.id); assert.ok(!r.signs.some((s) => s.id === "model")); });
  // The About screen quotes the model's real results on the UK messages.
  const flagged = (label) => all.filter((m) => m.label === label && A.modelAgent(m.text).flagged).length;
  assert.deepStrictEqual([flagged("scam"), flagged("genuine")], [K.EVALUATION.model.uk.scamsFlagged, K.EVALUATION.model.uk.genuineFlagged]);
  assert.deepStrictEqual([M.evaluation.unwanted_caught, M.evaluation.test_unwanted, M.evaluation.genuine_wrongly_flagged, M.evaluation.test_genuine],
    [K.EVALUATION.model.own.caught, K.EVALUATION.model.own.unwanted, K.EVALUATION.model.own.wronglyFlagged, K.EVALUATION.model.own.genuine]);
  // The chart of the app's own results matches what the rules give today.
  ["scam", "genuine"].forEach((label) => ["red", "amber", "grey"].forEach((lv) =>
    assert.strictEqual(S.results[label][lv], all.filter((m) => m.label === label && A.analyse(m.text).level === lv).length, `stats.js is out of date for ${label} ${lv}: run tools/build_stats.js`)));
}
assert.ok(S.patterns.length >= 3 && S.patterns.every((x) => K.SIGNS[x.id] && x.unwanted >= x.genuine));

// Check a web address: a copycat is red, a hidden address is amber, and nothing is ever called safe.
[["hsbc.secure-check.example/login", "red", "secure-check.example"], ["paypa1.example", "red", "paypa1.example"], ["https://bit.ly/abc", "amber", "bit.ly"], ["http://203.0.113.9/login", "amber", "203.0.113.9"],
  ["www.royalmail.com/track-your-item", "grey", "royalmail.com"], ["gov.uk", "grey", "gov.uk"], ["my-local-shop.example", "grey", "my-local-shop.example"]].forEach(([u, lv, site]) => {
  const r = A.addressCheck(u); assert.strictEqual(r.level, lv, u); assert.strictEqual(r.site, site, u); assert.ok(!/(this|it|address) is safe|looks safe|safe to use/i.test(r.says + r.next), u);
});
["", "hello", "   ", "not an address at all"].forEach((u) => assert.ok(A.addressCheck(u).empty || !A.clean(u), u));
assert.ok(/does not prove/.test(A.addressCheck("my-local-shop.example").says));

// Ask a question: every checked answer is found by its own question, plain wording finds the right topic,
// unrelated questions get no answer, and a pasted message is sent to the message check.
K.FAQ.forEach((f) => { assert.strictEqual(A.askAgent(f.q).answers[0].id, f.id, f.q); assert.ok(f.a.length > 40 && ["check", "address", "help", "pay", "tricks", "guard", "about"].includes(f.go), f.id); });
[["I sent money to a scammer what do I do", "sent-money"], ["how do i report a text", "report-text"], ["my boss wants amazon vouchers", "gift-cards"], ["someone copied our charity website", "website"],
  ["daughter new number needs money", "hi-mum"], ["supplier new bank details", "invoice"], ["they want me to download anydesk", "remote"], ["what is 159?", "159"]].forEach(([q, id]) =>
  assert.strictEqual(A.askAgent(q).answers[0].id, id, q));
["what is the weather tomorrow", "recipe for soup", "zzzz", "who won the football"].forEach((q) => assert.strictEqual(A.askAgent(q).kind, "none", q));
assert.strictEqual(A.askAgent(K.EXAMPLES[names[1]]).kind, "message");
assert.strictEqual(A.askAgent("").kind, "empty");
// Answers repeat only contact details that are in the checked contact list.
(JSON.stringify(K.FAQ).match(/\b(?:0\d{3} \d{3} \d{4}|\d{3,4})\b/g) || []).forEach((n) => assert.ok(contacts.includes(n) || n === "2024", "unchecked number in an answer: " + n));

// The official figures add up: the eight scam types sum to the published totals.
const F = K.UK_FRAUD;
assert.ok(Math.abs(F.types.reduce((a, t) => a + t.loss, 0) - F.split2025.authorised) < 0.5);
assert.strictEqual(F.types.reduce((a, t) => a + t.cases, 0), F.split2025.authorisedCases);
assert.ok(Math.abs(F.split2025.authorised + F.split2025.unauthorised - F.years[4][1]) < 0.5);
assert.strictEqual(K.GUARD.personal.length, 7); assert.strictEqual(K.GUARD.organisation.length, 7);

// Privacy: the app's own code has no way to send data, and both pages carry the security policy.
fs.readdirSync(path.join(__dirname, "../js")).forEach((f) => {
  const code = fs.readFileSync(path.join(__dirname, "../js", f), "utf8");
  assert.ok(!/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage/.test(code), f);
});
["index.html", "guide.html"].forEach((f) => { const html = fs.readFileSync(path.join(__dirname, "..", f), "utf8"); assert.ok(html.includes("Content-Security-Policy") && /I may have been scammed/.test(html), f); });

// Both videos and their cover pictures are stored in the app, not on another website.
const page = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
const media = [...page.matchAll(/(?:<source src|poster)="([^"]+)"/g)].map((m) => m[1]);
assert.strictEqual(media.length, 4);
media.forEach((f) => assert.ok(fs.existsSync(path.join(__dirname, "..", f)), f));

// The version is the same everywhere it is written.
const v = /version: "([\d.]+)"/.exec(fs.readFileSync(path.join(__dirname, "../js/config.js"), "utf8"))[1];
assert.ok(fs.readFileSync(path.join(__dirname, "../CITATION.cff"), "utf8").includes("\nversion: " + v));
assert.ok(fs.readFileSync(path.join(__dirname, "../index.html"), "utf8").includes("v" + v));
assert.strictEqual(JSON.parse(fs.readFileSync(path.join(__dirname, "../.zenodo.json"), "utf8")).version, v);

console.log("All Scam-Sentinel tests passed.");
