// Loads the site's own scripts into Node, exactly as the browser runs them, without a page.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
module.exports = function load(...files) {
  const store = new Map();
  const box = { console, URL, setTimeout, clearTimeout, fetch: () => Promise.reject(new Error('Tests do not use the network')),
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) } };
  box.window = box;
  vm.createContext(box);
  files.forEach(f => vm.runInContext(fs.readFileSync(path.join(root, 'js', f), 'utf8'), box, { filename: f }));
  return box;
};
module.exports.root = root;
