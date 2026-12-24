/* charts.js - small bar charts drawn with ordinary page elements, so they work on a phone, with a keyboard and with a
 * screen reader, and need no outside chart library (the page's security policy allows none).
 *
 *   Charts.bars(options)  returns one chart: a title, a legend when there are two or more series, one row per item,
 *                         a pop-up value on hover or keyboard focus, the source, and the same numbers as a table.
 *
 * options: { title, note, source, unit, series: [{ name, color }], rows: [{ label, values: [n, ...] }], stacked, format }
 * Colours: the two series colours (blue, orange) are the first two slots of a palette checked for colour-blind
 * readers. Red, amber and grey are used only for the app's three warning levels, always with a written label.
 */
(function (global) {
  "use strict";
  const { h, esc } = global.Core;
  const SERIES = ["#257de0", "#f47230"];
  const LEVEL = { red: "#C0392B", amber: "#B9770E", grey: "#5D6D7E" };

  function bars(o) {
    const fmt = o.format || ((n) => n.toLocaleString("en-GB") + (o.unit || ""));
    const series = o.series.map((s, i) => Object.assign({ color: SERIES[i] }, s));
    const max = o.stacked ? Math.max(...o.rows.map((r) => r.values.reduce((a, b) => a + b, 0))) : Math.max(...o.rows.flatMap((r) => r.values));
    const tip = h("div", { class: "chart-tip hidden", role: "status" });
    const show = (text) => { tip.textContent = text; tip.classList.remove("hidden"); };
    const box = h("figure", { class: "chart" }, h("figcaption", {}, h("b", {}, o.title), o.note ? h("span", { class: "hint" }, " " + o.note) : null));
    if (series.length > 1) box.append(h("div", { class: "legend" }, ...series.map((s) => h("span", {}, h("i", { style: `background:${s.color}` }), s.name))));
    o.rows.forEach((r) => {
      const describe = series.map((s, i) => `${s.name}: ${fmt(r.values[i])}`).join("; ");
      const track = h("div", { class: "track" + (o.stacked ? " stacked" : "") });
      r.values.forEach((v, i) => {
        if (o.stacked && !v) return;
        const bar = h("div", { class: "bar", style: `width:${Math.max((100 * v) / max, v ? 0.8 : 0)}%;background:${series[i].color}` });
        if (o.stacked) track.append(bar);
        else track.append(h("div", { class: "line" }, bar, h("span", { class: "value" }, fmt(v))));
      });
      const row = h("div", { class: "chart-row", tabindex: "0", "aria-label": `${r.label}. ${describe}`,
        onmouseenter: () => show(`${r.label} - ${describe}`), onfocus: () => show(`${r.label} - ${describe}`), onmouseleave: () => tip.classList.add("hidden"), onblur: () => tip.classList.add("hidden") },
        h("div", { class: "label" }, r.label), track,
        o.stacked ? h("div", { class: "hint" }, series.map((s, i) => `${fmt(r.values[i])} ${s.name.toLowerCase()}`).join(", ")) : null);
      box.append(row);
    });
    box.append(tip);
    const table = `<table class="data"><tr><th></th>${series.map((s) => `<th>${esc(s.name)}</th>`).join("")}</tr>${o.rows.map((r) => `<tr><td>${esc(r.label)}</td>${r.values.map((v) => `<td>${esc(fmt(v))}</td>`).join("")}</tr>`).join("")}</table>`;
    box.append(h("details", {}, h("summary", {}, "Show these numbers as a table"), h("div", { class: "scroll", html: table })));
    if (o.source) box.append(h("p", { class: "hint" }, "Source: " + o.source));
    return box;
  }

  global.Charts = { bars, SERIES, LEVEL };
})(window);
