# v6 design system and Home Main Line

Decision trail for the Tailwind v4 design system and the homepage rebuild. Paper export and `home-main-line-2x.png` win when they disagree with the written tokens or rulebook.

## Token mapping

Home page type uses only weights 400 and 450. The board still has footer weights 300, 350, and 500. Those map to 400 and 450, matching the rulebook. Footer telemetry tracking is `0`, not the board's `-0.01em`.

Article headings stay at 450. The rulebook reserves 500 for article h2/h3. The review bar for this change is 400/450 only, so prose headings use the book weight.

Museum frame tokens stay in `@theme`. The homepage museum section uses them.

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

Footer telemetry keeps the board layout and styles, including `© Braydon Coyer, 2027`. Visitor counts stay hardcoded. Calories, last activity, sleep, and the last commit come from the live footer island.

Museum sits after speaking, matching the Home Main Line board. The section head is 34px, then a fixed collage. Desktop uses the 640×456 frame stage from the 1440 board. Below the 688px `wide` breakpoint the collage uses the 350×706 stage from the Resting phone on the mobile board. That 350px stage is the content width at a 390px viewport with 20px padding. Between 390px and 687px the mobile stage stays 350px wide and left-aligned. From 390px up to 687px the frame boxes use the Paper pixel coordinates. Below 390px the stage scales with the column so the page does not overflow. Frame boxes stay the Paper coordinates. They are not reflowed. Curved frames use one radius from the rendered width: the arch top is a half circle, and each inner layer subtracts the metal padding and the mat border so the curves stay concentric. Museum photos are emitted at 1x, 2x, and 3x. The footer sits 64px below the museum on the mobile board and 80px below it on the desktop board. Below the 688px breakpoint the footer margin is 64px. At 688px and up it is 80px. Mobile project cards keep the 208/156 crop, with the rendered height rounded to a whole pixel so the museum frames do not land on a half pixel.

The newest eight published photographs or objects with artwork fill slots 1 through 8 in Paper order. Empty slots stay empty. The stage keeps its full height. If the Convex query fails or exceeds 5 seconds, the build logs a warning and uses `src/data/museum-snapshot.json`. Refresh that file with `npm run museum:snapshot`. Snapshot image URLs are still fetched at build time. The build fails if those images are unreachable.

## LogicGate mark

The mark is an inline 0.75em box on the 24px hero line, immediately before LogicGate. The group is `whitespace-nowrap`. The comma sits after the accent span, in secondary text color, and stays inside that group so a narrow line cannot start with `,where`. A normal space follows the comma so a hidden line break cannot glue `LogicGate,` to `where`. There are no spacer characters in the hero string.

The Paper board placed the 18px mark over four literal spaces after `at`, and the mark even overlaps the L of LogicGate. That hole is a board artifact, not the intended rhythm. At every width the hero is `at`, one normal space, the mark, `0.25em`, then LogicGate. Vertical alignment is `vertical-align: -0.04em`, which centers the 18px mark on the hero line.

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

Each homepage card is a link named by its project title on the background image. The three cards are Lore, Courtflow, and Commit Your Code. The footer sits outside `<main>`, so it is the contentinfo landmark.

## Links that the board still points at

`/projects` and `/speaking` are stub pages. `/blog` lists published posts. `/llms.txt` is generated at build time.

## Link colors

`a { color: inherit }` sat outside Tailwind's layers, so it beat `@utility` colors on anchors. Writing titles, action links, and footer links rendered as body gray. Base element rules now live in `@layer base`, which lets the utilities win.

## Visual diff

The harness compares a 1440 CSS px, DPR 2 screenshot to `tests/visual/baseline/home-main-line-2x.png`. That baseline is the shipped homepage, rewritten with `npm run visual-diff -- --update`. The shared region is the top 2034 device pixels, through the speaking block. The script fails when that shared diff is over 1.0%, when 320, 390, 640, or 768 overflows, when speaking or writing text boxes overlap, or when the LogicGate mark overlaps the word. Overlap checks use `data-speaking-row`, `data-speaking-title`, `data-writing-title`, `data-logicgate-mark`, and `data-logicgate-name`.
