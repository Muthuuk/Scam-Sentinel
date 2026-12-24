/* Measures Scam-Sentinel on the UK test set. Run: node tools/measure.js [development|held-out] [--list]
 * Prints, for each half: scams given red or amber, and genuine messages wrongly given red. */
const A = require("../js/agents.js");
const set = require("../data/uk_test_set.json").messages;
const only = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : null, list = process.argv.includes("--list");
function measure(split) {
  const rows = set.filter((m) => m.split === split).map((m) => Object.assign({ got: A.analyse(m.text) }, m));
  const scams = rows.filter((r) => r.label === "scam"), genuine = rows.filter((r) => r.label === "genuine");
  const n = (a, f) => a.filter(f).length;
  if (list) rows.forEach((r) => console.log(r.id, r.label.padEnd(7), r.got.level.padEnd(5), r.got.signs.map((s) => s.id).join(",")));
  return { split, scams: scams.length, scamsFlagged: n(scams, (r) => r.got.level !== "grey"), scamsRed: n(scams, (r) => r.got.level === "red"),
    genuine: genuine.length, genuineRed: n(genuine, (r) => r.got.level === "red"), genuineAmber: n(genuine, (r) => r.got.level === "amber") };
}
const result = (only ? [only] : ["development", "held-out"]).map(measure);
if (require.main === module) console.log(JSON.stringify(result, null, 1));
module.exports = { measure };
