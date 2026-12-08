/* Tool: Document (.docx) to PDF — preserves original Word layout, fonts, colors, margins, headers, footers, tables and images */
(function () {
  const G = window.GEEK;
  const { $ } = G;

  /* Wait for all embedded images inside container to finish decoding */
  function waitImages(el) {
    const imgs = [...el.querySelectorAll('img')];
    return Promise.all(
      imgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise((res) => { img.onload = img.onerror = res; })
      )
    );
  }

  /* Find the cleanest white horizontal row near targetY to avoid slicing a line of text in half */
  function findSafeCut(ctx, width, targetY, maxY, searchRange) {
    const start = Math.max(0, Math.floor(targetY - searchRange));
    const end = Math.min(maxY - 1, Math.floor(targetY + searchRange * 0.25));
    if (end <= start) return Math.min(targetY, maxY);
    const data = ctx.getImageData(0, start, width, end - start + 1).data;
    let bestY = Math.min(targetY, maxY);
    let bestScore = Infinity;
    for (let row = end - start; row >= 0; row--) {
      let dark = 0;
      const base = row * width * 4;
      for (let x = 0; x < width; x += 2) {
        const i = base + x * 4;
        if (data[i] < 245 || data[i + 1] < 245 || data[i + 2] < 245) dark++;
      }
      if (dark === 0) return start + row;
      if (dark < bestScore) { bestScore = dark; bestY = start + row; }
    }
    return bestY;
  }

  /* Strip XML constructs that can crash docx-preview's page/node splitter on complex Word files */
  async function sanitizeDocx(buf) {
    const zip = await window.JSZip.loadAsync(buf);
    const docFile = zip.file('word/document.xml');
    if (docFile) {
      let xml = await docFile.async('string');
      xml = xml.replace(/<w:lastRenderedPageBreak\s*\/>/g, '');
      xml = xml.replace(/<w:proofErr[^>]*\/>/g, '');
      xml = xml.replace(/<w:bookmarkStart[^>]*\/>/g, '');
      xml = xml.replace(/<w:bookmarkEnd[^>]*\/>/g, '');
      zip.file('word/document.xml', xml);
    }
    return zip.generateAsync({ type: 'arraybuffer' });
  }

  async function renderDocxIntoHost(buf, host, onProg) {
    const baseOpts = {
      className: 'docx-orig',
      inWrapper: true,
      ignoreWidth: false,
      ignoreHeight: false,
      ignoreFonts: false,
      ignoreLastRenderedPageBreak: true,
      experimental: false,
      trimXmlDeclaration: true,
      useBase64URL: false,
    };

    // Tier 1: Full fidelity (page breaks, headers, footers, footnotes, endnotes)
    try {
      host.innerHTML = '';
      await window.docx.renderAsync(buf, host, null, Object.assign({}, baseOpts, {
        breakPages: true,
        renderHeaders: true,
        renderFooters: true,
        renderFootnotes: true,
        renderEndnotes: true,
      }));
      if (host.querySelector('section.docx-orig')) return;
    } catch (e1) {
      console.warn('DOCX Tier 1 failed, retrying in safe layout mode:', e1);
    }

    // Tier 2: Safe layout mode (disables page/header/footnote splitter that can crash on complex tables/SDTs)
    try {
      onProg(0.12, 1, 'Retrying with safe layout mode…');
      host.innerHTML = '';
      await window.docx.renderAsync(buf, host, null, Object.assign({}, baseOpts, {
        breakPages: false,
        renderHeaders: false,
        renderFooters: false,
        renderFootnotes: false,
        renderEndnotes: false,
      }));
      if (host.querySelector('section.docx-orig')) return;
    } catch (e2) {
      console.warn('DOCX Tier 2 failed, retrying with sanitized XML:', e2);
    }

    // Tier 3: Sanitize problematic XML nodes and retry safe mode
    try {
      onProg(0.14, 1, 'Cleaning complex XML elements…');
      const cleaned = await sanitizeDocx(buf);
      host.innerHTML = '';
      await window.docx.renderAsync(cleaned, host, null, Object.assign({}, baseOpts, {
        breakPages: false,
        renderHeaders: false,
        renderFooters: false,
        renderFootnotes: false,
        renderEndnotes: false,
      }));
      if (host.querySelector('section.docx-orig')) return;
    } catch (e3) {
      console.warn('DOCX Tier 3 failed, falling back to Mammoth HTML:', e3);
    }

    // Tier 4: Final fallback via Mammoth HTML inside an A4 page container
    onProg(0.16, 1, 'Using compatibility renderer…');
    await G.lib('mammoth');
    const res = await window.mammoth.convertToHtml({ arrayBuffer: buf });
    host.innerHTML = '';
    const sec = document.createElement('section');
    sec.className = 'docx-orig';
    sec.style.cssText = 'width:794px;min-height:1123px;padding:72px;background:#ffffff;color:#000000;font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.45;box-sizing:border-box;';
    sec.innerHTML = `<style>.docx-orig img{max-width:100%;height:auto}.docx-orig table{border-collapse:collapse;width:100%;margin:8px 0}.docx-orig td,.docx-orig th{border:1px solid #888;padding:4px 6px}</style>${res.value}`;
    host.appendChild(sec);
  }

  async function convert(file, scale, onProg) {
    onProg(0, 1, 'Loading document renderer…');
    await G.lib('jszip');
    await Promise.all([G.lib('docxPreview'), G.lib('html2canvas'), G.lib('jspdf')]);

    const buf = await file.arrayBuffer();
    if (!buf.byteLength) throw new Error('This document appears to be empty.');

    // Isolated offscreen host so Akademya's retro theme/dark-mode styles don't bleed into the document
    const host = document.createElement('div');
    host.style.cssText = [
      'position:fixed', 'left:-100000px', 'top:0', 'z-index:-1',
      'background:#ffffff', 'color:#000000',
      'font-family:Calibri,Arial,sans-serif', 'font-size:11pt', 'line-height:normal',
      'text-align:left', 'letter-spacing:normal', 'word-spacing:normal',
    ].join(';');
    document.body.appendChild(host);

    try {
      onProg(0.1, 1, 'Rendering original layout…');
      await renderDocxIntoHost(buf, host, onProg);

      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      await waitImages(host);

      const sections = [...host.querySelectorAll('section.docx-orig')];
      if (!sections.length) throw new Error('No pages could be rendered from this document.');

      const { jsPDF } = window.jspdf;
      let pdf = null;
      const thumbs = [];
      const PX_TO_PT = 72 / 96;

      for (let i = 0; i < sections.length; i++) {
        const sec = sections[i];
        onProg(0.2 + (i / sections.length) * 0.75, 1, `Capturing section ${i + 1} of ${sections.length}…`);
        await new Promise((r) => setTimeout(r, 0));

        sec.style.boxShadow = 'none';
        sec.style.margin = '0';
        sec.style.background = '#ffffff';

        const cs = getComputedStyle(sec);
        const pageWpx = sec.offsetWidth || parseFloat(cs.width) || 794;
        const minHpx = parseFloat(cs.minHeight) || 0;
        const pageHpx = minHpx > 100 ? minHpx : Math.round(pageWpx * (11 / 8.5));

        const canvas = await window.html2canvas(sec, {
          scale,
          backgroundColor: '#ffffff',
          useCORS: true,
          logging: false,
          width: pageWpx,
          windowWidth: Math.max(pageWpx + 100, 1200),
        });

        const wPt = pageWpx * PX_TO_PT;
        const hPt = pageHpx * PX_TO_PT;
        const orientation = wPt > hPt ? 'landscape' : 'portrait';
        const sliceHpx = Math.round(pageHpx * scale);

        const addPageCanvas = (srcCanvas) => {
          const imgData = srcCanvas.toDataURL('image/jpeg', 0.92);
          if (!pdf) {
            pdf = new jsPDF({ unit: 'pt', format: [wPt, hPt], orientation, compress: true });
          } else {
            pdf.addPage([wPt, hPt], orientation);
          }
          const drawH = (srcCanvas.height / srcCanvas.width) * wPt;
          pdf.addImage(imgData, 'JPEG', 0, 0, wPt, Math.min(drawH, hPt), undefined, 'FAST');
          thumbs.push(imgData);
        };

        if (canvas.height <= sliceHpx * 1.03) {
          addPageCanvas(canvas);
        } else {
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          let y = 0;
          const searchRange = Math.round(36 * scale);
          while (y < canvas.height - 4) {
            let cutY = Math.min(y + sliceHpx, canvas.height);
            if (cutY < canvas.height) {
              cutY = findSafeCut(ctx, canvas.width, cutY, canvas.height, searchRange);
              if (cutY <= y + 20) cutY = Math.min(y + sliceHpx, canvas.height);
            }
            const chunkH = cutY - y;
            const pageCanvas = document.createElement('canvas');
            pageCanvas.width = canvas.width;
            pageCanvas.height = sliceHpx;
            const pctx = pageCanvas.getContext('2d');
            pctx.fillStyle = '#ffffff';
            pctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
            pctx.drawImage(canvas, 0, y, canvas.width, chunkH, 0, 0, canvas.width, chunkH);
            addPageCanvas(pageCanvas);
            y = cutY;
            await new Promise((r) => setTimeout(r, 0));
          }
        }
      }

      onProg(1, 1, 'Finalizing PDF…');
      const blob = pdf.output('blob');
      return { blob, pages: thumbs, count: thumbs.length };
    } finally {
      host.remove();
    }
  }

  G.register({
    id: 'docx-to-pdf', title: 'Document to PDF', short: 'DOCX → PDF', cat: 'Documents', icon: '📄',
    desc: 'Convert Word (.docx) documents into a PDF that matches the original file layout, fonts, colors, tables and images.',
    c: ['#436480', '#96b1c2', '#263847'],
    render(root) {
      root.innerHTML = `<div class="panel">
        <div id="slot"></div>
        <div id="info" class="muted" style="margin:10px 0"></div>
        <div class="grid2">
          <label class="f">Quality<select id="q"><option value="1.5">Standard (1.5×)</option><option value="2" selected>High (2×)</option><option value="3">Ultra (3×, sharper / larger file)</option></select></label>
          <div class="row" style="align-items:flex-end"><button class="btn primary" id="go" disabled>Convert to PDF</button><button class="btn" id="dl" disabled>Download PDF</button></div>
        </div>
        <div class="bar hidden" id="bar" style="margin-top:14px"><i></i></div>
        <p id="msg" class="muted"></p>
        <div class="thumbs" id="th"></div>
        <p class="muted" style="font-size:13px">Supports .docx (Word 2007+). Preserves original page size, margins, fonts, colors, alignment, headers/footers, tables and images. For .doc, save as .docx first. Your file never leaves your device.</p>
      </div>`;
      let file = null, result = null;
      $('#slot', root).appendChild(G.drop({ accept: '.docx', label: 'Drop a .docx document here', onFiles: (f) => {
        file = f[0];
        if (!/\.docx$/i.test(file.name)) { G.toast('Please choose a .docx file'); file = null; return; }
        $('#info', root).textContent = `${file.name} · ${G.fmtBytes(file.size)}`;
        $('#go', root).disabled = false; $('#dl', root).disabled = true;
        $('#msg', root).textContent = ''; $('#th', root).innerHTML = '';
      } }));
      $('#go', root).onclick = async () => {
        const bar = $('#bar', root);
        bar.classList.remove('hidden'); bar.firstElementChild.style.width = '5%';
        $('#go', root).disabled = true; $('#dl', root).disabled = true;
        $('#msg', root).textContent = 'Converting…';
        try {
          result = await convert(file, parseFloat($('#q', root).value), (v, max, text) => {
            bar.firstElementChild.style.width = Math.max(5, Math.round((v / max) * 100)) + '%';
            $('#msg', root).textContent = text;
          });
          $('#th', root).innerHTML = result.pages.map((p, i) => `<div><img src="${p}" alt="Page ${i + 1}"><div class="muted" style="text-align:center;font-size:12px">Page ${i + 1}</div></div>`).join('');
          $('#msg', root).textContent = `Done! ${result.count} page${result.count > 1 ? 's' : ''} · ${G.fmtBytes(result.blob.size)}`;
          $('#dl', root).disabled = false; G.toast('PDF ready!');
        } catch (e) { $('#msg', root).textContent = '⚠ ' + e.message; }
        $('#go', root).disabled = false;
      };
      $('#dl', root).onclick = () => result && G.download(result.blob, file.name.replace(/\.docx$/i, '') + '.pdf');
    },
  });
})();
