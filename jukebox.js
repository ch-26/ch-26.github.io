import * as THREE from 'three';
import './jukebox.css';

import dreiton from './assets/music/2-18. Dreiton.mp3';
import pigstep from './assets/music/5 - Pigstep (Stereo Mix).mp3';
import taswell from './assets/music/Taswell.mp3';

const tracks = [
  { title: 'Dreiton', color: '#75dcff', url: dreiton },
  { title: 'Pigstep (Stereo Mix)', color: '#ffbe50', url: pigstep },
  { title: 'Taswell', color: '#cd95ff', url: taswell },
];

export function setupJukebox(model, camera, canvas) {
  const dialog = document.querySelector('#jukebox');
  const play = document.querySelector('#play-music');
  const volume = document.querySelector('#volume');
  const status = document.querySelector('#track-status');
  const discs = document.querySelector('#discs');
  const audio = new Audio();
  audio.loop = true;
  audio.volume = volume.valueAsNumber / 100;
  let selected;

  function updatePlayer() {
    const playing = !audio.paused;
    play.disabled = false;
    play.textContent = playing ? 'Pause' : 'Play';
    status.textContent = (playing ? 'Playing • ' : 'Paused • ') + selected.title;
    [...discs.children].forEach((button, i) => {
      button.setAttribute('aria-pressed', tracks[i] === selected);
    });
  }

  async function startPlayback() {
    try {
      await audio.play();
    } catch (error) {
      if (error.name === 'AbortError') return;
      updatePlayer();
      status.textContent = 'Could not play ' + selected.title;
    }
  }

  audio.onplaying = audio.onpause = updatePlayer;
  function select(track) {
    selected = track;
    audio.src = track.url;
    startPlayback();
  }

  tracks.forEach((track, i) => {
    const button = document.createElement('button');
    button.style.setProperty('--disc', track.color);
    button.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges">
      <path fill="#101017" d="M5 0h6v1h2v1h1v1h1v2h1v6h-1v2h-1v1h-1v1h-2v1H5v-1H3v-1H2v-1H1v-2H0V5h1V3h1V2h1V1h2z"/>
      <path fill="#454555" d="M5 1h5v1H5v1H3v2H2v4H1V5h1V3h1V2h2zM14 8h1v3h-1v2h-1v1h-2v1H8v-1h3v-1h2v-2h1z"/>
      <path fill="var(--disc)" d="M6 5h4v1h1v4h-1v1H6v-1H5V6h1z"/>
      <path fill="#171722" d="M7 7h2v2H7z"/></svg>
      <span><small>DISC 0${i + 1}</small>${track.title}</span>`;
    button.setAttribute('aria-pressed', 'false');
    button.onclick = () => select(track);
    discs.append(button);
  });
  play.onclick = () => audio.paused ? startPlayback() : audio.pause();
  volume.oninput = () => { audio.volume = volume.valueAsNumber / 100; };

  // These two GLB primitives contain only the visible jukebox faces.
  const faces = [];
  model.traverse(mesh => {
    if (mesh.isMesh && /jukebox_(top|side)/i.test(mesh.material.name)) faces.push(mesh);
  });
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  function hit(event) {
    if (!document.body.classList.contains('at-music') || dialog.open) return false;
    const rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1,
      1 - (event.clientY - rect.top) / rect.height * 2);
    ray.setFromCamera(pointer, camera);
    return ray.intersectObjects(faces, false).length > 0;
  }
  function highlight(on) {
    canvas.classList.toggle('music-hover', on);
    for (const face of faces) face.material.emissive.setHex(on ? 0x754315 : 0);
  }
  function open() {
    highlight(false);
    dialog.showModal();
  }
  canvas.addEventListener('pointermove', event => {
    if (document.body.classList.contains('at-music')) highlight(hit(event));
  });
  window.addEventListener('keydown', () => highlight(false));
  canvas.addEventListener('pointerleave', () => highlight(false));
  canvas.addEventListener('click', event => { if (hit(event)) open(); });
  document.querySelector('#close-music').onclick = () => dialog.close();
}
