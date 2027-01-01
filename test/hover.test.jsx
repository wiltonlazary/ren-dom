// What the pointer is over after a change moved things under it: Chrome finds
// it again in the rendering step after the one that laid the change out, so the
// host asks for one. scripts/hover-check.mjs checks the hover itself in Chrome.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';
import { $root, $signal, $read, $write, $dispose } from 'rrx-core';
import { View, Label, For } from 'ren-core';
import { render } from 'ren-dom';
import { closeAfter } from './fixtures/after.js';

describe('ren dom hover', () => {
  it('asks for the frame after the one that lays a change out, once however many changes wait', t => {
    const window = new Window();
    closeAfter(t, () => window.happyDOM.close());
    const document = window.document;
    /** @type {(() => void)[]} */
    const frames = [];
    /** @type {any} */ (document.defaultView).requestAnimationFrame = (/** @type {() => void} */ f) => frames.push(f);
    const frame = () => /** @type {() => void} */ (frames.shift())();
    const root = $root('hover');
    const rows = $signal(root, ['a']);
    const dispose = render(() => <View><For each={() => $read(rows)}>{(/** @type {any} */ row) => <Label text={row} />}</For></View>, document.body, { root });
    while (frames.length > 0) frame();
    /** @param {string[]} next */
    const change = next => void $write(rows, next);
    change(['b', 'a']);
    assert.equal(frames.length, 1, 'the frame that lays it out');
    change(['c', 'b', 'a']);
    assert.equal(frames.length, 1, 'one for both changes');
    frame();
    assert.equal(frames.length, 1, 'the frame after it');
    change(['d', 'c', 'b', 'a']);
    assert.equal(frames.length, 1);
    frame();
    assert.equal(frames.length, 1, 'a change meanwhile has its own frame after');
    frame();
    assert.equal(frames.length, 0, 'none at rest');
    dispose();
    while (frames.length > 0) frame();
    assert.equal(document.querySelectorAll('[data-ren="Label"]').length, 0);
    assert.equal(frames.length, 0, 'none once closed');
    $dispose(root);
  });
});
