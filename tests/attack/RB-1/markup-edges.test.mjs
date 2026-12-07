import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { referMarkup } from '../../../site/refer/words.js';

const LINK = 'https://app.joinhans.io/join?ref=ada0demo';

test('W2, W3: adjacent bubbles on either side of a digit boundary each control their own panel', () => {
  const ids = ['rfb-99', 'rfb-100', 'rfb-99999', 'rfb-100000'];
  const page = ids.map((id, i) => referMarkup(i % 2 === 0 ? LINK : null, { id })).join('');
  const panels = Array.from(page.matchAll(/class="rfb-panel hv-glass solid" id="([^"]+)" hidden>/g), (m) => m[1]);
  const controls = Array.from(page.matchAll(/aria-expanded="false" aria-controls="([^"]+)">/g), (m) => m[1]);
  assert.deepEqual(controls, ids);
  assert.deepEqual(panels, ids);
});

test('W2: a whole-number ID keeps its decimal spelling in both member states', () => {
  for (const link of [null, LINK]) {
    for (const id of ['rfb-1,000', 'rfb-1e3', 'rfb-1000.0', 'rfb-001000', 'rfb-1000001']) {
      assert.throws(() => referMarkup(link, { id }), RangeError, id);
    }
    assert.throws(() => referMarkup(link, { id: 1000 }), TypeError);
    assert.ok(referMarkup(link, { id: 'rfb-1000' }).includes('id="rfb-1000" hidden>'));
  }
});

test('W1, W3, W4: signing out and back in with the same ID changes only the member-specific markup', () => {
  const options = Object.freeze({ id: 'rfb-999999' });
  const signedIn = referMarkup(LINK, options);
  const signedOut = referMarkup(null, options);
  const copy = '<button class="rfb-copy hv-btn hv-btn-primary" type="button" aria-live="polite">Copy my link</button>';
  const action = `<code class="rfb-link">${LINK}</code>${copy}`;
  const slot = '<div class="rfb-login" data-slot="login"></div>';
  assert.ok(signedIn.endsWith(`${action}</div></div>`));
  assert.ok(signedOut.endsWith(`${slot}</div></div>`));
  assert.equal(signedOut, signedIn.replace('data-signed="in"', 'data-signed="out"').replace(action, slot));
  assert.equal(referMarkup(LINK, options), signedIn);
});

test('W7: each signed-in open sample preserves the markup and the polite live region of its closed bubble', () => {
  const sample = readFileSync(new URL('../../../site/refer/sample.html', import.meta.url), 'utf8');
  for (const [id, state, words] of [
    ['rfb-2', null, 'Copy my link'],
    ['rfb-3', 'done', 'Copied.'],
    ['rfb-4', 'failed', 'Selected. Copy it with ⌘C or Ctrl+C.'],
  ]) {
    const closed = referMarkup(LINK, { id });
    const open = closed.replace('data-state="closed"', 'data-state="open"')
      .replace('aria-expanded="false"', 'aria-expanded="true"')
      .replace(`id="${id}" hidden>`, `id="${id}">`);
    const copy = state === null ? '' : ` data-copy="${state}"`;
    const result = open.replace('aria-live="polite">Copy my link', `aria-live="polite"${copy}>${words}`);
    assert.ok(sample.includes(result), id);
  }
});
