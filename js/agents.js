/* agents.js - the agents inside Scam-Sentinel. No screens here, so every function can be tested by itself.
 *
 *   wordsAgent    finds pressure, authority, rewards, threats and other wording tricks
 *   linkAgent     looks at web addresses and sender addresses. It only reads them as text; it never opens a link
 *   requestAgent  works out what is being asked for: a code, remote control, money, gift cards, secrecy
 *   ruleGuard     sets the warning level, then applies four fixed rules that can raise it but never lower it
 *   coachAgent    explains the reasons in kind words and gives one next step
 *   coordinator   (analyse) runs them in order and returns one result
 *   payAgent      the "Before you pay" checklist
 *
 * Levels: red (strong warning signs), amber (check first), grey (no known warning signs).
 * There is no green level and no "safe" result, because no check of the words alone can prove a message is genuine.
 *
 *   modelAgent    a small trained model that compares the wording with real unwanted texts (see tools/train_model.py)
 *
 * Two kinds of AI sit side by side: hand-written patterns with fixed rules, and a small trained model.
 * The warning level comes from the patterns and rules alone. The model is shown as a second opinion and never changes
 * the level, because in testing it could not tell modern UK scams from genuine formal messages (see the About screen).
 */
(function (global) {
  "use strict";
  const K = global.SSKnowledge || require("./knowledge.js");
  const M = global.SSModel || require("./model.js");
  const MAX = 6000; // longest message that is checked, in characters
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const LEVELS = {
    red: { level: "red", label: "Strong warning signs", colour: "red", says: "Do not reply, click or pay. Contact the organisation or person using a number you already have." },
    amber: { level: "amber", label: "Check first", colour: "amber", says: "Pause, and check through a contact you already trust." },
    grey: { level: "grey", label: "No known warning signs", colour: "grey", says: "No known warning signs. Still check before you pay or share anything." },
  };
  const RANK = { grey: 0, amber: 1, red: 2 };

  /** Tidy the pasted text. Whatever is pasted is treated as plain text only. */
  function clean(raw) {
    return String(raw == null ? "" : raw).replace(/\r/g, "").replace(/[\u200B-\u200D\uFEFF]/g, "").slice(0, MAX).trim();
  }

  /** Every match of every pattern, as {start, end, text}. */
  function findAll(patterns, text) {
    const out = [];
    [].concat(patterns).forEach((p) => {
      const re = new RegExp(p.source, p.flags.includes("g") ? p.flags : p.flags + "g");
      let m;
      while ((m = re.exec(text))) { if (!m[0]) { re.lastIndex++; continue; } out.push({ start: m.index, end: m.index + m[0].length, text: m[0] }); }
    });
    return out;
  }

  /** Split into sentences, keeping where each one starts. Full stops inside web addresses do not end a sentence. */
  function sentences(text) {
    const out = [], re = /[.!?]+(?=\s|$)|\n+/g;
    let from = 0, m;
    while ((m = re.exec(text))) { out.push({ start: from, text: text.slice(from, m.index + m[0].length) }); from = m.index + m[0].length; }
    if (from < text.length) out.push({ start: from, text: text.slice(from) });
    return out.filter((s) => s.text.trim());
  }

  /* ---------- words agent ---------- */
  function wordsAgent(raw) {
    const text = clean(raw), found = {};
    Object.keys(K.WORDS).forEach((id) => { const hits = findAll(K.WORDS[id], text); if (hits.length) found[id] = hits; });
    return found;
  }

  /* ---------- trained model ---------- */
  /** Must match tokens() in tools/train_model.py exactly, or the weights would be applied to the wrong words. */
  function tokens(raw) {
    const t = String(raw).toLowerCase().replace(/(https?:\/\/|www\.)\S+/g, " xlink ").replace(/£\s?\d[\d,.]*/g, " xmoney ")
      .replace(/\d{5,}/g, " xlongnumber ").replace(/\d+/g, " xnumber ");
    return t.match(/[a-z]{2,}/g) || [];
  }
  const MARKERS = { xlink: "a web link", xmoney: "an amount of money", xlongnumber: "a long number", xnumber: "a number" };

  /** How similar is the wording to the unwanted texts the model learned from? Returns a chance from 0 to 1 and the words that mattered most. */
  function modelAgent(raw) {
    const seen = [...new Set(tokens(clean(raw)))];
    let sum = M.bias;
    const used = [];
    seen.forEach((w) => { if (Object.prototype.hasOwnProperty.call(M.weights, w)) { sum += M.weights[w]; used.push([w, M.weights[w]]); } });
    const chance = 1 / (1 + Math.exp(-sum));
    const words = used.filter((x) => x[1] > 0.3).sort((a, b) => b[1] - a[1]).slice(0, 5).map((x) => MARKERS[x[0]] || `"${x[0]}"`);
    // Very short messages give the model too little to go on.
    return { chance, flagged: seen.length >= 5 && chance >= M.threshold, words };
  }

  /* ---------- sender and link agent ---------- */
  const COMMON_ENDINGS = ["com", "uk", "org", "net", "io", "me", "ly", "co", "app", "gov", "eu", "example", "test", "invalid", "biz", "tv", "cc", "ru", "cn"].concat(K.ODD_ENDINGS);
  const OFFICIAL = [].concat(...Object.values(K.BRANDS));
  const OFFICIAL_ENDINGS = ["gov.uk", "nhs.uk", "police.uk", "ac.uk"];

  /** The website name people would recognise: "login.example.co.uk" gives "example.co.uk". */
  function siteOf(host) {
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return host; // a number-only address has no shorter name
    const parts = host.split(".");
    const two = parts.slice(-2).join(".");
    return K.TWO_PART.includes(two) ? parts.slice(-3).join(".") : two;
  }
  const isOfficial = (host) => { const s = siteOf(host); return OFFICIAL.includes(s) || OFFICIAL_ENDINGS.some((e) => host === e || host.endsWith("." + e)); };
  const unLeet = (s) => s.replace(/0/g, "o").replace(/[1!|]/g, "l").replace(/3/g, "e").replace(/5/g, "s").replace(/4/g, "a").replace(/vv/g, "w");

  /** Does this address borrow a well-known name without being that organisation's real site? Returns the name or "". */
  function copies(host) {
    if (isOfficial(host)) return "";
    const tokens = host.split(/[.-]/), flat = host.replace(/[.-]/g, "");
    const plainTokens = tokens.map(unLeet), plainFlat = unLeet(flat);
    for (const brand of Object.keys(K.BRANDS)) {
      // Short names must be a whole word of the address, so that "pineapple" does not count as "apple".
      const hit = brand.length >= 6 ? flat.includes(brand) || plainFlat.includes(brand) : tokens.includes(brand) || plainTokens.includes(brand);
      if (hit) return brand === "govuk" ? "gov.uk" : brand;
    }
    return "";
  }

  function parseHost(shown) {
    let s = shown.replace(/^[a-z]+:\/\//i, "");
    const authority = s.split(/[/?#]/)[0];
    const at = authority.includes("@");
    const host = authority.split("@").pop().replace(/:\d+$/, "").replace(/\.+$/, "").toLowerCase();
    return { host, at };
  }

  function linkAgent(raw) {
    const text = clean(raw), links = [], signs = {};
    const add = (id, hit) => (signs[id] = signs[id] || []).push(hit);

    // Email addresses first, so that their second half is not mistaken for a link.
    const emails = [];
    const emailRe = /[a-z0-9._%+-]+@((?:[a-z0-9-]+\.)+[a-z]{2,})/gi;
    let m;
    while ((m = emailRe.exec(text))) emails.push({ start: m.index, end: m.index + m[0].length, text: m[0], host: m[1].toLowerCase() });
    const inEmail = (i) => emails.some((e) => i >= e.start && i < e.end);

    const linkRe = /(?:https?:\/\/|www\.)[^\s<>"')\]]+|(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s<>"')\]]*)?/gi;
    while ((m = linkRe.exec(text))) {
      if (inEmail(m.index)) continue;
      const shown = m[0].replace(/[.,;:!?]+$/, "");
      const explicit = /^(https?:\/\/|www\.)/i.test(shown) || shown.includes("/");
      const { host, at } = parseHost(shown);
      const ending = host.split(".").pop();
      if (!host.includes(".") || (!explicit && !COMMON_ENDINGS.includes(ending))) continue; // "end.Then" is a typing slip, not a link
      if (!explicit && text[m.index + shown.length] === ":") continue; // "GOV.UK: ..." at the start of a text is a name, not a link
      const hit = { start: m.index, end: m.index + shown.length, text: shown };
      const notes = [], official = isOfficial(host), brand = copies(host);
      if (brand) { notes.push(`uses the name "${brand}" but is not its real website`); add("copycat", hit); }
      if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) { notes.push("is a number, not a name"); add("hiddenlink", hit); }
      else if (K.SHORTENERS.includes(host)) { notes.push("is a shortened link, which hides the real website"); add("hiddenlink", hit); }
      if (at) { notes.push("has an @ sign, which can hide the real website"); add("hiddenlink", hit); }
      if (host.includes("xn--")) { notes.push("uses look-alike letters"); add("hiddenlink", hit); }
      if (!official && !brand && (K.ODD_ENDINGS.includes(ending) || (host.match(/-/g) || []).length >= 3 || host.length > 45)) { notes.push("has an unusual ending or shape"); add("oddaddress", hit); }
      links.push({ shown, host, site: siteOf(host), official, notes });
    }

    // Links written as [words](address) or <a href="address">words</a>: do the words show a different website?
    const pairs = [];
    const md = /\[([^\]]+)\]\(([^)\s]+)\)/g, html = /<a\b[^>]*href=["']?([^"'\s>]+)[^>]*>([^<]+)<\/a>/gi;
    while ((m = md.exec(text))) pairs.push({ words: m[1], address: m[2], start: m.index, end: m.index + m[0].length });
    while ((m = html.exec(text))) pairs.push({ words: m[2], address: m[1], start: m.index, end: m.index + m[0].length });
    pairs.forEach((p) => {
      const shownSite = /(?:[a-z0-9-]+\.)+[a-z]{2,}/i.exec(p.words);
      if (shownSite && siteOf(shownSite[0].toLowerCase()) !== siteOf(parseHost(p.address).host)) add("hiddenlink", { start: p.start, end: p.end, text: text.slice(p.start, p.end) });
    });

    // Sender: a free email account, or a copycat address, used in the name of an organisation.
    const claimsOrg = findAll(K.WORDS.authority, text).length > 0;
    emails.forEach((e) => {
      const hit = { start: e.start, end: e.end, text: e.text };
      if (copies(e.host)) add("copycat", hit);
      else if (K.FREE_MAIL.includes(e.host) && claimsOrg && /^(from|reply-to|sender)\s*:/im.test(text.slice(text.lastIndexOf("\n", e.start) + 1, e.start + 1) || "")) add("sender", hit);
    });
    const from = /^from\s*:.*?@((?:[a-z0-9-]+\.)+[a-z]{2,})/im.exec(text), reply = /^reply-to\s*:.*?@((?:[a-z0-9-]+\.)+[a-z]{2,})/im.exec(text);
    if (from && reply && siteOf(from[1].toLowerCase()) !== siteOf(reply[1].toLowerCase())) add("sender", { start: reply.index, end: reply.index + reply[0].length, text: reply[0] });

    return { links, emails, signs };
  }

  /* ---------- request agent ---------- */
  // "Hand it over" verbs make any mention of a code a request. "Type it in" verbs only count when the message
  // also has a link, or does not itself deliver a code (a genuine "Your code is 123456, enter it in the app").
  const HAND_OVER = /\b(send|share|tell|give|provide|read (it |them |that )?out|reply with|text (me|us|it|back)|forward|pass (it|them|that) on|let (me|us) (have|know)|what('s| is) (the|your)|need(s)? (the|your|that)|supply|quote|email (me|us))\b/i;
  const DELIVERS_CODE = /\b(code|passcode|otp|password)\b[^.!?\n]{0,25}\b\d{4,8}\b|\b\d{4,8}\b[^.!?\n]{0,30}\b(is your|code)\b/i;

  function requestAgent(raw, hasLink) {
    const text = clean(raw), found = {};
    const add = (id, hits) => { if (hits.length) found[id] = (found[id] || []).concat(hits); };
    const R = K.REQUESTS, delivers = DELIVERS_CODE.test(text);

    const all = sentences(text);
    // "Never share this code" is advice, not a request. The advice only covers a code named just after it, so a scammer
    // cannot switch the rule off by adding "we will never ask for your PIN" somewhere else in the message.
    const advised = (sentence, at) => findAll(R.negation, sentence).some((n) => at >= n.start && at <= n.end + 40);
    all.forEach((s, i) => {
      const nouns = findAll(R.credentialNoun, s.text).filter((n) => !advised(s.text, n.start));
      if (!nouns.length) return;
      // The request is often in the next sentence: "I will send a code. Please read it out to me."
      const next = all[i + 1] && !R.negation.test(all[i + 1].text) ? all[i + 1].text : "";
      const asked = HAND_OVER.test(s.text) || /\b(read|send|tell|give|text|forward|pass) (it|them|that)\b/i.test(next) || (R.askVerb.test(s.text) && (hasLink || !delivers));
      if (asked) add("credential", nouns.map((n) => ({ start: s.start + n.start, end: s.start + n.end, text: n.text })));
    });
    add("remote", findAll(R.remote, text));
    add("payment", findAll(R.payment, text).concat(findAll(R.bankchange, text)));
    add("giftcard", findAll(R.giftcard, text));
    add("safeaccount", findAll(R.safeaccount, text));
    // "I'm in a meeting" or "it's a surprise" is ordinary talk by itself. It only counts as secrecy beside a request for money.
    const weak = /surprise|meeting|talk|calls?|speak|answer|reached|ring|phone/i;
    add("secrecy", findAll(R.secrecy, text).filter((h) => !weak.test(h.text) || found.payment || found.giftcard));
    if (hasLink) add("login", findAll(R.login[0], text));
    return found;
  }

  /* ---------- rule guard ---------- */
  const FIXED = {
    credential: "Fixed rule: a request for a password, PIN or security code is always red.",
    remote: "Fixed rule: a request to install a remote-control program is always red.",
    money: "Fixed rule: a request to pay, buy gift cards or change bank details is never below amber.",
    secret: "Fixed rule: a payment request that also asks for secrecy is always red.",
  };

  /** ids: the list of warning-sign ids that were found. Returns the level and any fixed rules that changed or confirmed it. */
  function ruleGuard(ids) {
    const has = (id) => ids.includes(id);
    const serious = ids.filter((id) => K.SIGNS[id].weight === "serious").length, minor = ids.length - serious;
    let level = serious >= 2 ? "red" : serious === 1 || minor >= 2 ? "amber" : "grey";
    const rules = [], raise = (to, why) => { rules.push(why); if (RANK[to] > RANK[level]) level = to; };
    const money = has("payment") || has("giftcard") || has("safeaccount");
    if (has("credential")) raise("red", FIXED.credential);
    if (has("remote")) raise("red", FIXED.remote);
    if (money) raise("amber", FIXED.money);
    if (money && has("secrecy")) raise("red", FIXED.secret);
    return { level, rules, serious, minor };
  }

  /* ---------- coach agent ---------- */
  const NEXT = [
    ["credential", "Do not send, type or read out the code or password. If you think the message might be real, contact the organisation yourself using its app or the number on your card."],
    ["remote", "Do not install anything. End the call or close the message. If someone already has access, press the red \"I may have been scammed\" button."],
    ["safeaccount", "Do not move any money. Hang up, wait a few minutes, then call your bank on the number on your card or on 159."],
    ["giftcard", "Do not buy gift cards or cryptocurrency for anyone who asks in a message. Speak to the person face to face or on a number you already have."],
    ["newnumber", "Ring the person on their old number, or ask a question only they could answer, before you send any money."],
    ["payment", "Do not pay yet. Phone the person or organisation on a number you already had before this message, and ask if the request is real."],
    ["copycat", "Do not use the link. Type the organisation's address yourself, or use its app."],
    ["login", "Do not use the link. Type the organisation's address yourself, or use its app."],
    ["threat", "Do not reply. Genuine bodies write formally and give you time. Check through their official website or a number you already have."],
  ];

  function coachAgent(ids, level, channel) {
    const first = NEXT.find(([id]) => ids.includes(id));
    const nextStep = first ? first[1] : level === "amber" ? "Pause. Check through a contact you already trust before you reply, click or pay." : "Still check before you pay or share anything. If something feels wrong, ask someone you trust.";
    const c = K.CONTACTS[channel === "email" ? "email" : "text"];
    return { nextStep, report: level === "grey" ? "" : `To report it: ${c.who.toLowerCase().replace("a suspicious", "if this was a")}, ${c.how.charAt(0).toLowerCase() + c.how.slice(1)}` };
  }

  /* ---------- coordinator ---------- */
  function analyse(raw) {
    const full = String(raw == null ? "" : raw), text = clean(full);
    const channel = /^(from|subject|to|reply-to)\s*:/im.test(text) || text.length > 700 ? "email" : "text";
    if (!text) return Object.assign({ text, empty: true, tooLong: false, channel, signs: [], links: [], rules: [], serious: 0, minor: 0, nextStep: "Paste a message to check it.", report: "", trace: [] }, LEVELS.grey);

    const link = linkAgent(text), words = wordsAgent(text), request = requestAgent(text, link.links.some((l) => !l.official));
    const hits = Object.assign({}, words, link.signs, request);
    const model = modelAgent(text); // shown as a second opinion only; it never changes the level (see below)
    // Order: serious signs first, then in the order of the knowledge file.
    const ids = Object.keys(K.SIGNS).filter((id) => hits[id]);
    const guard = ruleGuard(ids), coach = coachAgent(ids, guard.level, channel);
    const signs = ids.map((id) => Object.assign({ id, quotes: [...new Set(hits[id].map((h) => h.text.trim()))].slice(0, 3), hits: hits[id] }, K.SIGNS[id]));
    const trace = [
      ["Perceive", `Read the message: ${text.length} characters, ${link.links.length} ${link.links.length === 1 ? "link" : "links"}. Treated as plain text; no link was opened.`],
      ["Act", `Words agent: ${Object.keys(words).length ? "found " + Object.keys(words).join(", ") : "nothing found"}.`],
      ["Act", `Sender and link agent: ${Object.keys(link.signs).length ? "found " + Object.keys(link.signs).join(", ") : "nothing found"}.`],
      ["Act", `Request agent: ${Object.keys(request).length ? "the message asks for " + Object.keys(request).join(", ") : "no request for money, codes or access found"}.`],
      ["Act", `Trained model: ${Math.round(model.chance * 100)}% similar to known unwanted texts${model.flagged ? ", which is above its alert level" : ""}.`],
      ["Check", `Rule guard: ${guard.serious} serious and ${guard.minor} minor signs. ${guard.rules.length ? guard.rules.length + " fixed rule(s) applied." : "No fixed rule applied."}`],
      ["Explain", `Coach: ${LEVELS[guard.level].label.toLowerCase()}.`],
    ];
    return Object.assign({ text, empty: false, tooLong: full.replace(/\r/g, "").trim().length > MAX, channel, signs, links: link.links, rules: guard.rules, serious: guard.serious, minor: guard.minor, model, trace }, coach, LEVELS[guard.level]);
  }

  /** The message as safe HTML, with the words that mattered marked. Text is escaped piece by piece, so nothing pasted can run. */
  function highlight(result) {
    const marks = [];
    result.signs.forEach((s) => s.hits.forEach((h) => marks.push({ start: h.start, end: h.end, weight: s.weight })));
    marks.sort((a, b) => a.start - b.start || b.end - a.end);
    let html = "", at = 0;
    marks.forEach((m) => {
      if (m.start < at) return; // overlapping marks: keep the first
      html += esc(result.text.slice(at, m.start)) + `<mark class="${m.weight}">` + esc(result.text.slice(m.start, m.end)) + "</mark>";
      at = m.end;
    });
    return html + esc(result.text.slice(at));
  }

  /** Hide personal details before a message goes into a report: email names, and long numbers such as phone, card and account numbers. */
  function hide(raw) {
    return String(raw == null ? "" : raw)
      .replace(/([a-z0-9])[a-z0-9._%+-]*@((?:[a-z0-9-]+\.)+[a-z]{2,})/gi, "$1***@$2")
      .replace(/(£\s?)?\+?\d(?:[\s-]?\d){5,}/g, (m, pound) => (pound ? m : "[number hidden]"));
  }

  /* ---------- "Before you pay" ---------- */
  /** answers: { questionId: "yes" | "no" | "unsure" }. A missing answer or "unsure" counts as the risky answer. */
  function payAgent(answers) {
    const a = answers || {};
    const risky = {};
    K.PAY_QUESTIONS.forEach((q) => { const v = Object.prototype.hasOwnProperty.call(a, q.id) ? a[q.id] : "unsure"; risky[q.id] = v !== "yes" && v !== "no" ? true : v === q.risky; });
    const flags = K.PAY_QUESTIONS.filter((q) => risky[q.id]);
    const early = ["changed", "channel", "rush", "unusual"].filter((id) => risky[id]).length;
    let level = early > 0 || risky.name ? "amber" : "grey";
    const rules = [];
    // Fixed rules: these can raise the result but never lower it.
    if (risky.changed && risky.callback) { level = "red"; rules.push("Fixed rule: new or changed bank details must be confirmed by a call-back before any payment."); }
    if (risky.rush && risky.callback) { level = "red"; rules.push("Fixed rule: pressure or secrecy with no call-back is always red."); }
    const steps = [
      { done: !risky.callback, text: "Find the payee's phone number from an old invoice, your own records or their official website. Do not use a number from the message." },
      { done: !risky.callback, text: "Call them and ask them to confirm the request, the sort code and the account number." },
      { done: !risky.name, text: "When you set up the payment, check that your bank confirms the account name matches (banks call this Confirmation of Payee)." },
      { done: !risky.second, text: "Ask a second person to approve the payment. They should see the invoice and the note of your call." },
      { done: false, text: "Write down who you spoke to, the number you called and the time. Keep it with the invoice." },
    ];
    const says = { red: "Stop. Do not pay until you have called back on a number you already trust.", amber: "Check first. Complete the steps below before you pay.", grey: "No known warning signs. Still complete any steps not yet done." }[level];
    return Object.assign({ flags, rules, steps }, LEVELS[level], { says });
  }

  /* ---------- "Check a web address" ---------- */
  /** Looks at one web address as text. It never opens the address. A copycat name is red here, because nothing else is needed to judge it. */
  function addressCheck(raw) {
    let text = clean(raw).split(/\s+/)[0] || "";
    if (text && !/^(https?:\/\/|www\.)/i.test(text) && !text.includes("/")) text = text + "/"; // lets "example.co.uk" be read as an address
    const found = linkAgent(text);
    const link = found.links[0];
    if (!link) return Object.assign({}, LEVELS.grey, { empty: true, says: "That does not look like a web address. Paste the whole address, for example www.example.co.uk", notes: [], next: "" });
    const copy = !!found.signs.copycat, odd = !!(found.signs.hiddenlink || found.signs.oddaddress), plain = /^http:\/\//i.test(text);
    const level = copy ? "red" : odd ? "amber" : "grey";
    const notes = link.notes.map((n) => "This address " + n + ".");
    if (plain) notes.push("It starts with http, not https, so anything you type there is not protected on its way.");
    if (link.official) notes.push("This is the real address of a well-known organisation.");
    const says = copy ? "This looks like a copycat address. Do not use it." : odd ? "This address hides or disguises where it goes. Do not use it unless you can confirm it another way."
      : link.official ? "This is a real, well-known address. Still, type it yourself and do not follow a link to it." : "No known warning signs in this address. That does not prove the website is safe.";
    const next = level === "grey" ? "If a message sent you this address, check the whole message too. To sign in or pay, type the organisation's address yourself."
      : "Go to the organisation's website by typing its address yourself, or use its app. If the address came in a message, forward a text to 7726 or an email to report@phishing.gov.uk.";
    return Object.assign({ empty: false, shown: link.shown, host: link.host, site: link.site, official: link.official, notes, next }, LEVELS[level], { says });
  }

  /* ---------- "Ask a question" ---------- */
  // A small piece of language processing: the question is split into words, common words are dropped, word endings are
  // trimmed, and the closest checked answer is found. Rare words count for more than common ones. No outside AI is used.
  const STOP = new Set("a an the i me my we our you your he she it they them is am are was were be been do does did have has had to of in on at for from by with and or but if so as that this these those what how can could should would will just not no yes please about into out up there here get got who where when why which tell know want need".split(" "));
  const stem = (w) => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, "") : w);
  const words = (text) => (String(text).toLowerCase().match(/[a-z0-9]+/g) || []).filter((w) => !STOP.has(w)).map(stem);
  let index = null;
  function buildIndex() {
    const docs = K.FAQ.map((f) => ({ f, title: new Set(words(f.q)), all: new Set(words(f.q + " " + f.words)) }));
    const seen = {};
    docs.forEach((d) => d.all.forEach((w) => (seen[w] = (seen[w] || 0) + 1)));
    const weight = (w) => Math.log(1 + docs.length / (seen[w] || docs.length)); // rare words weigh more
    return { docs, weight };
  }

  function askAgent(raw) {
    const text = clean(raw).slice(0, 600);
    if (!text) return { kind: "empty", answers: [] };
    // A pasted message is not a question: send it to the message check instead.
    const looksPasted = !text.includes("?") && (text.length > 160 || /https?:\/\/|www\./i.test(text) || /^(from|subject)\s*:/im.test(text));
    if (looksPasted) return { kind: "message", answers: [] };
    index = index || buildIndex();
    const q = [...new Set(words(text))];
    const scored = index.docs.map((d) => {
      let score = 0, matched = 0;
      q.forEach((w) => { if (d.all.has(w)) { matched++; score += index.weight(w) * (d.title.has(w) ? 1.5 : 1); } });
      return { f: d.f, matched, score: score / Math.sqrt(q.length || 1) };
    }).sort((a, b) => b.score - a.score);
    // One shared word is not enough to answer a longer question: better to say "no checked answer" than to guess.
    const best = scored[0];
    if (!best || best.score < 0.9 || (best.matched < 2 && q.length > 2)) return { kind: "none", answers: [] };
    return { kind: "answer", answers: scored.filter((x, i) => i === 0 || (i < 3 && x.score >= 0.75 * scored[0].score)).map((x) => x.f) };
  }

  const A = { MAX, LEVELS, addressCheck, askAgent, tokens, modelAgent, clean, sentences, findAll, wordsAgent, linkAgent, requestAgent, ruleGuard, coachAgent, analyse, highlight, hide, payAgent, siteOf, copies, esc };
  if (typeof module !== "undefined" && module.exports) module.exports = A;
  global.SSAgents = A;
})(typeof window !== "undefined" ? window : globalThis);
