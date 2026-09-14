# On-Air Marquee — exact native generation prompts

Round 2: Showtime Jackpot colors, Prize Riot lettering and comic illustration style; completely character-free.

Mode: built-in `image_gen__imagegen`; no CLI or external API fallback.

## Splash — attempt 1, selected

Native visual references, in order:
1. `../../01-showtime-jackpot/splash.png` — palette and game-show mood only.
2. `../../03-prize-riot/splash.png` — lettering and 2D comic illustration style only.

```text
Use case: stylized-concept.
Asset type: ONE polished full-bleed 16:9 landscape splash screen for an arcade game, BIG MONEY BIG PRIZES TV.
Primary request: a completely CHARACTER-FREE graphic broadcast emblem on an exuberant game-show stage, combining the COLORS of reference 1 with the FONT AND FLAT COMIC ILLUSTRATION STYLE of reference 2. This direction is internally called On-Air Marquee, but do not print that name.
Reference 1 role: PALETTE AND BRIGHT GAME-SHOW MOOD ONLY. Take its electric cobalt blue, high-chroma hot pink and golden yellow. Do NOT inherit its dimensional gold/chrome typography, glossy 3D, people, soldiers, audience or smiling TV mascots.
Reference 2 role: FONT AND 2D COMIC ILLUSTRATION STYLE ONLY. Preserve the specific broad, angular, bouncy, heavy hand-lettered BIG MONEY / BIG PRIZES / TV identity: oversized leading letters, strong irregular comic rhythm, chunky black outlines, and blocky colored offset shapes. Preserve confident inked illustration, flat cel shading and selective Ben-Day halftone dots. Do NOT inherit its protagonist, people, weapons, military figures, cream field, teal, tomato red, or paper-dominant palette.
Composition: Clean confident largely symmetrical game splash. A huge memorable three-line comic logo is the central hero, with generous visual breathing room. A cobalt-blue stage field surrounds it. Thick hot-pink stepped proscenium arches and simplified curtain folds frame the logo symmetrically. Bold radial spotlight wedges, one golden starburst crown shape, and restrained round golden bulb dots on the ARCH ONLY make a graphic broadcast emblem. Big decisive silhouettes, clear negative space, controlled detail; flat illustration rather than a physically rendered set. A toaster on a small left foreground pedestal and a CRT color television on a small right foreground pedestal balance the screen. Keep these prizes subordinate to the logo. The CRT shows only abstract vertical color bars. A few plain geometric cash bundles with blank faces, gold bars and sparse confetti may sit at the bottom. No prizes flying diagonally, no dense explosion.
Typography: Main logo has solid golden-yellow letter faces, very thick near-black ink outlines and chunky hot-pink offsets, with a little halftone. Use the reference 2 lettering character, NOT reference 1's tall generic marquee font. No metallic gradients, realistic bevels or rows of lightbulbs inside letters. Subtitle is bold readable comic display typography; start prompt is a confident pink/gold inked ticket integrated into the screen below the subtitle.
Text VERBATIM and only these words: central logo stacked on three lines "BIG MONEY" / "BIG PRIZES" / "TV"; subtitle "THE BROADCAST CIRCUIT"; lower center prompt "PRESS START". Correct spelling and strong hierarchy. Keep all words inside generous 6% screen-safe margins.
ABSOLUTE CHARACTER-FREE INVARIANT: NO protagonist, contestant, host, people, soldiers, audience, body parts, crowd, human silhouettes, figures, animals, anthropomorphic objects, face mascots, faces or portraits anywhere, including on banknotes, CRT screens, labels, props or decorative emblems. Cash must use blank geometric patterns. TV must show only color bars, never a face. Toaster has no face.
Other constraints: Strongly cobalt/hot-pink/golden-yellow, with black ink; no teal/cream/tomato-red-dominant colors. Flat 2D comic illustration, no glossy 3D realism. One finished game screen, not a logo presentation board, contact sheet, mockup, device frame, collage or web page. No extra text, score numbers, features, watermarks or external IP homages.
```

## Main menu — attempt 1, selected

Native visual reference: `splash.png` in this directory, selected identity and composition vocabulary.

```text
Use case: ui-mockup.
Asset type: ONE polished full-bleed 16:9 landscape main menu concept for BIG MONEY BIG PRIZES TV.
Reference role: The supplied local On-Air Marquee splash is the SELECTED VISUAL IDENTITY. Match its specific broad, angular, bouncy hand-lettered yellow logo, chunky black ink outlines, hot-pink offset shapes, cobalt stage, pink proscenium arches, golden bulb dots, cel-shaded comic props and Ben-Day halftones. This is a new matching MENU, not an unchanged splash or a contact sheet.
Primary request: Translate the reference into a beautiful usable completely CHARACTER-FREE game menu. The lettering and broadcast stage carry the personality. Preserve the Showtime Jackpot high-chroma cobalt/hot-pink/gold palette and Prize Riot flat illustrated comic typography. The logo must not turn into metallic, beveled, generic marquee lettering.
Composition: One cohesive full-screen game menu. Keep the stage's big stepped hot-pink arch and radial spotlight geometry. Use the left 55% as a generous quiet cobalt interface area integrated naturally inside the arch. Put a compact version of the exact same three-line comic logo in the upper left, with the subtitle immediately below. Below it arrange a clear well-padded vertical control stack. Place a restrained secondary prize tableau on the right: one inked toaster with popping toast and one boxy CRT television showing ONLY color bars, on pink/gold stepped pedestals, with a few geometric cash bundles and two gold bars at their base. Keep the prizes much smaller than the combined menu area. Sparse confetti only at the edges. Keep text backgrounds calm, deep cobalt and free from rays or detailed objects. Large clean shapes, enough breathing room; a designed game screen, not a crowded poster.
Menu hierarchy: Biggest control is a chunky hot-pink ticket button with black/gold outlines reading START SHOW. Below it a horizontal mode selector, PATHING on a golden-yellow selected tab with black letters and a simple five-point star; LINEAR unselected on deep blue with pale-yellow lettering. Below are three consistently sized smaller outlined comic ticket buttons: ONLINE CO-OP, CIRCUIT MAP, PLAYER RECORDS. Near the bottom left use a single spaced row HOW TO PLAY, SETTINGS, FEATURED MAPS in smaller but clearly legible chunky comic type. Labels may be white or golden yellow against quiet blue/pink. Use no person icons or decorative avatars; geometric star markers only. Keep comfortable gaps between controls and generous screen-safe margins.
Text VERBATIM and only these words, all correctly spelled:
Logo on three lines "BIG MONEY" / "BIG PRIZES" / "TV".
Subtitle "THE BROADCAST CIRCUIT".
Primary "START SHOW".
Mode selector "PATHING" and "LINEAR", PATHING clearly selected.
Secondary "ONLINE CO-OP", "CIRCUIT MAP", "PLAYER RECORDS".
Small footer "HOW TO PLAY", "SETTINGS", "FEATURED MAPS".
No PRESS START on the menu. No additional labels, numbers, scores or fictitious features.
ABSOLUTE CHARACTER-FREE INVARIANT: NO protagonist, contestant, host, people, soldiers, audience, body parts, crowd, human silhouettes, figures, animals, anthropomorphic objects, face mascots, faces or portraits anywhere, including on banknotes, CRT screens, labels, props, icons or emblems. Money shows only blank geometric patterns. TV shows only abstract color bars, never a face. Toaster has no face. Do not add anyone to the stage.
Other constraints: Bold flat 2D comic illustration, black ink, selective halftones, cobalt/hot pink/golden yellow. No cream/teal/tomato-red-dominant palette, no photorealism, no glossy 3D, no metallic beveled letter faces, no lightbulbs inside the letters. One clean finished landscape screen, no device frame, collage, presentation board, mockup room, watermark or external IP homages.
```
