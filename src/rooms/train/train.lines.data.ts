// High Noon's words (AI Hub Languages v1) and its secret room's, The Private Mail Car: catalogue rows, the rule card,
// the guide screen, the HUD (objective, fields, prompts, markers, boss hints), banners, floating labels, the mail
// cars' numbers and the enemies' names (Dev Mode's spawn list). HUD prompts show in capitals (the HUD makes them).
export const ROOM_TRAIN_LINES = {
  lines: {
    'room.train.sign.express': 'BMBP Express',
    'room.train.sign.title': 'High Noon',
    'room.train.sign.sub': 'The million dollar mail run',
    'room.train.name': 'HIGH NOON',
    'room.train.short': 'HIGH NOON',
    'room.train.challenge': 'Aim at a roof and vault across. Recover three mail bags from the moving cars, then ' +
      'crack the Golden Engine.',
    'room.train.spawn': 'Rail bandits, Gatling carriages and the Golden Engine',
    'room.train.card.title': 'JUMP THE CARRIAGES',
    'room.train.card.step_1': 'Aim at the next train roof.',
    'room.train.card.step_2': 'Vault onto that carriage with {key:room}.',
    'room.train.card.step_3': 'Recover 3 mail bags. Stay on the roofs.',
    'room.train.card.tip': 'Vault ({key:room}): aim at a roof and jump.',
    'room.train.clue': 'Clear in 150s, recover all 3 mail bags and 6 bonds, and land 6 vaults on moving mail cars. ' +
      'No hits, HP lost or wipes.',
    'room.train.boss_name': 'The Golden Engine',
    'room.train.tagline': 'MOVING TRAIN ROOFS + DARING VAULTS',
    'room.train.hint': 'DODGE THE VOLLEY / WAIT FOR THE BOILER',
    'room.train.hint_open': 'BOILER OPEN / FIRE NOW',
    'room.train.secret_progress': 'BONDS {n}/6',
    'room.train.bag': 'MAIL SECURED',
    'room.train.bond': 'GOLD BOND',
    'room.train.fell': 'MISSED THE ROOF / AIM AT A CARRIAGE, THEN VAULT',
    'room.train.no_roof': 'AIM AT ANOTHER ROOF TO VAULT',
    'room.train.action': 'VAULT',
    'room.train.prompt': '{key:room}: jump carriages · aim at the next roof',
    'room.train.objective': 'MAIL {bags}/3 / BONDS {bonds}/6',
    'room.train.field.vaults': 'VAULTS',
    'room.train.marker.mail': 'Mail',
    'room.train.marker.bond': 'Bond',
    'room.train.view.mail_car': 'Mail {n}',
    'room.train.guide.kind': 'Moving train roofs + daring vaults',
    'room.train.guide.intro': 'The million-dollar mail run is under attack. Fight across moving roofs, steal the mail ' +
      'back, and crack the Golden Engine.',
    'room.train.guide.rule_1': 'RIDE THE ROOFS',
    'room.train.guide.rule_1_text': 'Blue mail carriages move alongside your train. Cover, enemies, and loot move with ' +
      'them. Wooden walkways join your three main cars.',
    'room.train.guide.rule_2': 'MAKE THE JUMP',
    'room.train.guide.rule_2_text': 'Aim at another carriage and vault onto its roof. Recover all three mail bags. ' +
      'Gold bonds reward a more thorough search. Walking off a roof costs a hit.',
    'room.train.guide.rule_3': 'CRACK THE ENGINE',
    'room.train.guide.rule_3_text': 'Recover the mail to summon the Golden Engine. Dodge its volley, then shoot the ' +
      'boiler while it glows. Break all three phases.',
    'room.train.guide.action': 'Jump toward another roof in your aim direction. It recharges in 1.1 seconds.',
    'room.train.guide.notes': 'Keep moving and shooting during the heist. Perks are off in themed rooms; earned ' +
      'sponsor stats stay active.',
    'enemy.xbandit.name': 'Rail bandit',
    'enemy.xgatling.name': 'Gatling carriage',
    'room.mailcar.name': 'THE PRIVATE MAIL CAR',
    'room.mailcar.short': 'PRIVATE MAIL',
    'room.mailcar.challenge': 'The most valuable cargo never appeared on the manifest. Collect it.',
    'room.mailcar.spawn': 'No enemies · 12-second gold sweep',
  },
  notes: {
    'room.train.sign.express': "Painted along the main train cars: the train line's name.",
    'room.train.sign.title': 'Painted in the sky above the train: a Western title.',
    'room.train.card.tip': 'Also the HUD prompt during the get-ready countdown. {key:room} is the room action\'s key ' +
      'or button on the device in use.',
    'room.train.marker.mail': 'An arrow at the screen edge pointing to a mail bag still on a car; drawn in capitals.',
    'room.train.marker.bond': 'An arrow at the screen edge pointing to a gold bond still on a car; drawn in capitals.',
    'room.train.view.mail_car': 'Painted on the roof of mail car {n} (1 to 3); drawn in capitals.',
  },
  max: {'room.train.action': 10, 'room.train.field.vaults': 12, 'room.train.marker.mail': 12,
    'room.train.marker.bond': 12, 'room.train.view.mail_car': 10},
} as const;
