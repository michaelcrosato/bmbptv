// The room kit's words (AI Hub Languages v1), shared by the themed rooms built on it (Powder Keg, Haunted Hotel, High
// Noon, Paint the Town, Star Drift): floating labels and banners from the boss and the captures, the action button's
// cooldown, the get-ready countdown drawn over the contestant, the guide screen's controls and the practice loadout.
export const ROOM_KIT_LINES = {
  lines: {
    'room.kit.tether_now': 'TETHER NOW',
    'room.kit.phase': 'PHASE {phase}',
    'room.kit.final_act': 'THE FINAL ACT',
    'room.kit.phase_change': 'PHASE CHANGE / GET READY',
    'room.kit.weaken_spirit': 'WEAKEN A SPIRIT WITH YOUR GUN, THEN TETHER',
    'room.kit.spirit_captured': 'SPIRIT CAPTURED',
    'room.kit.ready': 'READY {seconds}s',
    'room.kit.get_ready': 'Get ready {seconds}',
    'room.kit.guide.action': '{action} ({key:room})',
    'room.kit.guide.move': 'Move, aim and fire',
    'room.kit.guide.move_text': 'The normal controls.',
    'room.kit.guide.notes': 'Notes',
    'room.kit.practice.standard': 'STANDARD',
    'room.kit.practice.detail': 'Handgun · {gun} on the floor',
  },
  notes: {
    'room.kit.phase': 'Shared by the themed rooms built on the room kit (Powder Keg, High Noon, Paint the Town, Star ' +
      'Drift, Haunted Hotel).',
    'room.kit.ready': 'The room action button while it recharges: seconds to one decimal.',
    'room.kit.get_ready': 'Drawn in capitals over the contestant while combat counts down after the rule card.',
    'room.kit.guide.action': 'Guide screen, controls list: the room action\'s name (BRAKE, TETHER...) and its key.',
    'room.kit.practice.detail': 'Guide screen, practice loadout: the run starts with the handgun; {gun} is the room\'s ' +
      'own gun, waiting on the floor.',
  },
  max: {'room.kit.ready': 12},
} as const;
