/* stats.js - made by tools/build_stats.js. Do not edit by hand. Counts only; no messages are stored here. */
(function (global) {
  const S = {"made":"2026-12-24","collection":{"unwanted":747,"genuine":4827,"levels":{"spam":{"red":0,"amber":86,"grey":661},"ham":{"red":1,"amber":22,"grey":4804}}},"patterns":[{"id":"reward","title":"It offers a prize, refund or easy money","unwanted":18.7,"genuine":0.1},{"id":"pressure","title":"It tries to rush you","unwanted":10.7,"genuine":1.5},{"id":"giftcard","title":"It asks for gift cards, vouchers or cryptocurrency","unwanted":4.8,"genuine":0},{"id":"authority","title":"It uses the name of an organisation or a person in charge","unwanted":3.3,"genuine":0.9}],"results":{"scam":{"red":22,"amber":18,"grey":0},"genuine":{"red":0,"amber":3,"grey":37}}};
  if (typeof module !== "undefined" && module.exports) module.exports = S;
  global.SSStats = S;
})(typeof window !== "undefined" ? window : globalThis);
