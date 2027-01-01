# v6 design system and Home Main Line

Decision trail for the Tailwind v4 design system and the homepage rebuild. Paper export and `home-main-line-2x.png` win when they disagree with the written tokens or rulebook.

## Token mapping

Home page type uses only weights 400 and 450. The board still has footer weights 300, 350, and 500. Those map to 400 and 450, matching the rulebook. Footer telemetry tracking is `0`, not the board's `-0.01em`.

Article headings stay at 450. The rulebook reserves 500 for article h2/h3. The review bar for this change is 400/450 only, so prose headings use the book weight.

Museum frame tokens stay in `@theme` even though the museum is omitted. They are part of the Paper token set and will be needed when that section lands.

Tailwind scans only `src/pages`, `src/layouts`, `src/components`, and `src/styles`. An unrestricted scan picked class names out of MDX posts and inflated the CSS.

## Fonts

Inter and Geist Mono are self-hosted variable woff2 files under `src/fonts/`. The homepage preloads the Inter latin roman file. Italic and Geist Mono load from `@font-face` when those styles appear. `font-synthesis: none` keeps the browser from faking 450.

`@fontsource-variable/*` was only used to copy the files, so those packages are not runtime dependencies.

## Homepage content

Writing shows the latest four published posts from the collection. The board titles are placeholders, including "Introducing Blogfolio v6", which is not a published post. Layout stays on the board; the strings come from content.

Project cards use the three Paper background images and the shared Lore Exists screenshot, downloaded into `src/assets/projects/` and rendered with `astro:assets`. Card size is 208×156 with 8px gaps. Overlay offsets match the export: card 1 `18,19 235×146`, card 2 `0,19 225×139`, card 3 `-43,19 235×146`.

Footer telemetry is the hardcoded board copy, including `© Braydon Coyer, 2027`. Live visitor, sleep, and commit values are out of scope.

Museum is omitted. Speaking ends at y 1017, then the 80px footer gap puts the footer at y 1097. On the board the footer sits at y 1651 because the museum occupies the space between.

## LogicGate mark

The export places the 18×18 mark at `left: 432; top: 62` inside the hero block, and the word LogicGate is spaced with four spaces after "at" plus a leading space. Collapsed HTML spaces pulled the mark about 22px left. The hero uses `white-space: pre-wrap` and the same absolute coordinates, which land the mark at x 832, y 182 on a 1440px viewport.

On viewports below 640px the mark returns to inline flow and stays with the word LogicGate, because a 432px absolute offset would sit outside the column.

## Section alignment

`align-items: baseline` on the section head dropped the mono label 1px and grew the head to 19px. That pushed every later block down. The head is 18px tall with `align-items: flex-start`.

Speaking rows were 25px because the 14px venue sat on the title baseline. Rows are locked to 24px with `align-items: flex-start`. YouTube marks use an 8px gap, which puts them within 0.3px of the board's absolute x positions 266 and 336.

## Cards and images

Source PNGs are the Paper downloads at 2880×2066. The build emits 1x/2x webp through `astro:assets`. Cards are above the fold, so both the background and the overlay use `priority`.

Mobile cards scale to the column. Overlay offsets are percentages of the 208×156 card so the crop stays the same.

## Mobile

The board is a 1440px composition. Below 640px the column pads 20px, cards stack, speaking rows stack, and the hero line break is removed so the sentence wraps naturally. Horizontal overflow is checked at 390px.

## Links that the board still points at

`/projects`, `/speaking`, and `/llms.txt` are on the board and are not v6 routes yet. `/blog` 301s to `/`. Those hrefs stay as drawn.

## Link colors

`a { color: inherit }` sat outside Tailwind's layers, so it beat `@utility` colors on anchors. Writing titles, action links, and footer links rendered as body gray. Base element rules now live in `@layer base`, which lets the utilities win.

## Visual diff

The harness compares a 1440 CSS px, DPR 2 screenshot to `tests/visual/baseline/home-main-line-2x.png`. Full-page diff includes the omitted museum and the shorter page. The shared region is the top 2034 device pixels, through the speaking block, which both images share.
