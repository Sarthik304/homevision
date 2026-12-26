import { describe, expect, it } from 'vitest'
import { Group, Mesh, Scene } from 'three'
import { EDITING_AID, hideEditingAids, withoutEditingAids } from './editingAids3d'

function sceneWithAid() {
  const scene = new Scene()
  const wall = new Mesh()
  const aid = new Mesh()
  aid.name = EDITING_AID
  const nested = new Group()
  const inner = new Mesh()
  inner.name = EDITING_AID
  nested.add(inner)
  scene.add(wall, aid, nested)
  return { scene, wall, aid, inner }
}

describe('editing aids in the 3D view', () => {
  it('hides the aids, wherever they are, and shows them again', () => {
    const { scene, wall, aid, inner } = sceneWithAid()
    const show = hideEditingAids(scene)
    expect(aid.visible).toBe(false)
    expect(inner.visible).toBe(false)
    expect(wall.visible).toBe(true)
    show()
    expect(aid.visible).toBe(true)
    expect(inner.visible).toBe(true)
  })

  it('leaves an aid that was already hidden hidden', () => {
    const { scene, aid } = sceneWithAid()
    aid.visible = false
    hideEditingAids(scene)()
    expect(aid.visible).toBe(false)
  })

  it('draws with the aids hidden and puts them back even if drawing fails', () => {
    const { scene, aid } = sceneWithAid()
    expect(withoutEditingAids(scene, () => (aid.visible ? 'with' : 'without'))).toBe('without')
    expect(aid.visible).toBe(true)
    expect(() => withoutEditingAids(scene, () => { throw new Error('no GPU') })).toThrow('no GPU')
    expect(aid.visible).toBe(true)
  })
})
