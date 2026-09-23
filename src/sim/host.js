import { hostRandom } from '../core/random.js';
import { settings } from '../core/storage.js';
import { audio } from '../audio/audio.js';
import { world } from './state.js';
import { screenReaderSay } from '../ui/overlays.js';
/** @type {Record<string, string>} */
export const HOST_LINES = {
  'dollar': "I'd buy that for a dollar!",
  'warranty': 'That voids the warranty!',
  'expense': 'Put it on the company card!',
  'premium': 'Your insurance premium just went up!',
  'helicopter': 'Here comes the traffic report!',
  'jeep': 'The company cars are here!',
  'tankline': 'Heavy metal. Light on safety!',
  'deadAir': 'Dead air! The audience wants your brains!',
  'zombieLine': 'They came back for the cash!',
  'graveyard': 'Welcome to the graveyard shift!',
  'boardReady': 'The keys are in it! Take the ride!',
  'boarded': 'You are now the designated driver!',
  'vehicleLost': 'Please return your rental in one piece!',
  'fanGift': 'A gift from a fan! Pick one. Keep it!',
  'sponsorGift': 'Our sponsor has a gift. Choose wisely!',
  'killerDeal': 'Now that is a killer deal!',
  'cleanup': 'Cleanup in every aisle!',
  'overtime': 'Our legal team is working overtime!',
  'reunion': 'Look at that crowd! A family reunion!',
  bigMoney: 'Big money!',
  bigPrizes: 'Big prizes!',
  loveIt: 'I love it!',
};
/** @type {Record<string, string[]>} */
export const HOST_POOLS = {
  prizes: ['dollar', 'bigMoney', 'bigPrizes', 'loveIt', 'killerDeal', 'expense'],
  streak: ['loveIt', 'warranty', 'cleanup', 'overtime', 'premium'],
  zombies: ['zombieLine', 'graveyard', 'reunion'],
  gifts: ['fanGift', 'sponsorGift'],
};
// Extra combat and reward systems. All timers use game time, so a pause stops them.
/** @param {string} pool */
export function pickHost(pool) {
  const options = HOST_POOLS[pool] || [pool];
  if (!world.hostDeck[pool]?.length) world.hostDeck[pool] = options.slice().sort(() => hostRandom() - 0.5);
  return world.hostDeck[pool].pop();
}
/** @param {string} key */
export function hostLine(key, force = false) {
  if (!HOST_LINES[key] || world.state.mode !== 'play') return false;
  if (!force && (world.state.t - world.state.lastHost < 7 || world.state.t < world.state.hostQuiet)) return false;
  const accepted = audio.say(key, force);
  if (!accepted) {
    if (!settings.muted && settings.announcerVolume > 0 && audio.ctx) return false;
    world.state.quip = HOST_LINES[key];
    world.state.quipT = 4.4;
    world.state.caption = HOST_LINES[key];
    world.state.captionT = 4.4;
  }
  world.state.lastHost = world.state.t;
  return true;
}
/**
 * @param {string} title
 * @param {string} caption
 */
export function announce(title, caption, voice = '', duration = 2.5, sub = '') {
  world.state.hostQuiet = world.state.t + duration + 1;
  world.state.banner = { text: title, sub: sub, time: duration, max: duration };
  world.state.caption = caption;
  world.state.captionT = Math.max(duration + 2, 5);
  screenReaderSay(caption);
  if (voice) audio.say(voice, true);
}
