# Host's Big Show — logo asset generation

Generated with the built-in Image Gen tool. Both supplied references are the selected Host's Big Show concept.

## Menu logo

Use case: background-extraction. Image 1 is the edit target and exact selected brand reference.
Create ONE production logo asset from only the upper-left logo in this image. Isolate the entire "BIG MONEY" / "BIG PRIZES TV" lockup, with the cream torn-paper ribbon reading exactly "THE BROADCAST CIRCUIT", associated yellow stars and yellow burst around TV. Preserve the original irregular chunky comic lettering, yellow face, thick black ink contours, hot-pink offset, dotted cobalt TV, tiny print texture, proportions and letter shapes as faithfully as possible. Keep all wording exact.
The new asset is a wide approximately 2.65:1 transparent PNG, logo filling its canvas with narrow safe margin all around. Actual alpha transparency behind the logo, including holes between letters; no blue rectangle, no checkerboard pattern, no backdrop. Remove host, menu controls, prizes and everything unrelated to this logo. Do not add any words, icons or characters. This is a clean cutout of supplied branding for the top-left of the real game menu, not a new logo design.


## Splash logo

Use case: background-extraction. Image 1 is the edit target, an approved game splash screen.
Create ONE production transparent logo asset, a faithful clean cutout of only its left logo: three lines reading exactly "BIG MONEY", "BIG PRIZES", then huge "TV", and the cream torn-paper subtitle ribbon "THE BROADCAST CIRCUIT". Preserve the irregular chunky yellow comic lettering, thick black ink, flat hot pink offset, cobalt halftone TV, associated burst and stars, print texture, exact type shapes and relative proportions. Approximately 1.2:1 canvas, logo fills frame with narrow safe margin. Actual alpha transparency outside logo, including spaces between letters, no blue rectangle or checkerboard drawn in the image.
Remove host, microphone, stage, prizes, curtains and the PRESS START button entirely. No new words, characters, or design changes. This is the supplied brand logo extracted for the real game's splash screen, not a redesign.


The tool returned opaque RGB checkerboard backgrounds. Original outputs are preserved as `menu-logo.png` and `splash-logo.png`. `prepare-assets.ps1` creates separate alpha cutouts by removing neutral background components and retaining the warm cream ribbon. No lettering was redrawn. WebP conversion preserves alpha. Stage/background generation prompts are recorded separately.
