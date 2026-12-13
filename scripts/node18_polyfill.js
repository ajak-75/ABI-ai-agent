/**
 * 로컬 검증용 Node 18 폴리필 (CI는 Node 20).
 * Expo 58의 Metro가 Node 20 API를 쓴다 — os.availableParallelism, Array#toReversed 등.
 */
const os = require('os');
if (typeof os.availableParallelism !== 'function') {
  os.availableParallelism = () => Math.max(1, (os.cpus() || []).length);
}

const define = (target, name, value) => {
  if (typeof target[name] === 'function') return;
  Object.defineProperty(target, name, { value, writable: true, configurable: true });
};

define(Array.prototype, 'toReversed', function () {
  return Array.prototype.slice.call(this).reverse();
});
define(Array.prototype, 'toSorted', function (compare) {
  return Array.prototype.slice.call(this).sort(compare);
});
define(Array.prototype, 'toSpliced', function (start, deleteCount) {
  const copy = Array.prototype.slice.call(this);
  const rest = Array.prototype.slice.call(arguments, 2);
  copy.splice.apply(copy, [start, deleteCount].concat(rest));
  return copy;
});
define(Array.prototype, 'with', function (index, value) {
  const copy = Array.prototype.slice.call(this);
  const at = index < 0 ? copy.length + index : index;
  copy[at] = value;
  return copy;
});

const util = require('util');
if (typeof util.styleText !== 'function') {
  util.styleText = (_format, text) => String(text);
}

const crypto = require('crypto');
if (typeof crypto.hash !== 'function') {
  crypto.hash = (algorithm, data, encoding) => {
    const digest = crypto.createHash(algorithm).update(data).digest();
    return encoding ? digest.toString(encoding) : digest;
  };
}

if (typeof URL.canParse !== 'function') {
  URL.canParse = (input, base) => {
    try {
      new URL(input, base);
      return true;
    } catch {
      return false;
    }
  };
}
