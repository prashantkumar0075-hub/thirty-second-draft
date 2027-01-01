import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HEROES } from '../src/heroes.js';
import { COACHES, simulate } from '../src/engine.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');

// Just enough DOM to run the real app.js against the ids and classes in index.html.
function fakeElement(id = '', tag = '') {
  const classes = new Set((tag.match(/class="([^"]*)"/)?.[1] ?? '').split(' ').filter(Boolean));
  const listeners = new Map();
  return {
    id, hidden: /\shidden[\s>]/.test(tag), value: '', textContent: '', innerHTML: '', dataset: {},
    style: { setProperty() {} },
    classList: {
      contains: name => classes.has(name),
      add: name => classes.add(name),
      toggle: (name, on = !classes.has(name)) => { if (on) classes.add(name); else classes.delete(name); },
    },
    addEventListener: (name, listener) => listeners.set(name, listener),
    click() { listeners.get('click')?.({ target: this }); },
    setAttribute() {}, focus() {}, select() {}, reportValidity() {},
    contains: () => false,
    querySelector: () => fakeElement(),
  };
}

async function loadApp() {
  const elements = new Map([...html.matchAll(/<[^>]*\sid="([^"]+)"[^>]*>/g)].map(([tag, id]) => [id, fakeElement(id, tag)]));
  elements.set('btn-rewind', fakeElement('btn-rewind')); // rendered by app.js
  const values = new Map();
  const localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
  const globals = {
    localStorage,
    location: { search: '', hash: '' },
    window: { localStorage, scrollTo() {}, addEventListener() {} },
    document: {
      body: fakeElement(), activeElement: null, hidden: false, addEventListener() {},
      getElementById: id => elements.get(id) ?? null,
      querySelectorAll: selector => selector === '.screen' ? [...elements.values()].filter(el => el.classList.contains('screen')) : [],
    },
    Image: class {},
  };
  for (const [name, value] of Object.entries(globals)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  await import('../src/app.js');
  return { $: id => elements.get(id), state: globals.window.__tsd };
}

const blue = HEROES.slice(0, 5).map(hero => hero.id), red = HEROES.slice(5, 10).map(hero => hero.id);
function resultFor(winner) {
  for (let seed = 1; seed < 5000; seed += 1) {
    const result = simulate(blue, red, seed);
    if (result.winner === winner) return { seed, result };
  }
  throw new Error(`No ${winner} result found`);
}

test('solo results offer Back to title, and the new crown can be challenged without reloading', async t => {
  const { $, state } = await loadApp();
  t.after(() => clearInterval(state.timer));
  const finish = (mode, winner, coach = 0) => {
    Object.assign(state, { mode, coach, name: 'Asha', blue: [...blue], red: [...red], turn: 10, before: 0.5, token: {}, ...resultFor(winner) });
    $('btn-skip').click();
    assert.equal($('screen-result').classList.contains('active'), true);
  };

  assert.equal($('btn-champion').hidden, true);
  finish('solo', 'blue');
  assert.equal($('btn-title').hidden, false);
  assert.equal($('btn-again').textContent, `Face the ${COACHES[1].name}`);

  $('btn-title').click();
  assert.equal($('screen-title').classList.contains('active'), true);
  assert.equal($('screen-result').classList.contains('active'), false);
  assert.equal($('btn-champion').hidden, false);
  assert.match($('champion-details').innerHTML, /Asha holds the crown/);

  $('player-name').value = 'Ravi';
  $('btn-champion').click();
  assert.equal(state.mode, 'champion');
  assert.equal(state.opponent.name, 'Asha');
  assert.equal($('screen-draft').classList.contains('active'), true);
  clearInterval(state.timer);

  finish('solo', 'red');
  assert.equal($('btn-title').hidden, false);
  assert.equal($('btn-again').textContent, 'Draft again');

  finish('solo', 'blue');
  $('btn-again').click();
  assert.equal(state.mode, 'solo');
  assert.equal(state.coach, 1);
  assert.equal($('screen-draft').classList.contains('active'), true);
  clearInterval(state.timer);

  // These modes already return to the title through the main button.
  finish('duel', 'blue');
  assert.equal($('btn-title').hidden, true);
  finish('rewind', 'blue');
  assert.equal($('btn-title').hidden, true);
});

test('Back to title is a labelled native button with at least a 44px target', () => {
  assert.match(html, /<button id="btn-title"[^>]*type="button"[^>]*>Back to title<\/button>/);
  const minHeight = Number(css.match(/^button\{[^}]*min-height:(\d+)px/m)?.[1]);
  assert.ok(minHeight >= 44);
  assert.doesNotMatch(css, /#btn-title|\.(?:actions button|ghost)\{[^}]*min-height/);
});
