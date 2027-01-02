# Home writing previews

The homepage writing list shows a cover preview. Fine pointers get a hover card. Touch gets a tap-to-expand panel. Without JS the rows stay plain links.

## Sub-features

- `preview-html` ships one reused hover card and no preview image `src` until interaction.
- `preview-hover` shows a 240×135 card about 28px right of the cursor, with a 4% `#202020` row fill.
- `preview-dismiss` hides the card on Escape, scroll, and pointer leave.
- `preview-click` keeps the card at the cursor when a row is clicked with the mouse.
- `preview-rows` keeps the card open across row gaps and swaps the image without replaying the scale-in.
- `preview-pass` does not flash the card during a fast pass across the list.
- `preview-keyboard` shows the card anchored to the row when a row is focused from the keyboard.
- `preview-reduced-motion` fades the card with no tilt, follow, or scale.
- `preview-touch` expands on the first tap, navigates on the second, and collapses when another row is tapped.
- `preview-no-js` keeps each row a working link.
- `preview-budget` keeps the feature script under 2 KB gzipped and loads 0 preview images before hover.

## How to get to it (user POV)

- Open `/`.
- Hover or tab to a writing title on a desktop pointer.
- Tap a writing title on a touch viewport.

## Driving it

Preconditions:

- `npm run build` has written `dist/client/`.
- Wrangler is healthy at `http://127.0.0.1:8787`.

- **Run the check.** `npm run verify-writing-previews -- http://127.0.0.1:8787/`
- Expect exit code 0. Screenshots land in `tests/visual/output/writing-previews/`.
- The script prints the gzipped writing-preview JS size and fails if that size is over 2048 bytes.
- The script fails if the homepage requests a preview WebP before hover.

## Gotchas

- Desktop hover needs `(hover: hover) and (pointer: fine)`. Touch checks use `hasTouch` and `isMobile`.
- A mouse click focuses the row. The card stays at the cursor only when focus is not `:focus-visible`.
- Hover waits must clear the 60ms show delay. Leave waits must clear the 80ms grace plus the 150ms exit.
- A post with no cover image stays a plain link. The current homepage posts all have covers.
- Writing and speaking share one hover card and one script. Moving between the lists must keep that card open.
- Resting homepage pixels should still match the visual-diff baseline. Hover and expand states are outside that baseline.
