---
name: fountible-motion
description: "Animate Fountible layers: preset effects with per-letter splits, declarative keyframe timelines, and motion-path travel along a curve."
when_to_use: "TRIGGER on 'animate', 'add motion', 'make it fade / slide / bounce / spin / orbit', 'stagger the letters', 'add a timeline', 'make it arc across the screen', 'text on a curve'."
---

# Motion

Pick the simplest tool that does the job.

```
A preset?                → set_animation
Precise keyframes?       → set_timeline
Travelling along a curve? → follow_path   (letters bending along it? → text_on_path)
Weight and physics?      → bake_motion   (when it is in your tools)
```

## 1. `set_animation` — presets

Categories: **Enter** (fade-in, slide-in, scale-in, blur-in, rotate-in,
flip-in), **Text** (letters-fade-in, letters-rise, mask-reveal, words-fade-in,
letters-flip, letters-scale, letters-wave, letters-glow), **Emphasis** (grow,
shrink, wiggle), **Loop** (spin, pulse, float), **Scroll** (parallax).
Triggers: `load`, `inView`, `hover`, `press`, `loop`, `scroll`.

`scroll` ("While scrolling") has no clock: the effect follows the layer as it
crosses the screen and plays backward when the page is scrolled back up, so
`duration`, `delay` and `loop` do not apply to it.

`inView` and `scroll` also take **`offset`** and **`replay`**. `offset` is how
much more scrolling before the effect starts, as a percentage of the screen's
height: `0` (the default) starts as soon as the layer shows, `25` a quarter of
a screen later, a negative number sooner. `replay: true` on `inView` plays the
effect again every time the layer comes back on screen (default: once);
`replay: false` on `scroll` plays it through once and leaves it finished
(default: it rewinds on the way back up). Leave both alone unless the user asks
for them.

`params` sets a preset's own knobs (the tool's schema lists them per preset).
**letters-glow** is per-letter color: each letter lights up in `params.color`
(hex, default Fountible orange) with a `params.glow` px glow and cools back to
the text's own color, one after another by the stagger. `params.fade: true`
makes each letter appear as it lights, so a delay and stagger matched to the
typing give hot type.

**Per-letter motion:** apply the effect to the **text layer** and pass
`split: {by: "chars" | "words"}` with a `stagger`. The split happens only
during playback, so the layer stays one editable text layer the user can
double-click and retype. Do not pre-split text into separate layers to get this
effect — that destroys editability.

`stagger` without `split` needs two or more real child nodes.
`wrap: "clip"` plus a translateY effect gives the mask-reveal look.

`clear: true` removes authored motion — that's why this tool reports as
destructive.

## 2. `set_timeline` — declarative keyframes

On a **top-level frame, stack or grid only**. It replaces the same-named clip's
tracks, so re-running it is an update, not an append.

**To fix or tweak part of an existing clip**, pass `merge: true` with ONLY the
tracks you change (plus `removeTracks: [{nodeId, channel}]`): every other track,
the audio and the loop stay as they were. Never rewrite a whole clip to fix one
moment, and never refuse a small fix because the clip is large.

**Channel semantics are what models get wrong:**

| Channel | Meaning |
| --- | --- |
| `x`, `y` | px **offsets** from the designed position. `0` = at rest. |
| `rotate` | degree **offset**. |
| `scale`, `scaleX`, `scaleY` | **multipliers**. `1` = at rest, not `100`. |
| `opacity` | **absolute** 0–1. |
| `width`, `height`, `cornerRadius` | absolute px; resize about the transform origin |
| `fill`, `stroke` | CSS colours; only on layers with a *solid* fill/stroke |
| `textOffset` | fraction a text run has slid along a `text_on_path` curve; deliberately unclamped, so `-0.4 → 1.4` scrolls a headline on from before the start and off past the end, and `0 → 1` on a closed ring orbits once |
| `count` | the **number a text layer displays** at that time: `0 → 84320` counts up. The format comes from the layer's own designed text — prefix, suffix, thousands separators and decimal places are kept, so `$84,320` shows `$42,160` halfway. Set the layer's text to the final number first; needs plain text (no inline-formatted ranges) holding exactly one number, not on a curve — a number inside a sentence goes in its own text layer |
| `textReveal` | typing: the **fraction 0–1** of a text layer's characters shown from the start. `0` = none, `1` = all, not `100`. The untyped rest keeps its space, so nothing around it shifts. Linear ease reads as steady typing. Add `caret: true` to the track for a blinking cursor that follows the typed text: solid while it types, blinking while it rests. Not for text on a curve |
| `morph` | a VECTOR layer's **shape** becomes other shapes: each keyframe value is the **id of a vector layer** whose shape it takes then (its own id for its own shape), fitted into the layer's box so it changes in place — play icon → pause, blob → blob, circle → star. Make the targets as their own vector layers first, then hide or delete them; the track keeps their shapes. One-path vectors only (flatten artwork whose parts carry their own paints) |
| `gradient` | a box's or gradient text's **background gradient** moves: each keyframe value is a **CSS gradient** — `linear-gradient(…)`, `radial-gradient(…)` or a `repeating-` one — or `"design"` for the layer's own fill. Angle, radial center and size, stop positions and colors all blend (colors via `color-mix`), so a slow angle drift, a hue shift or a light sweep across a headline is two or three keyframes. One kind per track (all linear or all radial). Not for vectors, images or a stack of several fills |
| `draw` | a stroke that draws itself: the **fraction 0–1** of a vector layer's stroke drawn from the start of its path. `0` = nothing, `1` = the whole stroke (the design), not `100`; `0 → 1` draws it on, `1 → 0` erases it. Vector layers only — paths, lines, ellipses, polygons, stars, icons, inserted SVG — with a visible, undashed stroke. Frames and rectangles are refused: their strokes are CSS borders with no path, so draw the outline with `insert_svg` instead. The fill is not affected (give the shape no fill for a pure line-draw); a layer with several paths draws them together |
| `clipTop`, `clipRight`, `clipBottom`, `clipLeft` | wipes and reveals on any layer: the **percentage 0–100** of the layer clipped away from that edge. `0` = that edge not clipped (the design), `100` = clipped all the way across, not `1`. The channel names the edge that is *hidden*, so the reveal travels from the opposite one: `clipRight` `100 → 0` wipes in from the left, `clipBottom` `100 → 0` from the top down; `0 → 100` wipes out. Key several edges together for other reveals (`clipLeft` and `clipRight` `50 → 0` opens from the center). Children and shadows are clipped with the layer and nothing around it shifts. Refused on a layer clipped by a vector mask — wipe the frame or group around it instead |
| `goo` | liquid / metaball merges: the **goo radius in px** of a *container* (frame or group, no fill of its own) — its layers melt into one another where they come close and keep their colors. Key the container, not its children: roughly `8–20` while merging, `0` on the last keyframe to land the exact, crisp shapes. Use it instead of faking goo with stacked blurs and blend modes |

**Cascades are one track:** pass `nodeIds` instead of `nodeId`, plus
`stagger: {each, from}` — every layer gets the same keyframes, shifted by its
order × `each` ms (`from`: `first`, `last`, `center`, `edges`).

**Repeats are one cycle:** a pulse, float, breath or spin is written once and
given `repeat: {times}` — or `{until: <ms>}` to keep going, in whole cycles,
until then (the clip's duration for all film long). `gap` rests between cycles
holding the last value; `yoyo: true` plays every other cycle backwards with its
eases mirrored, so a float is written one way. A cycle that ends on its start
value loops seamlessly; one that does not jumps back (a `0 → 360` spin
restarts at `0`). With `nodeIds` + `stagger`, each layer repeats its own copy.

**Each keyframe's `ease` shapes the segment INTO it.** An accelerating fall is
`inQuad` on the impact keyframe; a decelerating rise is `outQuad` on the apex.
Default is `outCubic`. Named eases, cubic-bezier, and spring forms all work.

**Motion blur is a clip setting:** `motionBlur: true` (a 180° shutter, film's
standard) or a shutter angle in degrees (`90` subtle, `360` heavy), `false` to
turn it off; `merge: true` with only `motionBlur` switches it on an existing
clip. The exported video then smears fast moves along their path while held
frames stay sharp. The canvas, Preview and `screenshot_node` stay crisp, so
judge the blur in the export. Use it for kinetic type, whip moves and spins,
not calm UI motion.

**Other shapes:** `make_format_copy{frameId, formats: ["9:16", "1:1", "4:5", "16:9"]}`
makes re-fitted copies of a film beside it, timeline carried over — layers keep
to their edge or the centre, a scene's groups grow together where the shape
leaves room, full-frame layers fill. Screenshot each copy at a few times and fix
what it needs; a 9:16 copy usually wants larger type.

**Video layers play on the film's clock**, and their own sound goes into the
exported MP4. A clip starts at its `startAt` (ms into the film, `0` = with the
film). When footage enters late, set `startAt` to that moment with
`edit_nodes` `set_video{id, video: {startAt}}` so it plays from its first
frame instead of sitting on its last; add `muted: true` when the timeline's
music should carry the film. `set_video` also takes `loop`, `volume` (0–1),
`autoplay` and `controls`, never the clip itself.

**In Preview and while presenting**, a layer can play, pause, toggle or
restart a video on its frame while the frame's animations run on:
`make_interactive` with that layer as `nodeId` and
`video: {id, action, trigger?}` (see `fountible-edit-design`). R restarts the
animations and the clips together.

A layer can also drive the animation itself: `make_interactive` with
`animation: {action, sound?}` makes a Replay, Play/pause or mute button, and
`{action: "restart", sound: "on"}` is the "plays silent, Restart with sound"
pattern — the film then starts silent in Preview until that click (see
`fountible-edit-design`).

For a squash pivot, set an `origin-[50%_100%]` class on the layer *first* —
width/height keyframes resize about the transform origin. A flex or grid child
with no origin of its own grows where its layout puts it and pushes its
siblings.

A component instance plays the **main component's** timeline. Author it there,
not on the instance.

Build motion like Flash movie clips. A self-contained piece of motion (a logo
sting, a lower third, a whole roll) is one animated component with its own
timeline, even when it runs only once, and clips nest. Key it once on the main,
then start each instance from the clip around it with `instances`:
`merge: true, instances: [{ nodeId, at }]`, where `at` is ms from the clip's
start. A main's own timeline can start the instances inside it.

Plan the film in film time, but key each roll in its own time: its main's
timeline covers its part only, from `0` = the moment it comes in, and its
instance starts where the part begins. A scene that plays from 10.33 s to
21.33 s is an 11 s timeline on its main with `at: 10330` in the film. Never give
every roll the film's whole length, start them all at `0` and hide each outside
its part with opacity keys inside its main: the dock then shows every roll as a
bar across the whole film, and moving a scene means re-keying inside its main
instead of changing one start. `set_timeline` warns about rolls stacked like
that ("Stacked rolls").

Key the layers inside the main, not its root: a property the film keys on an
instance replaces the clip's own keys for it. An instance starts once and does
not loop. It holds its first pose before its start and its last pose once its
timeline ends, and the clip grows to fit. Sounds on the main's clip play with
each instance.

## 3. `follow_path` — travel along a curve

Prefer `shape` (`circle`, `ellipse`, `arch`, `rounded-rect`): it sizes the
guide from the layer, caps it to the artboard, starts at the rest pose so
nothing jumps at t=0, and leaves a **parametric** guide the user can drag
afterwards.

Otherwise pass `d` — an SVG path in **px offsets from the layer's current
position**, starting `M 0 0`.

`orient: true` turns the layer to face travel direction; `orientOffset: -90`
for artwork drawn nose-up.

A real curve beats a dozen hand-placed x/y keyframes — it stays editable and
reads as one intention.

On a text layer, `follow_path` carries the whole block rigidly with the type
straight. Use **`text_on_path`** when the letters themselves should bend along
the curve.

## Sound — `add_timeline_audio`

Puts a voiceover, a music bed or a sound effect on a top-level frame's
timeline from an **https link to the audio file itself** (MP3, WAV, M4A, OGG,
FLAC).
The sound is copied into the document, so a short-lived download link is fine.
A sound file on this computer goes in by its full `path` instead of `url`, up to
25 MB, alone or in an item of `sounds`.

- `at` is where it starts, in ms. The timeline grows to fit the sound.
- Sounds overlap freely. Put music under a voice with `volume: 25` — volume is
  a **percent**, 100 = full, so `1` means 1%.
- A frame with no timeline gets one, so sound can come before any keyframes.
- It plays in preview and is mixed into the exported MP4.
- `lane` is the sound's row in the timeline dock (0 = Audio 1): the music bed
  on 0, effects on 1, more lanes only where effects overlap. Display only.

**Many sounds, deletes and sync.** Put every sound of a film in ONE call with
`sounds: [...]`: each item is an add (`url`), a change (`audioId` — only the
fields you pass change), a file swap (`audioId` + `url`, keeping its placement,
level and fades) or a delete (`audioId` + `remove: true`), and the whole call is
one change: nothing happens if any item or download fails.
`removeAudioIds` deletes several at once. Delete a sound to get rid of it —
never mute it or turn it down — and change one by `audioId` instead of adding a
second copy. To sync, pass `hitAt` (ms on the timeline) instead of `at`: the
file is analyzed and started so its main hit, its loudest attack, lands exactly
there. Every result reports each sound's main hit, its strongest onsets and,
for clearly rhythmic music, its tempo. Music also gets a music map in timeline
times — its sections and how loud each is, the drop, bar lines and how it
ends: put cuts on its section starts and bar lines, and pass `dropAt` instead
of `at` to land the drop on the film's big moment. `label` names the sound;
`clip` (or `name`) picks the timeline clip when a frame has several.

Fountible does not make the audio. If the user has another tool that does, get
the file's download link from it and pass that here.

## Code layers — `insert_code_layer` (when it is in your tools)

For motion keyframes cannot express: particles, a globe, a chart drawing
itself, generative patterns, and with `engine: "three"` real 3D through
Three.js — thick extruded type in the design's own fonts (list them in
`fonts`), lit objects, camera moves. Your code draws from `t` alone, so the
same moment always paints the same picture and a film exports exactly as it
previews. It runs in a sandbox with no network, and Fountible runs every
change before it lands: an error names the line, so fix it with
`edit_code_layer` find/replace edits instead of resending the whole code. Put
it inside a film's frame and it draws the timeline's time. With
`interactive: true`, viewers can drive it in Preview and shared links through
`onInput`; press its controls with `try_code_input` before calling it done.
For a full-screen button, call `info.toggleFullscreen()` from `onInput` on its
press, and draw the button only while that function is there (`info.isFullscreen`
says which way it goes).

Real footage and photos go inside a code layer through `media`: name a video or
image layer in the file with `{ name: "clip", nodeId }` and the code gets it as
`info.media.clip`, or on `engine: "three"` as a texture at `three.media.clip`
that stays on the right frame by itself. `startAt`, `trimStart`, `duration` and
`loop` choose the frames, so a film exports exactly. The code layer keeps the
file, so a layer placed only for this can be deleted. Clips play silent.

An interactive layer plays its own sounds: list the files in `sounds` (a
`name` and a `url`, a `path` on this computer, an `audioId` already on a film's
timeline, or a built-in `synth`; MP3, WAV, M4A, OGG or FLAC, up to 60 seconds
and 25 MB each, 120 seconds together), and the code sets them off:

```js
// sounds: [{ name: "tap", synth: "click" }, { name: "hum", url: "https://…/engine.flac" }]
// settings: [{ key: "speed", kind: "number", default: 0.5, min: 0, max: 1 }]
let hum = 0;
function onInput(event, info) {
  if (event.type === "keydown") info.play("tap", { rate: 0.95 + 0.1 * random(info.ms) });
}
function draw(ctx, t, info) {
  if (info.live) {
    hum = hum || info.play("hum", { loop: true, volume: 0.4 });
    info.tune(hum, { rate: 1 + info.settings.speed });
  }
}
```

For a good game, pack many short sounds in one file and play each part with
`from` and `length` (seconds), and vary `rate` a little so repeats don't sound
the same. In a film they are silent: put a film's sounds on its timeline with
`add_timeline_audio`.

The tools appear only for people code layers are switched on for.

## Motion from code — `bake_motion` (when it is in your tools)

For motion with weight that hand-set keys get wrong: a drop that lands and
bounces with squash and stretch, a press that springs back, a knock-out chain,
a swing, gears in mesh, a wind-up and release, a settle with overshoot. Write
`pose(t, info)`, where each layer is at time `t` in seconds, and Fountible
samples it (60 times a second by default) and bakes it into the frame's
timeline clip as the fewest eased keys that stay within half a pixel. The keys
play, scrub and export like hand-set ones; no code runs at playback.

```js
function pose(t) {
  const y = spring(t - 0.3, { from: -260, to: 0, stiffness: 220, damping: 20 });
  return { Card: { y, rotate: (y / -260) * 6 }, Shadow: { scale: 1 + y / 520 } };
}
```

- Name layers by id or unique name, and return the same layers and channels
  at every `t`, in `set_timeline`'s units: `x` / `y` px offsets, `rotate` deg,
  `scale` multipliers, `opacity` 0–1, plus `scaleX` / `scaleY`,
  `rotateX` / `rotateY` / `rotateZ`, `width` / `height`.
- Helpers: `spring(t, { from, to, stiffness, damping, mass, velocity })`,
  `ease(name, x)` with `set_timeline`'s ease names, `progress(t, start, end)`,
  and the seeded `random()` / `noise()`. For real physics, step it in
  `setup(info)` and let `pose` read the result.
- One bake per clip. The code is kept on the clip: change the motion with
  `edits` on that code (`read_node` the frame shows it). Keys edited by hand
  on a baked track are overwritten by the next bake; tracks set by hand on
  other layers stay as they are.

## Isometric and 3D scenes (only when asked for one)

- **Camera:** one stage wrapper with `transform-3d` and the isometric ground
  plane, `transform-[rotateX(54.74deg)_rotateY(0deg)_rotateZ(45deg)]`, with no
  `perspective(…)`: isometric is an orthographic camera. Every wrapper between
  it and the objects keeps `transform-3d`. Lay things out in the plane's own
  px, and `x` / `y` keys move a layer along the plate's axes.
- **What flattens it:** opacity below 1, a filter or blur, `overflow-hidden` or
  a mask on a parent squashes everything inside it into one flat sheet. Fade,
  blur or clip the faces and leaves, never a parent that holds 3D.
- **Depth:** give every slab, card and box real thickness with
  `data-thickness="10"` on the element (the Thickness effect: a shaded wall
  under its face, a soft contact shadow, and the face lifted 10 px so it rests
  on its parent). Round its corners (`rounded-[14px]` and up); the wall
  follows them. `data-thickness-finish="glass"` or `"key"` changes the wall,
  and `data-thickness-wall="#hex"` (or a palette name like `stone-300`) its
  color; without it the wall is the face's own color, shaded darker.
  Never stack slices or build side walls by hand. A thick layer can't clip
  its content, fade, blur or mask itself: put those on a child. Keep other
  stacked planes at least 1 px apart in z or they flicker. A stroke lying in
  the plane draws at about half width: draw 2 px to show 1 px.
- **Labels:** billboards, inside the plane and counter-rotated with
  `transform-[rotateZ(-45deg)_rotateX(-54.74deg)]` so they face the screen.
  Never work out screen positions by hand.
- **Story:** one bold central object, 3–5 acts that each read at a glance, a
  beat of stillness (0.5–1 s) after each, and motion with weight: drops land
  with a little squash, hinges swing, springs overshoot and settle.
- **A cursor in the scene** moves at a human pace (no hop shorter than about
  0.6 s), arcs instead of sliding straight, presses with a small dip, and
  causes each act instead of waiting in a corner.
- Stay under about 600 layers.

## Before you call a film done

Look at it with `screenshot_node` (`frames` for a contact sheet, `from` / `to`
for a close strip) on the film's top-level frame. Its reply also measures each
moment and lists any layer cut by the frame edge, outside the frame, or text
cut off by its container: fix those unless the cut is a deliberate bleed,
entrance or exit. Then check:

- A film that loops ends on exactly its first frame: look at both.
- The main subject fills the frame and stays whole: no big empty area, no crop
  through it.
- Nothing is cut off by the frame edge, passes through another object or
  strays into the frame.
- No placeholder boxes, empty cards or greyed-out stand-ins are left.
- Type reads at the frame's real size: at least about 1/40 of the frame's
  height, more on a tilted surface.

## Afterwards

Effects export as plain anime.js code, and the user plays timelines from the
frame's Timelines section. Tell them where to hit play — motion they can't find
reads as motion that didn't happen.
