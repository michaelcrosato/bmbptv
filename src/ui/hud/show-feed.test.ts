import {describe, expect, it} from 'vitest';
import {defaultSettings} from '../../persistence/persistence-api.ts';
import {captionShown} from './show-feed.ts';

describe('captions', () => {
  it('follow the captions setting while the voice can be heard', () => {
    const heard = {...defaultSettings(), muted: false, volume: 0.6, announcerVolume: 0.8};
    expect(captionShown(true, {...heard, captions: true})).toBe(true);
    expect(captionShown(true, {...heard, captions: false})).toBe(false);
  });

  it('show what to do ("Then use an open door.") when the voice cannot be heard, captions or not', () => {
    const off = {...defaultSettings(), captions: false, muted: false, volume: 0.6, announcerVolume: 0.8};
    expect(captionShown(true, {...off, muted: true})).toBe(true);
    expect(captionShown(true, {...off, announcerVolume: 0})).toBe(true);
    expect(captionShown(true, {...off, volume: 0})).toBe(true);
    expect(captionShown(false, {...off, muted: true})).toBe(false); // the spoken words themselves stay off
  });
});
