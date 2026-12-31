# TODO

- **What lies over the page is out of place with the `layout` option.** The
  engine places every primitive as an absolute box where it would flow, and
  neither `fixed` nor its insets are written as CSS: rui-core's Dialog, Pin,
  Floater and portaled Window stand at the end of the page and make it
  longer. A Portal's own top is `relative` there (`place` in
  `src/index.js`): a Modal and a Drawer open a page's height too low, below
  the window, where scrolling does not reach, and an ActionBar stands at the
  page's bottom.
