# ren-dom

The fine-grained DOM renderer for [ren-core](https://github.com/wiltonlazary/ren-core): `$dom`
renders into the light DOM and `$shadow` into a shadow root. Both are a ren-core
`Host` (`ren-core/host`). Bindings write the DOM directly in the Render phase;
there is no virtual DOM and no diff beyond each property's previous value.
Plain JavaScript with JSDoc types, strict `tsc` checking and generated
declarations.

The package is published on npm as `@maxenve/ren-dom` under the MIT license;
install it under its import name: `npm install ren-dom@npm:@maxenve/ren-dom`.
Its one runtime dependency is ren-core (linked from the sibling
checkout, `file:../../../ren-core/wtree/_repo_`), which brings rrx-core. It can share a
page with ren-skia and ren-three: each application root has its own renderer.

```jsx
import { Root, $signal, $read, $write, $active, For, View, Label, Action } from 'ren-core';
import { $dom, $shadow, render } from 'ren-dom';

const App = () => {
  const items = $signal($active(), [{ id: 1, title: 'milk' }]);
  return (
    <View gap={8}>
      <Label text={() => `${$read(items).length} items`} />
      <Action text="Add" onPress={() => $write(items, [...$read(items), { id: Date.now(), title: 'new' }])} />
      <ul><For each={items} by={item => item.id}>{item => <li>{() => item().title}</li>}</For></ul>
      <Root id="side" renderer={$shadow({ theme: { accent: 0xff445566 } })}>{() => <Side />}</Root>
    </View>
  );
};

const main = Root({ id: 'main', target: document.body, renderer: $dom(document), children: <App /> });
// or, without an application root:
const dispose = render(() => <App />, document.getElementById('app'));
```

| Export | What |
| --- | --- |
| `$dom(document, options)` | the light-DOM Host |
| `$shadow(options)` | the Host that renders into a shadow root its application root attaches |
| `render(view, container, options)` | `mount` with `$dom` of the container's document; returns the dispose function |
| `color(argb)` | a theme color as a CSS color |

## Elements

ren-core's portable primitives (`View`, `Layout`, `Scroll`, `Label`, `Edit`,
`Action`, `Image`, `Shape`) map to DOM elements with the portable properties
of the ren-core view protocol (`data-ren="<Primitive>"`, styled by the renderer's
sheet). Any other tag is an HTML, SVG or MathML element with DOM
properties, attributes and events, made in the namespace the element it
goes into gives it (the Host's `element` hears that parent), as the HTML
parser reads markup, compiled or not, and for content a `Show`, a `For` or
a component makes later as for what is written in place. An SVG element's
name (`circle`, `image`, `filter`, `feGaussianBlur`, `foreignObject`, …)
makes it SVG wherever it stands, and `math` MathML; a name HTML shares with
SVG (`a`, `script`, `style`, `title`) is SVG inside an SVG element (not
inside a `foreignObject`): `<svg><Link /></svg>`, where `Link` returns an
`<a>`, makes an SVG link. A MathML name (`mrow`, `mi`, `mo`, …) is MathML
inside a MathML element (not inside a text integration point: `mi`, `mo`,
`mn`, `ms`, `mtext`, where HTML goes on). Anywhere else an element is
HTML. A compiled template whose root takes its namespace from where it goes
is cloned from one copy per namespace.

A primitive's `style` is ren-core's portable style, written as CSS straight
from the object (a browser reads the colors and lengths itself): the box
model's defaults are inline on every primitive as it is made (border-box;
`position: relative`, so a primitive is the containing block of its
absolute children and paints in tree order but for stacking contexts, as
the canvases place and paint them; a style that stops setting the position
gives it back; a Scroll keeps room for its bar whether or not it overflows
(`scrollbar-gutter: stable`; the sheet draws the bar as the canvases do, the
theme's `bar` wide, in WebKit and Blink by `::-webkit-scrollbar`; a browser without it, Firefox, gets the standard `scrollbar-color`, the same thumb and track, and `scrollbar-width`, thin up to a 10 px bar, only inside `@supports not selector(::-webkit-scrollbar)`, since Chrome 121+ drops its `::-webkit-scrollbar` look where either is set; a style's `scrollbarWidth` and `scrollbarColor` reach that drawing as custom properties, `--ren-bar-size` and `--ren-bars` (`'thin'`: half the bar, `'none'`: none, on the Scroll alone: the sheet starts each Scroll from the theme's; `'none'` is the standard property inline as well, so it holds without the sheet) and `--ren-thumb` and `--ren-track` (inherited, as CSS's scrollbar-color)); containers are column flex boxes, and so is an Action, its
content centered along it as the canvases lay it out; Labels keep line breaks and wrap only with
`wrap`; Actions and Edits a field high, Edits the theme's entry width at
least), so it holds without the sheet; the rest is the browser's own CSS,
grid included. The
`hover`, `press` and `focus` styles become one class per distinct set of
rules in the host's own stylesheet (`:hover`, `:active`, `:focus`). What a
change moved under a still pointer is hovered, and what it moved away is
not, though the change comes after the press (a fetch's rows, a worker's
answer): Chrome looks again only in a later frame, so after a change the
host asks for the frame that lays it out and the one after it
(`scripts/hover-check.mjs` checks it in Chrome). A
style's `ring` becomes the element's `data-ren-ring`, which the sheet
reads: an element whose ring is false shows no outline when focused, and
the browser's ring (`outline: auto`, along the corners) goes, while it
has `:focus-visible`, on those inside it marked `outer`, or, with none,
on the nearest element around it marked `inner`; without the sheet each
keeps its own. A style
overrides the shorthand props that set the same thing, and gives them back
when it stops. Names outside the vocabulary are written as CSS: the DOM
only. ren-skia and ren-three draw the same style through ren-canv.

An Edit is an `input` (a `textarea` with `lines` above 1; `size` 1 and
`cols` 1, so its width is the theme's entry, as the canvases size it): its
`disabled` and `readOnly` are the element's, and the sheet dims a
disabled one (`--ren-soft` fill, `--ren-muted` text); `secret` makes an
input `type="password"` (a textarea has none); `autosize` gives a
textarea CSS's `field-sizing: content` (with `contain: inline-size`: it
grows down only, its width its box's, as on the canvases) between its `lines` and
`autosize` rows as `min-height` and `max-height` (browsers without
field-sizing keep its `lines` rows), each row a line of its own font and
line height (`1lh`) past a field's height, and padded so its first row sits
where a one-line field's text does, less its own top border, as the
canvases size it; a `minHeight`, `maxHeight` or
`height` its style sets wins over autosize's in either order, as on the
canvases, and autosize's comes back when the style drops it; the style's `placeholderColor` is
the `--ren-placeholder` custom property, inherited, which the sheet's
`::placeholder` rule reads (`--ren-muted` otherwise; with `styles: false`
the application's CSS decides). The caret API (`setSelectionRange`,
`selectionStart`, `selectionEnd`) is the element's own. A Label's
`lines` is a line clamp (`-webkit-line-clamp` in a `-webkit-box`, and
CSS's `line-clamp`, wrapping, `overflow: hidden`); its `ellipsis` is one
line with `text-overflow: ellipsis`. A Label's `runs` are a `span` per
run in the Label's element, each with its run's style inline (the text
part of the vocabulary, as CSS; the rest inherits from the Label, whose
`white-space`, wrapping and clamp stay its own), a run's `onPress` a
`click` listener on its span (before the Label's own, as it bubbles);
`text` replaces them, as they replace `text`.

An Edit's `runs` style its value while the field stays the Edit's element
(its ref, `value`, focus and selection API, native caret, selection, IME,
undo and clipboard): a field cannot style its text, so a mirror (a `div`
with `data-ren-mirror`, `aria-hidden`, hearing no pointer) is placed
right after the field in its parent, over the field's border box by CSS
anchor positioning (`anchor-name` on the field; measured offsets where a
browser has no anchors). It copies the field's computed font, padding,
borders, color and (a textarea's) wrapping and content width, holds a
`span` per run in its style (a run's size and family stay the field's;
in a font whose bold is wider than its regular text, measured once per
font on a canvas, a weight is a stroke around the regular glyphs,
`-webkit-text-stroke` as a browser synthesizes a bold its font lacks,
which moves no glyph, and an italic wider than the regular text is left
out, so the text never leaves the caret: a monospace font keeps both
faces), and follows the field's scroll. A run's `background` is not the
mirror's (over the field it would hide the caret and the selection): it is
a layer of the field's own background, in front of the field's layers (its
computed lists) at each box of the run's span measured in the mirror
(`background-origin: border-box`, clipped to the padding box, placed again
as the field scrolls), so the native caret and selection paint over it and
the field's color stays under all; the field's own inline background
properties come back when the runs stop showing. While the runs' texts joined are the value, the field has
`data-ren-runs` and `-webkit-text-fill-color: transparent` (its caret
keeps its color; the sheet keeps selected glyphs transparent); otherwise
(a draft the view has not answered yet, a composition, a password, an
empty value for its placeholder) the mirror hides and the field shows
its own text. It resyncs on the field's `input`, focus, blur, scroll and
composition events, each property set on the Edit, a ResizeObserver's
reports and `setTheme`. ren-core never sees the mirror: `insert` moves it
with its field, `remove` and `clear` take it, `next` steps over it.

`hidden` false (or unset) gives a
primitive back the display it shows with: its style's, its clamp's, else
its base's.

### What is never written

A prop that would run script writes nothing and removes its attribute, as
null does, so no earlier value stays (no throw: the rest of the view
renders):

- an event handler given as anything but a function: any prop whose name
  starts with `on`, in any ASCII case (`onclick`, `ONCLICK`, `onload` on an
  `svg`), on any element. A function on a name the element has a handler
  property for (`onclick={fn}`, on HTML, SVG and MathML elements) is set
  there, writing no attribute; `onClick` and the other `on` + capital
  names are ren-core's handlers;
- a `javascript:` URL, as a browser's URL parser reads it (any ASCII case,
  leading C0 controls and spaces, tabs and line breaks anywhere), in any
  attribute or property whose value is a URL a browser loads, follows or
  submits to: `href` (on HTML, SVG and MathML elements), `src`, `action`,
  `formaction`, `xlink:href`, `poster`, `data`, `cite`, `background`,
  `codebase`, `classid`, `longdesc`, `manifest`, `icon`, `profile`,
  `archive`, `lowsrc`, `dynsrc`, in any case;
- an `href` a URL part (`protocol`, `hash`, `host` and the rest, on an `a`
  or `area`) makes `javascript:`: the edit is made and the href dropped;
- an SVG `animate`'s or `set`'s `to`, `from`, `by` or `values` holding a
  `javascript:` URL, which would make the link it animates live;
- `srcdoc`, in any case: an iframe's document of markup. Render the
  document's content as elements, or give the iframe a URL.

Other schemes (`data:`, `blob:`) are written as given. ren-html, which
renders through ren-dom, writes the same.

A Shape is an `svg` of one element per record (`line`, `rect`, `ellipse`,
`path`); a record's `fill` is its `fill` attribute, a color or a
`linearGradient`/`radialGradient` in the svg's `defs` in user space over
the figure's bounds, along the line the canvases take. The skews
(`skewX`, `skewY`) are CSS's `transform: skew()`, which applies after the
`translate`, `rotate` and `scale` properties.

## Options

| Renderer | Options |
| --- | --- |
| `$dom(document, options)` | `behavior` (`'app'`, the default, or `'page'`, or `{ like, …switches }`: below), `layout` (a layout engine instead of the browser's, below), `font` and `mono` (below), `theme` (token overrides, set on the host element as `--ren-<token>` custom properties, colors as CSS colors and metrics in px, every token so nothing inherits from an outer root; never on `:root` or the document), `styles` (true: a `<style data-ren-style>` inside the host element whose selectors are `[data-ren-root="<id>"] …:not([data-ren-root="<id>"] [data-ren-root] *)`, so they stop at nested roots; false: none; a string: extra CSS inside `@scope ([data-ren-root="<id>"]) to ([data-ren-root])`) |
| `$shadow(options)` | `mode` (`'open'` or `'closed'`), `document` (the document it builds in before `open`; the global one by default), and every `$dom` option (`behavior`, `layout`, `font`, `mono`, `theme`, `styles`); the root attaches a shadow root to its host element and renders into it; the stylesheet is a constructable `CSSStyleSheet` adopted by that shadow root (a `<style>` inside it where constructable sheets are missing); portals render into the shadow root |

Both hosts implement `nest()`: a `<Root>` nested in their views without a
`renderer` renders into the light DOM (`$dom` of the same document), and any
other renderer (ren-skia, ren-three) can be nested in them, since their
elements hold a nested root's host element.

### App or page (`behavior`)

A root behaves as an application by default, and as a web page with
`behavior: 'page'`; `{ like: 'app' | 'page', …switches }` sets one part on
its own (ren-core's `behaviorOf`). Each switch off does this, so it holds
with `styles: false` too:

| Switch | Off |
| --- | --- |
| `select` | `user-select: none` (and `-webkit-`) on the host element: loose text is not selectable |
| `textCursor` | `cursor: default` on the host element: no I-beam over loose text (an element's own cursor stays) |
| `selectAll` | Ctrl or Cmd+A in the root (focused in it, or nothing focused while the selection is in it or in no root): a field selects its own text; else the text opted in around the selection or the focus is selected; else nothing |
| `menu` | each delegation root cancels `contextmenu` over the root's nodes (the handlers still hear it), but in a field while `editMenu` is on |
| `editMenu` | the browser's menu is cancelled in fields too |
| `callout` | `-webkit-touch-callout: none` and `-webkit-tap-highlight-color: transparent` on the host element |

An Edit is selectable with the I-beam whatever the behavior (inline on it:
`user-select: text`, `cursor: text`; a style's own wins), and the sheet
gives the text fields the application writes (`textarea`, text `input`s,
`contenteditable`) the same where loose text has neither. The style
`select: 'text'` opts an element's text in (`user-select` and
`-webkit-user-select`, and `cursor: auto` unless the style sets a cursor,
so its text shows the I-beam and an Action inside it does not), `'none'`
out. A field is an `input`, `textarea`, `select` or `contenteditable`
element. `prevent="contextmenu"` cancels the menu whatever the behavior.
A `'page'` root writes nothing on its host element. A nested root's host
element is given back what its parent turned off (`user-select: text`,
`cursor: auto`, the callout's defaults) unless it sets its own, so a page
inside an application, or an application with the I-beam on, is not
caught by its parent's cascade.

### Text in the canvases' fonts (`font`, `mono`)

ren-skia and ren-three draw text in the typeface they are given (`font`,
and `mono` for families naming monospace) and measure it by its advances,
with no kerning or ligatures. Given the same fonts (the bytes, or a URL of
the file), a DOM root sets its text the same way, so its boxes match
theirs: `$dom(document, { font: './font.ttf', mono: './mono.ttf' })`. Each
is added to the document's fonts (`ren-<id>`, `ren-<id>-mono`) while the
root lives; the host element takes the face as its `font-family` (the
page's own font otherwise), `--ren-mono` names the monospace one (a style's
family naming monospace is written `var(--ren-mono, <family>)`), and
`font-kerning` and `font-variant-ligatures` are `none`. Measured in Chrome
(rui-show's demos): the page's Liberation Sans set text 13.6% narrower than
the canvases' DejaVu Sans; with the same face, kerning still took 0.84 px
off a 16 px sentence.

### Layout by an engine (`layout`)

By default the browser lays out the primitives from the CSS ren-dom writes.
With `layout`, a layout engine does instead: ren-canv's `Flow`, the one
ren-skia and ren-three use (Taffy by default), in this thread or in a layout
worker.

```js
import { Flow, CanvasFonts, loadLayout, remoteLayout } from 'ren-canv';
await loadLayout(); // or: new Flow(fonts, { layout: remoteLayout(worker) })
const fonts = new CanvasFonts(document.createElement('canvas').getContext('2d'), 'system-ui');
const dom = $dom(document, { layout: new Flow(fonts) });
```

- Each primitive has an item in the Flow. After every flush the Flow lays
  out what changed, and each primitive whose box moved is placed there
  (`position: absolute`, `left`, `top`, `width`, `height`). The top of a view
  keeps its place in the page (`position: relative`) and takes its
  container's content width, followed with a ResizeObserver.
- What lies over the page stands by its own insets, in CSS: a `fixed`
  primitive, and an `absolute` one that is the top of a view (a Portal's
  layer), get their `position`, insets and margin written, and only their
  `width` and `height` from the engine. The engine is given their percent
  sizes, and a size left open between two insets, in px of what they stand
  in (the viewport, or for an absolute one the positioned element around
  it), again as that changes size.
- The box model is the engine's: sizes, minimums and maximums, margins,
  gaps, flex and grid, the other positions and insets are not written as CSS
  (`zIndex` is) (state styles keep only their
  paint). Padding, borders, paint and text stay CSS, and the browser still
  draws and wraps the text.
- Text is measured by the Flow's fonts. Give it the family the page sets
  (`CanvasFonts` measures as the browser does). The browser's own line
  breaking may still differ at an edge.
- Compiled templates are built through the host calls instead of cloned, so
  every primitive has its item. HTML elements inside a primitive take no
  room.
- ren-dom does not depend on ren-canv: the option is any object with the
  Flow's calls (the `Arranger` type).
- `setTheme` reaches the layout engine: it calls the Arranger's optional
  `retheme(tokens)` (the Flow's takes the new metrics: a field's height, an
  entry's width, the text size and leading) and lays the root out on them
  at once, as the CSS takes the new tokens.

`setTheme(tokens)` on a renderer takes a new theme at once: its root's host element gets the new `--ren-*` tokens, and the view and its state stay.

## Events

`on<Name>` properties are event handlers, each run as a `$batch`. A
handler is a function: an `on*` prop given a string writes nothing (above,
"What is never written"). The DOM
renderers delegate bubbling events (`click`, `input`, `keydown`, `keyup`,
pointer, mouse and touch events, `focusin`/`focusout`, `beforeinput`,
`dblclick`, `contextmenu`): one listener per type at each delegation root (the
container a view mounts into, its shadow root for `$shadow`, a portal's
target), the handler kept on its node under the host's own key, dispatched
along `composedPath()` from the target up to that root, with `currentTarget`
set to the handler's node and `stopPropagation` honoured. A nested root has
its own host and keys, so it runs only its own handlers. Other events
(`focus`, `blur`, `scroll`, …) listen on their node. Dispose removes the
root's listeners; a delegated handler goes with its node and runs only while
its owner lives; the handlers of one row share one runner (owner and
context), kept on the node beside the handler, so binding a handler
allocates nothing. A delegated handler runs after native
listeners on its ancestors below the root, and an event dispatched on a node
outside the root (or that does not bubble) does not reach it. `prevent`
cancels default actions synchronously: ren-core event names, true for press
and submit, or `key:<key>` for one key (`key:ArrowDown`, `key:Space`)
without Ctrl, Cmd or Alt. It holds for what is in the node too, but
what takes the focus itself keeps its own press: an Edit or an Action inside
(or a field, a `<button>`, an `<a href>` or a `contenteditable` the
application writes), with what is in it. `pointerdown` there is cancelled
by its own `prevent`, or one inside it, alone.

The browser sends no focusout for an element removed or hidden while
focused. When ren-dom removes (a region, a row, a clear) or hides (`hidden`)
nodes holding the focus, it blurs the focused element first, so its
ancestors hear a bubbling `focusout` (`relatedTarget` null), once, as on
ren-canv: a wrapper hears the focus leave it. A hidden element hears its
`blur` first; a removed one hears nothing (ren-core drops its handlers
before it goes), though Chrome fires its blur. A node ren-dom moves (a keyed
row) keeps the focus it holds: it moves with `moveBefore` where the browser
has it, else the focused element takes the focus back once in place.
A `focus` and a `focusin` carry ren-core's `focusVisible`: whether the
focused element matches the browser's `:focus-visible` as the event
fires (the keyboard gave the focus, or code moved it after a key and not
after a pointer press; a text field always), so it agrees with the ring
the sheet draws.

On a primitive, `onDrop`, `onDragEnter`, `onDragOver` and `onDragLeave` are
ren-core's portable ones, mapped from the DOM's own: a drop's `files` (its
dragover accepted, its default cancelled), a drag's `files` count and
`types` (the MIME types of its file items); the DOM event rides along as
`event`. On an HTML element they stay the DOM's events.

A primitive starts no native drag, as the canvases start none (its ghost
would take the pointer from the gesture pressing there, a Carousel's swipe
or a slider's thumb): an Image is `draggable="false"`, and each delegation
root cancels a `dragstart` whose target (a selection's text) is in a
primitive, unless that primitive or one around it is `draggable="true"` or
hears `onDragStart`. The HTML the application writes (an `img`, an `a`)
keeps the browser's drags.

When the browser takes a pressed pointer back (a touch it pans or zooms
with where the style's `touchAction`, CSS's `touch-action`, lets it, a
native drag, the system), `onPointerCancel` hears the DOM's own
`pointercancel`, delegated and bubbling as the other pointer events, and no
`pointerup` follows: a drag ends on either. The canvases send the same.

The style's `textTransform` is CSS's `text-transform`, except on an Edit,
which shows its value as typed on every renderer (a browser's fields take
no inherited transform either). `display: 'contents'` is CSS's on a View,
Layout or Scroll (a leaf ignores it, as on the canvases); with the `layout` option it stays in the CSS (the rest of the
box model goes to the engine), so the children, which the engine places
against the parent, sit against the parent's element.

A primitive's `label` names it (`aria-label`; an Edit's placeholder too)
until the application gives an `aria-label` of its own, which wins while it
is set: a placeholder that changes never writes over it.

An Edit's element has `caretRow()`, as a canvas Edit: the drawn row its
caret is in and its row count, `{ row, rows }` from 0. A textarea's are
measured in a hidden copy of its text box (its font, spacing, paddings and
client width, pre-wrap): its value to the caret, then the rest in a span
that starts on the caret's row (at a wrap, the next row's start); the rows
are the copy's height in lines. Where nothing is laid out it counts the
value's own lines; an input's is row 0 of 1. `scripts/caret-check.mjs`
checks it in Chrome against the rows Chrome wraps the value into.

A primitive's `tabIndex` is its `tabindex` attribute (unset or not a
number: none), so the browser makes a View, Layout or Scroll with one
focusable and keeps one of -1 out of the Tab order; `inert` is the
`inert` attribute while true, so the browser keeps the focus, the pointer,
selection and the accessibility tree from the region, and ren-core's
`$focus` (`focusables`) passes it by. `scripts/focus-check.mjs` checks
`focusables` in Chrome against the elements Tab and Shift+Tab stop at, at
every edge the list knows (disabled, hidden, inert, a disabled fieldset,
hidden visibility, editable elements, a details' summaries).

A primitive's `dir` ('ltr', 'rtl', 'auto') is its `dir` attribute (unset:
none, its parent's), so the browser sets its text and lays it out in that
direction; with the `layout` option the Flow lays it out as the canvases
do (a right-to-left box's children from its right), and the attribute
still sets its text.

Root-wide keys (ren-core's `$keys`, the host's `listen(container, 'keys')`)
listen on the document for `keydown` while a view hears them, so they run
after the root's delegated handlers (the focused element's `onKey` first;
its `stopPropagation` keeps the key from them), and take a key whose
target is inside the view's container (its shadow root; portals into it)
or the document's body (nothing has focus). The handler gets the DOM's
`KeyboardEvent`, so `preventDefault` cancels the key's default, with
`editable` set: true when the key's target (inside a shadow root too) is
an `input`, `textarea`, `select` or contenteditable element.

Root-wide scrolls (ren-core's `$scrolls`, `listen(container, 'scrolls')`)
listen on the document for `scroll` in the capture phase (scroll events do
not bubble), and on the view's shadow root too for `$shadow` (they are not
composed), and take a scroll of the page, of an element around the
container or of one inside it; a sibling's scroll moves nothing of the
view and is left out. The handler gets the DOM's `Event`.

Root-wide presses (ren-core's `$presses`, `listen(container, 'presses')`)
listen on the document for `pointerdown` in the bubbling phase, so the
pressed node and its ancestors hear it first (their `stopPropagation`
keeps it from the root), and on the view's shadow root too for `$shadow`
(a closed one hides its nodes from the document's path). They take a
press, of any button or pointer, inside the view's container or another
delegation root of the host (a portal's target), but not in a nested
root's own nodes. The handler gets the DOM's `PointerEvent`, so ren-core's
`textAt` reads the text under it.

A node's moves (ren-core's `$moves`, `listen(node, 'move')`) are
heard by an IntersectionObserver whose root is the document and whose root
margin leaves exactly the node's box, so a move changes its ratio in the
next rendering step; the box is then measured, `{ type: 'move', x, y }`
told when its place changed, and a new observer made where it went. The
margin is taken from the root's `clientWidth` and `clientHeight`, or from
where the observer's first report puts the browser's viewport
(`rootBounds`: a gutter kept for a scrollbar, one at the left, a page in
quirks mode, a phone's page wider than its screen). On that report the box
is compared too: one that moved on (a scroll, an animation) is observed
again at each step until it rests, and at rest no observer is made. A box
partly clipped (by a Scroll) has two observers, each with a threshold on
each side of the ratio that shows: one of exactly the part that shows,
which a move together with what clips it takes some of away, and one of the
whole page, where a move into view shows more. A box that fills the view of
its Scroll shows the same part wherever it moves, so the scrolls around a
partly clipped one are heard as well: another move of it (content above it
that grows) is told once an end shows. One clipped whole is observed in the
whole page until any of it shows. It is observed at once
when in the document; a ResizeObserver observes it again at each new size
(or once it is laid out), and so do the window's `resize` and a new
`clientWidth` of the root (a scrollbar that comes or goes). A page that
turns right to left may take its scrollbar to its other side (Chrome): every
box then moves together with the viewport, which no observer reports, so one
MutationObserver a document hears `dir`, `style` and `class` change on
`<html>` and `<body>` and observes every box again when their direction did.
Without an IntersectionObserver nothing is heard.

The viewport (ren-core's `$viewport` and `$media`, the host's `viewport`)
is the window's `innerWidth` and `innerHeight`, as CSS media queries read
them, with its `prefers-color-scheme: dark` and `prefers-reduced-motion:
reduce` from `matchMedia`; the host listens to the window's `resize` and
those queries' `change` only while a view reads it.

Which way a node reads (the host's `rtl(node)`) is its computed
`direction`, a shadow root's its host's; false in a document without a
window. ren-core's worker mode tells it with the arrow keys (`Input.rtl`).

## Text actions

What an application's own menus do to text (ren-core's `EDIT`, `TEXT`,
`editOf`, `textAt`, `selectText`, `selectedText`):

- An Edit's element holds its field's actions under `EDIT`. `replace`
  puts text over the selection as a user's edit: in the focused field the
  browser's `insertText` (`delete` for an empty text), so its undo keeps it
  and its `input` fires; unfocused, or where the browser refuses it,
  `setRangeText` and an `input` event, so `onChange` hears it either way.
  A one-line field drops line breaks; a read-only or disabled one takes
  nothing. `undo` and `redo` focus the field and run the browser's own,
  telling whether it stepped; the DOM tells nothing of the history, so
  `canUndo` and `canRedo` are true. `selectAll` is the field's `select()`;
  `secret` is a password field.
- The document (or the shadow root a `$shadow` root renders into) holds
  the static text's actions under `TEXT` while a view is there. Static
  text is a Label's, or a button's own (an Action, a button or a
  `role="button"` element holding a text node of its own and no Label,
  as an Action's `text`): `at` finds the Label or button holding the
  text node the browser places a caret in under the event's point
  (`caretPositionFromPoint`, else `caretRangeFromPoint`) when that text's
  boxes hold the point, else the one around the event's target, with
  `pressed` true inside a press target (an Action, a button, a link,
  `role="button"`, found across shadow roots, so a `$shadow` root inside a
  button is in it) and for a button's own text; none inside a field (an
  input, a textarea, a select, `contenteditable`) or over no text.
  `select` gives the Label or button `user-select: text` (and
  `-webkit-`) and `cursor: text` inline and selects all of it. While it is open, its presses select and never press
  what holds it: a primary press inside is cancelled (its `pointerdown`
  and `mousedown`, so no focus or press) and starts a selection where it
  lands (Shift extends the one there), its drag selects up to the caret
  under the pointer (held by the document, since a browser drags no
  selection inside a button; a point past the text stops at its start or
  end), and the `click` of its release is swallowed; a double press
  selects the word under it (`Intl.Segmenter`'s, or the run of other
  characters there) and a triple all of the text (the run counted from
  `detail`, else by time and place, as a pointerdown carries none), a drag
  after either extends by characters, and its `dblclick` never reaches what
  holds the text; a right press inside
  keeps the selection, for a menu. A press outside it, Escape (which also
  clears the selection in it), the next `select` or its release ends this
  and puts its own inline values back. `selected` is a focused field's
  selection (none of a password field's), else the page's.
- A right press in an Edit where an application's own menu is in charge
  (the Edit or an element around it has `prevent="contextmenu"`) has its
  `mousedown` cancelled, so the field keeps its selection (Chrome would
  move the caret to the press) for the menu's Cut and Copy.

## Compiled templates

With ren-core/esbuild, a tree of intrinsic elements becomes a plan. The DOM host
implements `clone`: it keeps one copy of the plan's nodes per document
(never shared across documents or roots), clones it with
`cloneNode(true)` and walks precomputed child paths to the dynamic parts. It also implements `fill` (an only text child is the element's
`textContent`) and `clear` (a run of siblings removed at once).

## Tests

```sh
(cd ../../../rrx-core/wtree/_repo_ && npm install)   # rrx-core, ren-core, then ren-canv: their installs generate the types checked here
(cd ../../../ren-core/wtree/_repo_ && npm install)
(cd ../../../ren-canv/wtree/_repo_ && npm install)   # the layout tests use its Flow
npm install        # ren-core, rrx-core and ren-canv (linked), pinned devDependencies: esbuild, happy-dom, typescript
npm test           # declarations, tsc --checkJs --strict, the TypeScript consumers, node:test twice
```

- `test/dom.test.jsx` covers the JSX components on the DOM (happy-dom).
- `test/edit.test.jsx` covers the portable Edit and Label: a controlled
  value, disabled, readOnly, secret, the placeholder's color, autosize, a
  Label's line clamp and ellipsis.
- `test/heights.test.jsx` checks a multi-line Edit's height against Chrome
  (`test/fixtures/heights.json`, recorded by `scripts/heights-oracle.mjs`
  under the Chrome lock) over fonts, line heights, autosize, paddings and
  borders: ren-dom writes what Chrome was given, and a ren-canv Document
  lays it out at Chrome's height.
- `test/edit-runs.test.jsx` covers an Edit's runs: the mirror after the
  field and the field's transparent text, typing answered by new runs, a
  draft or a composition shown plain, secret and multi-line fields, a
  run's background as the field's first background layer at the run's box
  (and the field's own given back), a weight as a stroke and an italic left
  out in a font that would widen them, and a mirror moved, removed and
  cleared with its field in lists; the worker
  mode's (`test/remote.test.jsx`) carries the runs as data.
- `test/moves.test.jsx` covers a node's moves (`$moves`) with stand-in
  observers: the root margin of its box, a move told once and observed
  again where it went, a stale report ignored, a clipped box at its ratio,
  every step it takes into view, out of it and with what clips it, one
  larger than its view, one clipped whole waiting, one that moves at every step and the last
  step it takes, one scrolled into view, a browser's viewport apart from
  the root's client box and one that grew, a page that turns right to left, nothing observed anew at rest,
  and the stop with its owner.
- `test/list.test.jsx` counts the reconciler's DOM mutations (a
  MutationObserver) on swap, reverse, shuffle, insert, remove, append,
  prepend, clear and replace, with owned and shared elements, fallbacks,
  multi-node rows and positional For.
- `test/events.test.jsx` covers delegation (bubbling order, `currentTarget`,
  `stopPropagation`, portals, nested roots, a closed shadow root, direct
  non-bubbling events, disposal), a press `prevent` cancels around a field or an Action,
  and the root-wide keys, scrolls and presses.
- `test/text.test.jsx` covers the text actions: an Edit's (`replace`
  focused and not, line breaks, read-only, undo and redo, select all), a
  document's and a shadow root's (the Label under a pointer, none over a
  field or a press, selection opened and released, the text selected
  now), and the right press kept from moving a field's selection.
- `test/template.test.js` covers compiled templates on the DOM (the same DOM
  as the runtime path, nested dynamic parts, per-document clones, the
  Host-call build, owned lists, the worker's clones) and text bindings.
- `test/root.test.jsx` runs application roots: dom and shadow roots with
  different themes on one document, duplicate ids, graph, pending, storage,
  event and lock isolation, contexts across every construct, nested roots
  (another renderer, and the default through `nest()`), a worker-runtime
  root over a MessageChannel, and disposal that leaves no globals or
  listeners.
- `test/retire.test.jsx` covers background disposal on the DOM: list
  clears, replaces and large partial removals, positional For, content swaps with
  portals and nested roots, failing cleanups, Pending, disposal mid-drain,
  and the sweep pacing.
- `test/remote.test.jsx` and `test/mailbox.test.jsx` render the same
  components direct and in worker mode (over a MessageChannel, and once in a
  worker_threads Worker) and compare the DOM after every step, with the
  shared mailbox;
  and what crosses for a worker's nodes: the way a key's row reads, the
  focus asked for and the user's own, a pointer's box and its capture.
- `test/style.test.jsx` covers the portable style on the DOM: ren-core's
  vocabulary written as CSS, the box model's defaults on every primitive,
  state styles as classes, and the shorthand props a style overrides.
- `test/hover.test.jsx` covers the frames asked for after a change, one
  chain however many changes wait and none at rest.
- `test/behavior.test.jsx` covers the `behavior` option: an app's host
  styles (with `styles: false` too) and their removal, a page's none, each
  switch alone, Edits and the application's text fields selectable with the
  I-beam, `select: 'text'`, the context menu over nodes and in fields,
  Ctrl or Cmd+A, and nested roots.
- `test/layout.test.jsx` covers the `layout` option: each primitive at the
  box a ren-canv Document computes for the same view, changes moving only
  what moved, and fixed primitives and portals' layers at their own insets,
  as large as the viewport or the element they stand in makes them.
- `test/flow.test.jsx` covers flow control: Sequence, Times and For's
  keying modes.
- `test/transition.test.jsx` covers no tearing: stale content stays
  visible while async work runs, and `$pending` tells a change is coming.
- `test/drag.test.jsx` covers drags: a portable primitive never starts a
  native drag, the application's HTML keeps the browser's own, and a
  pointer the browser takes back arrives as `pointercancel`.
- `test/security.test.jsx` covers what is never written: `javascript:`
  URLs in every URL attribute and their browser-parsed variants, an href a
  URL part makes one, `srcdoc`, an SVG animation's `javascript:` values,
  `on*` strings in any case on HTML, SVG and MathML elements, and the
  function handlers that stay.
- `test/viewport.test.jsx` covers `$viewport` and `$media` on the window.
- `test/development.test.jsx` covers development mode: reads in component
  bodies and row callbacks, where nothing tracks them.
- `test/state-fuzz.test.js` fuzzes state values (fixed seeds) against a CSS
  Syntax model (`test/fixtures/css-syntax.js`): every state rule reads as its
  own, and the next one whole.
- `test/timers.test.js` fails a timer call that does not say why it is one.
- `test/exports.test.js` locks the public contract to
  `test/exports.lock.json`.
- `npm test` runs the `.jsx` suites twice: with the automatic runtime
  (`ren-core/loader`) and compiled by ren-core/esbuild (`ren-core/compiled`).
- `test/types/` holds TypeScript consumers (views, roots, the worker
  runtime) compiled with `tsc --noEmit`.

## Benchmarks

The [ren-bench market suite](https://github.com/wiltonlazary/ren-bench/blob/main/bench/market/README.md)
owns the keyed table comparison, pinned competitors and current results. It
loads ren-dom and ren-core through their public package entries. The
[UI suite](https://github.com/wiltonlazary/ren-bench/blob/main/bench/ui/README.md) measures worker
mode and disposal on the DOM and Skia. Run benchmark commands from ren-bench.
