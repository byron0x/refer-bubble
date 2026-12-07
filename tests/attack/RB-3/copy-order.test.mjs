import assert from 'node:assert/strict';
import test from 'node:test';
import { CLOSE_MS, SAID_MS, mountReferBubble } from '../../../site/refer/mount.js';
import { REFER_WORDS } from '../../../site/refer/words.js';
import { makeStage } from '../../public/fake-dom.mjs';

const link = 'https://app.joinhans.io/join?ref=spring24';

function openBubble(env) {
  const { document, stage } = env;
  const handle = mountReferBubble({ root: document.body, link, login: null }, env);
  const say = document.body.querySelector('.rfb-say');
  stage.press(say);
  return {
    handle, say, copy: document.body.querySelector('.rfb-copy'), panel: document.body.querySelector('.rfb-panel'),
  };
}

function expectCopy(button, text, state) {
  assert.equal(button.textContent, text);
  assert.equal(button.getAttribute('data-copy'), state);
}

test('the newest of three presses owns the feedback and its original deadline in every completion order', async () => {
  const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  for (const order of orders) {
    const env = makeStage({ clipboard: 'hold' });
    const { stage } = env;
    const { copy } = openBubble(env);
    const waiting = [0, 1, 2];
    for (let i = 0; i < waiting.length; i++) stage.press(copy);
    assert.deepEqual(stage.writeCalls, [link, link, link]);
    let deadline = null;
    for (const press of order) {
      const index = waiting.indexOf(press);
      waiting.splice(index, 1);
      stage.answer(press === 2 ? 'ok' : 'refuse', index);
      await stage.settle();
      if (press === 2) deadline = stage.now + SAID_MS;
      expectCopy(copy, deadline === null ? REFER_WORDS.copy : REFER_WORDS.copied, deadline === null ? null : 'done');
      assert.equal(stage.selected, null);
      assert.equal(stage.timerCount(), deadline === null ? 0 : 1);
      stage.advance(100);
    }
    stage.advance(deadline - stage.now - 1);
    expectCopy(copy, REFER_WORDS.copied, 'done');
    stage.advance(1);
    expectCopy(copy, REFER_WORDS.copy, null);
    assert.equal(stage.timerCount(), 0);
  }
});

test('a refusal queued before close cannot select the link or replace feedback after reopening', async () => {
  for (const reduced of [false, true]) {
    const env = makeStage({ clipboard: 'hold', reduced });
    const { stage } = env;
    const { copy, say, panel } = openBubble(env);
    stage.press(copy);
    stage.answer('refuse');
    stage.press(say);
    assert.equal(panel.hidden, reduced);
    stage.press(say);
    stage.press(copy);
    await stage.settle();
    expectCopy(copy, REFER_WORDS.copy, null);
    assert.equal(stage.selected, null);
    stage.answer('ok');
    await stage.settle();
    stage.advance(CLOSE_MS);
    assert.equal(panel.hidden, false);
    expectCopy(copy, REFER_WORDS.copied, 'done');
    stage.advance(SAID_MS - CLOSE_MS);
    expectCopy(copy, REFER_WORDS.copy, null);
  }
});

test('a newly mounted bubble may reuse its panel id while the old copy answer is still outstanding', async () => {
  const env = makeStage({ clipboard: 'hold' });
  const { stage } = env;
  const old = openBubble(env);
  stage.press(old.copy);
  old.handle.destroy();
  const fresh = openBubble(env);
  assert.equal(fresh.panel.getAttribute('id'), old.panel.getAttribute('id'));
  stage.press(fresh.copy);
  stage.answer('ok', 1);
  await stage.settle();
  stage.advance(SAID_MS - 1);
  stage.answer('refuse');
  await stage.settle();
  expectCopy(old.copy, REFER_WORDS.copy, null);
  expectCopy(fresh.copy, REFER_WORDS.copied, 'done');
  assert.equal(stage.selected, null);
  stage.advance(1);
  expectCopy(fresh.copy, REFER_WORDS.copy, null);
  assert.equal(stage.timerCount(), 0);
});
