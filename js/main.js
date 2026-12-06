/* GEEK app shell: routing, home page (poster wall + gallery), about, tool pages */
(function () {
  const G = window.GEEK;
  const { $, $$, esc } = G;
  const app = $('#app');

  const CATS = ['All', 'Documents', 'Writing', 'Study', 'Math'];
  const order = ['ppt-to-pdf', 'ocr', 'pdf-tools', 'summarizer', 'quiz', 'citation', 'grammar', 'units', 'gpa', 'solver'];
  const sorted = () => order.map((id) => G.tools.find((t) => t.id === id)).filter(Boolean);

  function buildMenu() {
    $('#ddMenu').innerHTML = sorted().map((t) => `<a href="#/tool/${t.id}">${t.icon} ${esc(t.title)}</a>`).join('');
  }

  function home(scrollToTools) {
    const tools = sorted();
    const patterns = ['sun', 'stripes', 'star', 'dots', 'rings'];
    app.innerHTML = `
    <section class="hero">
      <div class="hero-text">
        <p class="kicker">free • private • runs in your browser</p>
        <h1>GEEK<span>.</span></h1>
        <p class="lead">A little record shop of ten handy tools. Pick a poster off the wall and get things done.</p>
        <a class="btn primary" href="#tools" id="goTools">Browse all tools ↓</a>
      </div>
      <div class="wall">
        ${tools.map((t, i) => `
          <a class="poster ${patterns[i % 5]}" href="#/tool/${t.id}" style="--bg:${t.c[0]};--a:${t.c[1]};--b:${t.c[2]}" title="${esc(t.title)}">
            <span class="pnum">${String(i + 1).padStart(2, '0')}</span>
            <span class="plabel">${esc(t.title)}</span>
          </a>`).join('')}
      </div>
      <div class="shelf">
        ${tools.map((t) => `<a href="#/tool/${t.id}" style="--bg:${t.c[1]}"><i>${t.icon}</i>${esc(t.short || t.title)}</a>`).join('')}
      </div>
    </section>

    <section class="gallery" id="tools">
      <div class="gal-head">
        <h2>All tools</h2>
        <p>Ten tools, zero sign-ups. Everything is processed on your device.</p>
      </div>
      <div class="cards" id="cards">
        ${tools.map((t, i) => `
        <a class="tcard" data-cat="${t.cat}" href="#/tool/${t.id}" style="--g1:${t.c[1]};--g2:${t.c[2]}">
          <div class="tc-top"><span class="tc-n">${String(i + 1).padStart(2, '0')}</span><span class="tc-cat">${t.cat}</span></div>
          <div class="tc-ico">${t.icon}</div>
          <h3>${esc(t.title)}</h3>
          <p>${esc(t.desc)}</p>
          <span class="tc-go">Open tool →</span>
        </a>`).join('')}
      </div>
      <div class="dock" role="toolbar" aria-label="Filter tools">
        <span class="dock-logo">g.</span>
        ${CATS.map((c, i) => `<button type="button" class="${i ? '' : 'on'}" data-c="${c}">${c}</button>`).join('')}
        <a class="dock-cta" href="#/tool/${tools[0].id}">Start →</a>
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
      <h1 class="ptitle">About GEEK</h1>
      <div class="panel prose">
        <p>GEEK is a toolbox for students, writers and curious people. Every tool works directly in your browser — documents are processed on your own device, so there are no accounts, no uploads and no limits.</p>
        <h3>Developer</h3>
        <p>GEEK is developed by <b>Jon Lewyn Tanggaro</b>.</p>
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
    app.innerHTML = `
    <section class="page" style="--g1:${t.c[1]};--g2:${t.c[2]}">
      <a class="back" href="#/">← All tools</a>
      <header class="thead">
        <div class="tico">${t.icon}</div>
        <div><h1 class="ptitle">${esc(t.title)}</h1><p class="muted">${esc(t.desc)}</p></div>
      </header>
      <div id="toolRoot"></div>
    </section>`;
    window.scrollTo(0, 0);
    document.title = t.title + ' — GEEK';
    try { await t.render($('#toolRoot')); }
    catch (e) { $('#toolRoot').innerHTML = `<div class="panel err">Something went wrong: ${esc(e.message)}</div>`; }
  }

  function route() {
    const h = location.hash || '#/';
    document.title = 'GEEK — Free study & productivity tools';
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
