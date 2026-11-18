// Every song and sting by name: what the scene and the stings choose from.
import type {MusicSting, MusicTrack} from '../audio-api.ts';
import {BINGO_STING, CLEAR_STING, GIFT_STING, SECRET_STING, STAR_STING} from './music-stings.data.ts';
import type {SongData} from './music-types.ts';
import {HOUSE_SONG} from './song-house.data.ts';
import {PRIZE_SONG} from './song-prize.data.ts';
import {LOSE_SONG, WIN_SONG} from './song-results.data.ts';
import {SHOW_SONG} from './song-show.data.ts';
import {THEMED_SONG} from './song-themed.data.ts';
import {TITLE_SONG} from './song-title.data.ts';

export const MUSIC_SONGS: Readonly<Record<MusicTrack, SongData>> = {
  title: TITLE_SONG, show: SHOW_SONG, prize: PRIZE_SONG, themed: THEMED_SONG, house: HOUSE_SONG,
  'results-win': WIN_SONG, 'results-lose': LOSE_SONG,
};

export const MUSIC_STINGS: Readonly<Record<MusicSting, SongData>> = {
  bingo: BINGO_STING, secret: SECRET_STING, gift: GIFT_STING, star: STAR_STING, 'round-clear': CLEAR_STING,
};
