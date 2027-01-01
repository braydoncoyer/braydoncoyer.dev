# v6 design system and Home Main Line

Decision trail for the Tailwind v4 design system and the homepage rebuild. Paper export and `home-main-line-2x.png` win when they disagree with the written tokens or rulebook.

## Token mapping

Home page type uses only weights 400 and 450. The board still has footer weights 300, 350, and 500. Those map to 400 and 450, matching the rulebook. Footer telemetry tracking is `0`, not the board's `-0.01em`.

Article headings stay at 450. The rulebook reserves 500 for article h2/h3. The review bar for this change is 400/450 only, so prose headings use the book weight.

Museum frame tokens stay in `@theme` even though the museum is omitted. They are part of the Paper token set and will be needed when that section lands.

Color tokens drop the `text-` and `bg-` prefixes so utilities read as `text-primary`, `text-secondary`, `bg-page`, and `text-logicgate`. Values are unchanged.

Tailwind scans only `src/pages`, `src/layouts`, `src/components`, and `src/styles`. An unrestricted scan picked class names out of MDX posts and inflated the CSS.

Layout, spacing, and sizing live as utilities in the Astro markup. `@theme` is the token source. The nine `type-*` composites stay as `@utility`. Post bodies stay in one `.prose` block in `@layer components`.

## Fonts

Inter roman and Geist Mono are self-hosted variable woff2 files under `src/fonts/`. The roman Inter file keeps its optical-size axis. Italic is the Fontsource static latin 400 italic file, `inter-latin-400-italic.woff2`, 25,040 bytes, replacing the 81,496 byte variable italic. The homepage preloads the Inter latin roman file. Italic and Geist Mono load from `@font-face` when those styles appear.

Five posts use bold italic (`**_…_**`). Only a 400 italic face is shipped, so those runs compute to weight 450 and italic, with weight synthesis allowed. Roman 450 still comes from the variable file.

`strong` and `b` are mapped to 450 in `@layer base`. Tailwind preflight had set them to `bolder`, which computed to 700. Inline code stays 400.

`@fontsource-variable/*` was only used to copy the files, so those packages are not runtime dependencies.

## Homepage content

Writing shows the latest four published posts from the collection. The board titles are placeholders, including "Introducing Blogfolio v6", which is not a published post. Layout stays on the board; the strings come from content.

Project cards use the three Paper background images and the shared Lore Exists screenshot, downloaded into `src/assets/projects/` and rendered with `astro:assets`. Card size is `--container-card` with aspect ratio 208/156 and 8px gaps. Overlay offsets match the export: card 1 `18,19 235×146`, card 2 `0,19 225×139`, card 3 `-43,19 235×146`. Overlay boxes are percentages of the card so the crop stays the same when the card scales. Shot images set `max-width: none` inline because Astro's image styles sit outside Tailwind layers and otherwise clamp the overlay to the card.

Footer telemetry is the hardcoded board copy, including `© Braydon Coyer, 2027`. Live visitor, sleep, and commit values are out of scope.

Museum is omitted. Speaking ends at y 1017, then the 80px footer gap puts the footer at y 1097. On the board the footer sits at y 1651 because the museum occupies the space between.

## LogicGate mark

The mark is an inline 0.75em box on the 24px hero line, immediately before LogicGate. The group is `whitespace-nowrap`, and the comma stays inside that group so a narrow line cannot start with `,where`. A normal space follows the comma so a hidden line break cannot glue `LogicGate,` to `where`. There are no spacer characters in the hero string.

On the 640px board line the Paper file left a hole after `at` for an absolutely placed 18px mark. That hole is `wide:ms-6` (24px) plus the word space, which measures 29.75px from the end of `at` to the mark. The board ink gap is 29.5px. Below 688px the extra margin is off, so a wrapped mark stays on the column edge. The gap from mark to `LogicGate` is `0.25em`. Vertical alignment is `vertical-align: -0.04em`, which centers the 18px mark on the hero line.

## Section alignment

`align-items: baseline` on the section head dropped the mono label 1px and grew the head to 19px. That pushed every later block down. The head is 18px tall with `align-items: flex-start`.

Speaking rows use `align-items: flex-start` and a 24px minimum height. A fixed 24px height clipped wrapped titles so they painted over the venue. Titles that wrap now grow the row. On the 1440px board the titles stay on one line, so the rows stay 24px. YouTube marks use an 8px gap and sit 1px below the title top, matching the board.

## Cards and images

Source PNGs are the Paper downloads at 2880×2066. The build emits 1x/2x webp through `astro:assets`. Cards are above the fold, so both the background and the overlay use `priority`.

Mobile cards scale to the column. Overlay offsets are percentages of the 208×156 card so the crop stays the same.

## Post prose

Tailwind preflight zeroed paragraph margins and set lists to `list-style: none`. Inside `.prose` only, adjacent blocks get 16px, matching base v6 and the rulebook paragraph gap. Lists use disc and decimal with a 24px indent. Article h2 stays 20/28.

## Mobile

The board is a 1440px composition. Three 208px cards, two 8px gaps, and 24px padding need 688px. `--breakpoint-wide` is 688px. Below 688px the cards stack and the hero line break is removed. Below 640px the column pads 20px, speaking rows stack, and the footer links wrap. Horizontal overflow is checked at 320, 390, 640, and 768.

## Accessibility

The Paper cards have no titles. Each card's background image uses the only readable name on the shared screenshot, "Why Lore Exists". The board does not make the cards links. The footer sits outside `<main>`, so it is the contentinfo landmark.

## Links that the board still points at

`/projects`, `/speaking`, and `/llms.txt` are on the board and are not v6 routes yet. `/blog` 301s to `/`. Those hrefs stay as drawn.

## Link colors

`a { color: inherit }` sat outside Tailwind's layers, so it beat `@utility` colors on anchors. Writing titles, action links, and footer links rendered as body gray. Base element rules now live in `@layer base`, which lets the utilities win.

## Visual diff

The harness compares a 1440 CSS px, DPR 2 screenshot to `tests/visual/baseline/home-main-line-2x.png`. Full-page diff includes the omitted museum and the shorter page. The shared region is the top 2034 device pixels, through the speaking block, which both images share. The script fails when that shared diff is over 1.0%, when 320, 390, 640, or 768 overflows, when speaking or writing text boxes overlap, or when the LogicGate mark overlaps the word. Overlap checks use `data-speaking-row`, `data-speaking-title`, `data-writing-title`, `data-logicgate-mark`, and `data-logicgate-name`.
