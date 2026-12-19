import * as THREE from 'three';
import './jukebox.css';

import dreiton from './assets/music/2-18. Dreiton.mp3';
import pigstep from './assets/music/5 - Pigstep (Stereo Mix).mp3';
import taswell from './assets/music/Taswell.mp3';

import disc13 from './assets/images/Music_Disc_13_JE1_BE1.webp';
import pigstepDisc from './assets/images/pigstep.png';
import mellohi from './assets/images/Music_Disc_Mellohi_JE1_BE1.webp';

const tracks = [
  { title: 'Dreiton', color: '#75dcff', url: dreiton, image: disc13 },
  { title: 'Pigstep (Stereo Mix)', color: '#ffbe50', url: pigstep, image: pigstepDisc },
  { title: 'Taswell', color: '#cd95ff', url: taswell, image: mellohi },
];

export function setupJukebox(model, camera, canvas) {
  const dialog = document.querySelector('#jukebox');
  const play = document.querySelector('#play-music');
  const volume = document.querySelector('#volume');
  const status = document.querySelector('#track-status');
  const discs = document.querySelector('#discs');
  const audio = new Audio();
  const seek = document.querySelector('#seek');
  const elapsed = document.querySelector('#elapsed');
  const duration = document.querySelector('#duration');
  function clock(seconds) {
    return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
  }
  function updateTimeline() {
    const ready = Number.isFinite(audio.duration) && audio.duration > 0;
    seek.disabled = !ready;
    seek.max = ready ? audio.duration : 0;
    seek.value = audio.currentTime;
    elapsed.textContent = clock(audio.currentTime);
    duration.textContent = ready ? clock(audio.duration) : '–:––';
    seek.setAttribute('aria-valuetext', elapsed.textContent + ' of ' + duration.textContent);
  }
  audio.ondurationchange = audio.ontimeupdate = audio.onseeked = updateTimeline;
  seek.oninput = () => {
    audio.currentTime = seek.valueAsNumber;
    updateTimeline();
  };
  audio.loop = true;
  audio.volume = volume.valueAsNumber / 100;
  let selected;
  const quickPlay = document.createElement('button');
  quickPlay.id = 'quick-music';
  document.body.append(quickPlay);
  const fallback = new AbortController();

  function updatePlayer() {
    const playing = !audio.paused;
    quickPlay.textContent = playing ? 'Ⅱ' : '♫';
    quickPlay.title = (playing ? 'Pause ' : 'Play ') + selected.title;
    quickPlay.setAttribute('aria-label', quickPlay.title);
    play.disabled = false;
    play.textContent = playing ? 'Pause' : 'Play';
    status.textContent = (playing ? 'Playing • ' : 'Paused • ') + selected.title;
    [...discs.children].forEach((button, i) => {
      button.setAttribute('aria-pressed', tracks[i] === selected);
    });
  }

  async function startPlayback(autoplay = false) {
    try {
      await audio.play();
    } catch (error) {
      if (error.name === 'AbortError') return;
      updatePlayer();
      if (autoplay && error.name === 'NotAllowedError') {
        // Retry on a user gesture, never after an explicit playback choice.
        const retry = event => {
          if (event.target === quickPlay || dialog.open) return;
          if (event.type === 'keydown' && (event.repeat || event.ctrlKey || event.metaKey || event.altKey)) return;
          fallback.abort();
          startPlayback();
        };
        for (const type of ['click', 'keydown']) {
          window.addEventListener(type, retry, { signal: fallback.signal });
        }
        return;
      }
      status.textContent = 'Could not play ' + selected.title;
    }
  }

  audio.onplaying = audio.onpause = updatePlayer;
  function select(track, autoplay = false) {
    if (!autoplay) fallback.abort();
    selected = track;
    audio.src = track.url;
    // Skip the quiet intro only on page load, including blocked autoplay retries.
    audio.currentTime = autoplay ? 15 : 0;
    updateTimeline();
    updatePlayer();
    startPlayback(autoplay);
  }

  tracks.forEach((track, i) => {
    const button = document.createElement('button');
    button.style.setProperty('--disc', track.color);
    button.innerHTML = `<img src="${track.image}" alt="">
      <span><small>DISC 0${i + 1}</small>${track.title}</span>`;
    button.setAttribute('aria-pressed', 'false');
    button.onclick = () => select(track);
    discs.append(button);
  });
  quickPlay.onclick = play.onclick = () => {
    fallback.abort();
    if (audio.paused) startPlayback();
    else audio.pause();
  };
  select(tracks[0], true);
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
