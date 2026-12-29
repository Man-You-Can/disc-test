// The UTC completion instant travels in all DISC result links and in the account.
// Mix milliseconds across seconds so coarse browser clocks do not favor either arm.
// Reopening a result, changing locale or entering an email cannot change its arm.
function previewArm(at) {
  let x = Math.trunc(at / 4294967296) ^ at ^ 0x5da38e21;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return x < 0 ? 'B' : 'A';
}
module.exports = previewArm;
