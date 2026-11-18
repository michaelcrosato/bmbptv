// Star Drift's words (AI Hub Languages v1) and its secret room's, The Observatory: catalogue rows, the rule card, the
// guide screen, the HUD (objective, fields, prompts, markers, boss hints), banners and floating labels, the receiver's
// sign and the enemies' names (Dev Mode's spawn list). HUD prompts show in capitals (the HUD makes them).
export const ROOM_DRIFT_LINES = {
  lines: {
    'room.drift.sign': 'Star Drift / Orbital salvage',
    'room.drift.name': 'STAR DRIFT',
    'room.drift.short': 'STAR DRIFT',
    'room.drift.challenge': 'Thrust, coast and brake. Break wreckage for salvage; deliver twelve pieces to the ' +
      'centre. Defeat the Collector.',
    'room.drift.spawn': 'Scrap drones, salvage saucers and the Collector',
    'room.drift.card.title': 'THRUST. COAST. BRAKE.',
    'room.drift.card.step_1': 'Shoot wreckage to release salvage.',
    'room.drift.card.step_2': 'Carry 3. Deliver 12 to the centre.',
    'room.drift.card.step_3': 'Brake with {key:room} to pull salvage closer.',
    'room.drift.card.tip': 'Brake ({key:room}): stop and pull in salvage.',
    'room.drift.clue': 'Clear in 180s, deliver 20 salvage, defeat 4 enemies with wreckage, and brake at most 3 ' +
      'times. No hits, HP lost or wipes.',
    'room.drift.boss_name': 'The Collector',
    'room.drift.tagline': 'ZERO-GRAVITY SALVAGE + WEAPON RECOIL',
    'room.drift.hint_shields': 'BREAK THE THREE ORBITING SHIELDS',
    'room.drift.hint_core': 'CORE EXPOSED / FIRE AT WILL',
    'room.drift.hint_pull': 'CORE EXPOSED / BRAKE AGAINST THE PULL',
    'room.drift.secret_progress': 'SALVAGE {n}/20',
    'room.drift.wreck': 'WRECK INBOUND',
    'room.drift.delivered': 'SALVAGE +{n}',
    'room.drift.action': 'BRAKE',
    'room.drift.prompt': '{key:room}: brake + pull in salvage · shoot wrecks apart',
    'room.drift.prompt_carrying': 'Carrying {n}/{max} · deliver to the receiver',
    'room.drift.prompt_full': 'Cargo full · deliver to the receiver',
    'room.drift.objective': 'SALVAGE {n}/{goal} / CARRY {cargo}/{max}',
    'room.drift.field.cargo': 'CARGO',
    'room.drift.field.knockouts': 'WRECKAGE KOs',
    'room.drift.field.brakes': 'BRAKES',
    'room.drift.marker.receiver': 'Receiver',
    'room.drift.marker.salvage': 'Salvage',
    'room.drift.view.receiver': 'Salvage receiver',
    'room.drift.guide.kind': 'Zero-gravity salvage + weapon recoil',
    'room.drift.guide.intro': 'You are the smallest thing in a graveyard of spacecraft. Coast, brake, and turn ' +
      'drifting wreckage into cover or a weapon.',
    'room.drift.guide.rule_1': 'THRUST AND COAST',
    'room.drift.guide.rule_1_text': 'Movement adds thrust. You keep drifting after releasing the controls. Firing ' +
      'nudges you backwards. Bounce off wreckage and the arena field.',
    'room.drift.guide.rule_2': 'BRING IT HOME',
    'room.drift.guide.rule_2_text': 'Shoot wreckage to break out salvage. Carry up to three pieces and deliver them ' +
      'to the central receiver. Brake to stop and pull nearby salvage toward you.',
    'room.drift.guide.rule_3': 'FACE THE COLLECTOR',
    'room.drift.guide.rule_3_text': 'Deliver twelve pieces to wake the Collector. Shoot its three orbiting shields, ' +
      'then break the core through three phases. Beware its final gravity pull.',
    'room.drift.guide.action': 'Stop your momentum and pull nearby salvage. It recharges in 3.5 seconds.',
    'room.drift.guide.notes': 'Aim and fire normally. Perks are off in themed rooms; earned sponsor stats stay active.',
    'enemy.xdrone.name': 'Scrap drone',
    'enemy.xsaucer.name': 'Salvage saucer',
    'room.observatory.name': 'THE OBSERVATORY',
    'room.observatory.short': 'OBSERVATORY',
    'room.observatory.challenge': 'An abandoned observation deck, full of the last crew\'s valuables.',
    'room.observatory.spawn': 'No enemies · 12-second gold sweep',
  },
  notes: {
    'room.drift.sign': 'A sign painted into the arena, shown in capitals; keep it short.',
    'room.drift.card.tip': 'Also the HUD prompt during the get-ready countdown. {key:room} is the room action\'s key ' +
      'or button on the device in use.',
    'room.drift.prompt': 'HUD prompt, shown in capitals: the room action\'s key, then what it does.',
    'room.drift.field.knockouts': 'HUD: enemies knocked out by drifting wreckage. KO is short for knockout.',
    'room.drift.marker.receiver': 'An arrow at the screen edge pointing to the salvage receiver; drawn in capitals.',
  },
  max: {'room.drift.action': 10, 'room.drift.field.cargo': 12, 'room.drift.field.knockouts': 12,
    'room.drift.field.brakes': 12, 'room.drift.marker.receiver': 12, 'room.drift.marker.salvage': 12},
} as const;
