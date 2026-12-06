/* Tool 2: Image to Text (OCR) using Tesseract.js */
(function () {
  const G = window.GEEK;
  const { $, esc } = G;

  const LANGS = [['eng', 'English'], ['fil', 'Filipino / Tagalog'], ['spa', 'Spanish'], ['fra', 'French'], ['deu', 'German'], ['ita', 'Italian'], ['por', 'Portuguese'], ['nld', 'Dutch'], ['rus', 'Russian'], ['jpn', 'Japanese'], ['chi_sim', 'Chinese (Simplified)'], ['chi_tra', 'Chinese (Traditional)'], ['kor', 'Korean'], ['ara', 'Arabic'], ['hin', 'Hindi'], ['ind', 'Indonesian'], ['vie', 'Vietnamese'], ['tur', 'Turkish']];

  /* grayscale + upscale + contrast stretch to help with low-quality photos */
  async function enhance(file) {
    const bmp = await createImageBitmap(file);
    let k = 1; if (bmp.width < 1600) k = Math.min(2.5, 1600 / bmp.width);
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height); const p = d.data;
    let lo = 255, hi = 0; const hist = new Uint32Array(256);
    for (let i = 0; i < p.length; i += 4) { const g = (p[i] * 0.299 + p[i + 1] * 0.587 + p[i + 2] * 0.114) | 0; p[i] = g; hist[g]++; }
    const total = p.length / 4; let acc = 0;
    for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc > total * 0.01) { lo = i; break; } }
    acc = 0; for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc > total * 0.01) { hi = i; break; } }
    const span = Math.max(1, hi - lo);
    for (let i = 0; i < p.length; i += 4) { const v = Math.max(0, Math.min(255, ((p[i] - lo) / span) * 255)); p[i] = p[i + 1] = p[i + 2] = v; p[i + 3] = 255; }
    x.putImageData(d, 0, 0);
    return c;
  }

  G.register({
    id: 'ocr', title: 'Image to Text (OCR)', short: 'OCR', cat: 'Documents', icon: '🔍',
    desc: 'Extract editable text from photos, screenshots and scanned pages in 18 languages.',
    c: ['#1f6feb', '#38bdf8', '#0b2a6b'],
    render(root) {
      root.innerHTML = `<div class="panel">
        <div id="slot"></div>
        <p class="muted" style="font-size:13px;margin:8px 0">Tip: you can also paste an image from your clipboard (Ctrl+V).</p>
        <div id="files" class="list"></div>
        <div class="grid3" style="margin-top:12px">
          <label class="f">Language<select id="lang">${LANGS.map(([c, n]) => `<option value="${c}">${n}</option>`).join('')}</select></label>
          <label class="chk" style="align-self:end"><input type="checkbox" id="eng" checked> Also detect English</label>
          <label class="chk" style="align-self:end"><input type="checkbox" id="enh" checked> Enhance image (recommended)</label>
        </div>
        <div class="row" style="margin-top:12px"><button class="btn primary" id="go" disabled>Extract text</button><button class="btn" id="clr" disabled>Clear</button></div>
        <div class="bar hidden" id="bar" style="margin-top:14px"><i></i></div>
        <p id="msg" class="muted"></p>
      </div>
      <div class="panel hidden" id="resp">
        <div class="row" style="justify-content:space-between"><h3>Extracted text</h3><div class="row"><span class="chip" id="conf"></span><button class="btn sm" id="cp">Copy</button><button class="btn sm" id="dl">Download .txt</button></div></div>
        <textarea id="txt" style="min-height:260px"></textarea>
      </div>`;
      let files = [];
      const render = () => {
        $('#files', root).innerHTML = files.map((f, i) => `<div class="item"><img src="${f.url}" alt="" style="height:44px;border-radius:6px"><span class="grow">${esc(f.file.name)}</span><span class="muted">${G.fmtBytes(f.file.size)}</span><button class="btn sm" data-i="${i}">✕</button></div>`).join('');
        G.$$('[data-i]', root).forEach((b) => (b.onclick = () => { files.splice(+b.dataset.i, 1); render(); }));
        $('#go', root).disabled = !files.length; $('#clr', root).disabled = !files.length;
      };
      const add = (list) => { list.filter((f) => f.type.startsWith('image/')).forEach((f) => files.push({ file: f, url: URL.createObjectURL(f) })); render(); };
      $('#slot', root).appendChild(G.drop({ accept: 'image/*', multiple: true, label: 'Drop images here (PNG, JPG, WEBP, BMP…)', onFiles: add }));
      const onPaste = (e) => { const imgs = [...(e.clipboardData?.files || [])]; if (imgs.length && location.hash.includes('ocr')) add(imgs); };
      document.addEventListener('paste', onPaste);
      $('#clr', root).onclick = () => { files = []; render(); };
      $('#go', root).onclick = async () => {
        const bar = $('#bar', root), msg = $('#msg', root); bar.classList.remove('hidden'); $('#go', root).disabled = true;
        try {
          msg.textContent = 'Loading OCR engine (first run downloads language data)…';
          await G.lib('tesseract');
          let lang = $('#lang', root).value; if (lang !== 'eng' && $('#eng', root).checked) lang += '+eng';
          let cur = 0;
          const worker = await Tesseract.createWorker(lang, 1, { logger: (m) => { if (m.status === 'recognizing text') { bar.firstElementChild.style.width = ((cur + m.progress) / files.length) * 100 + '%'; msg.textContent = `Reading image ${cur + 1} of ${files.length}… ${Math.round(m.progress * 100)}%`; } else if (m.status) msg.textContent = m.status.replace(/_/g, ' ') + '…'; } });
          let out = [], confs = [];
          for (cur = 0; cur < files.length; cur++) {
            const src = $('#enh', root).checked ? await enhance(files[cur].file) : files[cur].file;
            const { data } = await worker.recognize(src);
            out.push((files.length > 1 ? `--- ${files[cur].file.name} ---\n` : '') + data.text.trim()); confs.push(data.confidence);
          }
          await worker.terminate();
          bar.firstElementChild.style.width = '100%';
          $('#txt', root).value = out.join('\n\n'); $('#resp', root).classList.remove('hidden');
          const avg = confs.reduce((a, b) => a + b, 0) / confs.length;
          $('#conf', root).textContent = `Confidence ${avg.toFixed(0)}%`;
          msg.textContent = out.join('').trim() ? 'Done!' : 'No text detected. Try a sharper image, or switch language.';
        } catch (e) { msg.textContent = '⚠ ' + e.message; }
        $('#go', root).disabled = !files.length;
      };
      $('#cp', root).onclick = () => G.copy($('#txt', root).value);
      $('#dl', root).onclick = () => G.download(new Blob([$('#txt', root).value], { type: 'text/plain' }), 'ocr-text.txt');
    },
  });
})();
