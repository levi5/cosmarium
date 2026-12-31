<div align="center">

<img src="src-tauri/icons/128x128.png" alt="" width="96" height="96">

# Cosmarium

**A focused desktop file manager built with Tauri, React and TypeScript.**

[![CI](https://github.com/levi5/cosmarium/actions/workflows/ci.yml/badge.svg)](https://github.com/levi5/cosmarium/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-7c6cff.svg)](LICENSE)
[![Platforms](https://img.shields.io/badge/platforms-Windows%20%7C%20Linux-5ac8a8.svg)](#-builds)
[![Tauri 2](https://img.shields.io/badge/Tauri-2-24c8db?logo=tauri&logoColor=white)](https://tauri.app)
[![React 18](https://img.shields.io/badge/React-18-61dafb?logo=react&logoColor=black)](https://react.dev)
[![Rust](https://img.shields.io/badge/Rust-stable-dea584?logo=rust&logoColor=white)](https://www.rust-lang.org)
[![Sponsor](https://img.shields.io/badge/sponsor-GitHub%20Sponsors-e4668c?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/levi5)

[Website](https://levi5.github.io/cosmarium/) · [Releases](https://github.com/levi5/cosmarium/releases) · [Issues](https://github.com/levi5/cosmarium/issues) · [Sponsor](https://github.com/sponsors/levi5)

<img src="web/public/screenshots/cosmarium-en-dark.png" alt="Cosmarium showing tabs, a sidebar with tag-driven sections, the file list and the details pane" width="860">

<sub>Demo with fictional folders and names.</sub>

</div>

---

## 📑 Contents

[Stack](#-stack) · [Requirements](#-requirements) · [Getting started](#-getting-started) · [Scripts](#-scripts) · [Project layout](#-project-layout) · [Features](#-features) · [Search filters](#-search-filters) · [Operation safety](#-operation-safety) · [Tests](#-tests) · [CI](#-continuous-integration) · [Builds](#-builds) · [Website](#-website) · [Sponsor](#-sponsor) · [License](#-license)

## 🧱 Stack

| | |
| --- | --- |
| 🦀 **Shell** | Tauri 2 (Rust) for the backend, native webview frontend |
| ⚛️ **UI** | React 18, TypeScript, Zustand for state, react-router-dom |
| ⚡ **Build** | Vite 8, Biome for linting and formatting |
| 🖥️ **Platform** | `notify` for filesystem watching, `trash` for recycle bin, `sysinfo` for volumes |

## 📋 Requirements

- Node.js 24 or newer
- pnpm 10 or newer
- Rust stable and the [Tauri system dependencies](https://tauri.app/start/prerequisites/)

## 🚀 Getting started

```bash
pnpm install
pnpm tauri dev
```

## 🛠️ Scripts

| Script | Description |
| --- | --- |
| `pnpm dev` | Start the Vite dev server |
| `pnpm tauri dev` | Start the full desktop app |
| `pnpm build` | Type-check and build the frontend |
| `pnpm tauri build` | Produce a native bundle |
| `pnpm lint` | Lint with Biome |
| `pnpm lint:fix` | Apply Biome fixes |
| `pnpm format` | Format with Biome |
| `pnpm check` | Type-check, lint and format check |

### 🦀 Backend checks

```bash
cargo check --manifest-path src-tauri/Cargo.toml
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets
cargo fmt --manifest-path src-tauri/Cargo.toml
```

> [!NOTE]
> Clippy runs with warnings denied on Ubuntu and Windows, so a helper reached by a
> single `cfg` branch needs the matching `cfg` attribute or it fails the lint as
> dead code on the other platform.

## 🗂️ Project layout

```txt
src/
  assets/       Icons and imported images
  components/   UI components
  constants/    Shared constants
  global/       Global stylesheets and design tokens
  hooks/        Reusable hooks
  lib/          Framework-agnostic logic and contexts
  pages/        Routed pages
  services/     Tauri API wrappers
  stores/       Zustand stores
  test/         Test helpers
  types/        TypeScript types
src-tauri/
  src/
    commands/     Tauri command handlers
    filesystem/   Directory reads, previews, stats, recents
    operations/   Mutations, transfers, undo stack
    platform/     Locations, paths, trash, volumes, eject, open-with
    watcher/      Filesystem watcher
web/            GitHub Pages site built with React and Vite
```

## ✨ Features

### 🧭 Browsing

- Browse, sort, search and preview files
- View mode and sorting remembered per folder, for the last 300 folders, with the latest choice becoming the default for folders that have none. The behaviour can be turned off in **Preferences**, which also clears what was stored.
- Tabbed browsing
- Dual-pane browsing with independent navigation and transfers between panes. The second pane follows the same rules as the first: it remembers the view chosen per folder, records what it opens in Recents, and offers the same selection, tagging and archive commands.
- Filesystem watching for live refresh
- Live folder size and item counts
- Folders are listed before files by default; turning off Folders first in the sort menu mixes them in with the files, in both panes
- Open a terminal in the current folder
- The window title follows the folder you are browsing

### 🏷️ Organizing

- Pinned quick access and custom shortcuts
- Spaces that group pinned folders and files into switchable sets, each with a searchable icon from a 67-icon set and one of six colours, reorderable, with `Ctrl+1` to `Ctrl+9` to jump straight to one. Pinned files open in their application. Pins whose target no longer exists are struck through in Quick access, and opening one says so instead of navigating nowhere.
- Colored tags on files and folders, each with a colour and either an icon from the shared icon set or one of the legacy symbols. Tag lists are searchable by name, accents included. Tags can be applied to a whole selection at once, where the dialog shows which tags all, some or none of the selected entries carry, and searched with `tag:`.
- A Manage tags entry in the sidebar opens the tag list on its own, with no file selected, showing how many entries carry each tag and allowing renaming, recolouring and deleting from one place.
- Sidebar sections that gather items by tag, by hand-dropped paths and by a text, wildcard or regex filter. A section belongs to the space that created it and can be widened to every space. The sections are searchable inline, by section name or item name, and long sections grow fifty items at a time.
- Tags, pins and hand-dropped section items follow the entries they point to. They move with a rename or a move made in the app, with a rename made outside it while the folder is open, and with an undo of either. Deleting an entry takes its metadata with it, including everything inside a deleted folder, and restoring the entry from the trash or undoing the deletion brings the metadata back. The archive keeps the last 20 deletions.
- Saved searches and recursive filters for size, modification date, tag and text content
- Named virtual folders backed by search rules, without moving or duplicating files
- Locally saved workspaces restoring tabs, active tab, search, sorting, view, hidden-file visibility and primary pane layout, including the secondary folder

### 📦 Files and operations

- Create, rename, copy, move and delete entries. Renaming happens in place in the listing: `F2` opens an editor on the row with the base name preselected, `Enter` or clicking away commits, `Escape` cancels, and empty, duplicate or invalid names are refused without leaving the editor.
- Multi-select with copy, cut and paste. Select all, invert the selection and clear it from the background menu or with `Ctrl+A`, `Ctrl+I` and `Ctrl+Shift+A`. `Ctrl+Shift+G` tags the selection and `Ctrl+Alt+C` compresses it as a .zip. Every binding is remappable in the settings.
- Drag and drop to move entries between folders
- Recycle bin with restore and empty
- Undo for destructive operations
- ZIP, TAR and TAR.GZ creation and extraction without silently overwriting existing files. The toolbar tools ask for a name; the right-click menu does not: picking a format from its Compress submenu archives the selection straight away, and Extract here unpacks an archive next to it. Both pick the first free name, adding ` (2)`, ` (3)` and so on rather than replacing anything. The background menu compresses the folder you are in, writing the archive to the folder above it.
- Batch rename with replacement, prefixes, numbering and a preview
- Content-based duplicate detection with SHA-256 (read-only)
- Concurrent transfers with in-session pause/resume, cancellation, speed and remaining time. Each notification offers pause, resume and cancel; closing it only hides the notice and leaves the transfer running, reachable again from the status bar.
- Optional copy/move rehearsal showing sources, destination, estimated volume and conflicts before execution

### 🎬 Media and previews

- PDF preview rendered with PDF.js and audio playback
- Image, first-page PDF and video-frame thumbnails, generated for visible items with two concurrent jobs and a bounded in-memory cache. Video support depends on the native WebView codecs; unsupported files keep their icons. Rendered thumbnails are also kept in the application cache folder, keyed by path, size and modification time, so reopening a folder reuses them instead of decoding the files again. GIF and SVG files are shown as they are.
- Media previews and thumbnails are streamed over an authorized loopback HTTP endpoint, so audio and video also work on Linux where WebKitGTK cannot decode Tauri's `asset:` scheme.

### 🔌 System integration

- Registered file associations for the supported media and PDF types so the app can be offered as the handler in the system "Open with" list. When launched through an association, it opens the folder of the given path.
- Safe eject for removable drives such as USB sticks, flushing pending writes and unmounting before power-off; the current folder leaves the drive when it is ejected
- Per-drive visibility: hide drives you never browse from the sidebar and the home overview. The choice is stored by mount point and survives restarts, and a reveal toggle brings the hidden ones back temporarily so you can unhide them. Hiding is display only: the drive stays mounted and reachable by path
- Keyboard-accessible dialogs and context menus

## 🔍 Search filters

Searches include subfolders by default, up to eight levels. Combine a file name with filters:

```text
report ext:pdf size:1mb maxsize:10mb after:2026-01-01 before:2026-12-31
content:invoice ext:txt depth:4
type:folder hidden:true
tag:work tag:urgent,review
tag:"in progress" content:"purchase order"
```

Dates use UTC day boundaries. Content search scans UTF-8 text files up to 2 MiB. Results are limited to 5,000 entries. Saved searches retain both the query and its root folder.

Tag names ignore case and accents. Comma-separated names in one `tag:` filter match any of them, while repeated `tag:` filters must all match. Values with spaces go in double quotes, as in `tag:"in progress"`. A query with `tag:` is answered from the tag index rather than a directory scan, so it reaches tagged entries at any depth under the current folder. Combining `tag:` with `content:` falls back to the scan, which stops at the depth and result limits.

## 🛡️ Operation safety

- Media previews start with an empty asset-protocol scope. Only supported, readable regular files requested for preview or thumbnails are authorized, by canonical path, for the current application session. Authorized media is streamed from a token-protected HTTP server bound to `127.0.0.1` with byte-range support.
- Archive extraction rejects path traversal, symbolic links and any entry that is not a regular file or folder, and is limited to 100,000 entries and 20 GiB of extracted content. Existing output folders are never replaced. The same limits apply to ZIP, TAR and TAR.GZ.
- The thumbnail cache only stores image data URLs of up to 2 MiB, and is trimmed back to 4,000 files and 256 MiB, dropping the least recently used entries first.
- Batch renames validate the full plan first, reject existing targets and attempt rollback on failure. Cyclic renames are not supported.
- Transfers do not follow symbolic links. Replacement copies are staged before recycling an existing destination. A failed directory copy never triggers deletion of its source tree.
- Move cleanup verifies copied contents and preserves new source files. Undo sends copied or created items to the recycle bin instead of permanently deleting them.
- Copies and moves run concurrently. Only the commit step that resolves the final name and moves the staged entry into place is serialized, so two transfers into the same folder cannot claim the same name. Recycling keeps its own lock because undo compares the recycle bin before and after.
- Pause/resume applies to the running application session; transfers do not survive an application restart. Same-volume moves may complete atomically before they can be paused.
- Ejecting only accepts a mount point that the system currently reports as a removable drive. Pending writes are flushed and the volume is unmounted before power is cut, and the helper programs are called with argument vectors instead of a shell.
- Duplicate scans are limited to 100,000 visited entries and never delete files automatically.

## 🧪 Tests

```bash
pnpm test
cargo test --manifest-path src-tauri/Cargo.toml
```

Tests cover search filters including tags and quoted values, inline and batch rename previews, modal focus, binary previews, transfer state and notification controls, parallel transfers, ZIP, TAR and TAR.GZ safety, the thumbnail cache and its pruning, per-folder view memory, bulk tagging, duplicate detection, copy/move undo, cancellation and pause/resume, spaces and their pins, and the refusal to eject anything that is not a removable drive. Native terminal launch, real device ejection and platform-specific integration still require desktop smoke testing.

## 🔄 Continuous integration

GitHub Actions runs on every push and pull request against `master`:

- 🎨 **Frontend** — type check, Biome lint and format check, a production build, and the Vitest suite
- 🌐 **Website** — type check and production build of [`web/`](web)
- 🦀 **Backend** — on Ubuntu and Windows: `cargo fmt`, `cargo clippy` with warnings denied, `cargo check` and `cargo test`

Dependabot watches npm, Cargo and GitHub Actions dependencies on a weekly schedule.

## 📦 Builds

Build bundles for the current operating system with the Tauri CLI:

```bash
pnpm install
pnpm tauri build                       # default bundles for this OS
pnpm tauri build --bundles deb,appimage  # Linux: .deb and .AppImage
pnpm tauri build --bundles nsis          # Windows: setup .exe
```

Installers are written to `src-tauri/target/release/bundle/`:

| Platform | Bundle | Path |
| --- | --- | --- |
| 🐧 Linux | Debian package | `bundle/deb/*.deb` |
| 🐧 Linux | AppImage | `bundle/appimage/*.AppImage` |
| 🪟 Windows | NSIS installer | `bundle/nsis/*-setup.exe` |

Tauri does not cross-compile Windows bundles from Linux, so the **Release**
workflow builds both platforms natively. Run it from **Actions → Release → Run
workflow**, or push a tag such as `v0.1.0`. Each run uploads the installers as
workflow artifacts and, for tags, attaches them to a draft GitHub release.
Linux builds target Ubuntu 22.04 for a wider glibc range; Windows builds are
unsigned unless a code-signing certificate is configured.

<details>
<summary>🖼️ Linux graphics compatibility</summary>

On Linux, Cosmarium defaults `WEBKIT_DISABLE_DMABUF_RENDERER` to `1` before
initializing Tauri. This avoids WebKitGTK startup crashes such as
`Could not create GBM EGL display: EGL_NOT_INITIALIZED` on incompatible
EGL/GBM drivers, including some NVIDIA setups. An explicitly configured value
is preserved. To try the DMA-BUF renderer on a compatible system, launch with
`WEBKIT_DISABLE_DMABUF_RENDERER=0 cosmarium`.

</details>

<details>
<summary>📂 Default file manager on Linux</summary>

Installed Linux packages register Cosmarium as a handler for folders
(`inode/directory`). In Cinnamon, reopen **Preferred Applications → File Manager**
and select **Cosmarium**. Installation does not change your default automatically.
Running `pnpm tauri dev` alone does not register the app with the desktop.

You can also select an installed package as the default from a terminal:

```bash
xdg-mime default Cosmarium.desktop inode/directory
```

</details>

## 🌐 Website

The marketing site lives in [`web/`](web) and is published to GitHub Pages at
<https://levi5.github.io/cosmarium/> by the `Website` workflow. It reuses the
app's component layout (`components/base`, `components/<Feature>`, `pages`,
`lib`, `global`) and its design tokens, with Portuguese and English content.

```bash
cd web
pnpm install
pnpm dev     # http://localhost:1422
pnpm build   # static output in web/dist
```

> [!IMPORTANT]
> Pages must use **GitHub Actions** as the publishing source in the repository
> settings. The site is built with the `/cosmarium/` base path expected by a
> project site.

The screenshots on the site and at the top of this file are captured from the
real app with fictional data by `pnpm screenshots`.

## 💖 Sponsor

Cosmarium is free and open source, with no telemetry and no paid tier. If it saves
you time, you can support the development through
[GitHub Sponsors](https://github.com/sponsors/levi5):

[![Sponsor levi5](https://img.shields.io/badge/GitHub%20Sponsors-support%20Cosmarium-e4668c?logo=githubsponsors&logoColor=white&style=for-the-badge)](https://github.com/sponsors/levi5)

The repository's **Sponsor** button is configured in
[`.github/FUNDING.yml`](.github/FUNDING.yml), and the same link appears on the
[website](https://levi5.github.io/cosmarium/). Sponsorships are optional and buy
no influence over the roadmap; bug reports and pull requests help just as much.

## 📄 License

[MIT](LICENSE) — Copyright (c) 2020–2026 Levi Araújo.

Cosmarium began as an Electron file manager by Levi Araújo and was migrated to Tauri, React and TypeScript. If you fork this project, please keep the original copyright notice and license terms intact.
