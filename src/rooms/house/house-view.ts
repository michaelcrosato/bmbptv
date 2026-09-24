// The House's drawing side: its attack warnings on the floor, and its body, an actor depth-sorted with the
// contestants and the reinforcements (as the legacy drew it).
import type {RoomView} from '../../render/render-api.ts';
import {drawHouseBody} from './view/house-body-view.ts';
import {drawHouseFloor} from './view/house-tells-view.ts';

export const HOUSE_VIEW: RoomView = {
  id: 'house',
  below: drawHouseFloor,
  boss(g, b, w, d) { drawHouseBody(g, b, w, d); return true; },
};
