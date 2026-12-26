// Things the 3D view draws only while you are editing (the tint round the wall you picked) carry the name "editing-aid". A picture
// taken of the view (Save image, the plan pack) leaves them out: hide them, draw, and put them back.
export const EDITING_AID = 'editing-aid'

// hides every editing aid under `scene`; -> a function that shows them again
export function hideEditingAids(scene) {
  const hidden = []
  scene.traverse((object) => {
    if (object.name === EDITING_AID && object.visible) {
      object.visible = false
      hidden.push(object)
    }
  })
  return () => hidden.forEach((object) => (object.visible = true))
}

// runs `draw` with the editing aids hidden, and returns what it returns
export function withoutEditingAids(scene, draw) {
  const show = hideEditingAids(scene)
  try {
    return draw()
  } finally {
    show()
  }
}
