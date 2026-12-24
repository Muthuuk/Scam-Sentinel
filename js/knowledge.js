/* knowledge.js - everything Scam-Sentinel "knows". No logic here: only lists that a person can read and correct.
 *
 *   CONTACTS      who to contact in the UK, with the date the details were last checked
 *   SIGNS         the warning signs, each with a plain explanation and whether it is serious or minor
 *   WORDS         word patterns for pressure, authority, rewards and other tricks
 *   REQUESTS      what a message is asking for: codes, remote control, money, secrecy
 *   BRANDS        well-known names and their real web addresses, used to spot copycat links
 *   EXAMPLES      made-up messages for trying the app (invented names, numbers and addresses)
 *   HELP          what to do first if you may already have been scammed
 *   PAY_QUESTIONS the "Before you pay" checklist for small firms and charities
 *   TRICKS        the four short lessons
 *
 * Phone numbers in the examples come from the ranges Ofcom reserves for drama, and web addresses end in ".example",
 * which can never be a real website. Sources are listed on the "About" screen.
 */
(function (global) {
  "use strict";
  const K = {};

  /* Contact details must be checked again before every release (see tests/test_agents.js). */
  K.LAST_CHECKED = "24 December 2026";
  K.CONTACTS = {
    bank: { who: "Your bank", how: "Call the number on the back of your card, or call 159 if your bank uses it.", note: "159 connects you safely to most UK banks. Never use a number from the suspicious message." },
    report: { who: "Report Fraud (England, Wales and Northern Ireland)", how: "Call 0300 123 2040 or go to reportfraud.police.uk", note: "Report Fraud replaced Action Fraud in December 2025." },
    scotland: { who: "Police Scotland (if you live in Scotland)", how: "Call 101", note: "" },
    text: { who: "A suspicious text message", how: "Forward it to 7726. It is free.", note: "7726 spells SPAM on a phone keypad." },
    email: { who: "A suspicious email", how: "Forward it to report@phishing.gov.uk", note: "This goes to the National Cyber Security Centre." },
    danger: { who: "If you are in immediate danger", how: "Call 999", note: "" },
  };

  /* ---------- warning signs ---------- */
  /* weight: "serious" signs count towards red; "minor" signs only make the app unsure. */
  K.SIGNS = {
    credential: { weight: "serious", title: "It asks for a password, PIN or security code", why: "No genuine bank, shop or official body asks you to send or read out a password, PIN or one-time code. The code is the key to your account." },
    remote: { weight: "serious", title: "It asks you to install a program or let someone control your device", why: "With a remote-control program, a stranger can see your screen and move your money while you watch." },
    payment: { weight: "serious", title: "It asks you to pay, move money or change bank details", why: "Money sent to a criminal is hard to get back, so a payment request always deserves a separate check." },
    giftcard: { weight: "serious", title: "It asks for gift cards, vouchers or cryptocurrency", why: "Genuine organisations do not take payment in gift cards or cryptocurrency. Criminals like them because they cannot be traced or refunded." },
    secrecy: { weight: "serious", title: "It asks you to keep it secret", why: "Being told not to tell anyone, or not to phone, is meant to stop the one thing that would expose the trick: a second opinion." },
    safeaccount: { weight: "serious", title: "It asks you to move money to a \"safe account\"", why: "Banks and the police never ask you to move money to keep it safe. This is one of the most common scams in the UK." },
    copycat: { weight: "serious", title: "A web address copies a well-known name", why: "The address uses a famous name, but it is not that organisation's real website." },
    login: { weight: "serious", title: "It sends you to a link to sign in or confirm your details", why: "A fake sign-in page collects whatever you type. Go to the website by typing its address yourself instead." },
    threat: { weight: "serious", title: "It threatens arrest, court or legal action", why: "Fear makes people act quickly. Genuine bodies write formally and give you time to respond." },
    newnumber: { weight: "serious", title: "Someone you know has a \"new number\" and needs help", why: "The \"Hi Mum, I dropped my phone\" message is a common scam. Ring the old number, or ask a question only they could answer." },
    hiddenlink: { weight: "minor", title: "A link hides where it really goes", why: "Shortened links and number-only addresses hide the real website." },
    oddaddress: { weight: "minor", title: "A web address looks unusual", why: "The address has an unusual ending or an odd shape. This is common in scams, but some genuine sites have it too." },
    sender: { weight: "minor", title: "The sender's address does not match who they say they are", why: "An organisation would normally write from its own address, not a free email account." },
    pressure: { weight: "minor", title: "It tries to rush you", why: "Deadlines such as \"within 24 hours\" are meant to stop you from pausing to check." },
    authority: { weight: "minor", title: "It uses the name of an organisation or a person in charge", why: "People tend to obey a bank, the tax office, the police or their boss. Scammers borrow those names." },
    reward: { weight: "minor", title: "It offers a prize, refund or easy money", why: "An unexpected win or refund is a classic way to get your details." },
    personal: { weight: "minor", title: "It asks for personal details", why: "Details such as your date of birth and address can be used to pretend to be you." },
    offplatform: { weight: "minor", title: "It offers easy work or asks you to move to another app", why: "Unexpected job offers, and requests to carry on in a private chat app, are common first steps in a scam." },
    generic: { weight: "minor", title: "It does not use your name", why: "\"Dear customer\" suggests the same message went to thousands of people." },
  };

  /* ---------- word patterns (used by the words agent) ---------- */
  K.WORDS = {
    pressure: [/\burgent(ly)?\b/i, /\bimmediate(ly)?\b/i, /\bwithin \d+ ?(hours?|hrs?|minutes?|mins?|days?)\b/i, /\b(final|last) (notice|warning|reminder|chance)\b/i,
      /\bact now\b/i, /\bas soon as possible\b/i, /\basap\b/i, /\bright (now|away)\b/i, /\bstraight ?away\b/i, /\b(before|by) (midnight|the end of (the day|today)|close of business)\b/i,
      /\b(will be|has been|is|be) (suspended|locked|blocked|closed|restricted|deactivated|cancelled|terminated|disconnected|returned to sender)\b/i, /\bexpir(e|es|ed|ing)\b (today|soon|in \d+)/i,
      /\bto avoid\b/i, /\bfailure to\b/i, /\btoday only\b/i, /\bdon'?t delay\b/i, /\bquick(ly)?\b/i, /\btime[- ]sensitive\b/i, /\bneed(s|ed)? (this|it|them)? ?(done |sorted |paid )?(today|now|in the next)\b/i],
    authority: [/\b(hmrc|hm revenue|dvla|dwp|nhs|tv licen[cs]ing|royal mail|evri|dpd|parcelforce|post office)\b/i, /\b(fraud|security|payments?|accounts?|compliance) (team|department|dept|unit|desk)\b/i,
      /\b(police|officer|detective|court|bailiffs?|solicitors?|national crime agency)\b/i, /\b(hsbc|barclays|lloyds|natwest|santander|halifax|nationwide|monzo|starling|revolut|tsb)\b/i,
      /\byour bank\b/i, /\b(ceo|chief executive|managing director|director|head ?teacher|chair(man|person)?|treasurer)\b/i,
      /\b(microsoft|apple|amazon|paypal|netflix|bt|sky|virgin media|vodafone|british gas|octopus energy)\b/i, /\b(technical|customer|it) support\b/i, /\bgovernment\b/i],
    reward: [/\b(you('ve| have)|you are|you're) (won|been (selected|chosen)|eligible|entitled|owed|due a)\b/i, /\bcongratulations\b/i, /\b(prize|lottery|jackpot|winner|inheritance)\b/i,
      /\b(tax |council tax |energy )?(refund|rebate|cashback|compensation)\b/i, /\bfree (gift|iphone|voucher|trial|entry)\b/i, /\bclaim (your|it|now|here)\b/i,
      /\bguaranteed (returns?|profits?|income)\b/i, /\bdouble your (money|investment)\b/i, /\bearn £?\d+/i, /\b(cost of living|winter fuel|energy) (payment|support|grant)\b/i],
    threat: [/\b(arrest(ed)?|warrant|prosecut(ed|ion)|legal action|court (action|proceedings|summons)|bailiffs?|criminal (charges?|record)|county court judgment|ccj)\b/i],
    newnumber: [/\b(this is|it'?s) my new (number|phone)\b/i, /\b(dropped|broke|broken|lost|smashed) (my|the) phone\b/i, /\bnew number\b.*\b(save|delete)\b/i],
    offplatform: [/\b(message|contact|add|text|find) (me|us) on (telegram|whatsapp|signal|wechat)\b/i, /\b(continue|move|carry on|chat) (this |the conversation )?(on|over on|to) (telegram|whatsapp|signal)\b/i,
      /\bno experience (needed|required|necessary)\b/i, /\b(remote|part[- ]time|work from home)\b[^.!?\n]{0,40}\b(job|work|role|position|earn)\b/i],
    generic: [/\bdear (customer|user|client|sir|madam|account holder|valued (customer|member)|taxpayer|member)\b/i],
    personal: [/\b(date of birth|mother'?s maiden name|national insurance number|passport (number|details)|driving licen[cs]e (number|details)|full (name and )?address)\b/i,
      /\b(confirm|verify|update|provide|send) (your|us your|me your) (details|identity|information|personal (details|information))\b/i,
      /\b(send|provide|give|supply|confirm|reply with) (us |me )?(your )?[^.!?\n]{0,40}\b(bank details|home address|address and)\b/i],
  };

  /* ---------- what is being asked for (used by the request agent) ---------- */
  K.REQUESTS = {
    // A secret that opens an account.
    credentialNoun: /\b(password|passcode|pass code|pin( number)?|one[- ]time (pass)?(code|password)|otp|(verification|security|authori[sz]ation|activation|login|log-in|6[- ]digit|six[- ]digit|4[- ]digit) code|code (we|i|they) (just )?(sent|texted)|(the|a|that|this) code|memorable (word|information)|card (details|number)|cvv|security number|long card number|online banking details|log[- ]?in details|sign[- ]?in details|recovery phrase|seed phrase)\b/i,
    // Words that turn the noun above into a request.
    askVerb: /\b(send|share|tell|give|provide|confirm|verify|enter|type|read (it |them |that )?out|reply with|text (me|us|it|back)|forward|pass (it|them|that) on|let (me|us) (have|know)|what('s| is) (the|your)|need(s)? (the|your|that)|update|input|submit|supply|quote)\b/i,
    // Sentences such as "never share this code" are advice, not a request.
    negation: /\b(never|do not|don'?t|won'?t|will not|would never|not asked?|no one|nobody)\b[^.!?]{0,40}\b(ask|share|give|tell|send|disclose|reveal|read|provide|enter|pass)\b/i,
    remote: [/\b(anydesk|teamviewer|quicksupport|quick assist|logmein|ultraviewer|rustdesk|remote (access|control|desktop|support|session|assistance)|screen[- ]?shar(e|ing))\b/i,
      /\b(download|install)\b[^.!?\n]{0,50}\b(so (that )?(i|we|our|they|the|an?) |to (fix|remove|let|allow|give|help us))/i, /\b(take|give (me|us)|allow (me|us)) (control|access) (of|to) your (computer|device|phone|laptop|screen)\b/i],
    payment: [/\b(pay|settle|transfer|send|move|wire|remit)\b[^.!?]{0,40}?(£|\bgbp\b|\bmoney\b|\bfunds?\b|\bfee\b|\bfine\b|\bbalance\b|\binvoice\b|\bpayment\b|\bamount\b|\bcharge\b|\bcash\b|\bdeposit\b)/i,
      /\b(payment|fee|fine|charge|balance|invoice|deposit)\b[^.!?]{0,30}\b(required|due|needed|outstanding|overdue|unpaid|owed|pending|to release|must be paid)\b/i,
      /\b(outstanding|overdue|unpaid|small|redelivery|customs|shipping|admin(istration)?|release|processing|handling) (fee|charge|fine|payment|balance|invoice|toll|duty)\b/i,
      /\b(make|process|authori[sz]e|approve|arrange|set up) (a|the|this|an urgent|an) (payment|transfer|bank transfer)\b/i, /\bpay (now|here|today|online|it|this|the)\b/i, /\b(can|could) you (pay|transfer|send me|lend)\b/i,
      /\b(lend|borrow|send) (me )?(some |a bit of |a little )?(money|cash|£)/i, /\b(penalty charge|parking fine|pcn|toll charge|congestion charge)\b/i, /\binvest(ment)? (now|today|opportunity|of £)\b/i, /\b(need|needs|require|requires) (a|the|this|an urgent) (payment|transfer)\b/i, /\bpayment of £/i],
    bankchange: [/\b(bank|account|payment) details (have|has)? ?(been )?(changed|updated|moved)\b/i, /\b(new|updated|changed|different) (bank|account|payment) details\b/i,
      /\b(changed|moved|switched) (our |my )?(bank|banks|bank account|account)\b/i, /\bupdate (your|our|the) (records|payee|bank details)\b/i, /\b(use|pay into|send it to) (the|this|our|my) new account\b/i],
    giftcard: [/\b(gift ?cards?|vouchers?|google play cards?|itunes cards?|apple (gift )?cards?|amazon (gift )?(cards?|vouchers?)|steam cards?|paysafecards?)\b/i,
      /\b(bitcoin|btc|crypto(currency)?|usdt|ethereum|crypto wallet|wallet address)\b/i],
    safeaccount: [/\b(safe|secure|holding|protected) account\b/i, /\bmove your (money|funds|savings) (to|into)\b/i],
    secrecy: [/\b(don'?t|do not|please don'?t) (tell|mention|discuss|say anything|speak to|let)\b/i, /\bkeep (this|it) (between us|confidential|secret|quiet|private|to yourself)\b/i, /\b(strictly )?confidential\b/i,
      /\btell (no one|nobody)\b/i, /\b(can'?t|cannot|unable to) (talk|take calls?|speak|answer|be reached)\b/i, /\b(in|going into) a meeting\b/i,
      /\bif (the bank|they|anyone|staff|the cashier) asks?\b/i, /\bdon'?t (call|ring|phone)\b/i, /\b(surprise|as a surprise)\b/i],
    login: [/\b(log ?in|sign ?in|verify|confirm|validate|update|secure|unlock|restore|reactivate|review)\b[^.!?]{0,60}\b(account|details|identity|information|payment method|card|delivery|address|profile)\b/i,
      /\b(click|tap|follow|visit|use|go to) (the|this|here|on the)? ?(link|below|here|button)\b/i],
  };

  /* ---------- well-known names and their real web addresses (used by the sender and link agent) ---------- */
  K.BRANDS = {
    hsbc: ["hsbc.co.uk", "hsbc.com"], barclays: ["barclays.co.uk", "barclays.com"], lloyds: ["lloydsbank.com", "lloydsbank.co.uk"], natwest: ["natwest.com"],
    santander: ["santander.co.uk"], halifax: ["halifax.co.uk"], nationwide: ["nationwide.co.uk"], monzo: ["monzo.com"], starling: ["starlingbank.com"], revolut: ["revolut.com"],
    paypal: ["paypal.com", "paypal.co.uk"], amazon: ["amazon.co.uk", "amazon.com"], apple: ["apple.com", "icloud.com"], microsoft: ["microsoft.com", "live.com", "office.com"],
    google: ["google.com", "google.co.uk"], netflix: ["netflix.com"], royalmail: ["royalmail.com"], evri: ["evri.com"], parcelforce: ["parcelforce.com"], dhl: ["dhl.com", "dhl.co.uk"],
    hmrc: ["gov.uk"], dvla: ["gov.uk"], govuk: ["gov.uk"], nhs: ["nhs.uk"], tvlicensing: ["tvlicensing.co.uk"], vodafone: ["vodafone.co.uk"], whatsapp: ["whatsapp.com"],
    facebook: ["facebook.com"], britishgas: ["britishgas.co.uk"], postoffice: ["postoffice.co.uk"],
    dpd: ["dpd.co.uk", "dpd.com"], ee: ["ee.co.uk"], bt: ["bt.com"], sky: ["sky.com"], o2: ["o2.co.uk"], tsb: ["tsb.co.uk"],
  };
  K.SHORTENERS = ["bit.ly", "tinyurl.com", "t.co", "cutt.ly", "is.gd", "rb.gy", "tiny.cc", "ow.ly", "shorturl.at", "rebrand.ly", "goo.gl", "buff.ly", "t.ly", "s.id", "shorturl.asia"];
  K.ODD_ENDINGS = ["top", "xyz", "icu", "click", "live", "shop", "buzz", "cfd", "sbs", "rest", "cyou", "online", "site", "vip", "work", "link", "info", "club", "monster", "quest", "lol", "zip", "mov"];
  K.FREE_MAIL = ["gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "hotmail.co.uk", "live.co.uk", "yahoo.com", "yahoo.co.uk", "proton.me", "protonmail.com", "icloud.com", "aol.com", "gmx.com", "mail.com"];
  // Endings that have two parts, so that "example.co.uk" is treated as one website name.
  K.TWO_PART = ["co.uk", "org.uk", "gov.uk", "ac.uk", "nhs.uk", "police.uk", "ltd.uk", "plc.uk", "me.uk", "sch.uk", "com.au", "co.nz", "co.in", "co.za", "com.br"];

  /* ---------- made-up messages for trying the app ---------- */
  K.EXAMPLES = {
    "Bank \"fraud team\" text": "HSBC ALERT: A new device has signed in to your account. If this was NOT you, verify now at https://hsbc.secure-check.example/login and enter the 6-digit code we send you. Your account will be suspended within 24 hours.",
    "Parcel fee text": "Royal Mail: Your parcel is waiting. A redelivery fee of £1.45 is unpaid. Pay here today or it will be returned to sender: https://royalmail-redelivery.example/pay",
    "\"Hi Mum\" message": "Hi Mum, I dropped my phone down the toilet so this is my new number, you can delete the old one. Can you do me a favour? I need to pay a bill today and my banking app won't work on this phone. Could you transfer £780 and I'll pay you back tomorrow? x",
    "Boss asks for gift cards": "From: Priya Shah <director.priya.shah@gmail.com>\nSubject: Quick favour\n\nAre you at your desk? I'm going into a meeting and can't take calls. I need you to buy 5 Amazon gift cards at £100 each for a client thank-you. Keep this between us for now as it's a surprise. Send me the codes by email and I'll sort out your expenses later.",
    "Supplier changed bank details": "From: Accounts <accounts@brightwell-supplies.example>\nSubject: Updated bank details for invoice 2291\n\nDear customer, please note that our bank details have changed following an audit. Please pay invoice 2291 (£4,860.00) to the new account below before Friday to avoid a late fee.\nSort code 04-00-04, account 12345678.",
    "Tech support pop-up call": "This is Microsoft technical support. Your computer has sent us a virus warning. To fix it, please download the AnyDesk app so our engineer can take control of your computer. There is a small fee of £29.",
    "Genuine: dentist reminder": "Reminder from Moortown Dental Practice: Mrs Okafor has a check-up on Tuesday 12 January at 10:40 with Dr Lane. Reply C to confirm or call 0113 496 0123 to rearrange.",
    "Genuine: one-time code": "Your Northfield Bank verification code is 482913. Never share this code with anyone, including bank staff. It expires in 10 minutes.",
  };

  /* ---------- "I may have been scammed": what to do first ---------- */
  K.HELP = {
    money: { label: "I sent money or gave my bank or card details", steps: [
      "Stop all contact with the person. Do not send anything more, even if they promise a refund.",
      "Phone your bank now, using the number on the back of your card or 159. Say: \"I think I have been scammed.\" Banks can sometimes stop or recover a payment if you call quickly.",
      "Report it to Report Fraud on 0300 123 2040 or at reportfraud.police.uk. In Scotland, call Police Scotland on 101.",
      "Keep the messages, numbers and any screenshots. Do not delete them.",
      "Be careful with anyone who contacts you afterwards offering to get your money back for a fee. That is usually a second scam." ] },
    code: { label: "I shared a password, PIN or security code", steps: [
      "Change that password now, on the real website or app. If you used the same password anywhere else, change it there too.",
      "If it was for your bank, phone your bank now using the number on your card or 159.",
      "Turn on two-step sign-in (a code sent to your phone as well as your password) where the service offers it.",
      "Check the account for anything you do not recognise, such as new payees, forwarding rules in email, or orders.",
      "Report it to Report Fraud on 0300 123 2040 or at reportfraud.police.uk. In Scotland, call Police Scotland on 101." ] },
    device: { label: "I let someone control my computer or phone", steps: [
      "Disconnect the device from the internet now: turn off Wi-Fi or unplug the cable.",
      "Phone your bank from a different phone, using the number on your card or 159, and say someone had remote access to your device.",
      "From a different device, change the passwords for your email and banking.",
      "Remove the remote-control program, or ask someone you trust to do it. Until then, do not use the device for banking.",
      "Report it to Report Fraud on 0300 123 2040 or at reportfraud.police.uk. In Scotland, call Police Scotland on 101." ] },
    link: { label: "I clicked a link or opened an attachment", steps: [
      "If you typed nothing in, the risk is lower. Close the page and do not go back to it.",
      "If you typed a password, change it now on the real website. If you typed card or bank details, phone your bank using the number on your card or 159.",
      "Run a scan with the security software already on your device.",
      "Forward a suspicious text to 7726, or a suspicious email to report@phishing.gov.uk, so that others can be protected." ] },
    worried: { label: "Nothing has happened yet, but I am worried", steps: [
      "You have done the right thing by pausing. Do not reply, click or pay until you have checked.",
      "Contact the organisation or person yourself, using a phone number or website you already had before this message arrived.",
      "Ask someone you trust for a second opinion. Scammers rely on people deciding alone.",
      "Forward a suspicious text to 7726, or a suspicious email to report@phishing.gov.uk." ] },
  };

  /* ---------- "Before you pay": questions for small firms and charities ---------- */
  /* risky: the answer that adds risk. "Not sure" is always treated as the risky answer. */
  K.PAY_QUESTIONS = [
    { id: "changed", text: "Is this a new payee, or have the bank details changed since last time?", risky: "yes", sign: "New or changed bank details" },
    { id: "channel", text: "Did the request or the bank details arrive by email, text or chat message?", risky: "yes", sign: "The details arrived in a message" },
    { id: "rush", text: "Were you asked to hurry, or to keep it quiet?", risky: "yes", sign: "Pressure or secrecy" },
    { id: "unusual", text: "Is the amount, the timing or the way of paying unusual for this payee?", risky: "yes", sign: "Unusual amount or method" },
    { id: "callback", text: "Have you spoken to the payee on a phone number you already had, not one from the message?", risky: "no", sign: "No call-back on a trusted number" },
    { id: "name", text: "Did your bank confirm that the account name matches the payee?", risky: "no", sign: "Account name not confirmed" },
    { id: "second", text: "Has a second person in your organisation approved the payment?", risky: "no", sign: "No second approval" },
  ];

  /* ---------- "Tricks explained" ---------- */
  K.TRICKS = [
    { id: "trust", name: "Trust", icon: "🤝", idea: "The scammer pretends to be someone you already trust: your bank, a delivery firm, your boss or your own child.",
      looks: "A familiar logo or name, a friendly tone, or details about you that seem private but can be found online.",
      example: "\"Hi Mum, I dropped my phone, this is my new number.\"", do: "Check through the contact you already had. Ring the old number. Type the website address yourself." },
    { id: "authority", name: "Authority", icon: "🏛️", idea: "The scammer borrows the power of an organisation or a person in charge, so that you feel you must obey.",
      looks: "The tax office, the police, a court, the fraud team, or a director who \"needs this done\".",
      example: "\"This is the fraud team. Your account has been compromised.\"", do: "Hang up and call back on the number on your card, or 159. A genuine caller will not mind." },
    { id: "urgency", name: "Urgency", icon: "⏰", idea: "The scammer gives you a deadline, so that you act before you have time to think or ask anyone.",
      looks: "\"Within 24 hours\", \"final notice\", \"your account will be suspended\", \"pay today to avoid a fine\".",
      example: "\"Pay the £1.45 fee today or your parcel will be returned.\"", do: "Pause. A genuine organisation gives you time. A few minutes of checking costs nothing." },
    { id: "secrecy", name: "Secrecy", icon: "🤫", idea: "The scammer tells you not to tell anyone, because a second opinion would expose the trick.",
      looks: "\"Keep this between us\", \"don't tell the bank why\", \"I can't take calls right now\".",
      example: "\"If the cashier asks, say the gift cards are for your family.\"", do: "Tell someone. If you are asked to lie to your bank or a shop assistant, it is a scam." },
  ];

  /* ---------- "Guard your web": habits for people, and steps for an organisation's own website and email ---------- */
  K.GUARD = {
    checked: "24 December 2026",
    // Shown in short form after a red or amber result.
    quick: ["Do not use links in messages. Type the address yourself, or use the organisation's app.", "Give your email account a strong password that you use nowhere else.",
      "Turn on two-step sign-in for email, banking and shopping.", "Keep your phone, computer and browser up to date."],
    personal: [
      { title: "Go to websites yourself", text: "Type the address or use a bookmark or the organisation's app. Do not follow a link in a text, email or advert to sign in or pay." },
      { title: "Protect your email first", text: "Whoever controls your email can reset your other passwords. Give it a strong password used nowhere else. Three random words is a good way to make one." },
      { title: "Turn on two-step sign-in", text: "This asks for a code as well as your password, so a stolen password alone is not enough. Turn it on for email, banking, shopping and social media." },
      { title: "Let a password manager remember", text: "Your browser or a password manager can save a different password for every site. It also will not fill in your password on a copycat site, which is a useful warning." },
      { title: "Install updates", text: "Updates for your phone, computer and browser fix the weaknesses that criminals use. Turn on automatic updates." },
      { title: "Share less in public", text: "Scammers use birthdays, family names, employers and holiday dates from social media to make messages convincing. Check who can see your posts." },
      { title: "Agree a family safe word", text: "Choose a word that only your family knows. If someone claiming to be a relative asks for money, ask for the word." },
    ],
    organisation: [
      { title: "Protect the key accounts with two-step sign-in", text: "The website's admin login, the account where your web address is registered, and every email account. These three are what criminals try to take over." },
      { title: "Keep the website software up to date", text: "Update the website system and its add-ons, and remove add-ons you no longer use. Most hacked small websites were running old software." },
      { title: "Stop others sending email in your name", text: "Ask whoever manages your web address to set up the three email checks called SPF, DKIM and DMARC. They tell other mail systems which emails really come from you, so copycat emails get rejected." },
      { title: "Give each person their own login", text: "No shared passwords. Remove access on the day someone leaves, including volunteers and old suppliers." },
      { title: "Keep a backup you have tested", text: "Keep a recent copy of the website and your files somewhere separate, and check that you can restore it." },
      { title: "Tell customers how you will contact them", text: "Say on your website that you will never ask for passwords or codes, and that bank details will never change by email alone. Then a scam message stands out." },
      { title: "Use the free official checks", text: "The National Cyber Security Centre offers free checks for small organisations, and the Cyber Essentials scheme sets out five basic protections. If someone copies your website, report it to the NCSC." },
    ],
  };

  /* ---------- "Ask a question": fixed, checked answers. No outside AI is used. ---------- */
  /* words: extra words people might use. go: the screen that helps most. */
  K.FAQ = [
    { id: "sent-money", q: "I think I have been scammed and sent money. What do I do?", words: "paid transferred lost stolen victim fraud happened help me bank refund urgent tricked conned", go: "help",
      a: "Phone your bank now, using the number on the back of your card or 159. Say \"I think I have been scammed\". Banks can sometimes stop or recover a payment if you call quickly. Then report it to Report Fraud on 0300 123 2040, or Police Scotland on 101. This happens to careful people every day; it is not your fault." },
    { id: "gave-code", q: "I gave someone my password, PIN or security code. What now?", words: "shared told otp passcode one-time verification login details read out", go: "help",
      a: "Change that password now on the real website or app, and anywhere else you used it. If it was for your bank, phone the bank on the number on your card or 159. Then turn on two-step sign-in." },
    { id: "remote", q: "Someone took control of my computer or asked me to install a program.", words: "anydesk teamviewer remote access screen share technician support engineer virus microsoft bt router", go: "help",
      a: "Disconnect the device from the internet now. From a different phone, call your bank on the number on your card or 159. Change your email and banking passwords from another device, and remove the program before you use the device for banking again." },
    { id: "clicked", q: "I clicked a link in a suspicious message. Am I in trouble?", words: "tapped opened pressed attachment website page typed entered details", go: "help",
      a: "If you typed nothing in, the risk is low: close the page and do not go back. If you typed a password, change it now on the real website. If you typed card or bank details, phone your bank on the number on your card or 159." },
    { id: "report-text", q: "How do I report a scam text message?", words: "sms forward spam 7726 where who tell", go: "help",
      a: "Forward it to 7726. It is free and goes to your phone company. 7726 spells SPAM on a phone keypad." },
    { id: "report-email", q: "How do I report a scam email?", words: "phishing forward mail where who tell ncsc", go: "help",
      a: "Forward it to report@phishing.gov.uk. It goes to the National Cyber Security Centre, which can have scam websites taken down." },
    { id: "159", q: "What is 159?", words: "number call phone stop scams hotline bank safe", go: "help",
      a: "159 is a short phone number that connects you safely to most UK banks. If someone contacts you claiming to be from your bank, hang up and call 159, or the number on the back of your card." },
    { id: "link", q: "Is this link or website safe?", words: "url address web site real fake genuine copycat check domain click", go: "address",
      a: "No tool can promise that a website is safe. You can paste the address into \"Check a web address\" to see who it really belongs to and whether it copies a well-known name. The safest habit is to type the organisation's address yourself." },
    { id: "hi-mum", q: "My son or daughter texted from a new number asking for money.", words: "child mum dad family relative whatsapp broke lost phone new number friend", go: "check",
      a: "This is a very common scam. Before you send anything, ring them on their old number, or ask a question only they could answer. A real family member will not mind." },
    { id: "gift-cards", q: "Someone asked me to buy gift cards or vouchers.", words: "amazon apple itunes google play steam codes boss manager director favour crypto bitcoin", go: "tricks",
      a: "Do not buy them. Genuine organisations and genuine bosses do not ask for payment in gift cards or cryptocurrency. Speak to the person face to face or on a number you already have." },
    { id: "safe-account", q: "My bank or the police called and told me to move my money to a safe account.", words: "fraud team officer call phone caller transfer savings protect investigation", go: "help",
      a: "Hang up. No bank or police officer will ever ask you to move money to keep it safe. Wait a few minutes, then call your bank on 159 or the number on your card. If you have already moved money, call the bank immediately." },
    { id: "invoice", q: "A supplier emailed to say their bank details have changed.", words: "invoice payment company charity pay business account sort code new payee director ceo", go: "pay",
      a: "Do not pay to the new details yet. Phone the supplier on a number from an old invoice or your own records, not the email, and ask them to confirm. The \"Before you pay\" screen gives you a checklist." },
    { id: "parcel", q: "I got a text about a parcel and a small fee.", words: "delivery royal mail evri dpd redelivery customs missed package courier", go: "check",
      a: "Treat it as a scam unless you can confirm it in the delivery company's own app or website, typed in yourself. The small fee is a way to collect your card details." },
    { id: "investment", q: "I have been offered an investment with high returns.", words: "crypto bitcoin trading profit guaranteed returns mentor platform pension", go: "tricks",
      a: "Guaranteed or very high returns are a warning sign, and investment scams take more money than any other kind of bank-transfer scam in the UK. Check the firm on the Financial Conduct Authority's register, and do not be rushed." },
    { id: "refund", q: "Can I get my money back after a scam?", words: "reimburse refund recover compensation bank return claim", go: "help",
      a: "Often, yes. UK banks must refund most victims of bank-transfer scams, within limits and conditions. Tell your bank as soon as you can and ask about reimbursement. Be wary of anyone who offers to recover your money for a fee: that is usually a second scam." },
    { id: "safe", q: "Can the app tell me a message is definitely safe?", words: "genuine real trust sure certain green guarantee legit legitimate", go: "about",
      a: "No. The app looks for known warning signs, and a well-written scam can have none. Its best result is \"No known warning signs\", and even then you should check before you pay or share anything." },
    { id: "privacy", q: "Does the app save or send what I paste?", words: "data private store keep upload share record personal information gdpr", go: "about",
      a: "No. Everything is checked inside your own browser, and it disappears when you close the tab. The app only counts visits and button presses, without any of your text." },
    { id: "passwords", q: "How do I protect my accounts and passwords?", words: "secure hack hacked email strong two-step 2fa mfa manager protect online safe", go: "guard",
      a: "Give your email a strong password used nowhere else, turn on two-step sign-in, let a password manager remember different passwords, and install updates. The \"Guard your web\" screen has the full list." },
    { id: "website", q: "How do we protect our organisation's website and email?", words: "company charity business site domain spoof spoofing copy fake dmarc spf dkim cyber essentials staff", go: "guard",
      a: "Protect the website login, the web-address account and email with two-step sign-in, keep the website software updated, and set up the email checks called SPF, DKIM and DMARC so others cannot send email in your name. See \"Guard your web\"." },
    { id: "qr", q: "Can the app check a QR code, photo or voice message?", words: "picture image screenshot call recording video deepfake audio", go: "about",
      a: "Not yet. It reads only text that you paste. If a QR code or a voice message asks you to pay or sign in, check through a contact you already trust." },
  ];

  /* ---------- official UK figures for the "Facts and figures" screen ---------- */
  /* All from UK Finance, Annual Fraud Report 2026 (published June 2026). Losses in millions of pounds. */
  K.UK_FRAUD = {
    source: "UK Finance, Annual Fraud Report 2026", url: "https://www.ukfinance.org.uk/", checked: "24 December 2026",
    years: [["2021", 1313.6], ["2022", 1212.1], ["2023", 1168.4], ["2024", 1228.2], ["2025", 1279.8]],
    split2025: { unauthorised: 703.4, authorised: 576.4, unauthorisedCases: 3810000, authorisedCases: 248070 },
    // Scams where the victim is tricked into making the payment themselves ("authorised push payment" fraud), 2025.
    types: [
      { name: "Investment scams", loss: 221.5, cases: 14893 }, { name: "Purchase scams (goods that never arrive)", loss: 118.1, cases: 175809 },
      { name: "Advance fee scams", loss: 58.4, cases: 24080 }, { name: "Pretending to be the police or a bank", loss: 55.5, cases: 6016 },
      { name: "Invoice and bank-detail scams", loss: 41.3, cases: 2305 }, { name: "Romance scams", loss: 39.2, cases: 6335 },
      { name: "Pretending to be another organisation or person", loss: 36.9, cases: 18435 }, { name: "Pretending to be the boss", loss: 5.6, cases: 197 },
    ],
    online: 66, telecoms: 17,
  };

  /* ---------- test results, shown on the About screen ---------- */
  /* "first" is the first run on the held-out half, before any message in it had been looked at. It is the honest figure.
   * After that run, the misses were fixed, so the held-out half is no longer independent. tools/measure.js repeats the figures. */
  K.EVALUATION = {
    date: "24 December 2026", total: 80,
    targets: { scamsFlagged: 90, genuineRed: 5 },
    first: { scams: 20, scamsFlagged: 17, genuine: 20, genuineRed: 1 },
    // The trained model, measured two ways. On messages like those it learned from it does well; on the UK test messages it does not.
    model: { own: { unwanted: 149, caught: 138, genuine: 966, wronglyFlagged: 0 }, uk: { scams: 40, scamsFlagged: 15, genuine: 40, genuineFlagged: 10 } },
    limits: ["All 80 messages are invented, and were written by the same author as the rules.", "The design asks for 200 messages. This is a first 80.",
      "No independent person has reviewed the messages or the results yet.", "The trained model is shown as a second opinion only. It does not change the warning level."],
  };

  /* ---------- sources, shown on the About screen ---------- */
  K.SOURCES = [
    ["Ramachandran, M. (2026) Guide to AI for Cybersecurity, Volume 2, Chapter 17. Springer", "https://link.springer.com/", "The idea behind the app: social engineering and how to resist it"],
    ["Ramachandran, M. (2026) Guide to AI for Cybersecurity, Volume 1, Chapter 6. Springer", "https://link.springer.com/", "The phishing lab that the message check is based on"],
    ["Report Fraud (City of London Police)", "https://www.reportfraud.police.uk/", "Where to report fraud in England, Wales and Northern Ireland"],
    ["National Cyber Security Centre: report a scam text message", "https://www.ncsc.gov.uk/collection/phishing-scams/report-scam-text-message", "Forwarding texts to 7726 and emails to report@phishing.gov.uk"],
    ["Stop Scams UK: 159", "https://stopscamsuk.org.uk/159", "The 159 number that connects you to your bank"],
    ["UK Finance: Annual Fraud Report 2026", "https://www.ukfinance.org.uk/", "The UK fraud figures in the charts"],
    ["Almeida, T. and Hidalgo, J. (2011) SMS Spam Collection. UCI Machine Learning Repository (CC BY 4.0)", "https://doi.org/10.24432/C5CC84", "Training the small model, and the warning-sign counts in the charts"],
    ["National Cyber Security Centre: advice for individuals and small organisations", "https://www.ncsc.gov.uk/", "The Guard your web screen"],
    ["Take Five to Stop Fraud (UK Finance)", "https://www.takefive-stopfraud.org.uk/", "The habit of pausing and checking"],
  ];

  if (typeof module !== "undefined" && module.exports) module.exports = K;
  global.SSKnowledge = K;
})(typeof window !== "undefined" ? window : globalThis);
