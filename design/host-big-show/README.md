# Host's Big Show

This folder records the branding milestone and its original comparison captures. The later [fixed playtest circuit](../playtest-circuit/README.md) replaces the Pathing/Linear selector shown in those historical images; current controls are documented in [Local playtesting](../../docs/PLAYTESTING.md).

The selected direction combines Showtime Jackpot's cobalt, hot pink and yellow-gold palette with Prize Riot's chunky comic lettering, thick black ink and halftone print. The host is the only featured character; the prizes and TV display contain no people.

The live splash, main menu and supporting dialog styling are implemented in `../../bmbptv.html`. Open <http://127.0.0.1:3000> after `npm run dev`.

## Visual sources and production assets

Exact selected references: [main menu](../concepts-2026-09-13/round-2/02-hosts-big-show/menu.png) and [splash](../concepts-2026-09-13/round-2/02-hosts-big-show/splash.png), both 1672 × 941.

| Asset | Native pixels | Placement |
| --- | --- | --- |
| `stage.webp` | 1672 × 941 | Full desktop stage; host/prizes on the right, clear UI field on the left. Portrait artwork band. |
| `menu-logo.webp` | 2041 × 770 | Wide logo at approximately x34/y17, 872 × 315 in the desktop reference frame. |
| `splash-logo.webp` | 1374 × 1145 | Stacked logo at approximately x30/y22, 878 × 730 in the desktop reference frame. |
| `blue-paper.webp` | 1254 × 1254 | Quiet repeating cobalt paper for portrait backgrounds and blue controls. |
| `LuckiestGuy-Regular.ttf` | — | Embedded editable display lettering. Body text retains the readable system font. |
| `check-fat-fill.svg` | 256 × 256 viewBox | Official Phosphor icon once embedded for the removed route selector; kept for reference, no longer embedded. |

The stage, logos and paper were produced using the built-in Image Gen tool. The original PNGs, [logo prompts](logos.prompt.md), [stage prompts](stage.prompt.md), [paper prompt](blue-paper.prompt.md), and generation metadata are retained here. The paper's native output is 1254 square; a 1024 derivative is unnecessary because it is rendered as a repeating texture.

[Luckiest Guy](https://github.com/google/fonts/tree/main/apache/luckiestguy) is supplied by Google Fonts under Apache 2.0. The [Phosphor check icon](https://github.com/phosphor-icons/core/blob/main/assets/fill/check-fat-fill.svg) is MIT licensed. Both full licenses are retained here and embedded in the standalone HTML.

## Asset preparation

Original RGB logo exports contained a checkerboard. Run `powershell -NoProfile -ExecutionPolicy Bypass -File design/host-big-show/prepare-assets.ps1` from the repository root to regenerate the separate alpha cutouts. This removes neutral checkerboard components while preserving the warm cream ribbon. It does not redraw the lettering. Convert the cutouts and stage to WebP at quality 92 (paper at quality 90), preserving native dimensions and logo alpha.

Run `node scripts/embed-show-assets.mjs` to embed the production WebP files, font, icon, and licenses in `bmbptv.html`, then `npm run build`. The shipped game continues to work as one standalone offline HTML file.

## Interaction and review

- Press Start opens the menu. Start Show begins the fixed nine-level circuit, and Circuit Map previews that route.
- Featured Maps opens all ten practice guides. Back/Escape returns focus to the launcher.
- Existing co-op, records, settings, help, developer tools, perks and gameplay remain connected to real controls.
- Supporting menus use the new palette and comic headings while retaining fixed headers/actions, readable body text, and scrollable content.
- Native buttons, focus indicators, keyboard navigation, controller edge handling, touch targets and reduced-height layouts remain functional.

Run `node design/host-big-show/capture-review.mjs pass4` to reproduce the final desktop and responsive captures in `qa/`. The full and focused comparisons combine the selected reference and implementation in one image. Run `node design/host-big-show/verify-offline.mjs` to check the standalone HTML with browser networking disabled. See the project-root [design QA report](../../design-qa.md) for the comparison history and validation.
