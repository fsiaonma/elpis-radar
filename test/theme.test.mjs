import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const read = file => readFile(new URL('../public/' + file, import.meta.url), 'utf8');

function luminance(hex) {
  const [r, g, b] = hex.match(/../g).map(pair => {
    const v = parseInt(pair, 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test('both palettes keep reading text, selected controls and status labels legible', async () => {
  const css = await read('theme.css');
  for (const [selector, paper] of [[':root {', 'f2f2ed'], [':root.dark', '131517']]) {
    const block = css.split(selector)[1].split('}')[0];
    const colors = Object.fromEntries([...block.matchAll(/--([a-z-]+): #([0-9a-f]{6});/g)].map(([, k, v]) => [k, v]));
    assert.equal(colors.paper, paper);
    const pairs = {
      paper: ['ink', 'body', 'muted', 'accent'],
      bg: ['ink', 'body', 'muted', 'action', 'accent'],
      selected: ['accent'],
      wash: ['active', 'accent', 'muted'],
      'warning-bg': ['warning'],
      'danger-bg': ['danger'],
    };
    for (const [bg, foregrounds] of Object.entries(pairs)) {
      for (const fg of foregrounds) {
        const a = luminance(colors[bg]), b = luminance(colors[fg]);
        const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        assert.ok(ratio >= 4.5, `${selector} ${fg} on ${bg} = ${ratio}`);
      }
    }
  }
});

test('the feed and standalone reader apply the saved theme before rendering', async () => {
  const script = await read('read.js');
  for (const [preference, expected] of [[null, true], ['true', true], ['false', false], ['invalid', true]]) {
    const classes = new Set();
    const documentElement = { classList: {
      add: name => classes.add(name),
      toggle: (name, enabled) => enabled ? classes.add(name) : classes.delete(name),
    } };
    runInNewContext(script, {
      document: { documentElement, addEventListener() {} },
      localStorage: { getItem: key => key === 'radar:dark' ? preference : null },
    });
    assert.equal(classes.has('dark'), expected);
  }
});
