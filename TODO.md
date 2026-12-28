# TODO

- **What lies over the page is out of place with the `layout` option.** The
  engine places every primitive as an absolute box where it would flow, and
  neither `fixed` nor its insets are written as CSS: rui-core's Dialog, Pin,
  Floater and portaled Window stand at the end of the page and make it
  longer. A Portal's own top is `relative` there (`place` in
  `src/index.js`): a Modal and a Drawer open a page's height too low, below
  the window, where scrolling does not reach, and an ActionBar stands at the
  page's bottom.
- **A box partly clipped is heard late as it comes into view.** Until it has
  moved by as much as was hidden of it, the same part of it lies in the box
  it was observed at, so `$moves` tells nothing; nor when it moves with the
  Scroll that clips it, toward its hidden side (`moving` in
  `src/index.js`). An observer of the part that shows and one of the whole
  page, each at its ratio, would hear both.
