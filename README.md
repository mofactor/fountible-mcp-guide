# Fountible for Claude Code, Cursor, and other MCP clients

Design and edit on the [Fountible](https://fountible.com) canvas from your
editor. Read the design files you have open as Tailwind JSX, build screens from
HTML, edit layers, author motion, and implement a design in your codebase.

Every change lands **live** on the canvas, attributed like a collaborator's
edit, and can be taken back there.

> **Requires the Fountible desktop app**, running, with
> **Settings → AI → AI connectors** switched on. The MCP server talks to
> Fountible over `127.0.0.1` — it cannot reach the browser app, and it does
> nothing at all when Fountible isn't running.
> Download: <https://fountible.com/download>

**Where this works:** Claude Code and Claude Desktop, plus Cursor and other
MCP clients that run on your own machine. It does **not** work on claude.ai,
Claude mobile, or Cowork — those run in the cloud and cannot reach a server
listening on your laptop's `127.0.0.1`.

## Install

**Claude Code**

```sh
/plugin marketplace add mofactor/fountible-mcp-guide
/plugin install fountible@fountible
```

**Cursor** — `/add-plugin fountible` in agent chat, or point it at this repo.

**Anything else** — the MCP server is the npm package
[`fountible-mcp`](https://www.npmjs.com/package/fountible-mcp):

```json
{ "mcpServers": { "fountible": { "command": "npx", "args": ["-y", "fountible-mcp"] } } }
```

The Claude Code plugin ships that same server in its own `server/` folder and
runs it with Node (18.17 or newer), so installing it downloads nothing else.

There is no token to configure. The shim reads the endpoint from
`~/.fountible/connector.json`, which the app maintains while connectors are
enabled — so regenerating the token in Settings never breaks this plugin.

## What it can do

**Read** — `list_open_files`, `read_canvas_outline`, `read_node`,
`read_selection`, `list_variables_and_fonts`, `list_components`,
`screenshot_node`, `search_icons`

**Create** — `create_page`, `insert_html`, `insert_svg`, `insert_shape`, `insert_icon`,
`insert_shader`, `import_url`, `search_stock_images`, `insert_stock_image`,
`insert_component`, `connect_layers`

**Edit** — `edit_nodes`, `create_variable`, `edit_variable`, `select_nodes`,
`remove_background`, `rasterize_layer`, `make_interactive`, `create_component`,
`add_variants`, `set_variant`, `set_variant_switches`

**Motion** — `set_animation`, `set_timeline`, `follow_path`, `text_on_path`

**Full apps** — `finish_full_app` builds an existing app from its prepared
folder on this computer. It updates the frame and cover, then uploads the
playable copy and syncs working files with the design. Anyone who can
already play the app through a link gets the update. Sharing stays the same.

**Build** — `get_build`, `start_build`, `add_screen`, `append_html`, `make_screen_size`

**Local projects** — `recommend_build_stack`, `run_build`, `update_build`, `read_build_project`,
`edit_build_project`, `verify_build_project`, `review_build_changes`, `get_build_services`,
`suggest_build_service`, `get_build_publishing`, `prepare_build_publish`

For a local project, open a Build page in the desktop app and enable
**Build → Pages (…) → MCP project access**. This lets connected clients
read, edit, run and test this file's project until you turn access off or
close the file. Review and undo a whole code request in Build. View-only
files allow canvas inspection only.

Ask your assistant which stack fits your pages. Review the suggestion in
Build and choose any supported stack. A recommendation alone leaves the
local project and any suggested services untouched.

For publishing, your assistant can check hosting options and suggest a host.
Review the files in **Build → Pages (…) → Publish**. **Save a copy** creates
a local folder you can deploy through your own hosting account. The assistant
cannot approve an upload or publish a site.

With a local Astro or Next.js project on macOS or Windows, your assistant can suggest
npm packages, Supabase, Convex, an HTTPS API or a server variable. Review
each change in **Packages & connections**. Enter keys there and keep them
out of chat. Your project's server code and dependencies can read its
configured variables. Use credentials intended for local development.

For Astro and Next.js, an assistant can prepare a numbered SQL migration
such as `migrations/001_bookings.sql` or
`supabase/migrations/20260101000000_bookings.sql`. Review the SQL before
applying it through your database provider. Build saves the source file
locally. Undo changes files only and leaves the database untouched.

## Skills

| Skill | For |
| --- | --- |
| `fountible-setup` | Getting connected, and every failure mode |
| `fountible-canvas` | The document model — read this before any canvas work |
| `fountible-build` | Build pages, responsive sizes, local projects, verification & publishing |
| `fountible-build-ui` | Building new screens and sections |
| `fountible-edit-design` | Changing what's already there |
| `fountible-tokens` | Design tokens and the utilities they mint |
| `fountible-motion` | Presets, keyframe timelines, motion paths |
| `fountible-import` | Web pages, SVG, stock photos, background removal |
| `fountible-to-code` | Implementing a design in your codebase |

Plus `/fountible-status`, `/fountible-implement`, and a `fountible-implementer`
sub-agent for larger design-to-code work.

## Why the design-to-code path is different here

A Fountible document *is* HTML plus Tailwind v4 classes — a node's type is an
HTML tag, its styling is a class list, and its variables are CSS custom
properties. So `read_node` returns the implementation rather than an
approximation of it, and there is no lossy translation step.

## Privacy Policy

<https://fountible.com/privacy#ai-connectors>

In short: the MCP server binds to `127.0.0.1` only, requires a bearer token
generated on your machine, and is off until you enable it. **The MCP client you
connect is the third party** — when you use this with Claude, your design
content goes to Anthropic under your agreement with them; Fountible neither
routes nor stores it.

Starting a framework project can download packages. Project code can also
use the network when run. Browser checks start in a fresh session with local
reads only. For an Astro or Next.js form test, **Run once** allows each listed
submission once. Fountible can generate test accounts. Use a test backend,
since server changes and messages persist after Undo. Saving code only
replays read-only checks. The `fountible-import` skill covers other network calls
including `import_url` (fetched via Fountible's proxy), the stock-image tools,
`remove_background`, and
`make_interactive` (a compact outline of the selected frame goes through
Fountible's backend to a pattern classifier; offline it decides locally).

The bundled MCP server (`server/`, the same code as the `fountible-mcp` npm
package) reads exactly one file outside this plugin's directory:
`~/.fountible/connector.json`, the endpoint descriptor the Fountible app
writes.

## Support

- Issues: <https://github.com/mofactor/fountible-mcp-guide/issues>
- Docs: <https://fountible.com/docs/mcp>
- Email: support@fountible.com

MIT licensed.
