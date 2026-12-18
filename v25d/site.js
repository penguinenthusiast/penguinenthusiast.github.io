// The 2.5D site: the main map (hero, lantern bridge, about, contact) and one place per project.
// It turns scroll into a smooth "stop" number for the scene, fades the panels, runs the bath-token
// game, and routes: #/work/<key> shows that project's place; any other address shows the main map.
// The scene module only draws.
import ink from './ink.js';
import { SPIRITS } from '../shared/site.js';
import { PROJECTS, PLACES, placeOf } from './projects.js';
import { PLACE_SCENES, slotSide } from './places.js';

import { profile, icon, pad, linksFor, installJournal, noteFor } from './journal.js';

// "Things I'm curious about": each is painted on a small ema (wooden wish tablet) under About me.
// [name, one line, a brush-drawn icon in a 32×32 box]
const INTERESTS = [   // [name, line, painted tablet in ../art/ema-<id>.png]
  ['Biotech', 'How new medicines get found, and the tools that help.', 'biotech'],
  ['Healthcare', 'Making medical evidence easier to trust and to read.', 'healthcare'],
  ['Media &amp; markets', 'What helps a game, a show or a song find its audience.', 'media'],
  ['Data storytelling', 'Charts and explainers that make a result click.', 'data'],
  ['Science communication', 'Research in plain words, no jargon required.', 'scicomm'],
];

// "Background" under About me, kept like the bathhouse's guest ledger: degrees, then tools grouped by what they're for.
const STUDIES = [   // [degree, school, field]
  ['M.S.', 'Boston University', 'Applied Data Analytics · AI &amp; Machine Learning'],
  ['B.S.', 'Cal Poly Pomona', 'Biotechnology'],
];
const TOOLKIT = [   // [what for, tools]
  ['Code &amp; data', ['Python', 'SQL', 'pandas', 'NumPy']],
  ['ML &amp; statistics', ['scikit-learn', 'LLM evaluation', 'Survival analysis']],
  ['Science &amp; search', ['RDKit', 'BM25', 'MedCPT']],
  ['Build &amp; show', ['FastAPI', 'React', 'Tableau', 'Git']],
];
// The résumé PDF, once it's exported (a path from this page, e.g. '../docs/resume.pdf'). While it's null the
// "Read my résumé" links under Background and Send a lantern stay hidden, so nothing points at a missing file.
const RESUME = '../Micaela-Montinola-Resume.pdf';   // the Biotech & Healthcare AI version, phone number removed

const TEMPLATE = () => `
<header class="bar">
  <a class="name" href="#top" aria-label="Micaela Montinola, home"><img src="crest.svg" alt=""><span>Portfolio Lab</span></a>
  <nav aria-label="Sections" class="map-nav"><a href="#work">Work</a><a href="#about">About</a><a href="#contact">Contact</a></nav>
  <a class="back" href="#work" aria-label="Back to the bridge" hidden>${icon('back')}<span>Bridge</span></a>
  <button class="index-trigger" data-journal="index" aria-haspopup="dialog">${icon('book')} <span>Project index</span></button>
  <button class="tokens" data-journal="tokens" aria-haspopup="dialog" aria-label="View bath tokens">${icon('coin')}<span aria-live="polite"><span id="tokenCount">0</span> / ${SPIRITS.length}</span></button>
  <button id="quiet" type="button" aria-pressed="false" aria-label="Quiet mode"></button>
</header>
<main id="map">
  <section class="hero" id="top" data-stop>
    <div class="eyebrow"><i></i>Data · AI · Research</div>
    <h1>Micaela<br>Montinola<span class="stamp" aria-hidden="true"><img src="crest.svg" alt=""></span></h1>
    <p>I love turning data into tools that answer good questions, and making sure the AI actually helps! So far that’s mostly been cancer research and medicine. Next up: wherever the next great question leads.</p>
    <div class="ctas"><a class="btn primary" href="#work">See the work ${icon('arrow')}</a><a class="btn ghost" href="#contact">Get in touch ${icon('diagonal')}</a></div>
    <div class="hint"><a href="#work">${icon('down')} Scroll to cross the lake</a><span>Tap a spirit to collect its token; follow a floating light to step inside.</span></div>
  </section>
  <section class="bridge" id="work" data-stop>
    <article class="panel">
      <h2>The lantern bridge</h2>
      <p>${PROJECTS.length} tools I built for health research, from cancer genes to drug discovery to hospital beds. Each one helps someone answer a question faster, and each was tested honestly, including whether the AI in it actually helped. Walk the bridge: every lantern leads to its own corner of the lake. The bathhouse has doors of its own, too.</p>
      <nav class="all-projects" aria-label="All projects">${PROJECTS.map((p) => `<a href="#/work/${p.key}" data-key="${p.key}" style="--c: ${p.color}">${p.title}</a>`).join('')}</nav>
    </article>
  </section>
  ${PROJECTS.map((p, i) => `
  <section class="lantern-stop ${slotSide(i) === 'L' ? 'right' : 'left'}" id="lantern-${p.key}" data-stop>
    <a class="panel lantern-card" href="#/work/${p.key}" data-key="${p.key}" style="--c: ${p.color}">
      <span class="n">Lantern ${pad(i + 1)} · ${p.field}</span>
      <b>${p.title}</b>
      <span class="line">${p.line}</span>
      <span class="where"><span class="dot"></span>${PLACES[placeOf(p)].name}</span>
      <span class="go">Enter <span aria-hidden="true">›</span></span>
    </a>
  </section>`).join('')}
  <section class="about" id="about" data-stop>
    <article class="panel">
      <div class="kicker">About me</div>
      <h2>How I work</h2>
      <p>Hi, I’m Micaela! I build tools that turn data into answers people can check. Biotech and healthcare are where I’ve spent the most time, but I follow interesting questions wherever they lead, including games, media and markets.</p>
      <p>I set the test before building the model, keep unseen cases for evaluation, and publish the mistakes alongside the results. Sometimes the simplest tool wins.</p>
      <div class="ledger">
        <h3 class="ledger-title">Background</h3>
        <dl class="ledger-rows studies">${STUDIES.map(([deg, school, what]) => `
          <div><dt>${deg}</dt><dd><b>${school}</b><span>${what}</span></dd></div>`).join('')}
        </dl>
        <h3 class="ledger-title">Toolkit</h3>
        <dl class="ledger-rows toolkit">${TOOLKIT.map(([group, tools]) => `
          <div><dt>${group}</dt><dd>${tools.join(' · ')}</dd></div>`).join('')}
        </dl>${RESUME ? `
        <div class="links"><a href="${RESUME}" target="_blank" rel="noopener">Read my résumé ${icon('diagonal')}</a></div>` : ''}
      </div>
      <h3 class="interests-title">Things I’m curious about</h3>
      <ul class="interests">${INTERESTS.map(([name, line, art], i) => `
        <li style="--i: ${i}"><img class="ema" src="../art/ema-${art}.png" alt="" width="124" height="119" loading="lazy" decoding="async"><b>${name}</b><span class="why">${line}</span></li>`).join('')}
      </ul>
      <div class="links"><a href="../../docs/index.html">Read the original research portfolio ${icon('diagonal')}</a></div>
    </article>
  </section>
  <section class="contact" id="contact" data-stop>
    <article class="panel">
      <figure class="receptionist" aria-hidden="true"><svg width="0" height="0" aria-hidden="true" focusable="false"><filter id="cloud-flow" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.018 0.03" numOctaves="2" seed="7" result="n"><animate attributeName="baseFrequency" dur="11s" values="0.018 0.03;0.022 0.026;0.016 0.033;0.018 0.03" keyTimes="0;.35;.7;1" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1;.45 0 .55 1" repeatCount="indefinite"/></feTurbulence><feOffset in="n" dx="0" dy="0" result="m"><animate attributeName="dx" dur="7s" values="-9;9;-9" calcMode="spline" keyTimes="0;.5;1" keySplines=".45 0 .55 1;.45 0 .55 1" repeatCount="indefinite"/></feOffset><feDisplacementMap in="SourceGraphic" in2="m" scale="11" xChannelSelector="R" yChannelSelector="G"/></filter></svg><span class="ride"><span class="body"><img class="cloud" src="../art/penguin.png" alt="" width="270" height="270" loading="lazy" decoding="async"><img class="pose rest" src="../art/penguin.png" alt="" width="270" height="270" loading="lazy" decoding="async"><img class="pose wave" src="../art/penguin-wave.png" alt="" width="270" height="270" loading="lazy" decoding="async"><img class="eyes" src="../art/penguin-blink.png" alt="" loading="lazy" decoding="async"></span></span><img class="wisp" src="../art/penguin-wisp.png" alt="" loading="lazy" decoding="async"><i></i><i></i><i></i><i></i><i></i></figure>
      <div class="kicker">Contact · Micaela Montinola</div>
      <h2>Send a lantern</h2>
      <p>Curious about a project, have an idea to bounce around, or just want to talk data, games or biotech? Come say hi! I’m also open to new roles and collaborations, so if you’re building something interesting, I’d love to hear about it.</p>
      <a class="mail" href="mailto:${profile.email}">${profile.email} ${icon('diagonal')}</a>
      <div class="links"><a href="${profile.github}">GitHub ${icon('diagonal')}</a><a href="${profile.linkedin}">LinkedIn ${icon('diagonal')}</a>${RESUME ? `<a href="${RESUME}" target="_blank" rel="noopener">Résumé ${icon('diagonal')}</a>` : ''}<a href="#top">Back to the lake ↑</a></div>
    </article>
  </section>
</main>
<main id="place" class="place" hidden></main>
<footer class="foot">Micaela Montinola · Original bathhouse artwork made with Nano Banana 3</footer>`;

const PLACE = (p, i) => {
  const next = PROJECTS[(i + 1) % PROJECTS.length];
  const side = PLACE_SCENES[placeOf(p)]?.panel === 'left' ? 'left' : 'right';
  const story = PLACE_SCENES[placeOf(p)]?.story ?? {};
  const say = s => s?.say ? `<p class="analogy">${s.say}</p>` : '';
  return `
  <section class="pstep arrive ${side}" data-stop>
    <article class="panel">
      <div class="kicker">Lantern ${pad(i + 1)} · ${p.field}</div>
      <h2 id="place-title" tabindex="-1">${p.title}</h2>
      <p class="lede">${p.line}</p>
      ${say(story.arrive)}
      <h3>What it does</h3>
      <p>${p.what}</p>
      <h3>Why it helps</h3>
      <p>${p.helps}</p>
      <p class="where"><span class="dot" style="--c: ${p.color}"></span>${PLACES[placeOf(p)].name}</p>
    </article>
  </section>
  <section class="pstep ${side}" data-stop>
    <article class="panel"><div class="kicker">What testing showed</div>${say(story.verdict)}<p class="verdict">${p.verdict}</p><p class="more">${p.verdictMore}</p></article>
  </section>
  <section class="pstep numbers ${side}" data-stop aria-label="Key numbers">
    ${p.metrics.map(([b, s, why], k) => `<article class="panel metric"><div class="kicker">Number ${k + 1} of ${p.metrics.length}</div>${say(story.numbers?.[k])}<b>${b}</b><span class="what">${s}</span><p class="why">${why}</p></article>`).join('')}
  </section>
  <section class="pstep leave ${side}" data-stop>
    <article class="panel">
      <div class="kicker">${p.title} · Sources</div>
      <h2>See the evidence</h2>
      <div class="links">${linksFor(p)}</div>
      <div class="ways">
        <a class="btn primary" href="#/work/${next.key}">Next · ${next.title} ${icon('arrow')}</a>
        <a class="btn ghost to-bridge" href="#work">Back to the bridge</a>
      </div>
    </article>
  </section>`;
};
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const routeOf = (hash) => {
  const m = /^#\/work\/([\w-]+)$/.exec(hash || '');
  return m && PROJECTS.some((p) => p.key === m[1]) ? m[1] : 'map';
};

export async function startSite(createScene) {
  history.scrollRestoration = 'manual';
  const site = document.getElementById('site');
  site.innerHTML = TEMPLATE();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const map = document.getElementById('map'), place = document.getElementById('place');
  const backChip = site.querySelector('.bar .back'), mapNav = site.querySelector('.map-nav');
  const mist = document.createElement('div'); mist.className = 'mist'; document.body.append(mist);
  const look = ink;
  document.body.classList.add('ink');

  const state = { stop: 0, stopTarget: 0, px: 0, py: 0, pxT: 0, pyT: 0, time: 0, quiet: reduce, found: new Set(), view: 'map', steam: 0 };
  try {
    const ids = JSON.parse(localStorage.getItem('bathhouse.tokens') || '[]');
    if (Array.isArray(ids)) for (const s of SPIRITS) if (ids.includes(s.id)) state.found.add(s.id);
  } catch { /* Private browsing still supports this visit. */ }
  const count = document.getElementById('tokenCount');
  count.textContent = state.found.size;
  const journal = installJournal(site, SPIRITS, state.found);
  const api = {
    get stop() { return state.stop; },
    get view() { return state.view; },
    get pointer() { return { x: state.px, y: state.py }; },
    get time() { return state.time; },
    get quiet() { return state.quiet; },
    get steam() { return state.steam; },
    found: state.found,
    projects: PROJECTS,
    pick: (id) => pick(id),
    open: (key) => open(key),
    act: (spot) => act(spot),
  };

  // Quiet mode: freezes ambient motion and inertia. On by default with reduced motion.
  const quietBtn = document.getElementById('quiet');
  const syncQuiet = () => {
    quietBtn.setAttribute('aria-pressed', String(state.quiet));
    quietBtn.title = state.quiet ? 'Wake the spirits' : 'Quiet mode';
    quietBtn.innerHTML = icon(state.quiet ? 'sun' : 'moon') + '<span>' + quietBtn.title + '</span>';
    document.documentElement.classList.toggle('quiet', state.quiet);
  };
  quietBtn.addEventListener('click', () => { state.quiet = !state.quiet; syncQuiet(); });
  syncQuiet();

  // Keyboard route into the game: one focusable button per spirit, shown only on focus.
  const keys = document.createElement('div');
  keys.className = 'spirit-keys';
  keys.innerHTML = SPIRITS.map((s) => `<button type="button" data-id="${s.id}">Greet the ${s.name.toLowerCase()}</button>`).join('');
  keys.addEventListener('click', (e) => { const id = e.target.dataset?.id; if (id) pick(id); });
  document.body.append(keys);

  const bubble = document.createElement('div');
  bubble.className = 'bubble'; bubble.setAttribute('role', 'status'); bubble.style.opacity = '0';
  document.body.append(bubble);
  let bubbleFor = null, bubbleUntil = 0;

  let scene;
  function pick(id) {
    const s = SPIRITS.find((x) => x.id === id); if (!s) return;
    const first = !state.found.has(id);
    state.found.add(id);
    count.textContent = state.found.size;
    try { localStorage.setItem('bathhouse.tokens', JSON.stringify([...state.found])); } catch { /* Session only. */ }
    const n = state.found.size;
    bubble.innerHTML = `${s.line}<small>${first ? `Token ${n} of ${SPIRITS.length} · ${noteFor(id)}` : `${noteFor(id)}`}</small>`;
    bubbleFor = id; bubbleUntil = performance.now() + 4500;
    scene?.react(id);
  }

  addEventListener('pointermove', (e) => { state.pxT = e.clientX / innerWidth * 2 - 1; state.pyT = e.clientY / innerHeight * 2 - 1; }, { passive: true });

  // Scroll -> continuous stop number, measured from the real positions of the visible view's sections.
  let stops = [], panels = [], centers = [];
  const measure = () => { centers = stops.map((el) => el.offsetTop + el.offsetHeight / 2); };
  const collect = () => {
    const root = state.view === 'map' ? map : place;
    stops = [...root.querySelectorAll('[data-stop]')];
    panels = [...root.querySelectorAll('.panel, .hero > *')];
    measure();
  };
  addEventListener('resize', measure);
  new ResizeObserver(measure).observe(document.body);
  const stopFromScroll = () => {
    const c = scrollY + innerHeight / 2;
    if (!centers.length || c <= centers[0]) return 0;
    for (let i = 0; i < centers.length - 1; i++) if (c < centers[i + 1]) return i + (c - centers[i]) / (centers[i + 1] - centers[i]);
    return centers.length - 1;
  };
  const jumpTo = (top) => { scrollTo({ top, behavior: 'instant' }); state.stop = state.stopTarget = stopFromScroll(); };

  // --- Routes ------------------------------------------------------------------------------------
  // The map remembers where you were, so Back lands you on the lantern you left from.
  let mapScroll = null, leftFrom = null, busy = Promise.resolve();
  const lanternLink = (key) => map.querySelector(`.lantern-card[data-key="${key}"]`);
  // Steam rises over the screen, the view changes behind it, and it clears. With reduced motion or
  // Quiet mode it is a plain quick fade instead.
  const fade = (on) => new Promise((res) => {
    if (state.quiet) { state.steam = 0; mist.style.transition = 'opacity .2s'; mist.classList.toggle('on', on); return setTimeout(res, 200); }
    mist.classList.remove('on');
    const from = state.steam, to = on ? 1 : 0, dur = on ? 520 : 780, t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur), e = on ? k * k * (3 - 2 * k) : 1 - (1 - k) * (1 - k);
      state.steam = from + (to - from) * e;
      if (k < 1) requestAnimationFrame(step); else res();
    };
    requestAnimationFrame(step);
  });

  // what ink.js can see and use
  const lookCtx = {
    api, reduce, site, map, place, PROJECTS, PLACES, PLACE_SCENES,
    get view() { return state.view; },
    get project() { return PROJECTS.find((p) => p.key === state.view) ?? null; },
    get projectIndex() { return PROJECTS.findIndex((p) => p.key === state.view); },
    get placeId() { const p = PROJECTS.find((x) => x.key === state.view); return p ? placeOf(p) : 'lake'; },
    get placeScene() { const p = PROJECTS.find((x) => x.key === state.view); return p ? PLACE_SCENES[placeOf(p)] : null; },
    get stop() { return state.stop; },
    get stopCount() { return stops.length; },
    get time() { return state.time; },
    get quiet() { return state.quiet; },
    get steam() { return state.steam; },
    get pointer() { return { x: state.px, y: state.py }; },
    get root() { return state.view === 'map' ? map : place; },
    get sections() { return stops; },
    projectUV: (u, v) => scene?.projectUV?.(u, v) ?? null,
    projectLantern: (key) => scene?.projectLantern?.(key) ?? null,
    projectSpirit: (id) => scene?.project?.(id) ?? null,
    refresh: () => collect(),
  };

  async function show(route, { animate = true, initial = false } = {}) {
    const from = state.view;
    if (route === from && route === 'map') return scrollToAnchor();
    if (animate) await fade(true);
    // remember the spot on the map only if the visitor was really there (not when a link opened a place directly)
    if (from === 'map' && route !== 'map' && !initial) { mapScroll = scrollY; leftFrom = route; }
    if (route === 'map') {
      place.hidden = true; place.innerHTML = ''; map.hidden = false;
      backChip.hidden = true; mapNav.hidden = false;
      state.view = 'map'; collect();
      const target = location.hash && location.hash !== '#work' ? document.getElementById(location.hash.slice(1)) : null;
      const link = from !== 'map' ? lanternLink(from) : null;
      // coming back from a place lands on its lantern; otherwise go to the anchor the address names
      if (target) jumpTo(target.offsetTop);
      else if (link) { const sec = link.closest('section'); jumpTo(from === leftFrom && mapScroll != null ? mapScroll : sec.offsetTop + sec.offsetHeight / 2 - innerHeight / 2); }
      else jumpTo(document.getElementById('work').offsetTop);
      if (!target) link?.focus({ preventScroll: true });
      document.title = `${profile.name} · Data, AI & research`;
    } else {
      const i = PROJECTS.findIndex((p) => p.key === route), p = PROJECTS[i];
      place.innerHTML = PLACE(p, i); place.hidden = false; map.hidden = true;
      place.style.setProperty('--c', p.color);
      backChip.hidden = false; mapNav.hidden = true;
      state.view = route; collect(); jumpTo(0);
      place.querySelector('#place-title').focus({ preventScroll: true });
      document.title = `${p.title} · ${profile.name}`;
    }
    bubbleFor = null; bubble.style.opacity = '0';
    document.body.classList.toggle('in-place', state.view !== 'map');
    try { look?.view?.(lookCtx); collect(); } catch (e) { console.error('look view failed', e); }
    try { await scene?.setView?.(state.view); } catch (e) { console.error('place failed to load', e); }
    if (animate) { await fade(false); invalidate(); }
  }
  function scrollToAnchor() {
    const el = location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;
    if (el) el.scrollIntoView({ behavior: state.quiet ? 'instant' : 'smooth' });
  }
  const go = (route, opts) => (busy = busy.then(() => show(route, opts)));
  addEventListener('hashchange', () => go(routeOf(location.hash)));

  // Bridge controls always lead to the matching lantern. Browser Back restores the entry point.
  const toBridge = () => {
    if (state.view === 'map') return;
    history.pushState(null, '', '#work');
    mapScroll = null;
    go('map');
  };
  // The scene's lanterns and clickable scenery come through here too.
  function open(key) { if (state.view === 'map') scene?.launch?.(key); location.hash = `#/work/${key}`; }
  function act(spot) {
    if (spot.to === 'map') return toBridge();
    const step = /^step:(\d+)$/.exec(spot.to || '');
    // centre the step's first panel, not the whole step: the numbers step is three panels tall, and its middle is number 2
    if (step) {
      const section = stops[+step[1]];
      const el = section?.querySelectorAll('.panel')[spot.metric ?? 0] ?? section;
      if (+step[1] === 0) scrollTo({ top: 0, behavior: state.quiet ? 'instant' : 'smooth' });
      else el?.scrollIntoView({ behavior: state.quiet ? 'instant' : 'smooth', block: 'center' });
      return;
    }
    open(spot.to);
  }
  journal.addEventListener('click', e => {
    const a = e.target.closest('a');
    if (!a) return;
    if (a.hash && a.hash === location.hash) scrollTo({top: state.view === 'map' ? document.querySelector(a.hash)?.offsetTop ?? 0 : 0, behavior: state.quiet ? 'instant' : 'smooth'});
  });
  site.addEventListener('click', (e) => {
    const a = e.target.closest('a'); if (!a) return;
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.matches('.to-bridge, .bar .back')) { e.preventDefault(); toBridge(); return; }
    const href = a.getAttribute('href') || '';
    if (href.startsWith('#/work/') && state.view === 'map') scene?.launch?.(href.slice(7));
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !journal.open && state.view !== 'map') toBridge(); });

  state.view = 'map'; collect();
  try { scene = await createScene(document.getElementById('scene'), api); }
  catch (err) {
    console.warn('Opening the illustrated reading view', err);
    document.body.classList.add('still');
    state.quiet = true; syncQuiet();
    quietBtn.hidden = true; site.querySelector('.tokens').hidden = true;
    keys.hidden = true;
    scene = { render() {}, project() { return null; } };
  }
  try { look?.init?.(lookCtx); } catch (e) { console.error('look init failed', e); }
  await show(routeOf(location.hash), { animate: false, initial: true });
  if (state.view === 'map' && location.hash.length > 1) scrollToAnchor();
  if (state.view === 'map' && location.hash.length <= 1) jumpTo(0);
  // ?stop=N (for screenshots): start centred on section N of this view; a section of several panels
  // centres its first one
  const startStop = new URLSearchParams(location.search).get('stop');
  if (startStop !== null && stops[+startStop]) { const el = stops[+startStop], t = el.querySelector('.panel') ?? el; const r = t.getBoundingClientRect(); jumpTo(scrollY + r.top + r.height / 2 - innerHeight / 2); }
  document.getElementById('veil')?.classList.add('gone');

  // Let the fixed painting rest in quiet mode. Refresh for scrolling, input and delayed assets.
  let last = performance.now(), redrawUntil = last + 1500;
  const invalidate = () => { redrawUntil = performance.now() + 750; };
  for (const evt of ['scroll','resize','pointermove','click','keydown','hashchange','visibilitychange'])
    addEventListener(evt, invalidate, { passive: true });
  document.fonts?.addEventListener('loadingdone', invalidate);
  journal.addEventListener('close', invalidate);
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (journal.open || document.hidden) { requestAnimationFrame(frame); return; }
    if (state.quiet && now > redrawUntil && !bubbleFor && !mist.classList.contains('on') && state.steam === 0) {
      requestAnimationFrame(frame);
      return;
    }
    if (!state.quiet) state.time += dt;
    state.stopTarget = stopFromScroll();
    const k = state.quiet ? 1 : 1 - Math.exp(-dt * 3.2); // inertia
    state.stop += (state.stopTarget - state.stop) * k;
    if (state.view === 'map') document.body.style.setProperty('--entry-shade', clamp(1 - state.stop * 1.8, 0, 1).toFixed(3));
    const kp = state.quiet ? 0 : 1 - Math.exp(-dt * 2.5);
    state.px += (state.pxT - state.px) * kp; state.py += (state.pyT - state.py) * kp;

    for (const el of panels) {
      const r = el.getBoundingClientRect();
      // distance from the screen's middle to the panel; a tall panel stays clear while any of its body is mid-screen
      const inset = Math.min(r.height, innerHeight * 0.3) / 2;
      const d = (clamp(innerHeight / 2, r.top + inset, r.bottom - inset) - innerHeight / 2) / innerHeight;
      const o = el.closest('.hero') ? clamp(1 - scrollY / (innerHeight * 0.55), 0, 1) : clamp(1.35 - Math.abs(d) * 2.1, 0, 1);
      if (look?.panel && look.panel(el, { d, o, rect: r }, lookCtx)) continue;   // the look moves and fades this one itself
      el.style.opacity = o.toFixed(3);
      el.style.transform = state.quiet ? 'none' : `translateY(${(d * -36).toFixed(1)}px)`;
      el.style.visibility = o < 0.01 ? 'hidden' : 'visible';
    }

    // the steam covers the words too, not just the scenery
    const clear = (1 - clamp(state.steam * 1.6, 0, 1)).toFixed(3);
    if (map.style.opacity !== clear) map.style.opacity = place.style.opacity = clear;
    scene.render(dt);
    if (look?.frame) { try { look.frame(lookCtx, dt); } catch (e) { console.error('look frame failed', e); look.frame = null; } }

    if (bubbleFor) {
      const p = scene.project(bubbleFor);
      const show = now < bubbleUntil;
      bubble.style.opacity = show ? '1' : '0';
      const onScreen = p?.visible && p.x > 0 && p.x < innerWidth && p.y > 0 && p.y < innerHeight;
      bubble.style.left = clamp(onScreen ? p.x : innerWidth / 2, 130, innerWidth - 130) + 'px';
      bubble.style.top = clamp(onScreen ? p.y : innerHeight - 80, bubble.offsetHeight + 90, innerHeight - 8) + 'px';
      if (now > bubbleUntil + 400) bubbleFor = null;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  const initialPanel = new URLSearchParams(location.search).get('open');
  if (initialPanel === 'index' || (initialPanel === 'tokens' && !keys.hidden)) {
    const clean = new URL(location.href);
    clean.searchParams.delete('open');
    history.replaceState(null, '', clean);
    requestAnimationFrame(() => site.querySelector('[data-journal="' + initialPanel + '"]').click());
  }
}
