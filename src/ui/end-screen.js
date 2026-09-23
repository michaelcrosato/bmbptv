import { $ } from '../core/dom.js';
import { money, timeString } from '../core/math.js';
import { settings } from '../core/storage.js';
import { world } from '../sim/state.js';
// The end-of-run screen's text: winnings, rating, the continue and play-again buttons.
/**
 * @param {boolean} won
 * @param {boolean} newBest
 */
export function fillEndScreen(won, newBest) {
  $('endEyebrow').textContent = won ? 'BROADCAST COMPLETE' : 'SIGNAL LOST';
  $('endHeading').textContent = won ? 'YOU BROKE THE BANK.' : 'OFF THE AIR.';
  $('endScore').textContent = money(world.state.score);
  $('endKills').textContent = world.state.kills;
  $('endPrizes').textContent = world.state.prizes;
  $('endTime').textContent = timeString(world.state.t);
  $('endRankLabel').textContent = won ? 'SHOW RATING' : 'THE SHOW IS NOT OVER';
  $('endRank').textContent = won
    ? world.state.usedContinues > 0
      ? 'B · CROWD FAVORITE'
      : world.state.deathTotal < 3
        ? 'S · PRIME TIME'
        : 'A · MAIN EVENT'
    : world.state.continues + ' FREE CREDIT' + (world.state.continues === 1 ? '' : 'S') + ' LEFT';
  $('continueBtn').style.display = !won && world.state.continues > 0 ? 'flex' : 'none';
  $('continueBtn').textContent =
    'BACK ON AIR · ' + world.state.continues + ' CREDIT' + (world.state.continues === 1 ? '' : 'S');
  $('againBtn').textContent = won ? 'PLAY AGAIN' : 'NEW CONTESTANT';
  $('againBtn').className = won || world.state.continues <= 0 ? 'primary' : 'secondary';
  $('endNote').textContent = newBest
    ? settings.storageOK
      ? 'NEW HIGH SCORE · Saved on this device.'
      : 'NEW HIGH SCORE · Saved for this session only.'
    : won
      ? 'All prizes are fictional. The glory is real.'
      : 'Continue from this room, or start a new run.';
}
// A Wars of Geometry practice run from the title screen saves nothing.
/** @param {boolean} won */
export function fillPracticeEndScreen(won) {
  $('endEyebrow').textContent = 'WARS OF GEOMETRY TEST';
  $('endHeading').textContent = won ? 'GRID CLEARED.' : 'TRY ANOTHER LINE.';
  $('endNote').textContent = 'Practice only. Scores and player records were not saved.';
  $('againBtn').textContent = 'PLAY THE FULL SHOW';
  $('endRankLabel').textContent = 'ROOM TEST';
  $('endRank').textContent = 'NO RECORD SAVED';
}
