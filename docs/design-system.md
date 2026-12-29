# Cosmarium Design System

This document describes the visual language and the component conventions of the Cosmarium desktop app (`src/`). The marketing website (`web/`) is a separate surface with its own token file; the last section covers how the two relate.

## Contents

[Principles](#principles) · [Themes and materials](#themes-and-materials) · [Color tokens](#color-tokens) · [Accent](#accent) · [Typography](#typography) · [Spacing and radius](#spacing-and-radius) · [Elevation](#elevation) · [Motion](#motion) · [Base components](#base-components) · [Patterns](#patterns) · [Accessibility](#accessibility) · [Authoring rules](#authoring-rules) · [Website tokens](#website-tokens)

## Principles

- **Dense before decorative.** This is a file manager: rows, toolbars and menus are compact (12px body text, 28px controls) so more content fits on screen.
- **One source of truth for color.** Components never hardcode a hex value for themeable color; they consume a CSS custom property declared in `src/global/`.
- **Theme, material and accent are independent axes.** Any combination must look correct, and tests enforce it.
- **Plain CSS, co-located.** Every component owns a `styles.css` next to its `index.tsx` and imports it. There is no CSS-in-JS, no utility framework and no global class soup.
- **Labels come from the caller.** Base components take text via props (`label`, `searchLabel`, `emptyLabel`) so translation stays in `src/lib/i18n.ts`.

## Themes and materials

Both axes are attributes on `<html>`, applied by `PreferencesProvider` (`src/lib/preferences.tsx`) and persisted in local storage.

| Attribute | Values | Set by |
| --- | --- | --- |
| `data-theme` | `dark` (default), `light` | `applyTheme` |
| `data-material` | `solid` (default), `mica`, `acrylic` | `applyMaterial` |

Stylesheet load order in `src/main.tsx` matters and must be preserved:

```
reset.css → tokens.css → material.css → material-light.css → notifications.css → material-surfaces.css → drop-target.css
```

- `tokens.css` declares the full token set for dark, then the light overrides.
- `material.css` / `material-light.css` re-point the interaction and surface tokens when a translucent material is active, and add the `--mat-*` family.
- `material-surfaces.css` is the **only** place that maps material tokens onto concrete surfaces (menus, dialogs, sidebar, status bar, cards, fields). Component stylesheets must stay material-agnostic.

Materials differ only in intensity:

| Token | `mica` | `acrylic` |
| --- | --- | --- |
| `--mat-blur` | `20px` | `34px` |
| `--mat-sat` | `130%` | `165%` |
| `--mat-veil` | `#1f2026b8` | `#1c1d2499` |
| `--mat-border` | `#ffffff1a` | `#ffffff24` |

Under `prefers-reduced-transparency: reduce`, every `--mat-*` surface collapses to the opaque `--mat-veil-hex` and all `backdrop-filter` is removed.

## Color tokens

Use the semantic token, not the raw value. Values below are the dark defaults; `:root[data-theme='light']` overrides most of them and the material files override the interaction group again.

### Text

| Token | Dark | Light | Use |
| --- | --- | --- | --- |
| `--text` | `#f2f2f2` | `#20242d` | Primary text and icons |
| `--muted` | `#aaa` | `#6d7482` | Secondary text, idle icon buttons |
| `--subtle` | `#777` | `#9198a5` | Metadata, placeholders, disabled hints |

### Surfaces

| Token | Dark | Light | Use |
| --- | --- | --- | --- |
| `--surface` | `#202020` | `#f8f9fb` | App background, dialog panel |
| `--surface-2` | `#272727` | `#ffffff` | Raised panels, default field background |
| `--surface-3` | `#323232` | `#f1f2f5` | Cards (`--card-bg` in solid), focus background |
| `--surface-4` | `#3b3b3b` | `#e9ebef` | Pressed field, focused field |
| `--media-bg` | `#090a0d` | `#1a1a1d` | Image and video preview backdrop |
| `--thumb-bg` | `#1a1a1a` | `#e9ebef` | Thumbnail placeholder |
| `--overlay` | `#08090c88` | `#20242d55` | Dialog backdrop scrim |

### Lines

`--line` (hairline, `#ffffff14` on dark), `--line-strong` (emphasised divider), `--card-border`, `--field-border`, `--accent-line` (focused field border), `--menu-line`, `--menu-divider`, `--status-line`, `--status-divider`.

### Menus and status bar

Menus use their own warm-neutral family so they read as floating layers: `--menu`, `--menu-line`, `--menu-hover`, `--menu-divider`. The status bar uses `--status`, `--status-line`, `--status-divider`.

### Interaction

| Token | Meaning |
| --- | --- |
| `--hover` | Hover fill for rows, menu items, icon buttons |
| `--press` / `--press-strong` | Press overlays; `reset.css` applies `--press-strong` to every `button:active` |
| `--active` / `--active-strong` | Sustained active state |
| `--selected` / `--selected-2` | Selected row; `-2` is selected **and** focused |
| `--tab-active-bg` | Active tab fill |
| `--field-bg` / `--field-bg-focus` / `--focus-bg` / `--press-bg` | Field states |
| `--focus-ring` | Focus outline color (`--accent-fg`) |
| `--track` | Scrollbar and slider track |
| `--win-hover`, `--win-hover-text`, `--win-close-hover` | Title bar window controls |

### Feedback

| Token | Dark | Light |
| --- | --- | --- |
| `--danger` | `#ed7373` | `#c0392b` |
| `--danger-fill` / `--on-danger` | `#c42b1c` / `#fff` | inherited |
| `--confirm` / `--confirm-line` / `--on-confirm` | `#4fa65f` / `#7fcf8c` / `#ffffff` | `#2f7d41` / `#1f5c2e` / `#ffffff` |
| `--warning` | `#e0a33a` | `#8a5800` |

## Accent

The accent is user-selectable and written to the root element as inline custom properties, so it overrides the stylesheet defaults.

| Preset | Value |
| --- | --- |
| `violet` (default) | `#9b7cff` |
| `blue` | `#3b9eff` |
| `coral` | `#ff776b` |
| `lime` | `#9bdc58` |
| `custom` | any `#rrggbb` |

Four properties are derived, never authored by hand:

- `--accent` — the raw brand color. Only for large fills (primary button, switch knob track, progress).
- `--accent-soft` — the same color at `24` alpha. Selection highlight, soft glow, `::selection`.
- `--on-accent` — text on top of an accent fill, chosen by `accentTextColor` for at least 4.5:1 contrast.
- `--accent-fg` — accent used **as foreground or hairline**. `accentForegroundColor` walks the color toward the text color until it clears 4.5:1 against every app surface and 3:1 against selected rows. Use this for accent text, icons, focus rings and borders; never use `--accent` for those.

`--selected` and `--selected-2` are `color-mix` of the accent with the surface, so selection follows the accent automatically.

## Typography

One family, set on `:root`, with `font-synthesis: none`:

```
'Segoe UI Variable', 'Segoe UI', Inter, ui-sans-serif, system-ui, sans-serif
```

| Size | Role |
| --- | --- |
| 10–11px | Badges, chips, menu section labels, status bar details |
| 12px | Default UI text: rows, menu items, fields, status bar |
| 13px | Buttons, dialog body, emphasized labels |
| 14–15px | Dialog titles, section headings |
| 18–20px | Page headings and empty-state titles |

Weights: `400` body, `500` slight emphasis, `600` buttons, labels, selected items and headings, `700` reserved for the rare display heading.

## Spacing and radius

Spacing is an even scale in pixels — `2, 4, 6, 8, 10, 12, 16, 20` — applied through `gap` and `padding`. Odd values (`5`, `7`, `9`, `13`) appear in dense menu and button paddings where the even step would break vertical rhythm; follow the nearest existing component rather than inventing a new value.

| Radius | Use |
| --- | --- |
| `3–4px` | Chips, tiny indicators |
| `5px` | Menu items, icon buttons |
| `6px` | Fields, search box, small panels |
| `8px` | Menus, dropdowns, cards |
| `9px` | Buttons |
| `12–13px` | Dialog panels (`--dialog-radius`) |
| `999px` / `50%` | Switches and dots |

Control heights: `28px` icon buttons and fields, `36px` buttons (`min-height`).

Dialog metrics live on `:root` in `base/Dialog/styles.css`: `--dialog-gutter: 20px`, `--dialog-radius: 13px`, `--dialog-padding: 17px`, `--dialog-shadow`, `--dialog-backdrop-blur: 6px`. A dialog sets its own width through `--dialog-width` (default `420px`).

## Elevation

Elevation is shadow plus border, not a numeric scale:

| Layer | Treatment |
| --- | --- |
| Inline surface (card, field) | `1px` border, no shadow |
| Menu / dropdown / context menu | `0 16px 38px #00000073` |
| Dialog | `var(--dialog-shadow)` = `0 22px 60px #00000055` |
| Large overlay (preview) | `0 24px 80px #00000055` |
| Accent emphasis | `0 6px 18px var(--accent-soft)` |

Z-index bands: dialog backdrop `40`, dropdown `60`, context menu `70`.

## Motion

Short and functional. Common durations are `0.12s`–`0.18s` with `ease` or `ease-out`.

| Animation | Where |
| --- | --- |
| `fade-in` `0.15s ease-out` | Dialog backdrop |
| `dialog-in` `0.18s ease-out` (7px rise + `scale(0.98)`) | Dialog panel |
| `dropdown-in` `0.12s ease-out` (4px drop) | Dropdown and context menu |
| `awaiting-name` `1.5s` pulsing ring | Inline rename field waiting for input |

`reset.css` neutralises animation, transition and smooth scrolling globally under `prefers-reduced-motion: reduce`; components with bespoke transitions (`Switch`, `Dialog`) also opt out explicitly.

## Base components

Everything in `src/components/base/` is generic and app-agnostic. Feature components compose these; they do not restyle their internals from the outside beyond the documented hooks.

### Button

```tsx
<Button variant="primary" onClick={save}>Save</Button>
```

`variant`: `primary` (accent fill, for the single confirming action), `secondary` (default, field background), `ghost` (transparent, toolbar-style), `confirm` (green, for a positive destructive-adjacent confirmation). Renders `type="button"` by default. Disabled state is `opacity: 0.45` with hover effects suppressed.

### IconButton

```tsx
<IconButton icon="copy" label={t('copy')} onClick={copy} />
```

Wraps `Button` with `variant="ghost"`, renders a 16px `Icon`, and sets both `aria-label` and `title` from `label`, which is required. Size comes from `--icon-button-size` (default `28px`). `aria-pressed="true"` and `aria-expanded="true"` both render the selected fill, so toggles and menu triggers look consistent.

### Switch

```tsx
<Switch checked={showHidden} onChange={setShowHidden} aria-label={t('showHidden')} />
```

`role="switch"` with `aria-checked`. 40×22px; the compact 32×18px variant inside menus is `.dropdown__switch` markup rather than a prop.

### Icon

`<Icon name="search" size={13} />` — a curated, individually imported subset of Fluent UI icons. `IconName` is the union of available names; `PICKABLE_ICONS` and `ICON_KEYWORDS` in `src/constants/icons.ts` drive the picker and its search.

### Dialog

```tsx
<Dialog backdropClass="prompt-backdrop" dismissLabel={t('close')} onClose={close}>
  <div className="dialog-panel prompt-dialog">…</div>
</Dialog>
```

Portals to `document.body`, renders `role="dialog" aria-modal="true"`, traps and restores focus through `useDialogFocus`, and closes on `Escape` or a click on the backdrop button. The panel is the caller's responsibility: use the `dialog-panel` class plus a component class, and set `--dialog-width` for anything other than `420px`.

### Dropdown

```tsx
<Dropdown anchor={buttonElement} onClose={close}>…</Dropdown>
```

Anchored to an element, flips above the anchor when it would overflow the viewport, clamps to the viewport, and re-measures with a `ResizeObserver`. Returns `null` without an anchor, so render it unconditionally and drive visibility with the anchor state. Item markup: `.dropdown__label`, `.dropdown__item` (`aria-checked` for checked state), `.dropdown__check`, `.dropdown__divider`, `.dropdown__switch`.

### ContextMenu

Same item classes as `Dropdown`, positioned from `anchorX` / `anchorY` pointer coordinates and clamped to the viewport. Closes on `Escape`, outside mousedown or window blur. Global right-click is suppressed in `main.tsx`, so every context menu is explicit.

### MultiSelect

Token-style multi-select with an optional search field that appears past `searchThreshold`, per-option `icon`, `emoji` and `color`, and accent-insensitive matching via `foldText`. All visible strings are props.

### IconPicker

Searchable grid over `PICKABLE_ICONS`, with an optional clear action and a `size` for the rendered glyphs.

### Portal

`createPortal` into `document.body`. Used by anything that must escape overflow or stacking contexts.

## Patterns

**Field.** 28px high, `--field-bg` with a `--line` border and `6px` radius; on `:focus-within` it switches to `--field-bg-focus` with an `--accent-line` border. `SearchBox` is the reference implementation.

**Row selection.** Idle rows are transparent, hover is `--hover`, selected is `--selected`, selected and focused is `--selected-2`. Grid cells additionally take an `--accent-line` border when selected.

**Destructive action.** `--danger` for text and icons, `--danger-fill` with `--on-danger` for the button in a confirmation dialog. Destructive confirmations always go through `ConfirmDialog`.

**Notifications.** Toasts (`UndoToast`, `NoticeToast`) and transfer cards share the `.notification-surface` class so they pick up the material treatment; a component tints its edge by setting `--notification-border` locally, as `NoticeToast` does for its error tone.

**Drop targets.** `drop-target.css` owns the drag-over affordance; feature components only toggle the class.

## Accessibility

- Contrast is computed, not eyeballed: `src/lib/colors.ts` guarantees 4.5:1 for accent foregrounds against every surface and 3:1 against selected rows, including custom accents. `colors.test.ts` covers it.
- Focus is always visible: `:focus-visible` draws a `2px solid var(--focus-ring)` outline with `-2px` offset; the bare `:focus` outline is removed deliberately so pointer users do not see it.
- Every icon-only control carries a `label` that becomes `aria-label` and `title`.
- Dialogs are modal, labelled and focus-trapped; menus are reachable and dismissible by keyboard.
- Decorative glyphs are `aria-hidden`.
- `prefers-reduced-motion` and `prefers-reduced-transparency` are both honoured.

## Authoring rules

1. New color goes in `src/global/tokens.css` as a semantic token, with a light counterpart. No raw hex in a component stylesheet except for a genuinely theme-independent value such as a media backdrop.
2. Component stylesheets must not contain `data-material`; `material-surfaces.test.ts` fails the build if they do. Add the surface to `material-surfaces.css` instead.
3. Use `--accent-fg` for foregrounds and hairlines, `--accent` only for fills.
4. Use `--selected` / `--hover` / `--press` rather than re-deriving mixes locally.
5. Reuse a base component before writing a new control; if two features need the same control, promote it to `src/components/base/`.
6. Keep strings out of components — pass them in from the caller's translation lookup.
7. Co-locate `styles.css` with the component and import it from `index.tsx`; prefix classes with the component name (`search-box__clear`, `dropdown__item`).
8. Follow `CONTRIBUTING.md`: no comments, no abbreviated names, English everywhere.

## Website tokens

`web/src/global/tokens.css` repeats the core palette by design: the site is deployed independently and must not import from the app. It intentionally differs in a few places — a flatter `--accent-fg`, blue `--selected` values, and extra marketing-only tokens (`--page`, `--header-bg`, `--glow-*`, `--shadow-lg`, `--shadow-md`, `--container`, `--radius`, `--header-h`). The site has no material axis. When the app's palette changes, update the site deliberately rather than assuming the two stay in sync.
