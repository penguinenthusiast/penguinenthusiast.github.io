// Published research links are relative to this portfolio, with the case studies in sibling repositories.
import { PROJECTS } from './projects.js';

export const profile = {
  name: 'Micaela Montinola',
  email: 'micaela.montinola1@gmail.com',
  linkedin: 'https://www.linkedin.com/in/micaela-montinola-3741001bb/',
  github: 'https://github.com/penguinenthusiast',
};

export const paths = {
  arrow: '<path d="M3 12h17m-6-6 6 6-6 6"/>',
  diagonal: '<path d="M5 19 18 6M6 6h12v12"/>',
  down: '<path d="M12 2v19M5 14l7 7 7-7"/>',
  back: '<path d="M21 12H4m7-7-7 7 7 7"/>',
  book: '<path d="M12 6Q7 2 2 5v14q5-3 10 0 5-3 10 0V5q-5-3-10 1v13"/>',
  close: '<path d="M5 5l14 14M5 19 19 5"/>',
  moon: '<path d="M20.8 14.3A9.2 9.2 0 0 1 9.7 3.2 9.2 9.2 0 1 0 20.8 14.3Z"/><path d="M17 2v7m-3.5-3.5h7"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  coin: '<circle cx="12" cy="12" r="10" fill="#e7a74c" stroke="#ffe3a3"/><circle cx="12" cy="12" r="7.5" stroke="#b46827"/><path d="M8.7 8.7h6.6v6.6H8.7z" fill="#281c2a" stroke="#ffdf91"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  menu: '<path d="M2 7h20M2 12h13M2 17h20"/>',
};
export const icon = (id) => `<svg aria-hidden="true" class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${paths[id]}</svg>`;
export const pad = n => String(n).padStart(2, '0');

const keys = ['tanuki','lantern','kappa','yuzu','bucket','fox','wisp','makura'];
const notes = [
  'I write down the test before I build the tool.',
  'In Variant, every claim leads back to a study.',
  'For Ligand, I checked 82 compounds by hand.',
  'I keep negative results in the project record.',
  'Cohort Atlas followed one question across 1,793 patients.',
  'In Folio, you can check every passage yourself.',
  'A simpler tool can win. I publish that, too.',
  'In Bedline, I plan for the busy night, not the average one.',
];
export const noteFor = id => notes[keys.indexOf(id)];
export const linksFor = p => `<a href="${p.href}">Read case study ${icon('diagonal')}</a>${
  p.resource ? `
  <a href="${p.resource}">${p.resourceLabel} ${icon('diagonal')}</a>` : ''}${
  p.repo ? `
  <a href="${p.repo}">Code on GitHub ${icon('diagonal')}</a>` : ''}`;

export function installJournal(site, spirits, found) {
  const dlg = document.createElement('dialog');
  dlg.className = 'journal';
  dlg.setAttribute('aria-labelledby','journal-title');
  document.body.append(dlg);
  const close = () => dlg.close();
  dlg.addEventListener('close', () => document.documentElement.classList.remove('reading'));
  dlg.addEventListener('click', e => {
    if (e.target === dlg || e.target.closest('a, .close')) close();
  });
  const index = () => `<div class="journal-head"><div class="sup">Portfolio Lab · Field notes</div>
    <h2 id="journal-title">Project index</h2>
    <p>Choose a lantern to visit its room, or go straight to the research.</p></div>
    <div class="entries">${PROJECTS.map((p,i)=>`<div class="entry" style="--c:${p.color}">
      <a class="enter" href="#/work/${p.key}" data-key="${p.key}">
        <span class="index-no">${pad(i+1)}</span><span><strong>${p.title}</strong><small>${p.line}</small></span>${icon('arrow')}
      </a>
      <a class="direct" href="${p.href}" aria-label="${p.title} case study">Case study ${icon('diagonal')}</a>
    </div>`).join('')}</div>
    <nav class="journal-foot"><a href="#about">About Micaela</a><a href="#contact">Contact</a><a href="../../docs/index.html">Original research portfolio ${icon('diagonal')}</a></nav>`;
  const book = () => `<div class="journal-head"><div class="sup">Bath tokens · ${found.size} of ${spirits.length}</div>
    <h2 id="journal-title">${found.size===spirits.length?'All eight spirits':'Meet the spirits'}</h2>
    <p>${found.size===spirits.length?'Your collection is complete. Revisit a spirit to read its note.':'Tap a spirit in the painting to collect its token. Each one carries a note about my work.'}</p></div>
    <ul class="collection">${spirits.map(s => `<li class="${found.has(s.id)?'collected':''}">
      <img src="../art/${s.id}.png" alt=""><div><strong>${s.name}</strong><small>${found.has(s.id)?noteFor(s.id):'Still exploring the lake'}</small></div>
      ${found.has(s.id)?icon('coin'):''}</li>`).join('')}</ul>`;
  site.addEventListener('click', e => {
    const btn = e.target.closest('[data-journal]');
    if(!btn) return;
    const tokens = btn.dataset.journal==='tokens';
    dlg.innerHTML = `<div class="sheet"><button class="close" aria-label="Close" autofocus>${icon('close')}</button>${tokens?book():index()}</div>`;
    document.documentElement.classList.add('reading');
    dlg.showModal();
    dlg.scrollTop=0;
  });
  return dlg;
}
