// Haunted Hotel's words (AI Hub Languages v1) and its secret room's, Lost and Found: catalogue rows, the rule card,
// the guide screen, the HUD (objective, fields, prompts, markers, boss hints), banners, the traps' labels and the
// enemies' names (Dev Mode's spawn list). HUD prompts show in capitals (the HUD makes them).
export const ROOM_HAUNTED_LINES = {
  lines: {
    'room.haunted.sign.name': 'The Aster',
    'room.haunted.sign.sub': 'Hotel & spirits',
    'room.haunted.sign.rule': 'Please do not disturb the dead',
    'room.haunted.name': 'HAUNTED HOTEL',
    'room.haunted.short': 'HAUNTED HOTEL',
    'room.haunted.challenge': 'Weaken spirits, tether them, and drag them onto a glowing trap. Capture nine, then ' +
      'capture the Night Porter.',
    'room.haunted.spawn': 'Lobby wisps, possessed bellhops and the Night Porter',
    'room.haunted.card.title': 'TETHER A SPIRIT',
    'room.haunted.card.step_1': 'Shoot until a spirit glows.',
    'room.haunted.card.step_2': 'Tether it with {key:room}. Aim to swing it.',
    'room.haunted.card.step_3': 'Drag it onto a trap. Capture 9.',
    'room.haunted.card.tip': 'Tether ({key:room}): grab a weak spirit. Drag it to a trap.',
    'room.haunted.clue': 'Clear in 210s, use all 3 traps, and swing one tethered spirit through 4 enemies. No hits, ' +
      'HP lost or wipes.',
    'room.haunted.boss_name': 'The Night Porter',
    'room.haunted.tagline': 'SPIRIT CAPTURE + LIVING WEAPONS',
    'room.haunted.hint': 'WEAKEN THE PORTER / WATCH THE PORTRAITS',
    'room.haunted.hint_weak': 'TETHER THE PORTER / DRAG HIM TO A TRAP',
    'room.haunted.secret_progress': 'SWING {n}/4',
    'room.haunted.action': 'TETHER',
    'room.haunted.release': 'RELEASE',
    'room.haunted.prompt': 'Shoot to weaken → tether → drag to a trap',
    'room.haunted.prompt_held': '{key:room}: release · guide the spirit onto a trap',
    'room.haunted.prompt_weak': '{key:room}: tether the glowing spirit',
    'room.haunted.objective': 'SPIRITS {n}/{max} / WEAKEN → TETHER → TRAP',
    'room.haunted.field.traps': 'TRAPS',
    'room.haunted.field.swing': 'BEST SWING',
    'room.haunted.marker.tether': 'Tether',
    'room.haunted.view.trap': 'Trap {n}',
    'room.haunted.view.recharging': 'Recharging',
    'room.haunted.guide.kind': 'Spirit capture + living weapons',
    'room.haunted.guide.intro': 'Check into the Aster Hotel. Weaken its residents, drag them into traps, and send the ' +
      'Night Porter to his final checkout.',
    'room.haunted.guide.rule_1': 'WEAKEN A SPIRIT',
    'room.haunted.guide.rule_1_text': 'Your guns make ghosts vulnerable. When TETHER appears, use the room action to ' +
      'grab a nearby spirit.',
    'room.haunted.guide.rule_2': 'SWING AND CAPTURE',
    'room.haunted.guide.rule_2_text': 'Aim to swing the spirit through other enemies. Lead it onto a glowing floor ' +
      'trap and hold it there. Use the action again to release it.',
    'room.haunted.guide.rule_3': 'FINAL CHECKOUT',
    'room.haunted.guide.rule_3_text': 'Capture nine spirits to wake the Night Porter. Break all three phases, weaken ' +
      'him, then drag him into a trap.',
    'room.haunted.guide.action': 'Grab a weakened spirit within 200 units; press again to release it.',
    'room.haunted.guide.notes': 'Move and aim to guide the spirit. Traps recharge after a capture. Perks are off in ' +
      'themed rooms; earned sponsor stats stay active.',
    'enemy.xwisp.name': 'Lobby wisp',
    'enemy.xbellhop.name': 'Possessed bellhop',
    'room.lostfound.name': 'LOST AND FOUND',
    'room.lostfound.short': 'LOST + FOUND',
    'room.lostfound.challenge': 'Unclaimed luggage from guests who never checked out. Take your share.',
    'room.lostfound.spawn': 'No enemies · 12-second gold sweep',
  },
  notes: {
    'room.haunted.sign.name': "The haunted hotel's name on its sign; The Aster is a name (keep it).",
    'room.haunted.sign.rule': 'A sign painted into the arena, shown in capitals; keep it short.',
    'room.haunted.card.tip': 'Also the HUD prompt during the get-ready countdown. {key:room} is the room action\'s ' +
      'key or button on the device in use.',
    'room.haunted.marker.tether': 'Over a weakened spirit, and on the arrow at the screen edge pointing to one: it can ' +
      'be tethered now. Drawn in capitals.',
    'room.haunted.field.swing': 'HUD: the most enemies one tethered spirit was swung through.',
  },
  max: {'room.haunted.action': 10, 'room.haunted.release': 10, 'room.haunted.field.traps': 12,
    'room.haunted.field.swing': 12, 'room.haunted.marker.tether': 12, 'room.haunted.view.trap': 12,
    'room.haunted.view.recharging': 12},
} as const;
