import {describe, expect, it} from 'vitest';
import {defaultSettings} from '../../persistence/persistence-api.ts';
import {captionShown} from './show-feed.ts';

describe('captions: the host\'s lines (there are no voices)', () => {
  it('show by default', () => {
    expect(defaultSettings().captions).toBe(true);
    expect(captionShown(false, defaultSettings())).toBe(true);
  });

  it('with captions off, still show what to do ("Then use an open door."), never the plain patter', () => {
    const off = {...defaultSettings(), captions: false};
    expect(captionShown(true, off)).toBe(true);
    expect(captionShown(false, off)).toBe(false);
  });
});
