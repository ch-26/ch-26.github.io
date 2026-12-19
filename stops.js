// Camera stops captured with the camera tool (open the site with ?debug to make more).
// position = where the camera is, target = a point it looks toward, fov = field of view.
export const STOPS = {
  home:          { position: [-7.29, 4.11, 16.68], target: [-3.19, 6.13, 3.57],  fov: 90 },
  // Line up before the doorway so the curve can't swing into the right jamb.
  // The open door and opposite wall leave a gap from x=2.808 to x=3.621.
  approach:      { position: [3.215, 2.18, 8.5],  target: [3.215, 2.18, 4],    fov: 90 },
  entrance:      { position: [3.215, 2.18, 5.99], target: [3.215, 2.18, 2],    fov: 90 },
  insideDoor:    { position: [3.215, 2.22, 2.27], target: [3.215, 2.22, -7.44], fov: 90 },

  // Hallway, ground floor (in-between spots so the camera turns in the hall, not in a wall)
  hallToDesk:    { position: [3.21, 2.07, -0.06],  target: [2.64, 2.04, -0.06],  fov: 90 },
  hallToRoom:    { position: [3.215, 2.11, -0.08], target: [6.7, 2.08, -0.06], fov: 90 },

  // Ground floor, left: desk
  deskEntrance:  { position: [-0.48, 2.2, -0.06],  target: [-29.53, 2.85, 0.04], fov: 90 },
  monitor:       { position: [-5.52, 2.21, 0.02],  target: [-29.37, 2.75, 0.1],  fov: 90 },

  // Ground floor, right: bedroom
  roomEntrance:  { position: [6.7, 2.08, -0.06],   target: [29.26, -0.51, 0.02], fov: 90 },
  roomDoorway:   { position: [9.0, 2.25, -0.02],   target: [26.39, -1.5, -0.06], fov: 90 }, // stay under the door frame (it starts at y 2.73)
  room:          { position: [9.96, 2.94, -0.01],  target: [26.39, -5.88, -0.06], fov: 90 },

  // Ladder to the upper floor (in climbing order)
  facingLadder:  { position: [3.17, 2.72, -0.21],  target: [3.18, 2.74, -5.39],  fov: 90 },
  ladderBottom:  { position: [3.17, 1.22, -3.06],  target: [3.14, 5.65, -5.74],  fov: 90 },
  ladderMiddle:  { position: [3.15, 3.05, -3.1],   target: [3.14, 5.63, -3.37],  fov: 90 },
  ladderEnd:     { position: [3.1, 5.33, -3.18],   target: [3.09, 6.21, -4.4],   fov: 90 },
  ladderTop:     { position: [3.08, 7.91, -4.46],  target: [3.09, 7.48, -2.76],  fov: 90 },

  // Upper floor
  lectern:       { position: [-0.4, 7.88, -0.03],  target: [-17.85, 4.6, -0.19], fov: 80 },
  music:         { position: [3.1, 7.85, 2.03],    target: [3.17, 1.39, 22.66],  fov: 90 },
  socials:       { position: [6.91, 7.7, -0.04],   target: [25.48, 5.94, 0.14],  fov: 90 },
};

// How the stops connect, as a tree: each stop lists the stop it is reached from.
// The camera route between any two stops follows this tree, so it always passes
// through the door / ladder instead of flying through walls.
export const PARENT = {
  home: null,
  approach: 'home',
  entrance: 'approach',
  insideDoor: 'entrance',
  hallToDesk: 'insideDoor',
  deskEntrance: 'hallToDesk',
  monitor: 'deskEntrance',
  hallToRoom: 'insideDoor',
  roomEntrance: 'hallToRoom',
  roomDoorway: 'roomEntrance',
  room: 'roomDoorway',
  facingLadder: 'insideDoor',
  ladderBottom: 'facingLadder',
  ladderMiddle: 'ladderBottom',
  ladderEnd: 'ladderMiddle',
  ladderTop: 'ladderEnd',
  lectern: 'ladderTop',
  music: 'ladderTop',
  socials: 'ladderTop',
};

// The places a visitor can actually go (in tour order). Everything else is an in-between stop.
export const DESTINATIONS = [
  { id: 'monitor', label: 'Projects' },
  { id: 'room',    label: 'About Me' },
  { id: 'lectern', label: 'Library' },
  { id: 'music',   label: 'Music' },
  { id: 'socials', label: 'Contact' },
];

// Centers of the three front faces, from top to bottom.
export const SIGNS = [
  { position: [-7.879, 5.56, 15.032], yaw: 0,
    lines: [{ label: 'Projects', goTo: 'monitor' }, { label: 'Library', goTo: 'lectern' }] },
  { position: [-7.86, 4.56, 15.03], yaw: Math.PI / 8,
    lines: [{ label: 'About Me', goTo: 'room' }, { label: 'Music', goTo: 'music' }] },
  { position: [-7.86, 3.56, 15.03], yaw: Math.PI / 8,
    lines: [{ label: 'Contact', goTo: 'socials' }, { label: 'GitHub', url: 'https://github.com/ch-26' }] },
];
