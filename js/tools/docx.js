/* Tool: Document (.docx) to PDF — mammoth converts Word to HTML, then jsPDF lays it out as real, selectable text */
(function () {
  const G = window.GEEK;
  const { $ } = G;

  const SIZES = { h1: 22, h2: 18, h3: 15, h4: 13, h5: 12, h6: 11, p: 11 };

  async function convert(file, opt, onProg) {
    await Promise.all([G.lib('mammoth'), G.lib('jspdf')]);
    onProg('Reading document…');
    const res = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
    const dom = new DOMParser().parseFromString('<body>' + res.value + '</body>', 'text/html').body;

    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'pt', format: opt.format, orientation: 'portrait' });
    const PW = pdf.internal.pageSize.getWidth(), PH = pdf.internal.pageSize.getHeight();
    const M = opt.margin, CW = PW - M * 2;
    let y = M;
    const base = opt.size, font = opt.font;

    const newPage = () => { pdf.addPage(); y = M; };
    const need = (h) => { if (y + h > PH - M) newPage(); };

    /* flatten inline content into styled words */
    function runs(node, st, out) {
      node.childNodes.forEach((n) => {
        if (n.nodeType === 3) {
          n.textContent.split(/(\s+)/).forEach((w) => { if (w) out.push({ t: w, b: st.b, i: st.i }); });
        } else if (n.nodeType === 1) {
          const tag = n.tagName.toLowerCase();
          if (tag === 'br') out.push({ br: true });
          else if (tag === 'img') out.push({ img: n.getAttribute('src') });
          else runs(n, { b: st.b || /^(strong|b|th)$/.test(tag), i: st.i || /^(em|i)$/.test(tag) }, out);
        }
      });
      return out;
    }

    const fontStyle = (r) => (r.b && r.i ? 'bolditalic' : r.b ? 'bold' : r.i ? 'italic' : 'normal');

    function imgSize(src) {
      return new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
    }

    async function para(node, o = {}) {
      const size = o.size || base, lh = size * 1.4, x0 = M + (o.indent || 0), width = CW - (o.indent || 0);
      const items = runs(node, { b: o.bold || false, i: false }, []);
      let line = [], lw = 0;
      const flush = () => {
        if (!line.length && !o.force) return;
        need(lh);
        let x = x0;
        // trim trailing whitespace
        while (line.length && /^\s+$/.test(line[line.length - 1].t)) line.pop();
        for (const r of line) {
          pdf.setFont(font, fontStyle(r)); pdf.setFontSize(size);
          pdf.text(r.t, x, y + size, { baseline: 'alphabetic' });
          x += pdf.getTextWidth(r.t);
        }
        y += lh; line = []; lw = 0;
      };
      if (o.bullet) {
        need(lh); pdf.setFont(font, 'normal'); pdf.setFontSize(size);
        pdf.text(o.bullet, x0 - 16, y + size);
      }
      for (const r of items) {
        if (r.br) { flush(); continue; }
        if (r.img) {
          flush();
          const im = await imgSize(r.img);
          if (im) {
            let w = Math.min(im.naturalWidth * 0.75, CW), h = (im.naturalHeight / im.naturalWidth) * w;
            if (h > PH - M * 2) { h = PH - M * 2; w = (im.naturalWidth / im.naturalHeight) * h; }
            need(h);
            try { pdf.addImage(r.img, /png/i.test(r.img.slice(0, 20)) ? 'PNG' : 'JPEG', x0, y, w, h); } catch (e) { /* unsupported image: skip */ }
            y += h + 6;
          }
          continue;
        }
        pdf.setFont(font, fontStyle(r)); pdf.setFontSize(size);
        const w = pdf.getTextWidth(r.t);
        if (lw + w > width && line.length && !/^\s+$/.test(r.t)) flush();
        if (!line.length && /^\s+$/.test(r.t)) continue;
        line.push(r); lw += w;
      }
      flush();
      y += o.after != null ? o.after : size * 0.5;
    }

    async function block(el, depth = 0, listCtx = null) {
      const tag = el.tagName.toLowerCase();
      if (SIZES[tag] && tag !== 'p') { y += 4; await para(el, { size: SIZES[tag] * (base / 11), bold: true, after: 6 }); return; }
      if (tag === 'p') { if (!el.textContent.trim() && !el.querySelector('img')) { y += base * 0.6; return; } await para(el); return; }
      if (tag === 'ul' || tag === 'ol') {
        let n = 1;
        for (const li of el.children) {
          const marker = tag === 'ol' ? n++ + '.' : '•';
          const clone = li.cloneNode(true);
          const subs = [...clone.querySelectorAll(':scope > ul, :scope > ol')]; subs.forEach((s) => s.remove());
          await para(clone, { indent: 20 + depth * 18, bullet: marker, after: 2 });
          for (const s of subs) await block(s, depth + 1);
        }
        y += base * 0.4; return;
      }
      if (tag === 'table') {
        for (const tr of el.querySelectorAll('tr')) {
          const cells = [...tr.children];
          const colW = CW / Math.max(1, cells.length), lh = base * 1.4;
          const wrapped = cells.map((c) => { pdf.setFont(font, /th/i.test(c.tagName) ? 'bold' : 'normal'); pdf.setFontSize(base); return pdf.splitTextToSize(c.textContent.trim(), colW - 8); });
          const rows = Math.max(1, ...wrapped.map((w) => w.length)), h = rows * lh + 6;
          need(h);
          cells.forEach((c, i) => {
            pdf.setDrawColor(150); pdf.rect(M + i * colW, y, colW, h);
            pdf.setFont(font, /th/i.test(c.tagName) ? 'bold' : 'normal'); pdf.setFontSize(base);
            pdf.text(wrapped[i], M + i * colW + 4, y + base + 3);
          });
          y += h;
        }
        y += base; return;
      }
      if (el.children.length) { for (const c of el.children) await block(c, depth); } else if (el.textContent.trim()) await para(el);
    }

    const kids = [...dom.children]; const total = kids.length;
    for (let i = 0; i < total; i++) {
      await block(kids[i]);
      if (i % 20 === 0) { onProg(`Laying out page ${pdf.getNumberOfPages()}…`); await new Promise((r) => setTimeout(r)); }
    }
    if (!total) throw new Error('This document appears to be empty.');
    // page numbers
    if (opt.numbers) {
      const n = pdf.getNumberOfPages();
      for (let p = 1; p <= n; p++) { pdf.setPage(p); pdf.setFont(font, 'normal'); pdf.setFontSize(9); pdf.setTextColor(120); pdf.text(`${p} / ${n}`, PW / 2, PH - M / 2, { align: 'center' }); }
    }
    return { blob: pdf.output('blob'), pages: pdf.getNumberOfPages(), warnings: res.messages.length };
  }

  G.register({
    id: 'docx-to-pdf', title: 'Document to PDF', short: 'DOCX → PDF', cat: 'Documents', icon: '📄',
    desc: 'Convert Word (.docx) documents into a PDF with selectable text, headings, lists, tables and images.',
    c: ['#436480', '#96b1c2', '#263847'],
    render(root) {
      root.innerHTML = `<div class="panel">
        <div id="slot"></div>
        <div id="info" class="muted" style="margin:10px 0"></div>
        <div class="grid2">
          <label class="f">Page size<select id="fmt"><option value="a4" selected>A4</option><option value="letter">Letter</option><option value="legal">Legal</option></select></label>
          <label class="f">Font<select id="fnt"><option value="helvetica" selected>Sans (Helvetica)</option><option value="times">Serif (Times)</option><option value="courier">Mono (Courier)</option></select></label>
          <label class="f">Font size<select id="sz"><option>10</option><option selected>11</option><option>12</option><option>14</option></select></label>
          <label class="f">Margins<select id="mg"><option value="40">Narrow</option><option value="56" selected>Normal</option><option value="72">Wide</option></select></label>
        </div>
        <label class="f" style="flex-direction:row;gap:8px;align-items:center"><input type="checkbox" id="pn" checked> Add page numbers</label>
        <div class="row" style="margin-top:10px"><button class="btn primary" id="go" disabled>Convert to PDF</button><button class="btn" id="dl" disabled>Download PDF</button></div>
        <p id="msg" class="muted"></p>
        <p class="muted" style="font-size:13px">Supports .docx (Word 2007+). Text, headings, bold/italic, lists, tables and pictures are kept. Fonts are standardised and complex layout (columns, text boxes, headers/footers) is simplified. For .doc, save as .docx first. Your file never leaves your device.</p>
      </div>`;
      let file = null, result = null;
      $('#slot', root).appendChild(G.drop({ accept: '.docx', label: 'Drop a .docx document here', onFiles: (f) => {
        file = f[0];
        if (!/\.docx$/i.test(file.name)) { G.toast('Please choose a .docx file'); file = null; return; }
        $('#info', root).textContent = `${file.name} · ${G.fmtBytes(file.size)}`; $('#go', root).disabled = false; $('#dl', root).disabled = true; $('#msg', root).textContent = '';
      } }));
      $('#go', root).onclick = async () => {
        $('#go', root).disabled = true; $('#msg', root).textContent = 'Converting…';
        try {
          result = await convert(file, {
            format: $('#fmt', root).value, font: $('#fnt', root).value, size: parseInt($('#sz', root).value),
            margin: parseInt($('#mg', root).value), numbers: $('#pn', root).checked,
          }, (m) => ($('#msg', root).textContent = m));
          $('#msg', root).textContent = `Done! ${result.pages} page${result.pages > 1 ? 's' : ''} · ${G.fmtBytes(result.blob.size)}`;
          $('#dl', root).disabled = false; G.toast('PDF ready!');
        } catch (e) { $('#msg', root).textContent = '⚠ ' + e.message; }
        $('#go', root).disabled = false;
      };
      $('#dl', root).onclick = () => result && G.download(result.blob, file.name.replace(/\.docx$/i, '') + '.pdf');
    },
  });
})();
