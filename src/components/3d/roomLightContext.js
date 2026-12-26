import { createContext } from 'react'

// What each room needs to know to be lit in the Night view, without it being passed down through every floor and wall:
//   night           the Night view is on
//   off             the ids of the rooms whose light is switched off
//   lamp            the colour of a room's light (follows the Lighting menu)
//   ceilingShadows  the ceilings stop the sun, so it comes in through the windows and open doors only (when the sun is set to a time and
//                   the ceilings are there: with the roof on, and on a walk)
// By default (nothing providing it) the house is lit as it always was.
export const DAYTIME = Object.freeze({ night: false, off: new Set(), lamp: '#ffe2b8', ceilingShadows: false })

export const RoomLightContext = createContext(DAYTIME)
