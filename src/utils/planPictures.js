// The pictures in a plan pack come from the two views, and each view only exists while it is on the screen: the 2D plan is drawn on a
// canvas that only the 2D editor has, and the 3D picture needs the 3D view's own drawing context. So each view says here, while it is
// showing, how to make its picture, and the pack (planPack.js) asks for them through this, never by reaching into either view.
let floorMaker = null
let houseMaker = null

// the 2D editor registers how to make the picture of floor `level` (async, -> a PNG data URL); the returned function takes it back
export function registerFloorPictures(make) {
  floorMaker = make
  return () => {
    if (floorMaker === make) floorMaker = null
  }
}

// the 3D view registers how to make a picture of the house as it is drawn now (-> a PNG data URL)
export function registerHousePicture(make) {
  houseMaker = make
  return () => {
    if (houseMaker === make) houseMaker = null
  }
}

export const canMakeFloorPictures = () => floorMaker !== null
export const canMakeHousePicture = () => houseMaker !== null
export const makeFloorPicture = async (level) => (floorMaker ? floorMaker(level) : null)
export const makeHousePicture = () => (houseMaker ? houseMaker() : null)
