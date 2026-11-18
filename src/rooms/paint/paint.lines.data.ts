// Paint the Town's words (AI Hub Languages v1) and its secret room's, The Backlot: catalogue rows, the rule card, the
// guide screen, the HUD (objective, fields, prompts, markers, boss hints), banners, floating labels, the ink weapons'
// and pickups' names, the presses' and murals' lettering and the enemies' names (Dev Mode's spawn list). HUD prompts
// and arena lettering show in capitals (the HUD and the view make them).
export const ROOM_PAINT_LINES = {
  lines: {
    'room.paint.sign.crew': 'Teal crew / On air',
    'room.paint.sign.ink': 'Ink',
    'room.paint.sign.title': 'Paint the Town',
    'room.paint.name': 'PAINT THE TOWN',
    'room.paint.short': 'PAINT THE TOWN',
    'room.paint.challenge': 'Paint your routes. Stand on painted presses to claim all three. Paint beneath the ' +
      'Colour Director to expose its armor.',
    'room.paint.spawn': 'Splattershot crew, Splat Rollers and the Colour Director',
    'room.paint.card.title': 'MAKE YOUR MARK',
    'room.paint.card.step_1': 'Ink weapons paint teal escape routes.',
    'room.paint.card.step_2': 'Hold each painted press for 4 seconds.',
    'room.paint.card.step_3': 'Squid Roll with {key:room}. Ink beneath the boss.',
    'room.paint.card.tip': 'Squid Roll ({key:room}) from your ink. Ink + hold each press.',
    'room.paint.clue': 'Clear in 180s with 90% of the floor painted and all 5 murals revealed. No hits or wipes.',
    'room.paint.boss_name': 'The Colour Director',
    'room.paint.tagline': 'CEL-SHADED INK BATTLES + TERRITORY',
    'room.paint.hint': 'SQUID ROLL UNDER THE DIRECTOR TO EXPOSE IT',
    'room.paint.hint_exposed': 'DIRECTOR EXPOSED / KEEP FIRING',
    'room.paint.secret_progress': 'PAINT {n}/90%',
    'room.paint.mural': 'MURAL {n} REVEALED',
    'room.paint.claimed': 'PRESS CLAIMED',
    'room.paint.no_ink': 'INK THE FLOOR FIRST / SQUID ROLL STARTS IN YOUR TEAL INK',
    'room.paint.ink_caption': '{gun} / {seconds}s',
    'room.paint.ink_time': '{gun} {seconds}s',
    'room.paint.ink_charge': '{gun} / {percent}%',
    'room.paint.ink.blaster': 'SPLATTERSHOT',
    'room.paint.ink.rapid': 'SPLAT DUALIES',
    'room.paint.ink.spread': 'SLOSHER',
    'room.paint.ink.laser': 'SPLAT CHARGER',
    'room.paint.ink.rocket': 'SPLAT ROLLER',
    'room.paint.ink.minigun': 'INKBRUSH',
    'room.paint.ink.flame': 'SPLAT BRELLA',
    'room.paint.action': 'SQUID ROLL',
    'room.paint.prompt': '{key:room}: squid roll · ink and hold all 3 presses',
    'room.paint.prompt_ink': 'Ink this press teal, then hold it',
    'room.paint.prompt_hold': 'Paint this press · stay {seconds}s',
    'room.paint.objective': 'PRESSES {n}/3 / {percent}% PAINTED',
    'room.paint.field.murals': 'MURALS',
    'room.paint.field.best': 'BEST',
    'room.paint.field.press': 'PRESS',
    'room.paint.field.director': 'DIRECTOR',
    'room.paint.exposed': 'EXPOSED',
    'room.paint.armored': 'ARMORED',
    'room.paint.marker.press': 'Press {n}',
    'room.paint.view.press_done': 'OK',
    'room.paint.view.press_hold': 'Ink + hold 4s',
    'room.paint.view.claimed': 'Claimed',
    'room.paint.view.mural': 'Mural {n}',
    'room.paint.pickup.shield': 'Bubbler',
    'room.paint.pickup.invulnerability': 'Ink armor',
    'room.paint.pickup.nuke': 'Splashdown',
    'room.paint.practice': 'Splattershot · Slosher, Roller and Charger on the floor',
    'room.paint.guide.kind': 'Cel-shaded ink battles + territory',
    'room.paint.guide.intro': 'Make a mess with Splattershot, Splat Dualies, Slosher, Splat Charger, Splat Roller, ' +
      'Inkbrush and Splat Brella. Claim the presses and stop the Colour Director.',
    'room.paint.guide.rule_1': 'SHOOT TO PAINT',
    'room.paint.guide.rule_1_text': 'Splatoon ink weapons paint the floor teal. You move 35% faster on your ink. The ' +
      'pink team paints back with ink weapons of its own.',
    'room.paint.guide.rule_2': 'CLAIM THE PRESSES',
    'room.paint.guide.rule_2_text': 'Paint beneath each of the three circular presses and stand there for four ' +
      'seconds to claim it. Use Squid Roll from your ink to cross danger. A Splat Roller lays a wide lane; the ' +
      'charger inks a long line.',
    'room.paint.guide.rule_3': 'COLOUR THE DIRECTOR',
    'room.paint.guide.rule_3_text': 'Claim all three presses to summon the Director. Its body shields the floor from ' +
      'your shots: Squid Roll or sweep ink beneath it, or ink its path, to expose its armor. Then break its three ' +
      'phases.',
    'room.paint.guide.action': 'Launch from your teal ink toward your aim. Recharges in 3.5 seconds.',
    'room.paint.guide.notes': 'Hold fire to charge the Splat Charger; release to shoot. Ink weapons replace your ' +
      'usual guns here; your usual loadout returns in ordinary rooms unless you die. Perks are off in themed rooms; ' +
      'earned sponsor stats stay active.',
    'enemy.xdauber.name': 'Paint dauber',
    'enemy.xroller.name': 'Heavy roller',
    'room.backlot.name': 'THE BACKLOT',
    'room.backlot.short': 'THE BACKLOT',
    'room.backlot.challenge': 'Behind the finished mural: the sponsors\' prize warehouse.',
    'room.backlot.spawn': 'No enemies · 12-second gold sweep',
  },
  notes: {
    'room.paint.sign.crew': 'A sign painted into the arena, shown in capitals; keep it short.',
    'room.paint.sign.ink': 'Painted on the ink crates: one short word.',
    'room.paint.card.tip': 'Also the HUD prompt during the get-ready countdown. {key:room} is the room action\'s key ' +
      'or button on the device in use. Squid Roll is the room action\'s name.',
    'room.paint.view.press_done': 'Painted on a claimed press in place of its number; drawn in capitals.',
    'room.paint.view.press_hold': 'Painted under an unclaimed press: ink it, then stand on it for 4 seconds.',
    'room.paint.pickup.shield': 'The shield pickup\'s name in Paint the Town (ink-themed), drawn under its badge.',
    'room.paint.pickup.nuke': 'The pickup that wipes the screen\'s enemies, ink-themed, drawn under its badge.',
    'room.paint.ink_charge': 'The HUD\'s weapon line in Paint the Town for the Splat Charger: {gun} (maybe with its ' +
      'time), then its charge.',
  },
  max: {'room.paint.action': 12, 'room.paint.field.murals': 12, 'room.paint.field.best': 12,
    'room.paint.field.press': 12, 'room.paint.field.director': 12, 'room.paint.exposed': 12, 'room.paint.armored': 12,
    'room.paint.marker.press': 12, 'room.paint.view.press_done': 3, 'room.paint.view.mural': 10},
} as const;
