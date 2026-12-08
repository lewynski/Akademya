/* GEEK core: registry, helpers, lazy library loader, NLP helpers */
(function () {
  const G = (window.GEEK = { tools: [], register(t) { this.tools.push(t); } });

  G.$ = (s, r = document) => r.querySelector(s);
  G.$$ = (s, r = document) => [...r.querySelectorAll(s)];
  G.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const LIBS = {
    jszip: 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js',
    jspdf: 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js',
    pdflib: 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js',
    tesseract: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js',
    mathjs: 'https://cdn.jsdelivr.net/npm/mathjs@12.4.2/lib/browser/math.js',
    docxPreview: 'https://cdn.jsdelivr.net/npm/docx-preview@0.3.7/dist/docx-preview.min.js',
    html2canvas: 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js',
    mammoth: 'https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js',
    pdfjs: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js',
  };
  const loaded = {};
  G.lib = (name) =>
    loaded[name] ||
    (loaded[name] = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = LIBS[name];
      s.onload = () => res();
      s.onerror = () => { delete loaded[name]; rej(new Error('Could not load the "' + name + '" library. Check your internet connection and try again.')); };
      document.head.appendChild(s);
    }));

  G.toast = (msg) => {
    const t = G.$('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(G._tt);
    G._tt = setTimeout(() => t.classList.remove('show'), 2400);
  };

  G.download = (blob, name) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  };

  G.copy = async (text) => {
    try { await navigator.clipboard.writeText(text); G.toast('Copied to clipboard'); }
    catch { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); G.toast('Copied to clipboard'); }
  };

  G.fmtBytes = (n) => (n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(2) + ' MB');

  /* Drop zone: returns element. opts: {accept, multiple, label, onFiles} */
  G.drop = (opts) => {
    const el = document.createElement('label');
    el.className = 'drop';
    el.innerHTML = `<input type="file" hidden ${opts.multiple ? 'multiple' : ''} accept="${opts.accept || ''}"><div class="drop-i">⬆</div><div><b>${opts.label || 'Drop files here'}</b><br><span class="muted">or click to browse</span></div>`;
    const inp = el.querySelector('input');
    const go = (files) => { files = [...files]; if (files.length) opts.onFiles(files); };
    inp.addEventListener('change', () => { go(inp.files); inp.value = ''; });
    ['dragenter', 'dragover'].forEach((e) => el.addEventListener(e, (ev) => { ev.preventDefault(); el.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((e) => el.addEventListener(e, (ev) => { ev.preventDefault(); el.classList.remove('over'); }));
    el.addEventListener('drop', (ev) => go(ev.dataTransfer.files));
    return el;
  };

  /* Read plain text out of txt / md / docx / pdf files */
  G.readText = async (file) => {
    const name = file.name.toLowerCase();
    if (name.endsWith('.docx')) {
      await G.lib('jszip');
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const xml = await zip.file('word/document.xml').async('string');
      return xml.replace(/<\/w:p>/g, '\n').replace(/<w:tab\/>/g, '\t').replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
    }
    if (name.endsWith('.pdf')) {
      await G.lib('pdfjs');
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
      const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
      let out = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const pg = await pdf.getPage(i);
        const c = await pg.getTextContent();
        out += c.items.map((x) => x.str + (x.hasEOL ? '\n' : ' ')).join('') + '\n\n';
      }
      return out;
    }
    return file.text();
  };

  /* ---------- tiny NLP toolkit ---------- */
  G.STOP = new Set(('a about above after again against all am an and any are as at be because been before being below between both but by can did do does doing down during each few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just me more most my myself no nor not now of off on once only or other our ours ourselves out over own same she should so some such than that the their theirs them themselves then there these they this those through to too under until up very was we were what when where which while who whom why will with would you your yours yourself yourselves also however thus may might must shall could one two many much often among within without whether upon per via can\'t don\'t it\'s').split(' '));

  G.sentences = (t) => {
    t = t.replace(/\s+/g, ' ').trim();
    if (!t) return [];
    t = t.replace(/\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|Fig|No|Inc|Ltd|U\.S|e\.g|i\.e)\./g, '$1<DOT>');
    return t.split(/(?<=[.!?]["”')\]]?)\s+(?=["“'(\[]?[A-Z0-9])/).map((s) => s.replace(/<DOT>/g, '.').trim()).filter(Boolean);
  };
  G.words = (t) => t.toLowerCase().match(/[a-z][a-z'’-]*|\d+(?:\.\d+)?/g) || [];
  G.syllables = (w) => {
    w = w.toLowerCase().replace(/[^a-z]/g, '');
    if (!w) return 0;
    if (w.length <= 3) return 1;
    w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
    const m = w.match(/[aeiouy]{1,2}/g);
    return m ? m.length : 1;
  };
  G.shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* Reusable tab switcher: tabs([{id,label}], onChange) */
  G.tabs = (defs, onChange, initial) => {
    const el = document.createElement('div');
    el.className = 'tabs';
    const set = (id) => { [...el.children].forEach((b) => b.classList.toggle('on', b.dataset.id === id)); onChange(id); };
    defs.forEach((d) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.id = d.id; b.textContent = d.label; b.onclick = () => set(d.id); el.appendChild(b); });
    set(initial || defs[0].id);
    return el;
  };
})();
