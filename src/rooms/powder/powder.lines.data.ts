// Powder Keg's words (AI Hub Languages v1) and its secret room's, The Fuse Box: catalogue rows, the rule card, the
// guide screen, the HUD (objective, fields, prompts, markers, boss hint), banners, floating labels and the enemies'
// names (Dev Mode's spawn list). HUD prompts show in capitals (the HUD makes them).
export const ROOM_POWDER_LINES = {
  lines: {
    'room.powder.sign.title': 'Powder Keg',
    'room.powder.sign.sub': 'BMBP Demolition Company  /  Mind the fuse',
    'room.powder.sign.tnt': 'TNT',
    'room.powder.name': 'POWDER KEG',
    'room.powder.short': 'POWDER KEG',
    'room.powder.challenge': 'Blast open three powder magazines. Chain bombs through the brickwork. Defeat the ' +
      'Foreman with explosions.',
    'room.powder.spawn': 'Fuse runners, powder moles and the Foreman',
    'room.powder.card.title': 'PLANT A BOMB',
    'room.powder.card.step_1': 'Plant a bomb with {key:room}. Shoot the fuse.',
    'room.powder.card.step_2': 'Chain blasts open 3 magazines.',
    'room.powder.card.step_3': 'Bomb the Foreman. Leave an escape route.',
    'room.powder.card.tip': 'Bomb ({key:room}): place a bomb. Shoot fuses.',
    'room.powder.clue': 'Clear in 180s, chain 8 bombs in one blast, and open all 3 magazines. No hits, HP lost or ' +
      'wipes.',
    'room.powder.boss_name': 'The Foreman',
    'room.powder.tagline': 'BOMB CHAINS + BREAKABLE ARENAS',
    'room.powder.hint': 'BOMBS BREAK HIS ARMOR / SHOOT THE FUSES',
    'room.powder.secret_progress': 'CHAIN {n}/8',
    'room.powder.chain': '{n} BOMB CHAIN',
    'room.powder.magazine': 'MAGAZINE OPEN',
    'room.powder.action': 'BOMB',
    'room.powder.prompt': '{key:room}: bomb · shoot the fuse · escape the cross blast',
    'room.powder.objective': 'MAGAZINES {n}/{max} / CHAIN {chain}',
    'room.powder.field.bombs': 'BOMBS',
    'room.powder.field.chain': 'BEST CHAIN',
    'room.powder.field.armor': 'ARMOR',
    'room.powder.armor': 'BOMBS ONLY',
    'room.powder.marker.magazine': 'Magazine',
    'room.powder.guide.kind': 'Bomb chains + breakable arenas',
    'room.powder.guide.intro': 'Turn an industrial playground into one enormous chain reaction. Open three powder ' +
      'magazines, then demolish the Foreman.',
    'room.powder.guide.rule_1': 'LIGHT THE FUSE',
    'room.powder.guide.rule_1_text': 'Place up to three bombs. Shoot a fuse to detonate early. Blasts travel in four ' +
      'directions, stop at solid pillars, and break the first brick they reach.',
    'room.powder.guide.rule_2': 'REBUILD THE ARENA',
    'room.powder.guide.rule_2_text': 'Chain bombs and TNT barrels together. Open all three marked magazines to summon ' +
      'the Foreman. Keep an escape route clear.',
    'room.powder.guide.rule_3': 'BREAK THE FOREMAN',
    'room.powder.guide.rule_3_text': 'Your bombs tear through his armor. His planted bombs can join your chains. ' +
      'Survive all three phases.',
    'room.powder.guide.action': 'Place a bomb. The fuse lasts 2.2 seconds.',
    'room.powder.guide.notes': 'Bomb blasts can hurt you and teammates. Perks are off in themed rooms; earned sponsor ' +
      'stats stay active.',
    'enemy.xfuse.name': 'Fuse runner',
    'enemy.xmole.name': 'Powder mole',
    'room.fusebox.name': 'THE FUSE BOX',
    'room.fusebox.short': 'FUSE BOX',
    'room.fusebox.challenge': 'The demolition crew left its hazard pay here. Sweep the room, then return.',
    'room.fusebox.spawn': 'No enemies · 12-second gold sweep',
  },
  notes: {
    'room.powder.sign.title': 'A sign painted into the arena, shown in capitals; keep it short.',
    'room.powder.sign.tnt': 'Painted on explosive crates and bombs: very short.',
    'room.powder.card.tip': 'Also the HUD prompt during the get-ready countdown. {key:room} is the room action\'s key ' +
      'or button on the device in use.',
    'room.powder.armor': 'HUD, beside ARMOR while the Foreman is up: only bomb blasts hurt him.',
    'room.powder.marker.magazine': 'An arrow at the screen edge pointing to a powder magazine; drawn in capitals.',
  },
  max: {'room.powder.action': 10, 'room.powder.field.bombs': 12, 'room.powder.field.chain': 12,
    'room.powder.field.armor': 12, 'room.powder.armor': 14, 'room.powder.marker.magazine': 12},
} as const;
