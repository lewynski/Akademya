/* GEEK app shell: routing, home page (pixel poster wall + beige pixel gallery), about, tool pages */
(function () {
  const G = window.GEEK;
  const { $, $$, esc } = G;
  const app = $('#app');

  const CATS = ['All', 'Documents', 'Writing', 'Study', 'Math', 'Media'];
  const order = ['ppt-to-pdf', 'docx-to-pdf', 'ocr', 'pdf-tools', 'summarizer', 'quiz', 'citation', 'grammar', 'units', 'gpa', 'solver', 'tiktok'];
  const sorted = () => order.map((id) => G.tools.find((t) => t.id === id)).filter(Boolean);

  /* Crisp 16x16 pixel-art SVG icons (warm retro beige/earth tones) */
  const PX = {
    'ppt-to-pdf': '<rect x="1" y="2" width="14" height="10" fill="#2b2118"/><rect x="2" y="3" width="12" height="8" fill="#f6efe0"/><rect x="3" y="7" width="2" height="3" fill="#c44b28"/><rect x="6" y="5" width="2" height="5" fill="#d1912a"/><rect x="9" y="4" width="2" height="6" fill="#4f7a58"/><rect x="7" y="12" width="2" height="2" fill="#2b2118"/><rect x="4" y="14" width="8" height="1" fill="#2b2118"/>',
    'ocr': '<rect x="2" y="2" width="8" height="8" fill="#2b2118"/><rect x="3" y="3" width="6" height="6" fill="#d6e2d9"/><rect x="4" y="4" width="2" height="2" fill="#f6efe0"/><rect x="9" y="9" width="2" height="2" fill="#2b2118"/><rect x="10" y="10" width="2" height="2" fill="#c44b28"/><rect x="11" y="11" width="2" height="2" fill="#c44b28"/><rect x="12" y="12" width="2" height="2" fill="#2b2118"/>',
    'docx-to-pdf': '<rect x="3" y="1" width="10" height="14" fill="#2b2118"/><rect x="4" y="2" width="8" height="12" fill="#f6efe0"/><rect x="5" y="4" width="6" height="1" fill="#436480"/><rect x="5" y="6" width="6" height="1" fill="#2b2118"/><rect x="5" y="8" width="6" height="1" fill="#2b2118"/><rect x="5" y="10" width="3" height="1" fill="#2b2118"/><rect x="9" y="11" width="4" height="3" fill="#c44b28"/>',
    'pdf-tools': '<rect x="2" y="1" width="9" height="11" fill="#2b2118"/><rect x="3" y="2" width="7" height="9" fill="#f6efe0"/><rect x="5" y="4" width="9" height="11" fill="#2b2118"/><rect x="6" y="5" width="7" height="9" fill="#efe4cd"/><rect x="7" y="7" width="5" height="1" fill="#c44b28"/><rect x="7" y="9" width="5" height="1" fill="#2b2118"/><rect x="7" y="11" width="3" height="1" fill="#2b2118"/>',
    'summarizer': '<rect x="2" y="1" width="12" height="14" fill="#2b2118"/><rect x="3" y="2" width="10" height="12" fill="#f6efe0"/><rect x="4" y="4" width="8" height="1" fill="#2b2118"/><rect x="4" y="6" width="8" height="1" fill="#bfb094"/><rect x="4" y="8" width="6" height="1" fill="#bfb094"/><rect x="4" y="10" width="7" height="2" fill="#d1912a"/>',
    'quiz': '<rect x="2" y="1" width="12" height="14" fill="#2b2118"/><rect x="3" y="2" width="10" height="12" fill="#f6efe0"/><rect x="5" y="4" width="6" height="2" fill="#c44b28"/><rect x="9" y="6" width="2" height="2" fill="#c44b28"/><rect x="7" y="8" width="2" height="2" fill="#c44b28"/><rect x="7" y="11" width="2" height="2" fill="#2b2118"/>',
    'citation': '<rect x="2" y="2" width="4" height="12" fill="#2b2118"/><rect x="3" y="3" width="2" height="10" fill="#c44b28"/><rect x="6" y="3" width="4" height="11" fill="#2b2118"/><rect x="7" y="4" width="2" height="9" fill="#4f7a58"/><rect x="10" y="1" width="4" height="13" fill="#2b2118"/><rect x="11" y="2" width="2" height="11" fill="#436480"/>',
    'grammar': '<rect x="11" y="2" width="3" height="3" fill="#c44b28"/><rect x="9" y="4" width="3" height="3" fill="#d1912a"/><rect x="7" y="6" width="3" height="3" fill="#d1912a"/><rect x="5" y="8" width="3" height="3" fill="#d1912a"/><rect x="3" y="10" width="3" height="3" fill="#2b2118"/><rect x="2" y="13" width="2" height="1" fill="#2b2118"/><rect x="6" y="13" width="8" height="1" fill="#4f7a58"/>',
    'units': '<rect x="1" y="5" width="14" height="6" fill="#2b2118"/><rect x="2" y="6" width="12" height="4" fill="#e5be67"/><rect x="4" y="6" width="1" height="2" fill="#2b2118"/><rect x="6" y="6" width="1" height="3" fill="#2b2118"/><rect x="8" y="6" width="1" height="2" fill="#2b2118"/><rect x="10" y="6" width="1" height="3" fill="#2b2118"/><rect x="12" y="6" width="1" height="2" fill="#2b2118"/>',
    'gpa': '<rect x="2" y="5" width="12" height="2" fill="#2b2118"/><rect x="4" y="3" width="8" height="2" fill="#2b2118"/><rect x="5" y="7" width="6" height="4" fill="#436480"/><rect x="4" y="11" width="8" height="1" fill="#2b2118"/><rect x="12" y="7" width="1" height="5" fill="#d1912a"/><rect x="11" y="12" width="3" height="2" fill="#c44b28"/>',
    'solver': '<rect x="2" y="1" width="12" height="14" fill="#2b2118"/><rect x="3" y="2" width="10" height="12" fill="#dfd3b8"/><rect x="4" y="3" width="8" height="3" fill="#4f7a58"/><rect x="4" y="8" width="2" height="2" fill="#2b2118"/><rect x="7" y="8" width="2" height="2" fill="#2b2118"/><rect x="10" y="8" width="2" height="2" fill="#c44b28"/><rect x="4" y="11" width="2" height="2" fill="#2b2118"/><rect x="7" y="11" width="2" height="2" fill="#2b2118"/><rect x="10" y="11" width="2" height="2" fill="#d1912a"/>',
    'tiktok': '<rect x="1" y="2" width="14" height="12" fill="#2b2118"/><rect x="2" y="3" width="12" height="10" fill="#f6efe0"/><rect x="8" y="4" width="2" height="6" fill="#2b2118"/><rect x="10" y="4" width="2" height="2" fill="#c44b28"/><rect x="6" y="8" width="4" height="3" fill="#3f787d"/><rect x="5" y="9" width="2" height="2" fill="#2b2118"/>',
  };
  /* Retro earthy swatches per tool (replacing neon gradients) */
  const SWATCH = {
    'ppt-to-pdf': ['#c44b28', '#e5a44d', '#6e2d1a'],
    'ocr': ['#436480', '#96b1c2', '#263847'],
    'docx-to-pdf': ['#436480', '#96b1c2', '#263847'],
    'pdf-tools': ['#4f7a58', '#9db89a', '#2c4732'],
    'summarizer': ['#7a5c85', '#c3aec9', '#44304b'],
    'quiz': ['#c98827', '#e8c468', '#6b4712'],
    'citation': ['#a84a5c', '#d998a3', '#5c2430'],
    'grammar': ['#3f787d', '#8eb6b8', '#224447'],
    'units': ['#6b7d3b', '#b5c284', '#3a451d'],
    'gpa': ['#b34739', '#dfa093', '#5e231c'],
    'solver': ['#565d8a', '#9ea5cc', '#2e324d'],
    'tiktok': ['#2d6b6e', '#d9623f', '#1c3e40'],
  };
  const pxIcon = (id, size = 32) => `<svg class="pxi" width="${size}" height="${size}" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">${PX[id] || ''}</svg>`;

  function buildMenu() {
    $('#ddMenu').innerHTML = sorted().map((t) => `<a href="#/tool/${t.id}">${pxIcon(t.id, 18)}<span>${esc(t.title)}</span></a>`).join('');
  }

  function home(scrollToTools) {
    const tools = sorted();
    const patterns = ['sun', 'stripes', 'check', 'dots', 'rings'];
    app.innerHTML = `
    <section class="hero">
      <div class="hero-text">
        <p class="kicker">[ FREE · PRIVATE · RUNS IN YOUR BROWSER ]</p>
        <h1>AKADEMYA<span>_</span></h1>
        <p class="lead">Twelve handy retro-styled tools in one place. Pick a cartridge off the shelf and get things done.</p>
        <a class="btn primary" href="#tools" id="goTools">BROWSE ALL TOOLS ↓</a>
      </div>
      <div class="wall">
        ${tools.map((t, i) => {
          const sw = SWATCH[t.id] || t.c;
          return `
          <a class="poster ${patterns[i % 5]}" href="#/tool/${t.id}" style="--bg:${sw[0]};--a:${sw[1]};--b:${sw[2]}" title="${esc(t.title)}">
            <span class="pnum">${String(i + 1).padStart(2, '0')}</span>
            <span class="pico">${pxIcon(t.id, 56)}</span>
            <span class="plabel">${esc(t.short || t.title)}</span>
          </a>`;
        }).join('')}
      </div>
      <div class="shelf">
        ${tools.map((t) => {
          const sw = SWATCH[t.id] || t.c;
          return `<a href="#/tool/${t.id}" style="--bg:${sw[0]}"><i>${pxIcon(t.id, 28)}</i><span>${esc(t.short || t.title)}</span></a>`;
        }).join('')}
      </div>
    </section>

    <section class="gallery" id="tools">
      <div class="gal-head">
        <h2>ALL TOOLS</h2>
        <p>Twelve tools, zero sign-ups. Everything runs cleanly with zero clutter.</p>
      </div>
      <div class="cards" id="cards">
        ${tools.map((t, i) => {
          const sw = SWATCH[t.id] || t.c;
          return `
        <a class="tcard" data-cat="${t.cat}" href="#/tool/${t.id}" style="--g1:${sw[0]};--g2:${sw[1]}">
          <div class="tc-bar">
            <span class="tc-n">${String(i + 1).padStart(2, '0')}</span>
            <span class="tc-dots">▪ ▪</span>
            <span class="tc-cat">${t.cat}</span>
          </div>
          <div class="tc-body">
            <div class="tc-ico">${pxIcon(t.id, 48)}</div>
            <h3>${esc(t.title)}</h3>
            <p>${esc(t.desc)}</p>
          </div>
          <div class="tc-foot"><span>OPEN TOOL</span><span>→</span></div>
        </a>`;
        }).join('')}
      </div>
      <div class="dock" role="toolbar" aria-label="Filter tools">
        <span class="dock-logo">A.</span>
        ${CATS.map((c, i) => `<button type="button" class="${i ? '' : 'on'}" data-c="${c}">${c}</button>`).join('')}
        <a class="dock-cta" href="#/tool/${tools[0].id}">START →</a>
      </div>
    </section>`;

    $$('.dock button').forEach((b) => (b.onclick = () => {
      $$('.dock button').forEach((x) => x.classList.toggle('on', x === b));
      $$('.tcard').forEach((c) => (c.style.display = b.dataset.c === 'All' || c.dataset.cat === b.dataset.c ? '' : 'none'));
    }));
    $('#goTools').onclick = (e) => { e.preventDefault(); $('#tools').scrollIntoView({ behavior: 'smooth' }); };
    if (scrollToTools) setTimeout(() => $('#tools').scrollIntoView({ behavior: 'smooth' }), 50);
    else window.scrollTo(0, 0);
  }

  function about() {
    app.innerHTML = `
    <section class="page narrow">
      <h1 class="ptitle">About AKADEMYA</h1>
      <div class="panel prose">
        <p>AKADEMYA is a toolbox for students, writers and curious people. Every tool works directly in your browser — documents are processed on your own device, so there are no accounts, no uploads and no limits.</p>
        <h3>Developer</h3>
        <p>AKADEMYA is developed by <b>Jon Lewyn Tanggaro</b>.</p>
        <p class="out" style="white-space:normal">“This website is original work and is free of plagiarism, and it is free for anyone to use.”</p>
        <h3>Good to know</h3>
        <ul>
          <li><b>Presentation to PDF</b> redraws each slide of a .pptx (text, shapes, tables, pictures). Very advanced effects like SmartArt, charts or animations are approximated.</li>
          <li><b>OCR</b> works best on sharp, well-lit images. The language model downloads the first time you use it.</li>
          <li><b>Grammar checker</b> can use the free LanguageTool service for deep grammar checks (your text is sent to them only when that box is ticked) and always runs built-in clarity rules offline.</li>
          <li><b>Summarizer &amp; Quiz Maker</b> are extractive: they pick the most important sentences from <i>your</i> text, so they never invent facts.</li>
        </ul>
        <p><a class="btn primary" href="#/">← Back to tools</a></p>
      </div>
    </section>`;
    window.scrollTo(0, 0);
  }

  async function toolPage(id) {
    const t = G.tools.find((x) => x.id === id);
    if (!t) return home();
    const sw = SWATCH[t.id] || t.c;
    app.innerHTML = `
    <section class="page" style="--g1:${sw[0]};--g2:${sw[1]}">
      <a class="back" href="#/">← ALL TOOLS</a>
      <header class="thead">
        <div class="tico">${pxIcon(t.id, 48)}</div>
        <div><h1 class="ptitle">${esc(t.title)}</h1><p class="muted">${esc(t.desc)}</p></div>
      </header>
      <div id="toolRoot"></div>
    </section>`;
    window.scrollTo(0, 0);
    document.title = t.title + ' — AKADEMYA';
    try { await t.render($('#toolRoot')); }
    catch (e) { $('#toolRoot').innerHTML = `<div class="panel err">Something went wrong: ${esc(e.message)}</div>`; }
  }

  function route() {
    const h = location.hash || '#/';
    document.title = 'AKADEMYA — Free study & productivity tools';
    $$('.pill [data-nav]').forEach((a) => a.classList.remove('on'));
    const mark = (n) => { const a = $(`.pill [data-nav="${n}"]`); if (a) a.classList.add('on'); };
    if (h.startsWith('#/tool/')) { mark('tools'); toolPage(h.slice(7)); }
    else if (h === '#/about') { mark('about'); about(); }
    else if (h === '#/tools') { mark('tools'); home(true); }
    else { mark('home'); home(false); }
  }

  /* theme */
  const saved = localStorage.getItem('geek-theme');
  if (saved) document.documentElement.dataset.theme = saved;
  $('#themeBtn').onclick = () => {
    const n = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = n;
    localStorage.setItem('geek-theme', n);
  };

  buildMenu();
  window.addEventListener('hashchange', route);
  route();
})();
