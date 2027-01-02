# Home speaking previews

The homepage speaking list shows a recording preview. Fine pointers get the same hover card as the writing list, with a host pill. Touch gets a tap-to-expand panel. Without JS the linked rows stay plain links. A row with no recording stays text.

## Sub-features

- `speaking-html` ships one reused hover card and no preview image `src` until interaction.
- `speaking-hover` shows a 240×135 card with a host pill for YouTube and GitNation rows.
- `speaking-pill` keeps the pill at Inter 12px weight 500, padding 4px 8px 4px 6px, and about 20px tall.
- `speaking-cross` keeps the card open when the pointer moves from writing to speaking.
- `speaking-keyboard` shows the card anchored to the row when a speaking row is focused from the keyboard.
- `speaking-reduced-motion` fades the card with no tilt, follow, or scale.
- `speaking-touch` expands on the first tap, shows Watch or Listen, and navigates on the second tap.
- `speaking-page` covers the Twitter Space typographic card and a no-recording row on `/speaking`.
- `speaking-no-js` keeps linked rows working and leaves no-recording rows as text.
- `speaking-budget` keeps the shared feature script under 2 KB gzipped and loads 0 preview images before hover.
- `speaking-page-list` lists every v4 speaking entry on `/speaking`.

## How to get to it (user POV)

- Open `/`.
- Hover or tab to a speaking title on a desktop pointer.
- Tap a speaking title on a touch viewport.

## Driving it

Preconditions:

- `npm run build` has written `dist/client/`.
- Wrangler is healthy at `http://127.0.0.1:8787`.

- **Run the homepage check.** `npm run verify-speaking-previews -- http://127.0.0.1:8787/`
- Expect exit code 0. `/speaking` covers Twitter Space and no-recording rows.
- **Run the speaking page parity check.** `npm run verify-speaking-page -- http://127.0.0.1:8787/`
- Expect exit code 0. The script prints a table of every v4 title, venue, and href.
- The script prints the gzipped preview JS size and fails if that size is over 2048 bytes.
- The script fails if the homepage requests a preview WebP before hover.

## Gotchas

- Desktop hover needs `(hover: hover) and (pointer: fine)`. Touch checks use `hasTouch` and `isMobile`.
- Speaking rows sit below the fold at 1440×900. Scroll them into view and wait for the scroll hide to finish before hovering.
- Keyboard focus on a speaking row can scroll the page. The card stays anchored while that row keeps `:focus-visible`.
- Hover waits must clear the 60ms show delay. Leave waits must clear the 80ms grace plus the 150ms exit.
- Twitter Space and no-recording rows live on `/speaking`. The homepage still shows four talks.
- Resting homepage pixels change when the red YouTube row icons are removed. Hover and expand states stay outside the visual-diff baseline.
