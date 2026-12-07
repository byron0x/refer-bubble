import test from 'node:test';
import assert from 'node:assert/strict';
import { checkLink, referMarkup } from '../../../site/refer/words.js';

const prefix = 'https://app.joinhans.io/join?ref=';
const example = prefix + 'a0b1c2d3';

test('each permitted referral character survives in each of the eight positions', () => {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const template = 's0m3c0d3';
  for (let position = 0; position < template.length; position++) {
    for (const character of alphabet) {
      const link = prefix + template.slice(0, position) + character + template.slice(position + 1);
      assert.equal(checkLink(link), link);
      const markup = referMarkup(link, { id: 'rfb-8' });
      assert.ok(markup.includes(`<code class="rfb-link">${link}</code>`));
    }
  }
});

test('a seven- or nine-character code is rejected before options are checked', () => {
  for (const code of ['a0b1c2d', 'a0b1c2d3e']) {
    const link = prefix + code;
    assert.throws(() => checkLink(link), RangeError);
    for (const options of [null, { id: 1 }, { id: 'rfb-4' }]) {
      assert.throws(() => referMarkup(link, options), RangeError);
    }
  }
});

test('signed-in and signed-out renders apply the same panel id bounds and preserve caller options', () => {
  for (const link of [null, example]) {
    for (const number of [1, 9, 10, 99, 100, 9999, 10000, 99999, 100000, 999999]) {
      const id = `rfb-${number}`;
      const options = { id, state: 'open', signed: 'ignored', extra: { labels: ['local'] } };
      const original = structuredClone(options);
      const markup = referMarkup(link, options);
      assert.equal(markup, referMarkup(link, { id }));
      assert.ok(markup.includes(`data-signed="${link === null ? 'out' : 'in'}" data-state="closed"`));
      assert.ok(markup.includes(`aria-controls="${id}"`));
      assert.ok(markup.includes(`id="${id}" hidden`));
      assert.deepEqual(options, original);
    }
    for (const id of ['rfb-0', 'rfb-01', 'rfb-1000000']) {
      assert.throws(() => referMarkup(link, { id }), RangeError);
    }
    for (const options of [null, [], {}, { id: 1 }]) {
      assert.throws(() => referMarkup(link, options), TypeError);
    }
  }
});
