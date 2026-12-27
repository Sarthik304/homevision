# Responsive QA checklist

Run this before every release, and keep the result with the release notes (the folder of screenshots the script writes, and the
notes from the real-device part below).

**Automated screenshots do not replace testing on a real device.** The script drives a desktop copy of Chrome that pretends to be
a phone or a tablet. It cannot show a notch or rounded corners, the on-screen keyboard, the browser's address bar growing and
shrinking, a thumb that cannot reach a button, real touch drags, or a real graphics card. Part 2 is done by a person, holding a
phone and a tablet.

## 1. The script (a few minutes for everything; 3D is the slow part, so pick a few sizes for a quick look)

In one terminal build and serve the app, in another run the matrix:

```
npm run build && npm run preview          # the app on http://localhost:4173/
npm run qa                                # every size, every screen, light
```

Useful forms (everything after `--` goes to the script):

```
npm run qa -- ~/qa/release-1.4                          # write the pictures to a folder you choose
npm run qa -- --sizes 390x844,844x390 --screens plan,share
npm run qa -- --themes light,dark                       # dark skips 3D, which is slow without a graphics card
npm run qa -- --url https://homevision-beta.vercel.app/ # the live site instead of the local build
npm run qa -- --help
```

It opens each of these sizes (touch is on from the tablets down) and takes a picture of each screen:

| Size | Stands for |
| --- | --- |
| 1920x1080, 1366x768 | desktop, small laptop (mouse) |
| 1024x768, 820x1180 | tablets, held wide and upright |
| 390x844, 320x568 | phone, small phone (upright) |
| 844x390, 932x430, 667x375 | phones held sideways |

Screens: `plan` (2D plan with the sample home), `room` (a room selected, its settings open), `3d`, `walk` (the start of the
walkthrough), `share` (the Share sheet), `help`, `signin`, `how` (the public How it works page).

The pictures go to a new folder under your system's temp folder unless you name one (never inside the project: do not commit them).
Open `index.html` in that folder: a table of pass and FAIL, then every picture under its size. `results.json` has the same in data.

For every size and screen it checks, and prints a line saying so:

- **No sideways scroll**: the page is no wider than the screen.
- **Nothing wider than the screen**: no element wider than the viewport (unless it sits inside its own scrolling strip).
- **Controls answer**: the middle of every visible button, link and field is the control itself when asked
  (`elementFromPoint`), so nothing sits on top of it. With a dialog open only the dialog is checked. A control hidden behind an open
  side panel or sheet is listed as a note, not a failure: decide whether closing the panel is easy enough.
- **No page errors**: nothing in the browser console or an uncaught error (the 3D lighting file is blocked on purpose).
- A note counts controls under 44 px on touch sizes. It is not a failure here: the end-to-end run has the strict 44 px check.

Then **look at the pictures**: the script cannot tell whether a label is readable or a layout looks right. The pass line for a
screen is: no overflow, no overlap, no covered controls, labels readable, primary actions reachable.

What the script does not take: Units, Lighting, Import and the Welcome box. Look at those by hand at each size (Part 2).

## 2. On a real phone and a real tablet (a person, by hand)

Use a real phone (an iPhone and an Android if you can) and a real tablet, in the browser people use (Safari on iPhone, Chrome on
Android), and once installed to the home screen. Do each upright and then turned sideways.

**The screen itself**
- [ ] Nothing is under the notch, the rounded corners or the home bar, in both turns (the top bar, the Done and Close buttons, the
      Save button, the joystick).
- [ ] Turning the device keeps the plan and the open panel in place, and nothing jumps or gets stuck half drawn.
- [ ] With the address bar showing and hidden (scroll a page), nothing is cut off at the bottom.
- [ ] Text is readable at arm's length: room names on the plan, the small grey notes, buttons. Check again with the device's larger
      text setting.

**Keyboard and fingers**
- [ ] Tap into a field (Room name, the Help search, Sign in, a size box): the field and the button that goes with it stay in view
      above the keyboard.
- [ ] Every button can be hit with a thumb without hitting its neighbour. Closing a panel (Done, ×) is easy with one hand.
- [ ] One finger moves the plan, two fingers zoom it, a double tap picks all rooms, dragging a room moves it and does not scroll
      the page.
- [ ] 3D: one finger turns the view, two fingers zoom. Walk through: the joystick and the Run and door buttons work with two thumbs.

**Screens (each size)**
- [ ] 2D plan fits and is framed; a room selected with its settings open; the settings scroll to the end.
- [ ] 3D, then Walk through, then Exit.
- [ ] Share (copy the link, the phone's own share menu), Help (search for something), Sign in (keyboard open).
- [ ] Units, Lighting (light and dark), Start over and the Welcome box on a first visit (clear the site data to see it).
- [ ] Import from photo says it is coming soon, and the note can be closed.
- [ ] The How it works page (`/how-it-works/`) reads well, and its questions open and close.

**Behaviour a desktop browser cannot show**
- [ ] 3D keeps moving smoothly on the real graphics chip, and the phone does not get hot after a few minutes.
- [ ] Add to Home Screen, open it, switch to aeroplane mode, open it again: the plan is still there and 3D still works.
- [ ] Print the plan or save it as a PDF from the phone.
- [ ] A shared link opens on a second phone with the plan as sent.

Write down the device, the browser and its version, the date, and anything odd with a photo of the screen. Attach it to the
release notes next to the script's `index.html`.
