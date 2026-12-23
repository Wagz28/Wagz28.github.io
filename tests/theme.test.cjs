// Run with: node --test tests/theme.test.cjs (no dependencies required).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const repo = path.resolve(__dirname, '..');
const controller = fs.readFileSync(path.join(repo, 'assets/js/theme.js'), 'utf8');
const home = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
const bootstrap = home.match(/<head>\s*<script>([\s\S]*?)<\/script>/)[1];

function environment({ saved = null, dark = false, blocked = false } = {}) {
  const handlers = {};
  const button = { attributes: {}, setAttribute(k, v) { this.attributes[k] = v; },
    addEventListener(k, fn) { this[k] = fn; } };
  const root = { dataset: {}, style: {} };
  const media = { matches: dark, addEventListener(k, fn) { this[k] = fn; } };
  const store = { value: saved, getItem() { if (blocked) throw Error('Denied'); return this.value; },
    setItem(k, v) { if (blocked) throw Error('Denied'); this.value = v; } };
  const context = vm.createContext({ document: { documentElement: root,
    createElement() { return button; }, body: { appendChild() {} } },
    window: { matchMedia() { return media; }, addEventListener(k, fn) { handlers[k] = fn; },
      dispatchEvent() {} }, localStorage: store, Event: class {} });
  vm.runInContext(bootstrap, context);
  vm.runInContext(controller, context);
  return { root, button, media, store, handlers };
}

test('saved choice wins over system and is applied before page styles', () => {
  const env = environment({ saved: 'dark' });
  assert.equal(env.root.dataset.theme, 'dark');
  assert.equal(env.root.style.backgroundColor, '#16191f');
  assert.equal(env.root.style.colorScheme, 'dark');
  assert.equal(env.button.attributes['aria-checked'], 'true');
  assert.equal(environment({ saved: 'light', dark: true }).root.dataset.theme, 'light');
});

test('switch updates preference and accessible state in both directions', () => {
  const { button, root, store } = environment();
  button.click();
  assert.equal(store.value, 'dark');
  assert.equal(root.dataset.theme, 'dark');
  assert.equal(button.attributes['aria-checked'], 'true');
  button.click();
  assert.equal(store.value, 'light');
  assert.equal(button.attributes['aria-checked'], 'false');
  assert.equal(button.attributes.role, 'switch');
  assert.equal(button.attributes['aria-label'], 'Night mode');
  assert.equal((button.innerHTML.match(/<svg /g) || []).length, 2);
});

test('unavailable storage still permits system default and manual switching', () => {
  const { root, button } = environment({ dark: true, blocked: true });
  assert.equal(root.dataset.theme, 'dark');
  assert.doesNotThrow(() => button.click());
  assert.equal(root.dataset.theme, 'light');
});

test('system updates apply until an explicit choice; invalid preferences fall back', () => {
  const { root, button, media } = environment({ saved: 'invalid' });
  media.matches = true;
  media.change();
  assert.equal(root.dataset.theme, 'dark');
  button.click();
  media.change();
  assert.equal(root.dataset.theme, 'light');
});

test('other tabs sync theme, including preference removal and storage clear', () => {
  const { root, media, handlers } = environment();
  handlers.storage({ key: 'portfolio-theme', newValue: 'dark' });
  assert.equal(root.dataset.theme, 'dark');
  handlers.storage({ key: 'unrelated', newValue: 'light' });
  assert.equal(root.dataset.theme, 'dark');
  handlers.storage({ key: 'portfolio-theme', newValue: null });
  assert.equal(root.dataset.theme, 'light');
  media.matches = true;
  handlers.storage({ key: null, newValue: null });
  assert.equal(root.dataset.theme, 'dark');
});

test('every HTML document has the same early bootstrap and resolving shared assets', () => {
  const documents = [];
  function visit(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.') || (entry.name.startsWith('_') && entry.name !== '_layouts')) continue;
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) visit(file);
      else if (entry.name.endsWith('.html')) documents.push(file);
    }
  }
  visit(repo);
  let heads = 0;
  for (const file of documents) {
    const html = fs.readFileSync(file, 'utf8');
    if (!html.includes('<head>')) {
      assert.match(html, /^---\n[\s\S]*?layout: default\n/, path.relative(repo, file));
      continue;
    }
    heads++;
    const script = html.match(/<head>\s*<script>([\s\S]*?)<\/script>/);
    assert.ok(script, path.relative(repo, file));
    assert.equal(script[1], bootstrap);
    for (const asset of ['assets/theme.css', 'assets/js/theme.js']) {
      const reference = html.match(new RegExp('(?:href|src)="([^"]*' + asset.replace('.', '\\.') + ')"'));
      assert.ok(reference, `${file} needs ${asset}`);
      const resolved = reference[1].startsWith('/')
        ? path.join(repo, reference[1]) : path.resolve(path.dirname(file), reference[1]);
      assert.ok(fs.existsSync(resolved), `${file}: ${reference[1]} resolves`);
    }
  }
  assert.ok(heads >= 9, 'all existing document heads were checked');
});
