# Design rules

Rules for building UI with this design system. They apply to people and agents alike.
The theme and components come from the shadcn registry `PatrykPodworski/design-system`,
built on [shadcn/ui](https://ui.shadcn.com) (style `base-maia`, base color `mist`,
[Base UI](https://base-ui.com) primitives, [lucide](https://lucide.dev) icons).

## Sources of truth

1. **Tokens** live in the theme: CSS variables in the project's main CSS file
   (`--background`, `--primary`, `--radius` and the rest), installed by the `theme` item.
   Use them through Tailwind utilities (`bg-background`, `text-muted-foreground`,
   `border-border`, `rounded-lg`). Never hard-code a color, font or radius.
2. **Components** live in `components/ui/`, installed from the registry. Build screens
   from them. Before writing a new component, check `shadcn list
PatrykPodworski/design-system` for one that already exists.
3. **This file** settles the choices the tokens and components leave open.

Treat files installed from the registry as vendored: do not edit them in the app. A
change that every app should get goes to the design-system repository first, then the
apps update to the new release tag. An update overwrites local edits.

## Install and update

- Install every item with the release tag the project pins:
  `pnpm dlx shadcn@latest add --yes PatrykPodworski/design-system/<item>#<tag>`.
  A tag pins the item and all its dependencies.
- Update by running the same command with the new tag and `--overwrite`, then review the
  diff.
- Pass `--yes` in scripts and agents. Without a terminal the CLI answers "no" to its
  prompts, installs nothing and still exits 0.

## Color

- Use semantic tokens only: `background`/`foreground`, `card`, `popover`, `primary`,
  `secondary`, `muted`, `accent`, `destructive`, `success`, `warning`, `info`, `link`,
  `border`, `input`, `ring`, `overlay`, `deep`, `pink`, `mint`, `yellow`, `chart-1`…`5`,
  `sidebar-*`. Pair each surface with its `-foreground` token.
- `primary` (a dark rose with white text) marks the one main action of a view and the
  current selection. Do not use it for large backgrounds or for text. A state that means
  "nothing chosen yet" is not a selection, so it stays neutral.
- `deep` (navy) is the only large area of color. It belongs to the head of a
  page, see "Glass and the deep color".
- Text is the ink: navy in light, near white in dark. Lines and grays are neutral, with a
  trace of the same navy.
- `pink`, `mint` and `yellow` are the tones. They tell kinds apart and give a page some
  color: the topic of a post, a tile with one number or one feature, a quote. Text on them
  is their `-foreground`. A tone is the same in light and dark.
  - A tone never means a state. A result, an error or a warning uses a state color, also
    when mint or yellow looks close.
  - A tone is never a button, a link or the current selection.
  - Work screens with dense data use grays and state colors only.
- `secondary`, `muted`, `accent` and `border` are transparent tints of the ink, so they
  show on the page and on glass. Do not stack two of them.
- The state colors are `destructive`, `success`, `warning` and `info`. Each has three
  tokens: the color itself for text and icons, `-foreground` for text on a solid fill, and
  `-subtle` for a pale fill with `foreground` text on it.
  - `destructive`: an error, or an action that deletes or cannot be undone.
  - `warning`: something works now but needs attention, such as a date that comes close.
  - `success`: a result that is done or passed.
  - `info`: a neutral fact or a change to know about.
- Text links are `link` (the ink) with an underline. The underline marks the link, not a
  color.
- `overlay` is the layer behind a dialog, sheet or drawer, set by the components.
- Text on `muted` or `background` that is secondary uses `text-muted-foreground`.
- Every screen works in light and dark mode. Each color token holds both values in one
  `light-dark()`, and `color-scheme` picks one: without a stored choice the page follows
  the system setting. Set `data-theme="light"` or `data-theme="dark"` on `<html>` to
  choose a theme; the tokens switch, the markup does not change. Set it on `<html>` only:
  the Vite and Next builds turn `light-dark()` into a fallback that switches only on the
  root, so on a nested element the colors stay and only the `dark:` utilities change. The `deep`
  utility is the exception: it sets one value for each token. `dark:` utilities match only
  `data-theme="dark"`, so an app sets `data-theme` on `<html>` before first paint,
  including when it follows the system. Never write `dark:` overrides for colors that a
  token already covers.
- A color the tokens lack (a brand accent, a category color) is a new token: add it to
  the theme in the design-system repository, not to one app.

## Typography

- Two fonts, both installed by the theme:
  - Nunito (`font-sans`) is for everything: body text, labels, controls and headings.
  - Lilex (`font-mono`) is for code, file paths, commands, diffs, IDs and keyboard keys.
    It joins code symbols such as `=>` and `!==` into one sign. Letter spacing turns that
    off, so the theme sets none on code. Do not use Lilex for labels, headings or numbers; numbers in tables and
    charts use `tabular-nums` on the sans.
- Two weights: 400 for body text and controls, 600 for headings, labels and names. Size
  and space make the rest of the hierarchy.
- Use Tailwind's type scale (`text-xs` … `text-6xl`). Body text is `text-sm` or
  `text-base`; the headline of a hero is `text-4xl` to `text-6xl`. The theme sets the
  letter spacing of each size, so do not add `tracking-*`.
- Sentence case for headings, buttons and labels.

## Spacing and layout

- Use Tailwind's spacing scale (4px steps). Prefer `gap-*` on a flex or grid parent over
  margins on children.
- Common steps: 2 (8px) inside controls, 4 (16px) between related items, 6 (24px) between
  groups, 12–16 (48–64px) between page sections, 24 (96px) between the parts of a landing
  page.
- Mobile first. Layouts work from 360px wide with no horizontal scroll.
- Radius comes from `rounded-*`, which follows `--radius`. The components set it: buttons,
  badges and bars are pills (`rounded-4xl`), cards and tables `rounded-2xl`, fields
  `rounded-md`. Do not change it per use.

## Glass and the deep color

- A box that holds content is glass: `card`, `table`, `alert`, `accordion`, `code-block`,
  menus, dialogs and the other floating surfaces. The components set it. In your own
  markup use a utility:
  - `glass` for a box on the page, such as a pane with one number.
  - `glass-tint` over a `bg-*-subtle` fill for a box with a state.
  - `glass-floating` for a layer that content scrolls or lies under.
- Glass brings its own fill, edge and shadow. Do not add a border, a ring or a `shadow-*`,
  and do not change its opacity.
- Never put glass on glass. Inside a card, use space, a `border` line or a `muted` fill.
  A `table`, `alert`, `accordion` or `code-block` inside a `card` drops its own glass.
- Buttons, badges and fields are flat. A main button has one light line on its top edge,
  set by the component.
- The head of a page is a `page-header`: the title, one or two lines and the main facts on
  the deep color, from one window edge to the other. It is the same in light and dark. The
  rest of the page has the plain page color, with no light or gradient behind it.
- Use one `page-header` per page. A page that is one screen, such as a personal landing page
  or a "not found" page, has none: the deep color would cover everything.
- A navigation bar is a `page-bar` above the `page-header`. It has the deep color, with no
  edge, while the header is in view, and is floating glass after that. Use one bar, not two.
- The header, the bar and the content share one container width, so they start at the same
  left edge.
- On the deep color, components get white text and clear glass from the theme. Badges with a
  state keep their light colors. An `alert` goes below the header, not in it. Boxes in a
  diagram keep their light colors too.
- Filters and other controls for a list sit with the list, not in the header.
- Items that belong together are one box with `border` lines between them, not a stack of
  boxes.
- With `prefers-reduced-transparency` or `prefers-contrast: more` glass is solid. The
  theme does this.

## Paper and PDF

- Paper is solid white, also when the app is dark, and has no deep color. Boxes get a
  pale gray tint and a thin line, because white glass does not show on white and the page
  margin cuts soft shadows off. The theme does this in
  `@media print`.
- A box stays on one page. The glass utilities set `break-inside: avoid`.

## Charts and tables

- One series: every bar has the same tone (`chart-2` at 38%), and the one bar that the text
  is about is `chart-1`. Write the value on each bar and leave out the axis with numbers.
- A split into parts: `chart-3` (mint), `chart-2` (navy) and `chart-4` (yellow), then
  `chart-5` (gray), with a legend and a small gap between the parts. `chart-1` (rose) marks
  only the part that the text is about.
- Never give each bar of one series its own color.
- A table stands on its own glass, or in a `card`. The first column names the row in weight
  600, numbers align right, and a result is a `badge`, not colored text.

## Pictures

- A hero shows a real part of the product: a panel, a chart, a screenshot. Without one, it
  shows text only.
- Do not add generated or decorative pictures.

## Components

Pick the component by job:

| Job                                     | Item                                                    |
| --------------------------------------- | ------------------------------------------------------- |
| Main action, secondary action           | `button` (`default`, `secondary`, `outline`, `ghost`)   |
| Delete or irreversible action           | `button` with `variant="destructive"`                   |
| Icon-only action                        | `button` with `size="icon"` and an `aria-label`         |
| Group of actions                        | `button-group`, or a flex row with `gap-2`              |
| Text field, multi-line text             | `input`, `textarea`, inside `field`                     |
| Choice: one of few, one of many, many   | `radio-group`, `select` or `native-select`, `checkbox`  |
| On/off setting                          | `switch`                                                |
| Number in a range                       | `slider`                                                |
| Code or passcode                        | `input-otp`, or `input type="password"`                 |
| Modal task                              | `dialog`                                                |
| Confirm a destructive or leaving action | `alert-dialog`                                          |
| Side panel, mobile navigation           | `sheet` or `drawer`                                     |
| App navigation                          | `sidebar`, `breadcrumb`, `tabs`                         |
| Grouped content                         | `card`; `item` for rows in a list                       |
| Numbers over time, a split              | `chart` in a `card`                                     |
| Head of a page                          | `page-header`                                           |
| Bar at the top of a page                | `page-bar`, with a `page-header`                        |
| Status label, count                     | `badge` (`success`, `warning`, `info`, `destructive`)   |
| Topic or kind of a thing                | `badge` (`pink`, `mint`, `yellow`, `secondary`)         |
| Message inside the page                 | `alert` (the same four states)                          |
| Short confirmation after an action      | `toast`                                                 |
| Progress of a task                      | `progress`                                              |
| Loading                                 | `skeleton` for content, `spinner` for an action         |
| Nothing to show yet                     | `empty`                                                 |
| Disclosure                              | `accordion`, `collapsible`                              |
| Hint on hover or focus                  | `tooltip` (never the only place for needed information) |

- One primary (`default` variant) button per view or dialog. Other actions use
  `secondary`, `outline` or `ghost`.
- Put the primary action last in a row of actions (right on wide screens). On narrow
  screens a row of actions may stack full width.
- Pass `className` to a component for placement (margin, width, grid or flex position).
  Do not restyle its color, size or radius through `className`; use a variant. A missing
  variant goes to the design-system repository.
- Icons come from `lucide-react`, sized by the component (16px by default).

## Patterns we do not use

A slop pattern is a visual or copy pattern that is common in generated UIs and gives the
user no information. Do not build these, even when a request or a reference asks for
"modern" or "polished" UI:

- **Fake social proof.** Logo marquees, testimonials, star ratings, user counts, and stat
  cards or animated counters without real data behind them.
- **Decoration.** Gradients, glow or glass beyond what the components and "Glass and the
  deep color" set, such as gradient text, glass buttons or light behind a page; emoji in headings, buttons, badges or icons; thick colored left
  borders on cards and alerts; pulsing status dots with no live status behind them;
  shimmer or sparkle effects.
- **Layout tropes.** An eyebrow pill above a headline ("New: v2.0"); bento grids; rows of
  three icon cards that repeat the headline; an elevated "most popular" pricing card;
  a fake terminal window or "Ask AI anything" bar as decoration.
- **Copy tropes.** Filler marketing text; "It's not just X, it's Y"; em-dashes in UI copy;
  vague superlatives ("seamless", "powerful", "next-generation"). Say what the thing does,
  in plain words.

## Accessibility

- Text contrast at least 4.5:1, large text and UI parts at least 3:1. Measured on the
  current theme (WCAG 2 ratio, light / dark), each time on the worst part of the surface:
  - `foreground` on the page (15.9 / 15.0), on glass (17.0 / 11.8), on a floating layer
    over any picture (14.2 / 9.2), on `muted` (13.7 / 8.4).
  - `muted-foreground` on the page (6.4 / 8.9), on glass (6.8 / 7.0), on a floating layer
    (5.7 / 5.4), on `muted` (5.5 / 5.0).
  - `primary-foreground` on `primary` (4.9 / 4.9), on its hover fill (6.2 / 6.2).
  - On the deep color, the same in both themes: `foreground` (17.8, on glass 10.3),
    `muted-foreground` (11.0, on glass 7.0, on `muted` on glass 5.2), each state color as
    text on glass (≥ 5.6), `input` (5.2, on glass 3.9), `ring` (11.6).
  - `secondary-foreground` on `secondary` (13.2 / 7.9).
  - `destructive`, `success`, `warning` and `info` as text on the page, glass and a
    floating layer (≥ 4.8 / ≥ 5.0), each on its own `-subtle` fill (≥ 4.8 / ≥ 4.7), and on
    a `muted` fill (≥ 4.7 / ≥ 4.6).
  - `foreground` on a `-subtle` fill (≥ 13.8 / ≥ 8.9), and the `-foreground` of a state on
    its solid color (≥ 6.0 / ≥ 7.8).
  - The `-foreground` of `pink`, `mint` and `yellow` on its tone (≥ 10.1). In light, a tone
    has under 1.6:1 to the page, so its text carries the meaning, not its edge.
  - `input` on the page (3.5 / 3.9). Borders of fields and outline buttons use `input`.
  - `ring` on the page (5.4 / 8.0).
  - `primary` on the page is 4.4 / 3.8, and 3.6 on the deep color. It is a fill, not a
    text color.
  - `border` on the page is 1.3 / 1.4. Dividers use `border`. Some chart colors are also
    under 3:1. They are fills for categories, so a chart has labels or a legend.
- Every control is reachable by keyboard and shows the focus ring (`ring` token). Do not
  remove outlines.
- Touch targets are at least 44×44px on mobile. Grow the hit area with padding or a
  larger `size` when a control sits on its own.
- Every form control has a visible label (`FieldLabel` or `Label`). Placeholders are
  examples, not labels.
- Icon-only buttons have an `aria-label`. Decorative icons are `aria-hidden`.
- Respect `prefers-reduced-motion`: no motion that carries meaning without a static
  alternative.
- Do not use color as the only signal. Pair it with text or an icon.
