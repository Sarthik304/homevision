// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import WallPhotos from './WallPhotos'
import { getColors } from '../../theme'
import { BOUNDARY_FACES } from '../../utils/wallFaces'
import { DEFAULT_PAPER_SIZE, MAX_WALL_PAPERS } from '../../utils/wallPapers'

const color = getColors(false)
const PHOTO = 'data:image/jpeg;base64,/9j/PHOTO'
const OTHER = 'data:image/jpeg;base64,/9j/OTHER'
const boundaryFaces = BOUNDARY_FACES.filter((f) => f.key !== 'both')
const interiorFaces = [{ key: 'front', label: 'Bottom' }, { key: 'back', label: 'Top' }]
const paper = (extra) => ({ src: PHOTO, mode: 'fill', size: DEFAULT_PAPER_SIZE, ...extra })
const file = () => new File(['x'], 'living-room.jpg', { type: 'image/jpeg' })

// the popup's part, with every action a spy; `onPaper` says it worked unless a test says otherwise
function show(props = {}) {
  const actions = {
    onFrame: vi.fn(),
    onPaper: vi.fn(() => ({ ok: true })),
    onChangePaper: vi.fn(),
    onRemovePaper: vi.fn(),
    onUpdatePicture: vi.fn(),
    onRemovePicture: vi.fn(),
    readPhoto: vi.fn(async () => PHOTO),
  }
  const view = render(<WallPhotos color={color} unit="m" kind="boundary" face="inside" faces={boundaryFaces} papers={{}} pictures={[]} {...actions} {...props} />)
  return { ...actions, ...view }
}

// chooses a photo: the file input behind "+ Choose photo", then waits for the question about how it goes on
async function choosePhoto(name = 'Choose a photo') {
  fireEvent.change(screen.getByLabelText(name), { target: { files: [file()] } })
  await screen.findByRole('group', { name: 'How the photo goes on the wall' })
}

afterEach(() => vi.restoreAllMocks())

describe('Add photo', () => {
  it('starts with a button to choose a photo, and says there is no wallpaper yet', () => {
    show()
    expect(screen.getByText('Add photo')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '+ Choose photo' })).toBeInTheDocument()
    expect(screen.getByText(/No wallpaper on the inside yet/)).toBeInTheDocument()
    expect(screen.queryByText('How should it go on the wall?')).not.toBeInTheDocument()
  })

  it('asks how the photo should go on the wall once one is chosen: a frame, a wallpaper or a pattern', async () => {
    const { readPhoto } = show()
    await choosePhoto()
    expect(readPhoto).toHaveBeenCalledTimes(1)
    expect(screen.getByText('How should it go on the wall?')).toBeInTheDocument()
    expect(screen.getByAltText('The photo you chose')).toHaveAttribute('src', PHOTO)
    const choices = within(screen.getByRole('group', { name: 'How the photo goes on the wall' }))
    expect(choices.getByRole('button', { name: /Photo frame/ })).toBeInTheDocument()
    expect(choices.getByRole('button', { name: /Wallpaper.*Stretched to fill the whole wall/ })).toBeInTheDocument()
    expect(choices.getByRole('button', { name: /Pattern.*Repeated like tiles/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '+ Choose photo' })).not.toBeInTheDocument() // (one photo at a time)
  })

  it('Photo frame hangs the photo as a framed picture, as before, and puts no wallpaper on', async () => {
    const { onFrame, onPaper } = show()
    await choosePhoto()
    fireEvent.click(screen.getByRole('button', { name: /Photo frame/ }))
    expect(onFrame).toHaveBeenCalledWith(PHOTO)
    expect(onPaper).not.toHaveBeenCalled()
    expect(screen.queryByText('How should it go on the wall?')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '+ Choose photo' })).toBeInTheDocument()
  })

  it('Wallpaper stretches one copy over the face that is picked', async () => {
    const { onPaper, onFrame } = show()
    await choosePhoto()
    fireEvent.click(screen.getByRole('button', { name: /Wallpaper.*Stretched/ }))
    expect(onPaper).toHaveBeenCalledWith(['inside'], { src: PHOTO, mode: 'fill', size: DEFAULT_PAPER_SIZE })
    expect(onFrame).not.toHaveBeenCalled()
    expect(screen.queryByText('How should it go on the wall?')).not.toBeInTheDocument()
  })

  it('Pattern repeats it, at the usual size to start with', async () => {
    const { onPaper } = show({ face: 'outside' })
    await choosePhoto()
    fireEvent.click(screen.getByRole('button', { name: /Pattern.*Repeated/ }))
    expect(onPaper).toHaveBeenCalledWith(['outside'], { src: PHOTO, mode: 'tile', size: DEFAULT_PAPER_SIZE })
  })

  it('goes on both faces when "Both" is picked, and says which side it will go on before it does', async () => {
    const { onPaper } = show({ face: 'both' })
    await choosePhoto()
    expect(screen.getByText(/goes on the inside and outside\. Change that under Paint which side\./)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Wallpaper/ }))
    expect(onPaper).toHaveBeenCalledWith(['inside', 'outside'], expect.objectContaining({ mode: 'fill' }))
  })

  it('uses the names of a wall inside a room\'s sides, and its front and back', async () => {
    const { onPaper } = show({ kind: 'interior', face: 'back', faces: interiorFaces })
    await choosePhoto()
    expect(screen.getByText(/goes on the top side\./)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Pattern/ }))
    expect(onPaper).toHaveBeenCalledWith(['back'], expect.objectContaining({ mode: 'tile' }))
  })

  it('says it takes the place of a wallpaper that is there', async () => {
    show({ papers: { inside: paper() } })
    await choosePhoto()
    expect(screen.getByText(/It takes the place of the wallpaper there now\./)).toBeInTheDocument()
  })

  it('is cancelled with Cancel: nothing is put on the wall', async () => {
    const { onFrame, onPaper } = show()
    await choosePhoto()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByText('How should it go on the wall?')).not.toBeInTheDocument()
    expect(onFrame).not.toHaveBeenCalled()
    expect(onPaper).not.toHaveBeenCalled()
  })

  it('says so when the file is not a photo that can be read, and asks nothing', async () => {
    show({ readPhoto: vi.fn(async () => { throw new Error('Could not read that image.') }) })
    fireEvent.change(screen.getByLabelText('Choose a photo'), { target: { files: [file()] } })
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not read that image.')
    expect(screen.queryByText('How should it go on the wall?')).not.toBeInTheDocument()
  })

  it('says a plan can hold only so many wallpapers, and keeps the photo so another way can be chosen', async () => {
    const { onFrame } = show({ onPaper: vi.fn(() => ({ ok: false, reason: 'limit' })) })
    await choosePhoto()
    fireEvent.click(screen.getByRole('button', { name: /Wallpaper/ }))
    expect(screen.getByRole('alert')).toHaveTextContent(`A plan can hold up to ${MAX_WALL_PAPERS} wallpapers`)
    expect(screen.getByText('How should it go on the wall?')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Photo frame/ }))
    expect(onFrame).toHaveBeenCalledWith(PHOTO)
  })
})

describe('the wallpaper that is on a face', () => {
  it('is shown with its photo, which side it is on and whether it is a wallpaper or a pattern', () => {
    show({ papers: { inside: paper() } })
    const card = within(screen.getByRole('group', { name: 'Wallpaper on the inside' }))
    expect(card.getByText('Inside: Wallpaper')).toBeInTheDocument()
    expect(card.getByRole('radio', { name: 'Wallpaper' })).toBeChecked()
    expect(card.getByRole('radio', { name: 'Pattern' })).not.toBeChecked()
    expect(screen.getByText(/painting this side does not take the wallpaper off/)).toBeInTheDocument()
    expect(screen.queryByText(/No wallpaper on/)).not.toBeInTheDocument()
  })

  it('switches between Wallpaper and Pattern', () => {
    const { onChangePaper, rerender } = show({ papers: { inside: paper() } })
    fireEvent.click(screen.getByRole('radio', { name: 'Pattern' }))
    expect(onChangePaper).toHaveBeenCalledWith(['inside'], { mode: 'tile' })
    rerender(<WallPhotos color={color} unit="m" kind="boundary" face="inside" faces={boundaryFaces} papers={{ inside: paper({ mode: 'tile' }) }} pictures={[]} onFrame={vi.fn()} onPaper={vi.fn()} onChangePaper={onChangePaper} onRemovePaper={vi.fn()} onUpdatePicture={vi.fn()} onRemovePicture={vi.fn()} />)
    fireEvent.click(screen.getByRole('radio', { name: 'Wallpaper' }))
    expect(onChangePaper).toHaveBeenLastCalledWith(['inside'], { mode: 'fill' })
  })

  it('has a pattern size only for a pattern, in the unit of the plan, kept to what is allowed', () => {
    const { onChangePaper, rerender } = show({ papers: { inside: paper() } })
    expect(screen.queryByLabelText('Inside pattern size')).not.toBeInTheDocument()
    rerender(<WallPhotos color={color} unit="m" kind="boundary" face="inside" faces={boundaryFaces} papers={{ inside: paper({ mode: 'tile', size: 0.6 }) }} pictures={[]} onFrame={vi.fn()} onPaper={vi.fn()} onChangePaper={onChangePaper} onRemovePaper={vi.fn()} onUpdatePicture={vi.fn()} onRemovePicture={vi.fn()} />)
    const size = screen.getByLabelText('Inside pattern size')
    expect(size).toHaveValue(0.6)
    expect(size).toHaveAttribute('min', '0.2')
    expect(size).toHaveAttribute('max', '3')
    fireEvent.change(size, { target: { value: '1.5' } })
    expect(onChangePaper).toHaveBeenCalledWith(['inside'], { size: 1.5 })
  })

  it('has a Change photo that keeps the way it goes on, and a Remove wallpaper', async () => {
    const readPhoto = vi.fn(async () => OTHER)
    const { onChangePaper, onRemovePaper } = show({ papers: { inside: paper({ mode: 'tile' }) }, readPhoto })
    fireEvent.change(screen.getByLabelText('Change the Inside photo'), { target: { files: [file()] } })
    await waitFor(() => expect(onChangePaper).toHaveBeenCalledWith(['inside'], { src: OTHER }))
    expect(readPhoto).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Remove wallpaper' }))
    expect(onRemovePaper).toHaveBeenCalledWith(['inside'])
  })

  it('shows each face of "Both" on its own, each with its own change and remove', () => {
    const { onRemovePaper, onChangePaper } = show({ face: 'both', papers: { inside: paper(), outside: paper({ mode: 'tile' }) } })
    const inside = within(screen.getByRole('group', { name: 'Wallpaper on the inside' }))
    const outside = within(screen.getByRole('group', { name: 'Wallpaper on the outside' }))
    expect(inside.getByText('Inside: Wallpaper')).toBeInTheDocument()
    expect(outside.getByText('Outside: Pattern')).toBeInTheDocument()
    fireEvent.click(outside.getByRole('button', { name: 'Remove wallpaper' }))
    expect(onRemovePaper).toHaveBeenCalledWith(['outside'])
    fireEvent.click(inside.getByRole('radio', { name: 'Pattern' }))
    expect(onChangePaper).toHaveBeenCalledWith(['inside'], { mode: 'tile' })
  })

  it('names the other side when it has one and is not the one picked', () => {
    show({ face: 'inside', papers: { outside: paper({ mode: 'tile' }) } })
    expect(screen.getByText(/The outside has a pattern too: choose Outside above to change it\./)).toBeInTheDocument()
    expect(screen.getByText(/No wallpaper on the inside yet/)).toBeInTheDocument()
  })
})

describe('the photo frames already on the wall', () => {
  const frame = { id: 'p1', src: PHOTO, offset: 0.5, width: 0.6, height: 0.4, bottom: 1.2 }

  it('are listed under their own heading, changed and taken down as before', () => {
    const { onUpdatePicture, onRemovePicture } = show({ pictures: [frame] })
    expect(screen.getByText('Photo frames on this wall')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Width'), { target: { value: '0.9' } })
    expect(onUpdatePicture).toHaveBeenCalledWith('p1', { width: 0.9 })
    fireEvent.click(screen.getByRole('button', { name: 'Remove picture' }))
    expect(onRemovePicture).toHaveBeenCalledWith('p1')
  })

  it('have no heading when there are none', () => {
    show()
    expect(screen.queryByText('Photo frames on this wall')).not.toBeInTheDocument()
  })
})

describe('on a touch screen', () => {
  it('makes every button 44 px tall', async () => {
    const original = window.matchMedia
    window.matchMedia = (query) => ({ matches: /pointer: coarse/.test(query), media: query, addEventListener: () => {}, removeEventListener: () => {} })
    try {
      show({ papers: { inside: paper({ mode: 'tile' }) } })
      await choosePhoto('Choose a photo')
      const buttons = ['Photo frame', 'Wallpaper', 'Pattern', 'Cancel', 'Remove wallpaper'].flatMap((name) => screen.getAllByRole('button', { name: new RegExp(name) }))
      expect(buttons.length).toBeGreaterThanOrEqual(5)
      buttons.forEach((button) => expect(button.style.minHeight).toBe('44px'))
      screen.getAllByRole('radio').forEach((radio) => expect(radio.style.minHeight).toBe('44px'))
      expect(screen.getByLabelText('Inside pattern size').style.minHeight).toBe('44px')
    } finally {
      window.matchMedia = original
    }
  })
})
