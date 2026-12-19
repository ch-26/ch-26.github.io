// Script for the page shown on the monitor (monitor.html)
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/500.css';

// Simple tabs: show one <section> at a time
const buttons = document.querySelectorAll('nav button');
const sections = document.querySelectorAll('main section');
const tabPath = document.querySelector('#tab-path');

for (const button of buttons) {
  button.addEventListener('click', () => {
    const tab = button.dataset.tab;
    buttons.forEach((b) => b.classList.toggle('active', b === button));
    sections.forEach((s) => (s.hidden = s.id !== tab));
    tabPath.textContent = tab;
    document.querySelector('main').scrollTop = 0;
  });
}
