import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const file = new URL('../../../site/refer/bubble.css', import.meta.url);
const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const widths = [320, 359, 360, 640, 641, 980, 981, 1280];

function active(query, width, reduced) {
  if (!query.startsWith('@media')) return false;
  if (/prefers-reduced-motion\s*:\s*reduce/.test(query) && !reduced) return false;
  for (const [, edge, bound] of query.matchAll(/(max|min)-width\s*:\s*([\d.]+)px/g)) {
    if (edge === 'max' ? width > Number(bound) : width < Number(bound)) return false;
  }
  for (const [, op, bound] of query.matchAll(/\bwidth\s*(<=?|>=?)\s*([\d.]+)px/g)) {
    const value = Number(bound);
    if (!({ '<': width < value, '<=': width <= value, '>': width > value, '>=': width >= value })[op]) return false;
  }
  return true;
}

// Merge repeated declarations from the base sheet and all active media blocks, in stylesheet order.
function selectorsAt(width, reduced) {
  const styles = new Map();
  const stack = [];
  for (const [, text, brace] of css.matchAll(/([^{}]*)([{}])/g)) {
    if (brace === '{') {
      stack.push(text.trim());
      continue;
    }
    const head = stack.pop();
    if (!head.startsWith('.') || !stack.every(query => active(query, width, reduced))) continue;
    for (const selector of head.split(',').map(part => part.trim().replace(/\s+/g, ' '))) {
      if (!styles.has(selector)) styles.set(selector, {});
      for (const [, prop, value] of text.matchAll(/(?:^|;)\s*([\w-]+)\s*:\s*([^;]+)/g)) {
        styles.get(selector)[prop] = value.trim();
      }
    }
  }
  return (...selectors) => Object.assign({}, ...selectors.map(selector => styles.get(selector)));
}

function em(value) {
  assert.match(value, /^(?:\d*\.)?\d+em$/);
  return Number.parseFloat(value);
}

test('interactive target sizes and focus rings survive each layout breakpoint and reduced motion', () => {
  for (const width of widths) {
    for (const reduced of [false, true]) {
      const style = selectorsAt(width, reduced);
      const base = Number.parseFloat(style('.rfb')['font-size']);
      for (const target of ['.rfb-say', '.rfb-copy', '.rfb-login .hv-btn']) {
        const button = style(target);
        const font = base * em(button['font-size']);
        assert.ok(font * em(button['min-height']) >= 44, target + ' at width ' + width);
        if (target === '.rfb-login .hv-btn') continue;
        const ring = style(target, target + ':focus-visible', '.rfb ' + target + ':focus-visible');
        const thickness = ring.outline.split(/\s+/).find(word => word.endsWith('em'));
        assert.ok(Math.abs(font * em(thickness) - 2) < .1);
        assert.ok(Math.abs(font * em(ring['outline-offset']) - 3) < .1);
        assert.match(ring.outline, /var\(\s*--hv-sky\s*\)/);
      }
    }
  }
});

test('the full-stage layer leaves the robot reachable while the bubble and open panel remain interactive', () => {
  for (const width of widths) {
    const style = selectorsAt(width, false);
    assert.equal(style('.rfb')['pointer-events'], 'none');
    assert.equal(style('.rfb-say')['pointer-events'], 'auto');
    assert.equal(style('.rfb-panel', '.rfb .rfb-panel')['pointer-events'], 'auto');
    assert.notEqual(style('.rfb-panel', '.rfb .rfb-panel').display, 'none');
    assert.equal(style('.rfb-panel', '.rfb-panel[hidden]').display, 'none');
    assert.equal(style('.rfb-copy').width, '100%');
    assert.equal(style('.rfb-login .hv-btn').width, '100%');
    assert.equal(style('.rfb-copy')['white-space'], 'normal');
  }
});

test('the panel has an eight-pixel gap under the bubble on both sides of the tablet breakpoint', () => {
  for (const width of [641, 980, 981, 1280]) {
    const style = selectorsAt(width, false);
    const base = Number.parseFloat(style('.rfb')['font-size']);
    const button = style('.rfb-say');
    const font = base * em(button['font-size']);
    const buttonTop = font * em(button.top);
    const bottom = buttonTop + font * em(button['min-height']);
    const panel = style('.rfb-panel');
    assert.ok(Math.abs(buttonTop - (width < 981 ? 10 : 120)) < .1, 'button top at ' + width);
    assert.ok(Math.abs(base * em(panel.top) - bottom - 8) < .1, 'panel gap at ' + width);
    assert.equal(button.right, '0');
    assert.equal(panel.right, '0');
    assert.equal(style('.rfb-panel .rfb-tail').display, 'none');
  }
  assert.notEqual(selectorsAt(640, false)('.rfb-panel .rfb-tail').display, 'none');
});
