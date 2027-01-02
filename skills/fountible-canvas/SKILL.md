---
name: fountible-canvas
description: "How a Fountible document is modelled and how to work on it safely: file discovery, HTML-tag node types, Tailwind-class styling, design-token variables, batching, and the read-verify loop."
when_to_use: "MANDATORY before the first Fountible canvas tool call in a session — read it before insert_html, edit_nodes, set_timeline, or any read_* tool. TRIGGER on any request to look at, build, change, animate, or export something in Fountible, or when the user mentions a Fountible file, frame, layer, or canvas."
---

# The Fountible document model

Read this before touching a canvas. Most mistakes come from assuming Fountible
works like other design tools; it does not.

## 1. Find the file

`list_open_files` → `{file_key, name, active, read_only, loaded}`.

Every canvas tool takes an optional `file_key`. Omit it to hit the **focused**
file. Only `loaded` files accept calls. Call `list_open_files` again whenever
the user says "the other file" — focus moves.

For each task, pin the `file_key` and look up its page with
`read_canvas_outline({file_key, pagesOnly: true})`. Inspect that page with
`read_canvas_outline({file_key, pageId: page_id})`. Pass its `page_id` on
every top-level insert, including `insert_local_files`. This is required in
multi-page files. Existing layer and parent IDs identify their own page.
Reading a page does not change where a later insert goes.

When the user wants work on a new or separate page, call
`create_page({file_key, name})` and use the `page_id` it returns. It adds an
empty page and leaves the page the user has open alone. Don't stand in for a
page with a section on an existing one.

## 2. A node's type IS an HTML tag

`div`, `section`, `h1`, `p`, `img`, `svg`, `path`, `button`. There is no
proprietary Frame/Rectangle/Group vocabulary to translate into. What you would
write as markup is what the document actually is.

## 3. Styling IS Tailwind v4 utility classes

Classes live on the node's `className`, projected per breakpoint. There is no
separate style model to reconcile — `read_node` returns a subtree as **exported
Tailwind JSX**, and that string is the truth.

This is the single most useful fact about Fountible: the design and its
implementation are the same artifact. See `fountible-to-code`.

## 4. Variables are design tokens that mint utilities

`list_variables_and_fonts` returns each as `name (type) = value`. A color
variable named `brand` renders as `var(--color-brand)` and gives you
`bg-brand`, `text-brand`, `border-brand`.

**Always prefer an existing variable to a raw hex.** A design tool that
hardcodes `#3B82F6` when `--color-brand` exists has failed at its job. See
`fountible-tokens`.

## 5. One tool call = one live change

Every external call appears live on the user's canvas, attributed like a
collaborator's edit. They take the latest one back with ⌥⌘Z (Ctrl+Alt+Z on
Windows); their own ⌘Z undoes only their own edits, never yours.

The consequence is the most important behavioral rule in this plugin:
**batch**. Twenty separate `edit_nodes` calls is twenty presses of ⌥⌘Z and twenty
visible flickers on someone's screen. One call carrying twenty ops is one of
each. Never loop a tool where a batch would do.

## 6. The loop

```
read_canvas_outline   → ids, names, types, sizes, positions; [selected] marks selection
read_node <id>        → that subtree as Tailwind JSX
…mutate…
screenshot_node <id>  → confirm it looks right
select_nodes <id>     → hand focus back to the user
```

Read before you write. `edit_nodes` `set_classes` **replaces the entire class
list** — writing it from memory instead of from a fresh `read_node` is the
fastest way to destroy someone's design.

On a big page, `read_canvas_outline` `{depth: 1}` lists one line per top-level
frame (up to 500 per call), and `offset` pages through the rest — the
`…+N more` line says which offset comes next. Then outline one frame by `id`.

## 7. The user is a live co-editor

Edit ops can come back `skipped — edited by the user (at <id>)`. That is not a
transient failure to retry; it means a human touched that subtree while you
were working. Report it and ask.

Results are **per-op**. Read all of them — a batch can partly apply.

## 8. `screenshot_node` can legitimately decline

If the user has switched to another file tab, it returns a message saying the
file is not on screen. Rendering is throttled in a background tab; this is
structurally impossible, not slow. Skip visual checks for the rest of the turn
and keep working rather than retrying.

## 9. Read-only files

Only `list_open_files`, `read_canvas_outline`, `read_node`, `read_selection`,
`list_variables_and_fonts`, `list_components`, `screenshot_node` and
`select_nodes`; every write answers `Unknown tool "…" for this file.` Don't
retry — the user needs edit access.

## 10. Publish an existing full app

When the user asks to publish prepared changes, find the `[full app]` layer
and confirm it with `read_node`. Call `finish_full_app({file_key, id})` on the
desktop with the matching local folder. The cover is taken after 3 seconds
unless you pass steps such as `steps: [{wait: 1200}]`. The tool updates the
frame and existing links. If the upload is still in progress, keep the file
open and check `read_node` for the current build's playable copy before
reporting it live.

## Which tool

| Want to | Use |
| --- | --- |
| See what's on the canvas | `read_canvas_outline`, then `read_node` |
| A new page in the Pages list | `create_page`, then inserts with its `page_id` |
| Build something new | `insert_html` (→ `fountible-build-ui`) |
| Build pages, routes, responsive sizes & local projects | `get_build`, `start_build`, `add_screen`, `append_html`, `make_screen_size` (→ `fountible-build`) |
| A vector shape / icon / graphic | `insert_shape`, `insert_icon`, `insert_svg` |
| Lines that join layers (a flowchart, user flow, site map, any diagram's arrows) | `connect_layers` (→ `fountible-build-ui`) |
| Change something that exists | `edit_nodes` (→ `fountible-edit-design`) |
| Colors, spacing and fonts as tokens | `list_variables_and_fonts`, `create_variable`, `edit_variable` (→ `fountible-tokens`) |
| Make a part a component when the user asks for one, or reuse one from this file | `create_component`, `list_components`, `insert_component` (→ `fountible-edit-design`) |
| Versions of one part (a logo on light and dark, mark only) | ONE component with variants: `add_variants`; `insert_component` takes `variant`, `set_variant` switches one (→ `fountible-edit-design`) |
| A component's states that play on hover, press or click | `set_variant_switches` on its main (→ `fountible-edit-design`) |
| A token or component from a team library | `list_library_assets`, then `use_library_variable` / `insert_library_component` (→ `fountible-tokens`) |
| Motion | `set_animation`, `set_timeline`, `follow_path` (→ `fountible-motion`) |
| Pull in a real web page | `import_url` (→ `fountible-import`) |
| Turn a design into code | `read_selection` (→ `fountible-to-code`) |
