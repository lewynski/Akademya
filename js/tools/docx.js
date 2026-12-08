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

    // Tier 2: Safe layout mode (keeps original headers & footers, disables page/footnote splitter)
    try {
      onProg(0.12, 1, 'Retrying with safe layout mode…');
      host.innerHTML = '';
      await window.docx.renderAsync(buf, host, null, Object.assign({}, baseOpts, {
        breakPages: false,
        renderHeaders: true,
        renderFooters: true,
        renderFootnotes: false,
        renderEndnotes: false,
      }));
      if (host.querySelector('section.docx-orig')) return;
    } catch (e2) {
      console.warn('DOCX Tier 2 failed, retrying with sanitized XML:', e2);
    }

    // Tier 3: Sanitize problematic XML nodes and retry with headers & footers
    try {
      onProg(0.14, 1, 'Cleaning complex XML elements…');
      const cleaned = await sanitizeDocx(buf);
      host.innerHTML = '';
      await window.docx.renderAsync(cleaned, host, null, Object.assign({}, baseOpts, {
        breakPages: false,
        renderHeaders: true,
        renderFooters: true,
        renderFootnotes: false,
        renderEndnotes: false,
      }));
      if (host.querySelector('section.docx-orig')) return;
    } catch (e3) {
      console.warn('DOCX Tier 3 failed, retrying without headers/footers:', e3);
    }

    // Tier 4: Minimal safe mode without headers/footers
    try {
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
    } catch (e4) {
      console.warn('DOCX Tier 4 failed, falling back to Mammoth HTML:', e4);
    }

    // Tier 5: Final fallback via Mammoth HTML inside an A4 page container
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

    // Isolated offscreen host (absolute, not fixed, so html2canvas can capture tall sections at any y offset)
    const host = document.createElement('div');
    host.style.cssText = [
      'position:absolute', 'left:-10000px', 'top:0', 'z-index:-1', 'pointer-events:none',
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
      // Stay well below Chromium/Safari's max canvas height (~16k-32k px) so long documents never render blank
      const MAX_CANVAS_PX = 12000;

      for (let i = 0; i < sections.length; i++) {
        const sec = sections[i];
        sec.style.boxShadow = 'none';
        sec.style.margin = '0';
        sec.style.background = '#ffffff';

        const cs = getComputedStyle(sec);
        const pageWpx = sec.offsetWidth || parseFloat(cs.width) || 794;
        const minHpx = parseFloat(cs.minHeight) || 0;
        const pageHpx = minHpx > 100 ? minHpx : Math.round(pageWpx * (11 / 8.5));
        const padTop = parseFloat(cs.paddingTop) || 0;
        const padBot = parseFloat(cs.paddingBottom) || 0;
        let totalHpx = Math.max(sec.scrollHeight, sec.offsetHeight, pageHpx);

        const wPt = pageWpx * PX_TO_PT;
        const hPt = pageHpx * PX_TO_PT;
        const orientation = wPt > hPt ? 'landscape' : 'portrait';
        const sliceHpx = Math.round(pageHpx * scale);
        const searchRange = Math.round(36 * scale);

        // For multi-page sections, capture the original Word header & footer once so they repeat on EVERY page
        let hdrCanvas = null, hdrX = 0, ftrCanvas = null, ftrX = 0;
        const hasVisible = (el) => el && (el.textContent.trim().length > 0 || el.querySelector('img, svg, table, hr'));
        if (totalHpx > pageHpx * 1.03) {
          const hdrEl = sec.querySelector(':scope > header');
          const ftrEl = sec.querySelector(':scope > footer');
          if (hasVisible(hdrEl) && hdrEl.offsetWidth > 0 && hdrEl.offsetHeight > 0) {
            hdrX = hdrEl.offsetLeft;
            hdrCanvas = await window.html2canvas(hdrEl, { scale, backgroundColor: null, useCORS: true, logging: false, scrollX: 0, scrollY: 0 });
            hdrEl.style.display = 'none';
            sec.style.paddingTop = '0px';
          }
          if (hasVisible(ftrEl) && ftrEl.offsetWidth > 0 && ftrEl.offsetHeight > 0) {
            ftrX = ftrEl.offsetLeft;
            ftrCanvas = await window.html2canvas(ftrEl, { scale, backgroundColor: null, useCORS: true, logging: false, scrollX: 0, scrollY: 0 });
            ftrEl.style.display = 'none';
            sec.style.paddingBottom = '0px';
          }
          totalHpx = Math.max(sec.scrollHeight, sec.offsetHeight, pageHpx);
        }

        const hdrPadY = Math.round(Math.max(12, padTop * 0.35) * scale);
        const ftrPadY = Math.round(Math.max(12, padBot * 0.35) * scale);
        const pageSlotTop = hdrCanvas ? Math.min(Math.round(sliceHpx * 0.22), hdrPadY + hdrCanvas.height + Math.round(10 * scale)) : 0;
        const pageSlotBot = ftrCanvas ? Math.min(Math.round(sliceHpx * 0.22), ftrPadY + ftrCanvas.height + Math.round(10 * scale)) : 0;
        const bodySliceH = Math.max(Math.round(sliceHpx * 0.5), sliceHpx - pageSlotTop - pageSlotBot);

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

        const captureBand = (yCss, hCss) => window.html2canvas(sec, {
          scale,
          backgroundColor: '#ffffff',
          useCORS: true,
          logging: false,
          x: 0,
          y: yCss,
          width: pageWpx,
          height: hCss,
          scrollX: 0,
          scrollY: 0,
          windowWidth: Math.max(pageWpx + 100, 1200),
          windowHeight: Math.max(Math.ceil(hCss) + 100, 1200),
        });

        // Capture in safe vertical bands so canvas height never exceeds browser limits
        const pagesPerBand = Math.max(1, Math.floor(MAX_CANVAS_PX / bodySliceH));
        const bandCssMax = Math.ceil((pagesPerBand * bodySliceH) / scale) + 60;
        let curCssY = 0;

        while (curCssY < totalHpx - 4) {
          const remainingCss = totalHpx - curCssY;
          const isLastBand = remainingCss <= bandCssMax;
          const bandCssH = isLastBand ? remainingCss : bandCssMax;

          const secFrac = (i + curCssY / totalHpx) / sections.length;
          onProg(0.18 + secFrac * 0.8, 1, `Capturing page ${thumbs.length + 1}…`);
          await new Promise((r) => setTimeout(r, 0));

          const canvas = await captureBand(curCssY, bandCssH);

          if (isLastBand && !hdrCanvas && !ftrCanvas && canvas.height <= sliceHpx * 1.03 && curCssY === 0) {
            addPageCanvas(canvas);
            break;
          }

          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          let y = 0;
          let consumed = 0;

          while (y < canvas.height - 4) {
            const leftInBand = canvas.height - y;
            if (!isLastBand && leftInBand < bodySliceH) break;

            let cutY = Math.min(y + bodySliceH, canvas.height);
            if (cutY < canvas.height) {
              cutY = findSafeCut(ctx, canvas.width, cutY, canvas.height, searchRange);
              if (cutY <= y + 20) cutY = Math.min(y + bodySliceH, canvas.height);
            }
            const chunkH = cutY - y;
            const pageCanvas = document.createElement('canvas');
            pageCanvas.width = canvas.width;
            pageCanvas.height = sliceHpx;
            const pctx = pageCanvas.getContext('2d');
            pctx.fillStyle = '#ffffff';
            pctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
            pctx.drawImage(canvas, 0, y, canvas.width, chunkH, 0, pageSlotTop, canvas.width, chunkH);
            if (hdrCanvas) pctx.drawImage(hdrCanvas, Math.round(hdrX * scale), hdrPadY);
            if (ftrCanvas) pctx.drawImage(ftrCanvas, Math.round(ftrX * scale), sliceHpx - ftrCanvas.height - ftrPadY);
            addPageCanvas(pageCanvas);
            y = cutY;
            consumed = cutY;
            await new Promise((r) => setTimeout(r, 0));
          }

          if (consumed <= 0) {
            curCssY += bodySliceH / scale;
          } else {
            curCssY += consumed / scale;
          }
          if (isLastBand) break;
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
