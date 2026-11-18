// The ordinary enemies' names (AI Hub Languages v1; shared ids enemy.<type>.name): the room editor's palette and the
// Dev Mode panels show them. Plug-in rooms name their own enemies.
export const ENEMY_LINES = {
  lines: {
    'enemy.grunt.name': 'Grunt',
    'enemy.runner.name': 'Runner',
    'enemy.gunner.name': 'Gunner',
    'enemy.tank.name': 'Tank',
    'enemy.mine.name': 'Mine',
    'enemy.jeep.name': 'Jeep',
    'enemy.helicopter.name': 'Helicopter',
    'enemy.zombie.name': 'Zombie',
    'enemy.zrunner.name': 'Zombie hunter',
    'enemy.zbrute.name': 'Zombie brute',
  },
  notes: {
    'enemy.zrunner.name': 'A fast zombie that hunts the contestant.',
    'enemy.mine.name': 'A rolling mine that blows up near the contestant.',
  },
} as const;
