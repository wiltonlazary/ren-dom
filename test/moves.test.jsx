// A node's moves on the DOM (ren-core's `$moves`): an IntersectionObserver
// whose root margin leaves exactly the node's box hears any move (a layout
// shift, a transform, an animation) in the next rendering step; the box is
// measured, a new place told, and observed again. happy-dom's observers
// report nothing, so the test drives stand-ins for both.

import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Window as HappyWindow } from 'happy-dom';
import { $root, $signal, $write } from 'rrx-core';
import { View, Show, $moves } from 'ren-core';
import { render } from 'ren-dom';

/** The happy-dom windows this file's tests open, each closed after its test (its window.close() frees nothing). @type {HappyWindow[]} */
const windows = [];
/** happy-dom's Window, tracked for closing. */
class Window extends HappyWindow {
  /** @param {ConstructorParameters<typeof HappyWindow>} args */
  constructor(...args) {
    super(...args);
    windows.push(this);
  }
}
afterEach(async () => {
  for (const window of windows.splice(0)) await window.happyDOM.close();
});

const setup = () => {
  const window = new Window({ width: 800, height: 600 });
  const document = window.document;
  const container = document.createElement('div');
  document.body.appendChild(container);
  /** The root's client box, which the root margin is taken from (happy-dom lays nothing out). */
  const client = { width: 800, height: 600 };
  Object.defineProperty(document.documentElement, 'clientWidth', { get: () => client.width });
  Object.defineProperty(document.documentElement, 'clientHeight', { get: () => client.height });
  /** Every IntersectionObserver made, with its options and state. @type {any[]} */
  const made = [];
  /** @type {any} */ (window).IntersectionObserver = class {
    /** @param {(entries: any[]) => void} fn @param {any} options */
    constructor(fn, options) {
      this.fn = fn;
      this.options = options;
      /** @type {any[]} */
      this.nodes = [];
      this.live = true;
      made.push(this);
    }
    /** @param {any} node */
    observe(node) {
      this.nodes.push(node);
    }
    disconnect() {
      this.live = false;
    }
    /** Reports `ratio` of its node showing in its margin (`rootBounds`, where the browser says). @param {number} ratio @param {any} [rootBounds] */
    report(ratio, rootBounds) {
      this.fn([{ target: this.nodes[0], intersectionRatio: ratio, rootBounds }]);
    }
  };
  /** @type {any[]} */
  const sizes = [];
  /** @type {any} */ (window).ResizeObserver = class {
    /** @param {(entries: any[]) => void} fn */
    constructor(fn) {
      this.fn = fn;
      sizes.push(this);
    }
    /** @param {any} node */
    observe(node) {
      this.node ??= node;
    }
    unobserve() {}
    disconnect() {}
    /** Reports the size of its first node, or of `node`. @param {any} [node] */
    report(node = this.node) {
      const r = node.getBoundingClientRect();
      this.fn([{ target: node, borderBoxSize: [{ inlineSize: r.width, blockSize: r.height }] }]);
    }
  };
  return { window, document, container, made, sizes, client };
};

/** The live observer. @param {any[]} made */
const live = made => {
  const on = made.filter(o => o.live);
  assert.equal(on.length, 1, 'one observer at a time');
  return on[0];
};

/** The page's viewport as the browser observes it, px. */
const VIEW = { left: 0, top: 0, right: 800, bottom: 600 };
/** Nothing clips the box but the viewport. */
const OPEN = { top: -Infinity, bottom: Infinity };

/**
 * A rendering step: each observer reports how much of its node (at `box`,
 * cut to `clip`) shows in its margin around the viewport `view`, at its first
 * step and when that passes one of its thresholds, as a browser's does.
 * @param {any[]} made @param {{ x: number, y: number, width: number, height: number }} box @param {{ top: number, bottom: number }} clip @param {typeof VIEW | null} [view] null: `VIEW`, which its reports do not say
 */
const step = (made, box, clip, view = VIEW) => {
  for (const o of made.filter(o => o.live)) {
    const m = o.options.rootMargin.split(' ').map(parseFloat);
    const v = view ?? VIEW;
    const bounds = { top: v.top - m[0], right: v.right + (m[1] ?? m[0]), bottom: v.bottom + (m[2] ?? m[0]), left: v.left - (m[3] ?? m[1] ?? m[0]) };
    const across = Math.min(box.x + box.width, bounds.right) - Math.max(box.x, bounds.left);
    const down = Math.min(box.y + box.height, clip.bottom, bounds.bottom) - Math.max(box.y, clip.top, bounds.top);
    const ratio = (Math.max(0, across) * Math.max(0, down)) / (box.width * box.height);
    const passed = o.options.threshold.filter((/** @type {number} */ t) => ratio >= t).length;
    const was = o.passed;
    o.passed = passed;
    if (was === passed) continue;
    // A side of which the margin leaves nothing is told as empty.
    const right = Math.max(bounds.left, bounds.right);
    const low = Math.max(bounds.top, bounds.bottom);
    o.report(ratio, view === null ? null : { ...bounds, right, bottom: low, width: right - bounds.left, height: low - bounds.top });
  }
};

describe('ren dom moves', () => {
  it('hears a move for any reason, told once, and observes the box again where it went', () => {
    const { container, made, sizes } = setup();
    const root = $root('app');
    const open = $signal(root, false);
    /** @type {any} */
    let target = null;
    /** @type {string[]} */
    const heard = [];
    const Follow = () => {
      $moves(target, e => heard.push(`${e.type} ${e.x},${e.y}`));
      return <View />;
    };
    render(() => (
      <View>
        <View ref={n => (target = n)} />
        <Show when={open}>
          <Follow />
        </Show>
      </View>
    ), container, { root });
    const box = { x: 100, y: 50, width: 80, height: 30 };
    target.getBoundingClientRect = () => ({ ...box, left: box.x, top: box.y, right: box.x + box.width, bottom: box.y + box.height });
    // Heard from a node in the document: observed at once; the ResizeObserver's first report, of the same size, changes nothing.
    $write(open, true);
    const first = live(made);
    sizes[0].report();
    assert.equal(live(made), first);
    assert.deepEqual(first.options.threshold, [1]);
    assert.equal(first.options.rootMargin, '-50px -620px -520px -100px', 'the root leaves exactly its box');
    assert.equal(first.options.root, target.ownerDocument);
    first.report(1);
    assert.deepEqual(heard, [], 'placed where it was: no move');
    // The content above grows: the box moves down, so less of it is in the margin.
    box.y = 90;
    first.report(0.4);
    assert.deepEqual(heard, ['move 100,90']);
    const second = live(made);
    assert.notEqual(second, first);
    assert.equal(second.options.rootMargin, '-90px -620px -480px -100px', 'observed where it went');
    second.report(1);
    // A transform moves it across by a pixel.
    box.x = 101;
    second.report(0.98);
    assert.deepEqual(heard, ['move 100,90', 'move 101,90']);
    // A stale report from a replaced observer is not heard.
    second.fn([{ target, intersectionRatio: 0.5 }]);
    assert.deepEqual(heard, ['move 100,90', 'move 101,90']);
    $write(open, false);
    assert.equal(made.filter(o => o.live).length, 0, 'stopped with its owner');
  });

  it('observes a clipped box at its ratio, and one clipped whole until any of it shows', () => {
    const { container, made, sizes } = setup();
    /** @type {any} */
    let target = null;
    /** @type {number[]} */
    const heard = [];
    const Follow = () => {
      $moves(target, e => heard.push(e.y));
      return <View />;
    };
    render(() => (
      <View>
        <View ref={n => (target = n)} />
        <Follow />
      </View>
    ), container);
    const box = { x: 0, y: 0, width: 100, height: 40 };
    target.getBoundingClientRect = () => ({ ...box, left: box.x, top: box.y, right: box.x + box.width, bottom: box.y + box.height });
    // Heard before it was in the document: observed once laid out.
    assert.equal(made.length, 0);
    sizes[0].report();
    live(made).report(0.5);
    const half = live(made);
    assert.deepEqual(half.options.threshold, [0.5, 0.5001], 'heard when more or less of it shows');
    half.report(0.5);
    box.y = -30;
    half.report(0.2);
    assert.deepEqual(heard, [-30]);
    live(made).report(0);
    assert.deepEqual(live(made).options.threshold, [1e-7], 'clipped whole: heard when any shows');
    live(made).report(0);
    assert.equal(made.filter(o => o.live).length, 1, 'and waits');
    box.y = 10;
    live(made).report(0.3);
    assert.deepEqual(heard, [-30, 10]);
  });

  /** A box that hears its moves, in the page. @param {{ x: number, y: number, width: number, height: number }} box */
  const follow = box => {
    const { window, document, container, made, sizes, client } = setup();
    /** @type {any} */
    let target = null;
    /** @type {number[]} */
    const heard = [];
    const Follow = () => {
      $moves(target, e => heard.push(e.y));
      return <View />;
    };
    render(() => (
      <View>
        <View ref={n => (target = n)} />
        <Follow />
      </View>
    ), container);
    target.getBoundingClientRect = () => ({ ...box, left: box.x, top: box.y, right: box.x + box.width, bottom: box.y + box.height });
    sizes[0].report();
    return { window, document, made, sizes, client, heard };
  };

  it('keeps up with a box that moves on by more than its size at every step, and hears it move once it rests', () => {
    const box = { x: 10, y: 500, width: 2, height: 2 };
    const page = OPEN;
    const { made, heard } = follow(box);
    step(made, box, page);
    // The page scrolls, past the viewport's edge too.
    const scrolled = [];
    for (let i = 0; i < 8; i++) {
      box.y -= 90;
      scrolled.push(box.y);
      step(made, box, page);
    }
    assert.deepEqual(heard, scrolled);
    for (let i = 0; i < 3; i++) step(made, box, page);
    box.y += 2;
    step(made, box, page);
    assert.deepEqual(heard, [...scrolled, box.y], 'moved after the scroll');
    for (let i = 0; i < 3; i++) step(made, box, page);
    assert.equal(made.filter(o => o.live).length, 1);
    const n = made.length;
    for (let i = 0; i < 3; i++) step(made, box, page);
    assert.equal(made.length, n, 'at rest nothing is observed anew');
  });

  it('hears a box scrolled into view wherever that is, and its moves from there', () => {
    const box = { x: 10, y: 1300, width: 2, height: 2 };
    const region = { top: 100, bottom: 400 };
    const { made, heard } = follow(box);
    for (let i = 0; i < 3; i++) step(made, box, region);
    const n = made.length;
    box.y = 900;
    step(made, box, region);
    assert.deepEqual([heard, made.length], [[], n], 'still out of view: it waits');
    box.y = 300;
    step(made, box, region);
    assert.deepEqual(heard, [300]);
    for (let i = 0; i < 3; i++) step(made, box, region);
    box.y = 302;
    step(made, box, region);
    assert.deepEqual(heard, [300, 302]);
  });

  it('comes to rest wherever the browser takes the viewport to be, and hears a move from there', () => {
    /** The viewport observed where the root's client box is 800 by 600; null: that box, but its reports do not say so. @type {Record<string, typeof VIEW | null>} */
    const views = {
      'the client box': VIEW,
      'a gutter kept for a scrollbar': { ...VIEW, right: 785 },
      'one at both edges': { ...VIEW, left: 15, right: 785 },
      'a scrollbar at the left': { ...VIEW, left: 15, right: 815 },
      'a page in quirks mode, its client height its content\'s': { ...VIEW, bottom: 200 },
      'not said': null,
    };
    for (const [what, view] of Object.entries(views)) {
      const box = { x: 100, y: 50, width: 2, height: 2 };
      const { made, heard } = follow(box);
      for (let i = 0; i < 10; i++) step(made, box, OPEN, view);
      const n = made.length;
      for (let i = 0; i < 20; i++) step(made, box, OPEN, view);
      assert.equal(made.length, n, `${what}: at rest nothing is observed anew`);
      for (const [x, y] of [[102, 50], [102, 52], [100, 52]]) {
        Object.assign(box, { x, y });
        const told = heard.length;
        for (let i = 0; i < 6; i++) step(made, box, OPEN, view);
        assert.equal(heard.length, told + 1, `${what}: moved to ${x}, ${y}`);
      }
    }
  });

  it('comes to rest where its margin leaves out what it was taken from', () => {
    // A browser that does not say where its viewport is, and one whose margins are scaled.
    const box = { x: 100, y: 50, width: 2, height: 2 };
    const { made } = follow(box);
    const scaled = () => {
      for (const o of made.filter(o => o.live)) {
        const everywhere = parseFloat(o.options.rootMargin) >= 1000000;
        if (o.passed !== undefined) continue;
        o.passed = everywhere ? 1 : 0;
        o.report(everywhere ? 1 : 0, null);
      }
    };
    for (let i = 0; i < 12; i++) scaled();
    const n = made.length;
    for (let i = 0; i < 20; i++) scaled();
    assert.equal(made.length, n);
    assert.equal(made.filter(o => o.live).length, 1);
  });

  it('hears the last step of a box that moves evenly by less than its size', () => {
    for (const steps of [1, 2, 3, 4, 7]) {
      const box = { x: 10, y: 100, width: 100, height: 40 };
      const { made, heard } = follow(box);
      for (let i = 0; i < 3; i++) step(made, box, OPEN);
      for (let i = 0; i < steps; i++) {
        box.y += 10;
        step(made, box, OPEN);
      }
      for (let i = 0; i < 3; i++) step(made, box, OPEN);
      assert.equal(heard.at(-1), box.y, `${steps} steps`);
      assert.equal(new Set(heard).size, heard.length, 'each place told once');
    }
  });

  it('hears a small move once the viewport grew, or lost its scrollbar', () => {
    const grown = { ...VIEW, right: 1200, bottom: 900 };
    const wider = { ...VIEW, right: 815 };
    /** @type {[string, typeof VIEW, (f: any) => void][]} */
    const changes = [
      ['a larger window', grown, f => {
        Object.assign(f.client, { width: 1200, height: 900 });
        f.window.dispatchEvent(new f.window.Event('resize'));
      }],
      ['no scrollbar', wider, f => {
        f.client.width = 815;
        f.sizes[0].report(f.document.documentElement);
      }],
    ];
    for (const [what, view, change] of changes)
      for (const [x, y] of [[102, 50], [100, 52]]) {
        if (view === wider && y !== 50) continue;
        const box = { x: 100, y: 50, width: 2, height: 2 };
        const f = follow(box);
        for (let i = 0; i < 3; i++) step(f.made, box, OPEN);
        change(f);
        for (let i = 0; i < 3; i++) step(f.made, box, OPEN, view);
        assert.deepEqual(f.heard, [], `${what}: it did not move`);
        Object.assign(box, { x, y });
        for (let i = 0; i < 3; i++) step(f.made, box, OPEN, view);
        assert.deepEqual(f.heard, [y], `${what}: moved to ${x}, ${y}`);
      }
  });
});
