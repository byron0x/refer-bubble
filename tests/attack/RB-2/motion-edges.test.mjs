import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const css = readFileSync(new URL('../../../site/refer/bubble.css', import.meta.url), 'utf8');
const rules = [];
const blocks = [];
for (const token of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]*)([{}])/g)) {
  const [, content, brace] = token;
  if (brace === '{') {
    blocks.push(content.trim());
    continue;
  }
  const selectors = blocks.pop();
  if (!selectors.startsWith('.rfb')) continue;
  const properties = new Map();
  for (const match of content.matchAll(/([\w-]+)\s*:\s*([^;]+);?/g)) {
    properties.set(match[1], match[2].trim());
  }
  const media = blocks.join(' ').replace(/\s+/g, '');
  rules.push({ selectors: selectors.split(',').map((s) => s.trim()), properties, media });
}

function atWidth(rule, width) {
  for (const [, kind, pixels] of rule.media.matchAll(/\((max|min)-width:(\d+)px\)/g)) {
    if (kind === 'max' ? width > Number(pixels) : width < Number(pixels)) return false;
  }
  return true;
}

function value(part, property, state, width, reduced = false) {
  const selectors = [part, `.rfb ${part}`, `.rfb[data-state="${state}"] ${part}`];
  if (state !== 'closed') selectors.push(`.rfb:not([data-state="closed"]) ${part}`);
  const matches = rules.filter((rule) => atWidth(rule, width) && rule.properties.has(property)
    && (reduced || !rule.media.includes('(prefers-reduced-motion:reduce)'))
    && rule.selectors.some((selector) => selectors.includes(selector)));
  return matches.at(-1)?.properties.get(property);
}

function times(item) {
  return Array.from(item.matchAll(/(?:^|\s)(\d*\.?\d+)(ms|s)(?=\s|$)/g),
    ([, number, unit]) => Number(number) * (unit === 's' ? 1000 : 1));
}

test('M1, M9: the same bob spans closed, open and closing, with only its clock paused while open', () => {
  for (const width of [320, 641, 1440]) {
    const bob = value('.rfb-say', 'animation', 'closed', width);
    assert.match(bob, /\binfinite\b/);
    assert.deepEqual(times(bob), [5000]);
    for (const state of ['closed', 'open', 'closing']) {
      assert.equal(value('.rfb-say', 'animation', state, width), bob);
      const play = value('.rfb-say', 'animation-play-state', state, width) ?? 'running';
      assert.equal(play, state === 'open' ? 'paused' : 'running');
    }
  }
  for (const rule of rules.filter((r) => /\binfinite\b/.test(r.properties.get('animation') ?? ''))) {
    assert.ok(rule.selectors.every((selector) => selector.endsWith('.rfb-say')), rule.selectors.join(', '));
  }
});

test('M3–M6, M8: open and feedback states retain the same stagger on both sides of the phone breakpoint', () => {
  for (const width of [640, 641]) {
    const animate = (part) => value(part, 'animation', 'open', width);
    const first = (part) => animate(part).split(',')[0].trim();
    assert.deepEqual(times(animate('.rfb-panel')), [380]);
    for (const [part, delay] of [['.rfb-line', 60], ['.rfb-link', 120], ['.rfb-login', 120], ['.rfb-copy', 180]]) {
      assert.deepEqual(times(first(part)), [260, delay], part);
      assert.doesNotMatch(first(part), /\b(?:forwards|both|infinite)\b/);
    }
    assert.deepEqual(times(animate('.rfb-link::after')), [700, 250]);
    for (const feedback of ['done', 'failed']) {
      const items = animate(`.rfb-copy[data-copy="${feedback}"]`).split(',').map((item) => item.trim());
      assert.equal(items[0], first('.rfb-copy'));
      assert.deepEqual(times(items[1]), [300]);
      assert.doesNotMatch(items[1], /\b(?:forwards|both|infinite)\b/);
    }
  }
});

test('K6, M10: reduced motion suppresses feedback, link sheen, and panel closing at both sizes', () => {
  for (const width of [320, 640, 641, 1440]) {
    for (const state of ['open', 'closing']) {
      for (const part of ['.rfb-say', '.rfb-panel', '.rfb-line', '.rfb-link', '.rfb-login', '.rfb-copy',
        '.rfb-copy[data-copy="done"]', '.rfb-copy[data-copy="failed"]', '.rfb-link::after']) {
        assert.equal(value(part, 'animation', state, width, true), 'none', `${width}px ${state} ${part}`);
      }
      assert.equal(value('.rfb-say', 'transition', state, width, true), 'none');
    }
  }
});
