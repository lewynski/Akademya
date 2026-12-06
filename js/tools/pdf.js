/* Tool 3: PDF Merger & Splitter (pdf-lib) */
(function () {
  const G = window.GEEK;
  const { $, esc } = G;

  /* "1-3, 5, 8-" → [[1,3],[5,5],[8,max]] ; throws on invalid */
  function parseRanges(str, max) {
    const out = [];
    for (let part of str.split(',').map((s) => s.trim()).filter(Boolean)) {
      let m = part.match(/^(\d+)\s*-\s*(\d*)$/);
      if (m) { const a = +m[1], b = m[2] ? +m[2] : max; if (a < 1 || b > max || a > b) throw new Error(`Range "${part}" is outside 1–${max}.`); out.push([a, b]); continue; }
      m = part.match(/^\d+$/);
      if (m) { const a = +part; if (a < 1 || a > max) throw new Error(`Page ${a} is outside 1–${max}.`); out.push([a, a]); continue; }
      throw new Error(`Can't understand "${part}". Use something like 1-3, 5, 8-10.`);
    }
    if (!out.length) throw new Error('Enter at least one page or range.');
    return out;
  }
  const seq = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i - 1); // zero-based page indexes

  async function load(file) {
    const { PDFDocument } = PDFLib;
    try { return await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true }); }
    catch { throw new Error(`"${file.name}" could not be read — it may be corrupted or password-protected.`); }
  }
  async function extract(src, indexes) {
    const out = await PDFLib.PDFDocument.create();
    const pages = await out.copyPages(src, indexes);
    pages.forEach((p) => out.addPage(p));
    return out.save();
  }
  const pdfBlob = (bytes) => new Blob([bytes], { type: 'application/pdf' });

  G.register({
    id: 'pdf-tools', title: 'PDF Merger & Splitter', short: 'PDF Merge/Split', cat: 'Documents', icon: '📑',
    desc: 'Combine several PDFs into one, or split, extract and delete pages — instantly and privately.',
    c: ['#14a37f', '#34d399', '#06382b'],
    render(root) {
      root.innerHTML = `<div id="tabs"></div><div id="body"></div>`;
      $('#tabs', root).appendChild(G.tabs([{ id: 'merge', label: '🔗 Merge' }, { id: 'split', label: '✂ Split / Extract' }], (id) => (id === 'merge' ? merge($('#body', root)) : split($('#body', root)))));
    },
  });

  function merge(el) {
    el.innerHTML = `<div class="panel"><div id="slot"></div><div id="list" class="list" style="margin-top:12px"></div>
      <div class="row" style="margin-top:12px"><button class="btn primary" id="go" disabled>Merge PDFs</button><span id="msg" class="muted"></span></div></div>`;
    let items = [];
    const draw = () => {
      $('#list', el).innerHTML = items.map((it, i) => `<div class="item"><b>${i + 1}</b><span class="grow">${esc(it.file.name)}</span><span class="muted">${it.pages} pages · ${G.fmtBytes(it.file.size)}</span>
        <button class="btn sm" data-a="up" data-i="${i}" ${i === 0 ? 'disabled' : ''}>↑</button><button class="btn sm" data-a="dn" data-i="${i}" ${i === items.length - 1 ? 'disabled' : ''}>↓</button><button class="btn sm" data-a="rm" data-i="${i}">✕</button></div>`).join('');
      G.$$('[data-a]', el).forEach((b) => (b.onclick = () => { const i = +b.dataset.i, a = b.dataset.a; if (a === 'rm') items.splice(i, 1); else { const j = a === 'up' ? i - 1 : i + 1;[items[i], items[j]] = [items[j], items[i]]; } draw(); }));
      $('#go', el).disabled = items.length < 2;
      $('#msg', el).textContent = items.length === 1 ? 'Add at least one more PDF.' : items.length ? `${items.reduce((s, x) => s + x.pages, 0)} pages total` : '';
    };
    $('#slot', el).appendChild(G.drop({ accept: 'application/pdf,.pdf', multiple: true, label: 'Drop PDFs to merge (you can add many)', onFiles: async (fs) => {
      await G.lib('pdflib');
      for (const f of fs) { if (!/\.pdf$/i.test(f.name)) continue; try { const d = await load(f); items.push({ file: f, pages: d.getPageCount() }); } catch (e) { G.toast(e.message); } }
      draw();
    } }));
    $('#go', el).onclick = async () => {
      $('#go', el).disabled = true; $('#msg', el).textContent = 'Merging…';
      try {
        const out = await PDFLib.PDFDocument.create();
        for (const it of items) { const src = await load(it.file); (await out.copyPages(src, src.getPageIndices())).forEach((p) => out.addPage(p)); }
        G.download(pdfBlob(await out.save()), 'merged.pdf'); $('#msg', el).textContent = 'Done — merged.pdf downloaded.';
      } catch (e) { $('#msg', el).textContent = '⚠ ' + e.message; }
      $('#go', el).disabled = items.length < 2;
    };
  }

  function split(el) {
    el.innerHTML = `<div class="panel"><div id="slot"></div><div id="info" class="muted" style="margin:10px 0"></div>
      <div class="grid2">
        <label class="f">What do you want to do?<select id="mode">
          <option value="extract">Extract pages into ONE new PDF</option>
          <option value="ranges">Split into SEPARATE PDFs by ranges (ZIP)</option>
          <option value="every">Split EVERY page into its own PDF (ZIP)</option>
          <option value="chunks">Split into chunks of N pages (ZIP)</option>
          <option value="delete">Delete pages and keep the rest</option>
        </select></label>
        <label class="f" id="rw">Pages / ranges (e.g. 1-3, 5, 8-)<input id="rng" placeholder="1-3, 5, 8-10"></label>
        <label class="f hidden" id="nw">Pages per chunk<input id="n" type="number" min="1" value="5"></label>
      </div>
      <div class="row" style="margin-top:12px"><button class="btn primary" id="go" disabled>Go</button><span id="msg" class="muted"></span></div></div>`;
    let file = null, doc = null, count = 0;
    const mode = $('#mode', el);
    mode.onchange = () => { $('#rw', el).classList.toggle('hidden', ['every', 'chunks'].includes(mode.value)); $('#nw', el).classList.toggle('hidden', mode.value !== 'chunks'); };
    $('#slot', el).appendChild(G.drop({ accept: 'application/pdf,.pdf', label: 'Drop one PDF here', onFiles: async (fs) => {
      try { await G.lib('pdflib'); file = fs[0]; doc = await load(file); count = doc.getPageCount(); $('#info', el).textContent = `${file.name} · ${count} pages · ${G.fmtBytes(file.size)}`; $('#go', el).disabled = false; $('#rng', el).placeholder = `1-${Math.min(3, count)}, ${count}`; }
      catch (e) { G.toast(e.message); }
    } }));
    $('#go', el).onclick = async () => {
      const msg = $('#msg', el); msg.textContent = 'Working…'; $('#go', el).disabled = true;
      try {
        const base = file.name.replace(/\.pdf$/i, ''); const m = mode.value;
        if (m === 'extract') {
          const idx = parseRanges($('#rng', el).value, count).flatMap(([a, b]) => seq(a, b));
          G.download(pdfBlob(await extract(doc, idx)), `${base}-extract.pdf`); msg.textContent = `Extracted ${idx.length} page(s).`;
        } else if (m === 'delete') {
          const del = new Set(parseRanges($('#rng', el).value, count).flatMap(([a, b]) => seq(a, b)));
          const keep = doc.getPageIndices().filter((i) => !del.has(i));
          if (!keep.length) throw new Error('That would delete every page.');
          G.download(pdfBlob(await extract(doc, keep)), `${base}-edited.pdf`); msg.textContent = `Removed ${del.size} page(s), kept ${keep.length}.`;
        } else {
          await G.lib('jszip'); const zip = new JSZip();
          let parts = [];
          if (m === 'every') parts = Array.from({ length: count }, (_, i) => [i + 1, i + 1]);
          else if (m === 'chunks') { const n = Math.max(1, parseInt($('#n', el).value) || 1); for (let a = 1; a <= count; a += n) parts.push([a, Math.min(count, a + n - 1)]); }
          else parts = parseRanges($('#rng', el).value, count);
          for (const [a, b] of parts) zip.file(`${base}_${a === b ? 'page' + a : 'pages' + a + '-' + b}.pdf`, await extract(doc, seq(a, b)));
          G.download(await zip.generateAsync({ type: 'blob' }), `${base}-split.zip`); msg.textContent = `Created ${parts.length} PDF file(s) in a ZIP.`;
        }
      } catch (e) { msg.textContent = '⚠ ' + e.message; }
      $('#go', el).disabled = false;
    };
  }
})();
