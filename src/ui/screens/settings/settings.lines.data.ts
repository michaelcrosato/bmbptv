// The words of Settings (AI Hub Languages v1). The Controller tab holds the controller's "enhanced features"
// (plan 5.6): vibration on any pad that rumbles, and a DualSense's extras in 52in1.
export const SETTINGS_LINES = {
  lines: {
    'settings.tab.controller': 'Controller',
    'settings.controller.vibration': 'Vibration',
    'settings.controller.vibration_strength': 'Vibration strength',
    'settings.controller.light_bar': 'Light bar shows your health',
    'settings.controller.triggers': 'Trigger effects',
    'settings.controller.trigger_strength': 'Trigger effect strength',
    'settings.controller.touchpad': 'Swipe the touchpad to switch guns',
    'settings.controller.prompts': 'Button prompts',
    'settings.controller.prompts_auto': 'AUTO',
    'settings.controller.prompts_playstation': 'PLAYSTATION',
    'settings.controller.prompts_xbox': 'XBOX',
    'settings.controller.rumble_note': 'Vibration works on any controller that rumbles.',
    'settings.controller.dualsense_off':
      'The light bar, trigger effects and touchpad work when you play in 52in1 with a DualSense connected.',
    'settings.controller.dualsense_on': 'Your DualSense is connected: its light bar, triggers and touchpad are on.',
    'settings.percent': '{n}%',
    'settings.percent_spoken': '{n} percent',
  },
  notes: {
    'settings.controller.prompts': 'Which names the game gives a controller\'s buttons: Auto follows the controller.',
    'settings.controller.prompts_playstation': 'A button\'s label: shown in capitals.',
    'settings.percent': 'A slider\'s value, such as 60%.',
  },
  max: {'settings.controller.prompts_auto': 14, 'settings.controller.prompts_playstation': 14,
    'settings.controller.prompts_xbox': 14},
} as const;
