// Shared hero + portfolio page used by both prototypes.
// It renders the content, turns scroll position into a smooth "stop" number for the scene,
// fades the panels in and out, and runs the bath-token game. The scene module only draws.

export const SPIRITS = [
  { id: 'tanuki',  name: 'Tanuki attendant', line: 'Welcome! The bath is warm tonight.' },
  { id: 'lantern', name: 'Lantern spirit',   line: 'Follow my light to the work.' },
  { id: 'kappa',   name: 'Kappa',            line: 'Splash! The lake is lovely.' },
  { id: 'yuzu',    name: 'Yuzu trio',        line: 'Bob, bob, bob!' },
  { id: 'bucket',  name: 'Bath bucket',      line: 'Five more minutes... zzz.' },
  { id: 'fox',     name: 'White fox',        line: 'Send a lantern from the shore.' },
  { id: 'wisp',    name: 'Flame spirit',     line: 'You found my little light!' },
  { id: 'makura',  name: 'Pillow spirit',    line: 'I turned it over while you slept.' },
];

const R = '../../'; // project root, relative to prototypes/<version>/

const PROJECTS = [
  { key: 'variant', side: 'right', kicker: '01 · Precision oncology', title: 'Variant',
    q: 'Does this published evidence apply to this tumour? A cited brief for non-small cell lung cancer from a frozen CIViC snapshot. Rules judge applicability; the model reads messy input and writes prose.',
    verdict: 'The model earned its place: 94% of held-out cases correct, against 60% for rules alone.',
    metrics: [['0/366', 'non-applying records ever shown as evidence'], ['2351/2353', 'citations matching the frozen snapshot'], ['$0.0017', 'per run, at a median of 7 seconds']],
    href: R + 'variant/docs/case-study.html' },
  { key: 'ligand', side: 'left', kicker: '02 · Medicinal chemistry', title: 'Ligand',
    q: 'Which compounds deserve the next screening slot against wild-type EGFR? It estimates potency only for chemistry it has measured, and otherwise returns the analogues it has and no number.',
    verdict: 'The model lost, and it was reported: a fixed workflow beat the agent.',
    metrics: [['82', 'analogues across four chemotypes, each audited'], ['0.70', 'similarity threshold, frozen before scoring'], ['2,420', 'cross-chemotype pairs; none clear it']],
    href: R + 'ligand/docs/case-study.html' },
  { key: 'cohort', side: 'right', kicker: '03 · Clinical biostatistics', title: 'Cohort Atlas',
    q: 'Does gene expression add prognostic information beyond a clinical index already in use? One cohort, one endpoint, one horizon, all fixed in a pre-registration before any model was fitted.',
    verdict: 'Expression adds 0.013 concordance, and the interval contains zero.',
    metrics: [['1,793', 'patients in the METABRIC model cohort'], ['19,850', 'genes, which together add nothing either'], ['0.119', 'what a control found it "predicting": death from other causes']],
    href: R + 'cohort_atlas/docs/case-study.html' },
  { key: 'folio', side: 'left', kicker: '04 · Clinical genomics', title: 'Folio',
    q: 'A reader that searches PubMed and writes a short cited answer, then declines any variant-specific claim the passages it found do not support.',
    verdict: 'It refuses one case in four, rather than write a confident paragraph nothing supports.',
    metrics: [['14,097', 'PubMed abstracts searched'], ['93.2%', 'of relevant documents name the gene'], ['19.0%', 'name the variant itself']],
    href: R + 'folio/docs/case-study.html' },
];

const TEMPLATE = (version) => `
<header class="bar">
  <a class="name" href="#top">[YOUR NAME]</a>
  <nav aria-label="Sections"><a href="#work">Work</a><a href="#about">About</a><a href="#contact">Contact</a></nav>
  <span class="chip tokens" aria-live="polite"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="#f6bf4e"/><circle cx="10" cy="10" r="4" fill="#12102b"/></svg><span id="tokenCount">0</span>/7<span class="lbl">&nbsp;bath tokens</span></span>
  <button class="chip" id="quiet" type="button" aria-pressed="false">Quiet mode</button>
</header>
<main>
  <section class="hero" id="top" data-stop>
    <div class="eyebrow">Biotech and AI · ${version} prototype</div>
    <h1>[YOUR NAME]</h1>
    <p>I build research tools for cancer genomics and drug discovery, and measure whether the AI in them earns its place.</p>
    <div class="ctas"><a class="btn primary" href="#work">See the work</a><a class="btn ghost" href="#contact">Get in touch</a></div>
    <div class="hint">Scroll to cross the lake. Tap a spirit to collect its token.</div>
  </section>
  <section class="work-intro" id="work" data-stop>
    <h2>Selected work</h2>
    <p>Four projects, each asking whether a language model earns its place in a real research workflow, and answering with a measurement rather than a demo.</p>
  </section>
  ${PROJECTS.map((p) => `
  <section class="stop ${p.side === 'right' ? 'right' : ''}" id="${p.key}" data-stop>
    <article class="panel">
      <div class="kicker">${p.kicker}</div>
      <h3>${p.title}</h3>
      <p class="q">${p.q}</p>
      <p class="verdict">${p.verdict}</p>
      <div class="metrics">${p.metrics.map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('')}</div>
      <div class="links"><a href="${p.href}">Read the case study</a><a href="#" aria-disabled="true">[REPOSITORY LINK]</a></div>
    </article>
  </section>`).join('')}
  <section class="about" id="about" data-stop>
    <article class="panel">
      <h2>About</h2>
      <p>[A FEW SENTENCES ABOUT YOU: background, what you are looking for.]</p>
      <ul>
        <li><b>Toolkit:</b> Python · RDKit · FastAPI · React · survival analysis</li>
        <li><b>Method:</b> every plan approved before code, every result held out, pre-registered, or both</li>
        <li><b>[YOUR SKILLS]</b></li>
      </ul>
    </article>
  </section>
  <section class="contact" id="contact" data-stop>
    <article class="panel">
      <h2>Send a lantern</h2>
      <p>[ONE LINE ON WHAT YOU ARE OPEN TO]</p>
      <div class="links"><a href="#">[YOUR EMAIL]</a><a href="#">[YOUR GITHUB]</a><a href="#">[YOUR LINKEDIN]</a><a href="#">[RÉSUMÉ PDF]</a></div>
    </article>
  </section>
</main>
<footer class="foot">Art generated with Nano Banana 3 and painted over in code. <a href="../">Compare prototypes</a></footer>`;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export async function startSite(createScene, { version }) {
  const site = document.getElementById('site');
  site.innerHTML = TEMPLATE(version);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const state = { stop: 0, stopTarget: 0, px: 0, py: 0, pxT: 0, pyT: 0, time: 0, quiet: reduce, found: new Set() };
  const api = {
    get stop() { return state.stop; },
    get pointer() { return { x: state.px, y: state.py }; },
    get time() { return state.time; },
    get quiet() { return state.quiet; },
    found: state.found,
    pick: (id) => pick(id),
  };

  // Quiet mode: freezes ambient motion and inertia. On by default with reduced motion.
  const quietBtn = document.getElementById('quiet');
  const syncQuiet = () => { quietBtn.setAttribute('aria-pressed', String(state.quiet)); quietBtn.textContent = state.quiet ? 'Wake the spirits' : 'Quiet mode'; };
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
    document.getElementById('tokenCount').textContent = state.found.size;
    const n = SPIRITS.indexOf(s) + 1;
    bubble.innerHTML = `${s.line}<small>${first ? `Token ${n} of 7 · [A SHORT NOTE YOU WRITE]` : `${s.name} · token already found`}</small>`;
    bubbleFor = id; bubbleUntil = performance.now() + 4500;
    scene?.react(id);
  }

  addEventListener('pointermove', (e) => { state.pxT = e.clientX / innerWidth * 2 - 1; state.pyT = e.clientY / innerHeight * 2 - 1; }, { passive: true });

  // Scroll -> continuous stop number (0 = hero ... 7 = contact), measured from real section positions.
  const stops = [...document.querySelectorAll('[data-stop]')];
  const panels = [...document.querySelectorAll('.panel, .hero > *, .work-intro > *')];
  let centers = [];
  const measure = () => { centers = stops.map((el) => el.offsetTop + el.offsetHeight / 2); };
  measure(); addEventListener('resize', measure);
  new ResizeObserver(measure).observe(document.body);
  const stopFromScroll = () => {
    const c = scrollY + innerHeight / 2;
    if (c <= centers[0]) return 0;
    for (let i = 0; i < centers.length - 1; i++) if (c < centers[i + 1]) return i + (c - centers[i]) / (centers[i + 1] - centers[i]);
    return centers.length - 1;
  };
  state.stop = state.stopTarget = stopFromScroll();

  scene = await createScene(document.getElementById('scene'), api);
  document.getElementById('veil')?.classList.add('gone');

  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!state.quiet) state.time += dt;
    state.stopTarget = stopFromScroll();
    const k = state.quiet ? 1 : 1 - Math.exp(-dt * 3.2); // inertia
    state.stop += (state.stopTarget - state.stop) * k;
    const kp = state.quiet ? 0 : 1 - Math.exp(-dt * 2.5);
    state.px += (state.pxT - state.px) * kp; state.py += (state.pyT - state.py) * kp;

    for (const el of panels) {
      const r = el.getBoundingClientRect();
      const d = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
      const o = el.closest('.hero') ? clamp(1 - scrollY / (innerHeight * 0.55), 0, 1) : clamp(1.35 - Math.abs(d) * 2.1, 0, 1);
      el.style.opacity = o.toFixed(3);
      el.style.transform = state.quiet ? 'none' : `translateY(${(d * -36).toFixed(1)}px)`;
      el.style.visibility = o < 0.01 ? 'hidden' : 'visible';
    }

    scene.render(dt);

    if (bubbleFor) {
      const p = scene.project(bubbleFor);
      const show = now < bubbleUntil && p && p.visible;
      bubble.style.opacity = show ? '1' : '0';
      if (p) { bubble.style.left = clamp(p.x, 130, innerWidth - 130) + 'px'; bubble.style.top = clamp(p.y, 120, innerHeight) + 'px'; }
      if (now > bubbleUntil + 400) bubbleFor = null;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
