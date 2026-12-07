import assert from 'node:assert/strict';
import test from 'node:test';
import { CLOSE_MS, mountReferBubble } from '../../../site/refer/mount.js';
import { makeStage } from '../../public/fake-dom.mjs';

const LINK = 'https://app.joinhans.io/join?ref=ada0demo';

function mount(page, login = null) {
  const root = page.document.createElement('div');
  page.document.body.appendChild(root);
  const { destroy } = mountReferBubble({ root, login, link: login ? null : LINK }, page);
  const bubble = root.querySelector('.rfb');
  const say = bubble.querySelector('.rfb-say');
  const panel = bubble.querySelector('.rfb-panel');
  return { bubble, say, panel, destroy };
}

function assertState({ bubble, say, panel }, state) {
  assert.equal(bubble.getAttribute('data-state'), state);
  assert.equal(say.getAttribute('aria-expanded'), state === 'open' ? 'true' : 'false');
  assert.equal(panel.hidden, state === 'closed');
}

test('N4–N6: Escape then Space reopens without losing focus or inheriting the first close deadline', () => {
  const page = makeStage();
  const { document, stage } = page;
  const tile = mount(page);
  stage.tab(tile.say);
  stage.key('Enter');
  const copy = tile.panel.querySelector('.rfb-copy');
  stage.tab(copy);
  assert.equal(stage.key('Escape').defaultPrevented, true);
  assertState(tile, 'closing');
  assert.equal(document.activeElement, tile.say);
  stage.advance(CLOSE_MS - 2);
  stage.key(' ');
  assertState(tile, 'open');
  assert.equal(document.activeElement, tile.say);
  assert.equal(stage.timerCount(), 0);
  stage.key('Enter');
  stage.advance(2);
  assertState(tile, 'closing');
  assert.equal(stage.key('Escape').defaultPrevented, false);
  stage.advance(CLOSE_MS - 2);
  assertState(tile, 'closed');
  assert.equal(stage.scrolls.length, 2);
  assert.equal(stage.writes.length, 1);
  tile.destroy();
});

test('N5, N6: returning focus during a pointer close does not reopen until activation', () => {
  const page = makeStage();
  const { document, stage } = page;
  const tile = mount(page);
  const outside = document.createElement('button');
  document.body.appendChild(outside);
  stage.press(tile.say.querySelector('b'));
  stage.pointerDown(outside);
  assertState(tile, 'closing');
  assert.equal(document.activeElement, outside);
  stage.advance(CLOSE_MS - 1);
  stage.tab(tile.say);
  assertState(tile, 'closing');
  assert.equal(stage.scrolls.length, 1);
  stage.reduced = true;
  stage.key('Enter');
  stage.advance(1);
  assertState(tile, 'open');
  assert.equal(document.activeElement, tile.say);
  assert.deepEqual(stage.scrolls.map(({ options }) => options.behavior), ['smooth', 'auto']);
  stage.press(outside);
  assertState(tile, 'closed');
  assert.equal(document.activeElement, outside);
  assert.equal(stage.timerCount(), 0);
  tile.destroy();
});

test('N1, N4, N11: destroying one closing bubble leaves the other close and the page listeners intact', () => {
  const page = makeStage();
  const { document, stage } = page;
  const login = document.createElement('button');
  let hostClicks = 0;
  const hostListener = () => { hostClicks += 1; };
  document.addEventListener('click', hostListener);
  const baseline = stage.listenerCount();
  const visitor = mount(page, login);
  const member = mount(page);
  stage.press(visitor.say);
  stage.tab(login);
  assertState(visitor, 'open');
  stage.press(member.say);
  assertState(visitor, 'closing');
  assertState(member, 'open');
  stage.advance(10);
  stage.key('Escape');
  assert.equal(stage.timerCount(), 2);
  member.destroy();
  member.destroy();
  assert.equal(stage.timerCount(), 1);
  assert.equal(stage.listenerCount(), baseline + 4);
  stage.advance(CLOSE_MS - 10);
  assertState(visitor, 'closed');
  stage.tab(visitor.say);
  stage.key(' ');
  assertState(visitor, 'open');
  stage.press(login);
  assertState(visitor, 'open');
  visitor.destroy();
  assert.equal(stage.listenerCount(), baseline);
  const afterTeardown = hostClicks;
  stage.click(document.body);
  assert.equal(hostClicks, afterTeardown + 1);
  assert.equal(stage.timerCount(), 0);
  document.removeEventListener('click', hostListener);
});
