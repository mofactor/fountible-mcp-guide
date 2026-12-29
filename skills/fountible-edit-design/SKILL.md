---
name: fountible-edit-design
description: "Change existing Fountible layers — restyle, retext, recolor, reparent, duplicate, delete — batched into single changes with edit_nodes."
when_to_use: "TRIGGER on 'change the heading', 'make this dark', 'move that into the card', 'fix the spacing', 'delete the third column', 'bold that word', 'swap the gradient' — any modification to something already on a Fountible canvas."
---

# Editing layers

Everything goes through `edit_nodes`, which takes a batch of `ops`.

## The rule that prevents the worst mistake

**`set_classes` replaces the WHOLE class list.** Not a merge, not a patch.

So: `read_node` first, take the current list, apply your change to it, and send
the complete intended result. Writing a class list from memory silently strips
every utility you didn't think to include — spacing, responsive variants,
hover states — and it looks like the design "broke for no reason".

## Batch, always

One call with twenty ops is one live update on the user's screen and one change
to take back. Twenty calls is twenty of each. There is a per-call op cap; split only
when you actually hit it.

## The ops

**Text**
- `set_text` — replaces characters, preserving inline formatting where the diff
  anchors.
- `format_text_range` `{start, end, prop, token}` — styles a *character range*
  using UTF-16 offsets. Props: `fontWeight`, `fontStyle`, `textDecoration`,
  `textColor`, `fontSize`, `fontFamily`, `letterSpacing`, `textTransform`,
  `background`. An empty token clears the prop. This is how you bold one word.

**Style**
- `set_classes` — see above.
- `set_style` `{prop, token, bp?}` — one property, optionally per-breakpoint.
- `set_prop` — structured props, including the paint arrays: `fills` (on a text
  node this **is** the glyph paint) and `strokes` (gradient borders and vector
  strokes; solid/linear/radial, paired with width tokens).
  A key no layer has is refused, so read the reply.
- `set_point_radius` `{id, radius}` or `{id, radii}` — rounds the corner
  **points** of a path layer, like the Corner radius field of the point panel.
  `radius` is one px value for every corner; `radii` is one per point in
  drawing order (`0` = sharp). `read_node` lists a rounded path's points. A
  `rounded-*` class does not round a path.
- `set_shader_params` — merges validated shader knobs.
- `set_video` — merges a video layer's playback settings: `startAt` (ms into
  its film before it plays), `loop`, `muted`, `volume`, `autoplay`,
  `controls`. Never the clip itself. A button that plays or pauses it is
  `make_interactive` with `video` (below).

**Images**
- `remove_image_fill` removes real image entries while preserving other fills.
  Never fake this by writing `backgroundImage`: `read_node` *renders* structured
  fills as derived `backgroundImage` CSS for readability, but that is output,
  not input.
- `set_prop` **cannot write an image source.** `src`/`srcFull` are refused. Use
  the image tools; an image fill needs a real `asset:`, `data:`, or `https:`
  source.

**Structure**
- `rename`, `set_visible`
- `reparent` `{parentId, index?}` — `index` reorders a child inside its parent.
- `move` `{id, x, y}` — the only way to reposition a top-level layer (one whose
  outline line shows `@ (x, y)`), in those same coordinates; a layer marked
  `in section` is relative to that section. `left-`/`top-` classes and
  `set_prop` do **not** move a top-level layer, and are refused or flagged.
- `duplicate` `{id, x?, y?}` — a top-level copy lands at `x`/`y`, or in free
  space to the right of its source. The reply prints where each copy landed.
- `group` `{ids, name?}` — ⌘G: puts layers that share a parent in a Group, in
  place. A Group has no fill or layout of its own and always hugs what it holds,
  so it beats a wrapper frame when layers only need to stay together (two
  vectors that form one mark, an icon and its badge, shapes that move as one).
  It takes `ids`, not `id`, and the reply gives the new Group's id. Send it in a
  call that does not also edit those layers.
- `section` `{ids, name?}` — wraps top-level layers in a new canvas Section
  (Figma's labeled region for organizing frames), in place, with a 120px margin.
  The layers must all be on the page or all in one section; sections never
  nest, so layers taken out of a section land in a new one beside it. It takes
  `ids`, and the reply gives the new Section's id and box. Send it in a call
  that does not also edit those layers. A Section is canvas chrome: never use
  one inside a design. By default keep its edges at least as roomy as the gaps
  between its layers: when they sit farther apart than 120px, push the edges
  out to about that gap with `resize`, unless the user wants a snugger fit.
- `resize` `{id, x?, y?, w?, h?}` — sets a Section's edges, like dragging them.
  The layers in it stay where they are on the canvas (their in-section x/y
  change), so pushing every edge out by N (`x-N`, `y-N`, `w+2N`, `h+2N`) gives
  them N more room on every side. A Section never grows on its own, and it takes
  no classes: `set_style`/`set_classes` on one are refused.
- `ungroup` `{id}` — ⌘⇧G: releases a group's, frame's or Section's layers in
  place and removes the container (a frame's own fill and border go with it).
- `delete`

To arrange frames in a row or grid, work out each `x`/`y` from the sizes in the
outline and send one `move` (or `duplicate` with `x`/`y`) per frame in a single
call. Never report a position you did not read in a reply or in the outline.

`reparent`, `ungroup` and `delete` are the destructive ones — they are what makes
`edit_nodes` report `destructiveHint: true`. Be sure before you send them, and
say what you removed.

## Things that will bite you

- **Per-op results.** A batch can partly apply. Read every result; don't assume
  success from the absence of an error.
- **`skipped — edited by the user`** means a human touched that subtree
  mid-flight. Not retryable. Report it.
- **The pointer-events policy applies to edits too.** A class batch that turns
  an absolute layer into a full-cover overlay must also declare
  `pointer-events-none` or `pointer-events-auto`.
- **Introducing a colour you'll reuse?** `create_variable` first, then use the
  utility it mints. See `fountible-tokens`.

## Flattening to a picture: `rasterize_layer`

`rasterize_layer{nodeId}` turns a layer into one picture of itself, in place
(Figma's Rasterize selection): a frame with everything inside it, text, a
vector, a shader or a live code layer becomes a plain image layer with the same
name, spot and place in the layer order, and looks the same. Use it when
someone wants a still of a live or 3D layer (a file thumbnail, a poster frame)
or a heavy group made light.

- It is destructive: what was inside stops being editable. The user can take it
  back with ⌥⌘Z. Use the id the reply gives from then on.
- The picture is what the layer shows right now, at 2×.
- It refuses, with the reason, a layer that the timeline, an effect or a motion
  path moves, a mask or a layer under one, a main component, a slide, a section
  and a layer inside a component instance.
- The file has to be the one on screen in Fountible.

## Making it work: `make_interactive`

Tabs, accordions / FAQs, dropdown menus, toggles / switches and hoverable
cards can actually work in Preview and while presenting. Build them as ONE
container frame — the triggers as plain layers, one panel per trigger, only the
active panel visible, the active trigger styled differently — then call
`make_interactive` with that frame's `nodeId` (and `pattern` if you know it).
For everything but hover, the frame becomes a component and a linked instance
with a **new id** takes its place: use the returned id afterwards. A refusal
says what to restructure.

**A layer that controls a video.** "Make this button play the video",
"restart the video when I click the logo": call `make_interactive` with that
layer as `nodeId` and `video: {id, action, trigger?}` — `id` is the video
layer, `action` is `play`, `pause`, `toggle` (play/pause) or `restart`, and
`trigger` is `click` (default) or `hover` (acts while hovered, put back on
leave). Both layers must be on the same frame. Nothing is converted or moved,
and the frame's animations keep running alongside. `play` and `toggle` make a
clip that starts by itself wait for the layer instead (the reply says so;
`set_video` `autoplay: "enter"` undoes it). Calling again for the same layer,
video and trigger replaces the link; `action: "none"` removes it.

**A layer that controls the frame's animation.** "Restart the animation when I
click this", a Replay or Play/pause button, "this plays silent, with a Restart
with sound button": call `make_interactive` with that layer as `nodeId` and
`animation: {action?, sound?, trigger?}` — `action` is `play`, `pause`,
`toggle` (play/pause) or `restart`, `sound` is `on`, `off` or `toggle` (a mute
button), and `trigger` is `click` (default) or `hover`. No id is needed: it is
always the animation of the frame the layer sits on (its timeline and timed
effects). A click that turns the sound on makes that animation **start silent**
in Preview and on shared links until then (`startSilent: false` keeps the sound
on from the start); the timeline and video exports always play the sounds.
Design the button as a real layer first, then link it. Calling again for the
same layer and trigger replaces the link; `action: "none"` removes it.

**A click that opens another frame** (Figma's "Navigate to"). "A See animated
button that opens the animated frame", a nav link, Next / Back buttons between
screens: call `make_interactive` with the button as `nodeId` and
`goTo: {frameId}` — `frameId` is a top-level frame (or a section) on the same
page, from the canvas outline. In Preview and on shared links a click on the
button then shows that frame from its start; the frame the button sits on
starts over. Nothing is converted or moved. One per layer: calling again
replaces it, and `frameId: "none"` removes it. `read_node` on the button says
where it goes. In a build, `frameId` may be a frame of another of its pages;
elsewhere it does not open other pages of the file.

**A click that opens a website, an email or a phone number.** "Link the
Instagram icon to my profile", "make the number call us": the same call with
`goTo: {url}`, as people write it — `instagram.com/me`, `me@site.com`,
`+90 555 123 45 67`. The answer gives the exact address it set. Only an address
the user gave: ask for a missing one, never make one up. A layer has one link,
so it takes the place of a link to a frame (and the other way round), and
`frameId: "none"` removes it too. On the finished site a new link to a website
opens in a new tab; `goTo: {url, newTab: false}` keeps it in the same one. Say
`newTab` only when the user does.

**Where the prototype begins** (Figma's "flow starting point"). "Start the
prototype on this frame", "call this flow Checkout": call `make_interactive`
with the frame as `nodeId` and `flowStart: {name}` (leave `name` out for the
next free "Flow 1", "Flow 2", …; calling again with a name renames it;
`{remove: true}` takes it away). It goes on a top-level frame or a frame
directly in a section, one per frame, never in a slide deck. With nothing
selected, Preview opens a page on its first flow starting point in reading
order, and each one can be shared as its own preview link. The canvas outline
and `read_node` show which frames are one.

## Reusable parts: `create_component`

Only when the user asks for a component, variants or a reusable part, or for a
film's clip that needs its own timeline. A part that merely repeats stays plain
layers, in a design system file too: samples and options aren't final, and the
user has to find and delete every extra component. Look with `list_components`
first: a part like one the file has gets a new version (`add_variants`), not a
second component.

`create_component` turns one container (`nodeId`: a frame, stack or grid; a
group is converted first, as ⌘⌥K does) into this file's own component, in
place. Pass `copies` with the ids of near-identical layers elsewhere and each
becomes a linked instance that keeps its own text, images, classes and
visibility as overrides. A copy whose structure differs is skipped, untouched,
with the reason. A lone text or image layer is refused, and a bare text link
or button imports as one text layer: build each repeated nav item or button
as a flex box with its label in an inner element
(`<a class="inline-flex items-center"><span>Home</span></a>`), then link
them. `name` names the component.

- **New ids.** The main keeps `nodeId` and moves to the component's own canvas;
  a linked instance with a **new id** takes its place, and each converted copy
  gets a new id too. The reply lists them as `old → new`: use those afterwards.
- **Main vs instance.** Editing the main, or layers inside it, changes every
  instance. Editing an instance's layers changes only that copy. A design
  duplicated with `duplicate` still shares the same mains, so to change one
  design only, edit its instances. `delete` inside an instance is skipped: hide
  the layer with `set_visible` instead. `delete` of a main is skipped too:
  delete its instances.
- **Structure first.** Layers can't be added inside an instance, only to the
  main. Finish adding and removing items before you componentize. Never
  componentize the tabs, accordion items, dropdown items, triggers or panels of
  a frame you will make interactive: `make_interactive` needs them as plain
  layers, an instance can't be detached, and it makes the frame a component
  itself. Repeats inside one panel may become components, before
  `make_interactive`. A part of a main that already has instances can't
  become a component (those instances would lose their own changes).
- **Reuse.** `list_components` lists this file's components (id, name, main,
  size, instance count, variants). `insert_component` places a linked instance
  by id or name, inside `parentId` (at `index`) or at `x`/`y`, and `variant`
  places it at one of the component's values (below). A team library's
  components go through `insert_library_component` instead (→ `fountible-tokens`).
- `read_canvas_outline` marks an instance root `of "<name>"` and a main
  `[main of "<name>"]`.

## Versions of one part: `add_variants`

Versions of ONE part (a logo on light and on dark, mark only, wordmark; a
button's sizes or states) are ONE component with variants, never a separate
component per version. Alternative designs to choose between (three hero
options) stay separate frames.

Build the base once with every layer any version needs, `create_component` it,
then call `add_variants` `{component, values}` with all the value names in
order, e.g. `["On light", "On dark", "Mark only", "Wordmark"]`. For a new
property the first value is the default: what the main shows now. `property`
names the property (default: its only variant property, else a new `Variant`;
a name it doesn't have yet adds that property, such as `Size`), and `rename`
takes `[{from, to}]` pairs for values it already has. Names it already has are
kept, so calling it again with them just lists the previews.

- **Style a value through its preview.** Every value but the default gets a
  preview beside the main on the component's canvas, and the reply lists each
  preview's id and its layers' ids. `edit_nodes` on a preview or its layers
  (`set_classes`, `set_style`, `set_prop` fills and strokes, `set_text`)
  changes that value for every instance showing it. The preview's own classes
  set the value's size, background and radius.
- **Shared layers.** All values share the main's layers. `delete` or
  `set_visible` false on a layer inside a preview hides it in that value only
  (in an instance, `delete` is skipped). A layer only some values show goes in
  the main, hidden in the other previews. Editing the main changes every value.
- **Place and switch.** `insert_component` with `variant` places an instance at
  a value: `"Mark only"`, or `"Variant=On dark, Size=Large"` when the component
  has several properties (a boolean takes On or Off). `set_variant`
  `{ids, variant}` switches instances already placed. Each keeps its own
  overrides, and one placed on the canvas takes that value's size unless it
  was resized by hand. Previews, mains, plain layers and instances nested in
  another instance are skipped, with the reason.
- **Find them later.** `list_components` prints each property's values, its
  default, and the preview id for every other value. `read_canvas_outline`
  marks the value an instance shows (`[Variant=On dark]`) and a preview
  (`[preview of Variant=On dark]`). A preview is not one more copy: editing it
  restyles that value everywhere.

## Making the states play: `set_variant_switches`

A button's Hover and Pressed looks, a card that lifts on hover, a chip that
turns on when clicked: once the values exist (`add_variants`), wire them with
`set_variant_switches` `{nodeId, add, update, remove}` on the component's main,
its root for the whole component or a layer inside it. Each switch in `add`
takes a `trigger` (`hover` and `press` go back when the pointer leaves or lets
go; a second `click` goes back to the value the main shows, and `clickAgain`
names another value or `"nothing"` to stay), `changeTo` (a value name, or
`"State=Hover"` when the component has several properties) and an optional
`transition`:
`{type: "spring", time, bounce}` (default 0.3 s and 0.2),
`{type: "ease", duration, curve}`, or `{type: "auto"}` for the pattern's own
timing.

- **Change and remove by id.** `update` takes `[{id, ...}]` and changes only
  the fields given; `remove` takes ids. A call with only `nodeId` lists a
  layer's switches and their ids, and so does `read_node`.
- **On the main.** A switch works in every state, so a preview's layer edits
  its main. An instance's layer is refused: pass its main's layer instead.
- **Where they show.** They play in Preview and while presenting, and the
  canvas draws each as an arrow from the main to its value's preview. Tabs,
  an accordion, a dropdown or a toggle drawn as one frame still go to
  `make_interactive`.
