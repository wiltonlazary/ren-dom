// Checks in Chrome that what a change moved under a still pointer is hovered,
// and what it moved away is not: a press puts an item before the pressed one,
// at once, a moment later, and from a worker's view. Chrome alone leaves the
// hover where it was in the last two until the pointer moves. It exits 1 on a
// difference. Run it under the machine-wide Chrome lock:
//   flock -w 1800 "$HOME/.cache/chrome-bench.lock" node scripts/hover-check.mjs
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { withChrome } from '../node_modules/ren-canv/scripts/chrome.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
/** @param {string} contents */
const bundle = async contents => (await build({ stdin: { contents, resolveDir: root, loader: 'jsx' }, bundle: true, write: false, format: 'iife', jsx: 'automatic', jsxImportSource: 'ren-core', logLevel: 'error' })).outputFiles[0].text;
const app = `
import { $signal, $read, $write } from 'rrx-core';
import { $active, View, Action, For } from 'ren-core';
const App = ({ later }) => {
  const rows = $signal($active(), ['first']);
  const add = () => $write(rows, ['new', ...$read(rows)]);
  // timer: feature, an answer that comes later.
  const press = () => (later ? setTimeout(add, 30) : add());
  return <View style={{ width: 200 }}><For each={() => $read(rows)}>{row => <Action style={{ height: 40, hover: { background: '#ff0000' } }} onPress={press}>{row}</Action>}</For></View>;
};`;
const worker = await bundle(`${app}
import { serve } from 'ren-core/worker';
serve(() => <App later={false} />);`);
const page = await bundle(`${app}
import { connect } from 'ren-core/remote';
import { $dom, render } from 'ren-dom';
window.show = how => {
  const at = document.createElement('div');
  document.body.replaceChildren(at);
  if (how === 'worker') connect(new Worker(URL.createObjectURL(new Blob([${JSON.stringify(worker)}], { type: 'text/javascript' }))), $dom(document), at);
  else render(() => <App later={how === 'later'} />, at);
};
window.rows = () => document.querySelectorAll('[data-ren="Action"]').length;
window.over = () => [...document.querySelectorAll('[data-ren="Action"]')].filter(el => el.matches(':hover')).map(el => el.textContent).join() || 'none';
// Read a while later, with no frame asked for: one would find the hover again by itself.
// timer: feature, the time the page is left alone.
window.settled = () => new Promise(done => setTimeout(() => done(over()), 300));
`);

await withChrome(async ({ send, evaluate }) => {
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Page.navigate', { url: 'data:text/html,<!doctype html><html lang="en"><style>body{margin:0}</style><body></body></html>' });
  while ((await evaluate('document.body !== null && document.readyState === "complete"')) !== true);
  await evaluate(page);
  /** @param {string} type @param {number} x @param {number} y */
  const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: type === 'mouseMoved' ? 0 : 1 });
  let failed = false;
  for (const how of ['at once', 'later', 'worker']) {
    await mouse('mouseMoved', 500, 500);
    await evaluate(`show(${JSON.stringify(how)})`);
    while ((await evaluate('rows()')) !== 1);
    await mouse('mouseMoved', 50, 20);
    const before = await evaluate('settled()');
    await mouse('mousePressed', 50, 20);
    await mouse('mouseReleased', 50, 20);
    while ((await evaluate('rows()')) !== 2);
    const after = await evaluate('settled()');
    const ok = before === 'first' && after === 'new';
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${how}: over ${before}, then ${after}`);
    if (!ok) failed = true;
  }
  // withChrome ends the process: 1 when this throws.
  if (failed) throw new Error('the hover is not on what is under the pointer');
});
