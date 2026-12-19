// The small two-room house the store/Sidebar tests were written against: Living Room (id 1) spans
// x:[0,12] and Bedroom (id 2) spans x:[12,22], both y:[0,10] — flush along Living Room's right /
// Bedroom's left, the adjacency addDoor/updateDoor/resyncSharedDoors rely on. Kept separate from the
// app's real starting layout (constants/initialLayout.js) so redesigning that never breaks these tests.
function fixtureRoom(fields) {
  return {
    walls: { top: true, bottom: true, left: true, right: true },
    wallColors: {},
    doors: [],
    windows: [],
    pictures: [],
    interiorWalls: [],
    furniture: [],
    ...fields,
  }
}

// fresh copies every call, so one test mutating its rooms can't leak into the next
export function twoRoomState() {
  return {
    rooms: [
      fixtureRoom({ id: 1, name: 'Living Room', x: 0, y: 0, width: 12, height: 10, wallColor: '#f5f0eb', floorColor: '#c8a882' }),
      fixtureRoom({ id: 2, name: 'Bedroom', x: 12, y: 0, width: 10, height: 10, wallColor: '#e8f0fe', floorColor: '#a0aec0' }),
    ],
    viewCenter: { x: 11, y: 5 },
    unit: 'm', // the tests below were written in meters; the app itself starts in feet
  }
}
