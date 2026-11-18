// The moments' words (AI Hub Languages v1): each moment's goal (in English, the same as its hub:moment tag's GOAL in
// index.html, at most 60 characters), the HUD's moment line, and the captions that end a moment.
export const MOMENT_LINES = {
  lines: {
    'moment.hud': 'MOMENT · {goal} · {left}s',
    'moment.cleared': 'Moment cleared!',
    'moment.failed': 'Moment missed.',
    'moment.gold_rush.goal': 'Grab all 40 gold bars before the clock runs out',
    'moment.money_pit_rush.goal': 'Survive the Money Pit\'s rush without losing any HP',
    'moment.save_the_humans.goal': 'Rescue four of the five humans from the robots',
    'moment.plant_a_bomb.goal': 'Bomb your way into a powder magazine',
    'moment.core_meltdown.goal': 'Finish off The House before it finishes you',
    'moment.make_your_mark.goal': 'Spray ink to paint a third of the town teal',
  },
  notes: {
    'moment.hud': 'The HUD line during one of 52in1\'s moments: the goal, then the whole seconds left.',
    'moment.cleared': 'A caption as the player clears a moment (a few seconds of one room with one goal).',
    'moment.failed': 'A caption as the player fails a moment.',
    'moment.gold_rush.goal': 'A moment\'s goal; 52in1 shows it as the moment begins. At most 60 characters.',
    'moment.money_pit_rush.goal': 'A moment\'s goal. At most 60 characters. The Money Pit is the first room.',
    'moment.save_the_humans.goal': 'A moment\'s goal in the Robotron room. At most 60 characters.',
    'moment.plant_a_bomb.goal': 'A moment\'s goal in the Powder Keg room. At most 60 characters.',
    'moment.core_meltdown.goal': 'A moment\'s goal: The House is the final boss. At most 60 characters.',
    'moment.make_your_mark.goal': 'A moment\'s goal in the Paint the Town room. At most 60 characters.',
  },
  max: {
    'moment.gold_rush.goal': 60, 'moment.money_pit_rush.goal': 60, 'moment.save_the_humans.goal': 60,
    'moment.plant_a_bomb.goal': 60, 'moment.core_meltdown.goal': 60, 'moment.make_your_mark.goal': 60,
  },
} as const;
