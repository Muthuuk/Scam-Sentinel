/* Writes js/stats.js: the numbers behind the charts on the "Facts and figures" screen.
 * Run: node tools/build_stats.js path/to/sms.tsv
 *
 *   patterns  how often each warning sign appears in the 747 unwanted and 4,827 genuine texts of the SMS Spam Collection
 *             (Almeida and Hidalgo, 2011; UCI; CC BY 4.0). Only counts are kept, never the messages.
 *   results   how the app's own rules scored on the 80 made-up UK test messages (data/uk_test_set.json)
 */
const fs = require("fs");
const path = require("path");
const K = require("../js/knowledge.js");
const A = require("../js/agents.js");

const rows = fs.readFileSync(process.argv[2], "utf8").split("\n").filter((l) => l.includes("\t")).map((l) => { const i = l.indexOf("\t"); return [l.slice(0, i), l.slice(i + 1)]; });
const count = { spam: {}, ham: {} }, total = { spam: 0, ham: 0 }, level = { spam: { red: 0, amber: 0, grey: 0 }, ham: { red: 0, amber: 0, grey: 0 } };
rows.forEach(([label, text]) => {
  const r = A.analyse(text);
  total[label]++; level[label][r.level]++;
  r.signs.forEach((s) => (count[label][s.id] = (count[label][s.id] || 0) + 1));
});
const pct = (n, d) => Math.round((1000 * n) / d) / 10;
const patterns = Object.keys(K.SIGNS).map((id) => ({ id, title: K.SIGNS[id].title, unwanted: pct(count.spam[id] || 0, total.spam), genuine: pct(count.ham[id] || 0, total.ham) }))
  .filter((p) => p.unwanted >= 2 || p.genuine >= 2).sort((a, b) => b.unwanted - a.unwanted);

const set = require("../data/uk_test_set.json").messages;
const results = {};
["scam", "genuine"].forEach((label) => { results[label] = { red: 0, amber: 0, grey: 0 }; set.filter((m) => m.label === label).forEach((m) => results[label][A.analyse(m.text).level]++); });

const out = { made: "2026-12-24", collection: { unwanted: total.spam, genuine: total.ham, levels: level }, patterns, results };
fs.writeFileSync(path.join(__dirname, "../js/stats.js"), `/* stats.js - made by tools/build_stats.js. Do not edit by hand. Counts only; no messages are stored here. */
(function (global) {
  const S = ${JSON.stringify(out)};
  if (typeof module !== "undefined" && module.exports) module.exports = S;
  global.SSStats = S;
})(typeof window !== "undefined" ? window : globalThis);
`);
console.log(JSON.stringify(out, null, 1));
