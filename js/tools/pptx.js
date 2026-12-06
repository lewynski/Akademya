/* Tool 1: Presentation (.pptx) to PDF — parses OOXML and redraws every slide on a canvas */
(function () {
  const G = window.GEEK;
  const { $, esc } = G;

  /* ---------- helpers ---------- */
  const parseXml = (s) => new DOMParser().parseFromString(s, 'application/xml');
  const readXml = async (zip, p) => { const f = zip.file(p); return f ? parseXml(await f.async('string')) : null; };
  const relsPath = (p) => { const i = p.lastIndexOf('/'); return p.slice(0, i) + '/_rels/' + p.slice(i + 1) + '.rels'; };
  async function readRels(zip, p) {
    const x = await readXml(zip, relsPath(p)); const m = {};
    if (x) for (const r of x.getElementsByTagName('Relationship')) m[r.getAttribute('Id')] = { target: r.getAttribute('Target'), type: r.getAttribute('Type') };
    return m;
  }
  function resolve(base, target) {
    if (target.startsWith('/')) return target.slice(1);
    const parts = base.split('/').slice(0, -1);
    for (const seg of target.split('/')) { if (seg === '..') parts.pop(); else if (seg !== '.') parts.push(seg); }
    return parts.join('/');
  }
  const kid = (el, name) => (el ? [...el.children].find((c) => c.tagName === name) : null);
  const kids = (el, name) => (el ? [...el.children].filter((c) => c.tagName === name) : []);
  const num = (el, a, d = 0) => { const v = el && el.getAttribute(a); return v == null ? d : parseFloat(v); };

  function themeColors(x) {
    const m = {}; const cs = x && x.getElementsByTagName('a:clrScheme')[0];
    if (!cs) return m;
    for (const c of cs.children) { const v = c.firstElementChild; if (v) m[c.tagName.slice(2)] = v.getAttribute('val') || v.getAttribute('lastClr'); }
    return m;
  }
  const rgb2hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2; if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; } return [h, s, l]; };
  const hsl2rgb = (h, s, l) => { if (!s) return [l * 255, l * 255, l * 255]; const f = (p, q, t) => { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }; const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; return [f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255]; };

  /* find colour child of `node` and resolve to css colour */
  function colorOf(node, env) {
    if (!node) return null;
    const c = [...node.children].find((k) => /^a:(srgbClr|schemeClr|sysClr|prstClr)$/.test(k.tagName));
    if (!c) return null;
    let hex;
    if (c.tagName === 'a:srgbClr') hex = c.getAttribute('val');
    else if (c.tagName === 'a:sysClr') hex = c.getAttribute('lastClr') || '000000';
    else if (c.tagName === 'a:prstClr') hex = { black: '000000', white: 'FFFFFF', red: 'FF0000', blue: '0000FF', green: '00FF00', yellow: 'FFFF00' }[c.getAttribute('val')] || '000000';
    else { let n = c.getAttribute('val'); n = env.clrMap[n] || n; hex = env.theme[n] || (n === 'phClr' ? env.phClr : null) || '000000'; }
    let [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.substr(i, 2), 16));
    let lumMod = 1, lumOff = 0, tint = null, shade = null, alpha = 1;
    for (const m of c.children) {
      const v = num(m, 'val', 100000) / 100000;
      if (m.tagName === 'a:lumMod') lumMod = v; else if (m.tagName === 'a:lumOff') lumOff = v;
      else if (m.tagName === 'a:tint') tint = v; else if (m.tagName === 'a:shade') shade = v; else if (m.tagName === 'a:alpha') alpha = v;
    }
    if (lumMod !== 1 || lumOff) { let [h, s, l] = rgb2hsl(r, g, b); l = Math.min(1, Math.max(0, l * lumMod + lumOff)); [r, g, b] = hsl2rgb(h, s, l); }
    if (tint != null) { r = r * tint + 255 * (1 - tint); g = g * tint + 255 * (1 - tint); b = b * tint + 255 * (1 - tint); }
    if (shade != null) { r *= shade; g *= shade; b *= shade; }
    return `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${alpha})`;
  }

  /* fill: returns css colour, null for noFill, undefined if unspecified */
  function fillOf(spPr, env) {
    if (!spPr) return undefined;
    if (kid(spPr, 'a:noFill')) return null;
    const s = kid(spPr, 'a:solidFill'); if (s) return colorOf(s, env);
    const g = kid(spPr, 'a:gradFill'); if (g) { const gs = g.getElementsByTagName('a:gs')[0]; return gs ? colorOf(gs, env) : undefined; }
    return undefined;
  }

  /* ---------- placeholder / style inheritance ---------- */
  function phOf(sp) { const nv = kid(sp, 'p:nvSpPr') || kid(sp, 'p:nvPicPr'); const c = nv && kid(nv, 'p:nvPr'); return c ? kid(c, 'p:ph') : null; }
  function findPh(treeDoc, ph) {
    if (!treeDoc || !ph) return null;
    const type = ph.getAttribute('type'), idx = ph.getAttribute('idx');
    const sps = [...treeDoc.getElementsByTagName('p:sp')];
    let hit = idx != null && sps.find((s) => { const p = phOf(s); return p && p.getAttribute('idx') === idx; });
    if (!hit && type) { const t = type === 'ctrTitle' ? ['ctrTitle', 'title'] : [type]; for (const tt of t) { hit = sps.find((s) => { const p = phOf(s); return p && p.getAttribute('type') === tt; }); if (hit) break; } }
    if (!hit && !type && !idx) hit = sps.find((s) => { const p = phOf(s); return p && p.getAttribute('type') === 'body'; });
    return hit || null;
  }
  const xfrmOf = (sp) => { const pr = kid(sp, 'p:spPr') || kid(sp, 'p:grpSpPr'); return kid(pr, 'a:xfrm') || kid(sp, 'p:xfrm'); };

  function defRPr(env, sp, ph, lvl) {
    const out = {};
    const srcs = [];
    const own = kid(kid(sp, 'p:txBody'), 'a:lstStyle'); if (own) srcs.push(own);
    if (ph) {
      const l = findPh(env.layout, ph), m = findPh(env.master, ph);
      if (l) srcs.push(kid(kid(l, 'p:txBody'), 'a:lstStyle'));
      if (m) srcs.push(kid(kid(m, 'p:txBody'), 'a:lstStyle'));
    }
    const ts = env.master && env.master.getElementsByTagName('p:txStyles')[0];
    if (ts) { const t = ph && /title/i.test(ph.getAttribute('type') || '') ? 'p:titleStyle' : ph && !/^(sldNum|dt|ftr)$/.test(ph.getAttribute('type') || '') ? 'p:bodyStyle' : 'p:otherStyle'; srcs.push(kid(ts, t)); }
    for (const s of srcs) {
      if (!s) continue;
      const lv = kid(s, `a:lvl${lvl + 1}pPr`); if (!lv) continue;
      const d = kid(lv, 'a:defRPr');
      if (d) {
        if (out.sz == null && d.getAttribute('sz')) out.sz = num(d, 'sz') / 100;
        if (out.b == null && d.getAttribute('b') != null) out.b = d.getAttribute('b') === '1';
        if (out.color == null) { const c = colorOf(kid(d, 'a:solidFill'), env); if (c) out.color = c; }
        if (out.font == null) { const f = kid(d, 'a:latin'); if (f && f.getAttribute('typeface') && !f.getAttribute('typeface').startsWith('+')) out.font = f.getAttribute('typeface'); }
      }
      if (out.algn == null && lv.getAttribute('algn')) out.algn = lv.getAttribute('algn');
      if (out.bu == null) { if (kid(lv, 'a:buNone')) out.bu = false; else if (kid(lv, 'a:buChar')) out.bu = kid(lv, 'a:buChar').getAttribute('char'); }
      if (out.marL == null && lv.getAttribute('marL')) out.marL = num(lv, 'marL');
      if (out.indent == null && lv.getAttribute('indent')) out.indent = num(lv, 'indent');
    }
    return out;
  }

  /* ---------- text layout + drawing ---------- */
  function drawText(ctx, sp, box, env, T, ph) {
    const tx = kid(sp, 'p:txBody') || kid(sp, 'a:txBody');
    if (!tx) return;
    const bodyPr = kid(tx, 'a:bodyPr');
    let anchor = bodyPr && bodyPr.getAttribute('anchor');
    if (!anchor && ph) { const l = findPh(env.layout, ph) || findPh(env.master, ph); const bp = l && kid(kid(l, 'p:txBody'), 'a:bodyPr'); anchor = bp && bp.getAttribute('anchor'); }
    anchor = anchor || (ph && /title/i.test(ph.getAttribute('type') || '') ? 'ctr' : 't');
    const px = (e) => e * T.sx;
    const lI = px(num(bodyPr, 'lIns', 91440)), rI = px(num(bodyPr, 'rIns', 91440)), tI = px(num(bodyPr, 'tIns', 45720)), bI = px(num(bodyPr, 'bIns', 45720));
    const innerW = box.w - lI - rI, innerH = box.h - tI - bI;
    if (innerW <= 5) return;
    const na = bodyPr && kid(bodyPr, 'a:normAutofit');
    const fScaleAttr = na && na.getAttribute('fontScale') ? num(na, 'fontScale') / 100000 : 1;
    const ptPx = 12700 * T.sx;

    /* build paragraphs */
    const paras = [];
    for (const p of kids(tx, 'a:p')) {
      const pPr = kid(p, 'a:pPr'); const lvl = pPr ? num(pPr, 'lvl', 0) : 0;
      const d = defRPr(env, sp, ph, lvl);
      const isBody = ph ? !/^(title|ctrTitle|subTitle|sldNum|dt|ftr)$/.test(ph.getAttribute('type') || '') : false;
      let bu = false;
      if (pPr && kid(pPr, 'a:buNone')) bu = false;
      else if (pPr && kid(pPr, 'a:buChar')) bu = kid(pPr, 'a:buChar').getAttribute('char');
      else if (pPr && kid(pPr, 'a:buAutoNum')) bu = '#';
      else if (d.bu != null) bu = d.bu;
      else if (isBody) bu = '•';
      const runs = [];
      for (const r of p.children) {
        if (r.tagName === 'a:br') { runs.push({ br: true }); continue; }
        if (r.tagName !== 'a:r' && r.tagName !== 'a:fld') continue;
        const rPr = kid(r, 'a:rPr'); const t = kid(r, 'a:t'); if (!t) continue;
        const fc = rPr && colorOf(kid(rPr, 'a:solidFill'), env);
        const lat = rPr && kid(rPr, 'a:latin');
        runs.push({
          t: t.textContent,
          sz: rPr && rPr.getAttribute('sz') ? num(rPr, 'sz') / 100 : d.sz || 18,
          b: rPr && rPr.getAttribute('b') != null ? rPr.getAttribute('b') === '1' : !!d.b,
          i: rPr && rPr.getAttribute('i') === '1',
          u: rPr && rPr.getAttribute('u') && rPr.getAttribute('u') !== 'none',
          color: fc || d.color || env.textColor,
          font: lat && lat.getAttribute('typeface') && !lat.getAttribute('typeface').startsWith('+') ? lat.getAttribute('typeface') : d.font,
        });
      }
      const end = kid(p, 'a:endParaRPr');
      const emptySz = end && end.getAttribute('sz') ? num(end, 'sz') / 100 : d.sz || 18;
      const marL = pPr && pPr.getAttribute('marL') != null ? num(pPr, 'marL') : d.marL != null ? d.marL : bu ? 342900 * (lvl + 1) : 0;
      const indent = pPr && pPr.getAttribute('indent') != null ? num(pPr, 'indent') : d.indent != null ? d.indent : bu ? -342900 : 0;
      const spc = pPr && kid(pPr, 'a:spcBef') && kid(kid(pPr, 'a:spcBef'), 'a:spcPts');
      paras.push({ runs, bu, marL: px(marL), indent: px(indent), algn: (pPr && pPr.getAttribute('algn')) || d.algn || (ph && /ctrTitle|subTitle/.test(ph.getAttribute('type') || '') ? 'ctr' : 'l'), emptySz, spcBef: spc ? (num(spc, 'val') / 100) * ptPx : 0, buColor: null });
    }
    if (!paras.some((p) => p.runs.some((r) => r.t && r.t.trim()))) return;

    const fontStr = (r, sc) => `${r.i ? 'italic ' : ''}${r.b ? 'bold ' : ''}${Math.max(4, r.sz * ptPx * sc)}px ${r.font ? `"${r.font}", ` : ''}Calibri, "Segoe UI", Arial, sans-serif`;

    function layout(sc) {
      const lines = []; let total = 0; let n = 0;
      for (const p of paras) {
        n++;
        const firstW = innerW - p.marL - p.indent, restW = innerW - p.marL;
        let line = { items: [], w: 0, h: 0, p, first: true };
        const maxW = () => (line.first ? firstW : restW);
        const push = () => { lines.push(line); line = { items: [], w: 0, h: 0, p, first: false }; };
        let any = false;
        for (const r of p.runs) {
          if (r.br) { line.h = Math.max(line.h, r.sz * ptPx * sc * 1.2 || p.emptySz * ptPx * sc * 1.2); push(); continue; }
          ctx.font = fontStr(r, sc);
          const toks = r.t.split(/(\s+)/).filter((x) => x !== '');
          for (const tk of toks) {
            const w = ctx.measureText(tk).width;
            if (line.w + w > maxW() && line.items.length && tk.trim()) push();
            if (!line.items.length && !tk.trim()) continue;
            line.items.push({ t: tk, w, r, font: ctx.font }); line.w += w; line.h = Math.max(line.h, r.sz * ptPx * sc * 1.2); any = true;
          }
        }
        if (!any && !line.h) line.h = p.emptySz * ptPx * sc * 1.2;
        lines.push(line);
        lines[lines.length - 1].last = true;
      }
      for (const l of lines) { total += l.h + (l.first && l.p.spcBef ? l.p.spcBef * sc : 0); }
      return { lines, total };
    }

    let sc = fScaleAttr, L = layout(sc);
    let guard = 0;
    while (L.total > innerH * 1.02 && sc > fScaleAttr * 0.55 && guard++ < 12) { sc *= 0.93; L = layout(sc); }

    let y = box.y + tI;
    if (anchor === 'ctr') y += Math.max(0, (innerH - L.total) / 2); else if (anchor === 'b') y += Math.max(0, innerH - L.total);
    let autoN = {};
    ctx.textBaseline = 'alphabetic';
    for (const l of L.lines) {
      if (l.first && l.p.spcBef) y += l.p.spcBef * sc;
      const base = y + l.h * 0.82;
      const startX = box.x + lI + l.p.marL + (l.first ? l.p.indent : 0);
      const avail = innerW - l.p.marL - (l.first ? l.p.indent : 0);
      let x = startX;
      // trailing whitespace shouldn't count for alignment
      let w = l.w; for (let k = l.items.length - 1; k >= 0 && !l.items[k].t.trim(); k--) w -= l.items[k].w;
      if (l.p.algn === 'ctr') x = startX + (avail - w) / 2; else if (l.p.algn === 'r') x = startX + avail - w;
      if (l.first && l.p.bu && l.items.length) {
        const r0 = l.items[0].r; ctx.font = fontStr(r0, sc); ctx.fillStyle = r0.color;
        let ch = l.p.bu;
        if (ch === '#') { autoN[l.p.marL] = (autoN[l.p.marL] || 0) + 1; ch = autoN[l.p.marL] + '.'; }
        else if (/^[§Øüv¡]$/.test(ch)) ch = '•';
        ctx.fillText(ch, box.x + lI + l.p.marL + l.p.indent, base);
      }
      for (const it of l.items) {
        ctx.font = it.font; ctx.fillStyle = it.r.color; ctx.fillText(it.t, x, base);
        if (it.r.u) { ctx.fillRect(x, base + 2, it.w, Math.max(1, it.r.sz * ptPx * sc * 0.06)); }
        x += it.w;
      }
      y += l.h;
    }
  }

  /* ---------- shape drawing ---------- */
  function path(ctx, prst, w, h) {
    ctx.beginPath();
    if (prst === 'ellipse') ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    else if (prst === 'roundRect') { const r = Math.min(w, h) * 0.1667; ctx.moveTo(r, 0); ctx.arcTo(w, 0, w, h, r); ctx.arcTo(w, h, 0, h, r); ctx.arcTo(0, h, 0, 0, r); ctx.arcTo(0, 0, w, 0, r); ctx.closePath(); }
    else if (prst === 'triangle') { ctx.moveTo(w / 2, 0); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); }
    else if (prst === 'rtTriangle') { ctx.moveTo(0, 0); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); }
    else if (prst === 'diamond') { ctx.moveTo(w / 2, 0); ctx.lineTo(w, h / 2); ctx.lineTo(w / 2, h); ctx.lineTo(0, h / 2); ctx.closePath(); }
    else if (prst === 'rightArrow') { ctx.moveTo(0, h * .25); ctx.lineTo(w * .6, h * .25); ctx.lineTo(w * .6, 0); ctx.lineTo(w, h / 2); ctx.lineTo(w * .6, h); ctx.lineTo(w * .6, h * .75); ctx.lineTo(0, h * .75); ctx.closePath(); }
    else ctx.rect(0, 0, w, h);
  }

  async function drawTree(ctx, tree, T, env, opts) {
    for (const el of tree.children) {
      const tag = el.tagName;
      if (tag === 'p:grpSp') {
        const xf = kid(kid(el, 'p:grpSpPr'), 'a:xfrm'); if (!xf) continue;
        const off = kid(xf, 'a:off'), ext = kid(xf, 'a:ext'), cho = kid(xf, 'a:chOff'), che = kid(xf, 'a:chExt');
        const cw = num(che, 'cx', 1) || 1, ch = num(che, 'cy', 1) || 1;
        const nT = { sx: T.sx * (num(ext, 'cx') / cw), sy: T.sy * (num(ext, 'cy') / ch) };
        nT.ox = T.ox + T.sx * num(off, 'x') - nT.sx * num(cho, 'x'); nT.oy = T.oy + T.sy * num(off, 'y') - nT.sy * num(cho, 'y');
        nT.base = T.base;
        await drawTree(ctx, el, nT, env, opts);
      } else if (tag === 'p:sp' || tag === 'p:cxnSp' || tag === 'p:pic' || tag === 'p:graphicFrame') {
        try { await drawShape(ctx, el, T, env, opts); } catch (e) { console.warn('shape skipped', e); }
      }
    }
  }

  async function drawShape(ctx, sp, T, env, opts) {
    const tag = sp.tagName;
    const ph = phOf(sp);
    if (opts.layer && ph) return; // placeholders on master/layout are not drawn on slides
    if (ph && /^(sldNum|dt|ftr)$/.test(ph.getAttribute('type') || '')) { if (!opts.layer && !(kid(sp, 'p:txBody') && sp.textContent.trim())) return; }
    const spPr = kid(sp, 'p:spPr');
    let xfrm = xfrmOf(sp);
    if (!xfrm && ph) { const l = findPh(env.layout, ph), m = findPh(env.master, ph); xfrm = (l && xfrmOf(l)) || (m && xfrmOf(m)); }
    if (!xfrm) return;
    const off = kid(xfrm, 'a:off') || kid(xfrm, 'p:off'), ext = kid(xfrm, 'a:ext') || kid(xfrm, 'p:ext');
    if (!off || !ext) return;
    const box = { x: T.ox + T.sx * num(off, 'x'), y: T.oy + T.sy * num(off, 'y'), w: T.sx * num(ext, 'cx'), h: T.sy * num(ext, 'cy') };
    const rot = (num(xfrm, 'rot') / 60000) * Math.PI / 180;
    ctx.save();
    if (rot) { ctx.translate(box.x + box.w / 2, box.y + box.h / 2); ctx.rotate(rot); ctx.translate(-box.w / 2, -box.h / 2); }
    else ctx.translate(box.x, box.y);
    const dbox = { x: 0, y: 0, w: box.w, h: box.h };

    if (tag === 'p:pic') {
      const blip = sp.getElementsByTagName('a:blip')[0];
      const rid = blip && blip.getAttribute('r:embed');
      const img = rid && (await env.image(rid));
      if (img) {
        const sr = sp.getElementsByTagName('a:srcRect')[0];
        const l = sr ? num(sr, 'l') / 100000 : 0, t = sr ? num(sr, 't') / 100000 : 0, r = sr ? num(sr, 'r') / 100000 : 0, b = sr ? num(sr, 'b') / 100000 : 0;
        const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
        ctx.save();
        if (xfrm.getAttribute('flipH') === '1') { ctx.translate(box.w, 0); ctx.scale(-1, 1); }
        if (xfrm.getAttribute('flipV') === '1') { ctx.translate(0, box.h); ctx.scale(1, -1); }
        ctx.drawImage(img, iw * l, ih * t, iw * (1 - l - r), ih * (1 - t - b), 0, 0, box.w, box.h);
        ctx.restore();
      }
    } else if (tag === 'p:graphicFrame') {
      const tbl = sp.getElementsByTagName('a:tbl')[0];
      if (tbl) await drawTable(ctx, tbl, dbox, T, env);
      else { ctx.strokeStyle = '#bbb'; ctx.setLineDash([8, 6]); ctx.strokeRect(0, 0, box.w, box.h); ctx.setLineDash([]); ctx.fillStyle = '#888'; ctx.font = `${Math.max(12, box.h * 0.08)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('[chart / diagram]', box.w / 2, box.h / 2); ctx.textAlign = 'left'; }
    } else {
      const geom = spPr && kid(spPr, 'a:prstGeom'); const prst = geom ? geom.getAttribute('prst') : spPr && kid(spPr, 'a:custGeom') ? 'rect' : null;
      const style = kid(sp, 'p:style');
      let fill = fillOf(spPr, env);
      if (fill === undefined && style) { const fr = kid(style, 'a:fillRef'); if (fr && num(fr, 'idx') > 0) fill = colorOf(fr, env); }
      let stroke = null, lw = 0;
      const ln = spPr && kid(spPr, 'a:ln');
      if (ln && kid(ln, 'a:solidFill')) { stroke = colorOf(kid(ln, 'a:solidFill'), env); lw = (num(ln, 'w', 12700)) * T.sx; }
      else if (!ln && style) { const lr = kid(style, 'a:lnRef'); if (lr && num(lr, 'idx') > 0 && tag === 'p:cxnSp') { stroke = colorOf(lr, env); lw = 12700 * T.sx; } }
      if (tag === 'p:cxnSp' || prst === 'line' || prst === 'straightConnector1') {
        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1, lw); ctx.beginPath(); ctx.moveTo(xfrm.getAttribute('flipH') === '1' ? box.w : 0, xfrm.getAttribute('flipV') === '1' ? box.h : 0); ctx.lineTo(xfrm.getAttribute('flipH') === '1' ? 0 : box.w, xfrm.getAttribute('flipV') === '1' ? 0 : box.h); ctx.stroke(); }
      } else if (prst || ph) {
        if (fill) { path(ctx, prst, box.w, box.h); ctx.fillStyle = fill; ctx.fill(); }
        if (stroke && prst) { path(ctx, prst, box.w, box.h); ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1, lw); ctx.stroke(); }
      }
      if (!opts.layer || sp.textContent.trim()) {
        const fontRef = style && kid(style, 'a:fontRef');
        const e2 = fontRef && colorOf(fontRef, env) ? Object.assign({}, env, { textColor: colorOf(fontRef, env) }) : env;
        drawText(ctx, sp, dbox, e2, T, ph);
      }
    }
    ctx.restore();
  }

  async function drawTable(ctx, tbl, box, T, env) {
    const cols = kids(kid(tbl, 'a:tblGrid'), 'a:gridCol').map((c) => num(c, 'w') * T.sx);
    let y = 0; let ri = 0;
    const first = kid(kid(tbl, 'a:tblPr'), null) || null;
    const hdr = kid(tbl, 'a:tblPr') && kid(tbl, 'a:tblPr').getAttribute('firstRow') === '1';
    for (const tr of kids(tbl, 'a:tr')) {
      const h = num(tr, 'h') * T.sy; let x = 0; let ci = 0;
      for (const tc of kids(tr, 'a:tc')) {
        const w = cols[ci] || 0; const span = num(tc, 'gridSpan', 1);
        let ww = w; for (let k = 1; k < span; k++) ww += cols[ci + k] || 0;
        ci += span;
        if (tc.getAttribute('hMerge') === '1' || tc.getAttribute('vMerge') === '1') { x += w; continue; }
        const tcPr = kid(tc, 'a:tcPr');
        let f = fillOf(tcPr, env);
        if (f === undefined) f = hdr && ri === 0 ? (env.theme.accent1 ? '#' + env.theme.accent1 : '#4472c4') : ri % 2 ? 'rgba(0,0,0,.04)' : 'rgba(0,0,0,.09)';
        if (f) { ctx.fillStyle = f; ctx.fillRect(x, y, ww, h); }
        ctx.strokeStyle = '#999'; ctx.lineWidth = 1; ctx.strokeRect(x, y, ww, h);
        const e2 = hdr && ri === 0 && fillOf(tcPr, env) === undefined ? Object.assign({}, env, { textColor: '#fff' }) : env;
        const fake = { children: [], tagName: 'p:sp' };
        const tb = kid(tc, 'a:txBody');
        drawText(ctx, { __tx: tb, children: [tb], tagName: 'p:sp' }, { x, y, w: ww, h }, e2, T, null);
        x += w;
      }
      y += h; ri++;
    }
  }

  /* ---------- main converter ---------- */
  async function convert(file, scaleW, onProgress) {
    await Promise.all([G.lib('jszip'), G.lib('jspdf')]);
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const pres = await readXml(zip, 'ppt/presentation.xml');
    if (!pres) throw new Error('This does not look like a valid .pptx file.');
    const sz = pres.getElementsByTagName('p:sldSz')[0];
    const cx = num(sz, 'cx', 9144000), cy = num(sz, 'cy', 6858000);
    const prels = await readRels(zip, 'ppt/presentation.xml');
    const ids = [...pres.getElementsByTagName('p:sldId')].map((s) => s.getAttribute('r:id'));
    const slidePaths = ids.map((id) => resolve('ppt/presentation.xml', prels[id].target));
    if (!slidePaths.length) throw new Error('No slides found in this file.');
    const S = scaleW / cx; const W = Math.round(scaleW), H = Math.round(cy * S);
    const imgCache = {};
    const loadImg = async (path) => {
      if (path in imgCache) return imgCache[path];
      const f = zip.file(path); if (!f) return (imgCache[path] = null);
      const ext = path.split('.').pop().toLowerCase();
      const type = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp', bmp: 'image/bmp' }[ext];
      if (!type) return (imgCache[path] = null);
      const url = URL.createObjectURL(new Blob([await f.async('arraybuffer')], { type }));
      return (imgCache[path] = await new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url; }));
    };

    const pages = []; let pdf = null;
    for (let i = 0; i < slidePaths.length; i++) {
      onProgress(i, slidePaths.length);
      const sPath = slidePaths[i];
      const slide = await readXml(zip, sPath);
      const srels = await readRels(zip, sPath);
      const lRel = Object.values(srels).find((r) => /slideLayout$/.test(r.type));
      const lPath = lRel && resolve(sPath, lRel.target);
      const layout = lPath ? await readXml(zip, lPath) : null;
      const lrels = lPath ? await readRels(zip, lPath) : {};
      const mRel = Object.values(lrels).find((r) => /slideMaster$/.test(r.type));
      const mPath = mRel && resolve(lPath, mRel.target);
      const master = mPath ? await readXml(zip, mPath) : null;
      const mrels = mPath ? await readRels(zip, mPath) : {};
      const tRel = Object.values(mrels).find((r) => /theme$/.test(r.type));
      const theme = tRel ? themeColors(await readXml(zip, resolve(mPath, tRel.target))) : {};
      const cm = master && master.getElementsByTagName('p:clrMap')[0];
      const clrMap = { bg1: 'lt1', tx1: 'dk1', bg2: 'lt2', tx2: 'dk2' };
      if (cm) for (const a of cm.attributes) clrMap[a.name] = a.value;
      const baseEnv = { theme, clrMap, layout, master, textColor: null };
      baseEnv.textColor = colorOf({ children: [{ tagName: 'a:schemeClr', getAttribute: () => 'tx1', children: [] }] }, baseEnv) || '#000';

      const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext('2d');
      // background: slide → layout → master
      let bg = null;
      for (const d of [slide, layout, master]) {
        if (!d) continue; const b = d.getElementsByTagName('p:bg')[0]; if (!b) continue;
        const bp = kid(b, 'p:bgPr'); if (bp) { bg = fillOf(bp, baseEnv); if (bg) break; }
        const br = kid(b, 'p:bgRef'); if (br) { bg = colorOf(br, baseEnv); if (bg) break; }
      }
      ctx.fillStyle = bg || '#ffffff'; ctx.fillRect(0, 0, W, H);

      const T0 = { ox: 0, oy: 0, sx: S, sy: S };
      const mkImage = (docPath, rels) => async (rid) => { const r = rels[rid]; return r ? loadImg(resolve(docPath, r.target)) : null; };
      const draw = async (doc, rels, docPath, layer) => {
        if (!doc) return; const tree = doc.getElementsByTagName('p:spTree')[0]; if (!tree) return;
        const env = Object.assign({}, baseEnv, { image: mkImage(docPath, rels) });
        await drawTree(ctx, tree, T0, env, { layer });
      };
      if (master && !(layout && layout.documentElement.getAttribute('showMasterSp') === '0')) await draw(master, mrels, mPath, true);
      if (layout && !(slide.documentElement.getAttribute('showMasterSp') === '0')) await draw(layout, lrels, lPath, true);
      await draw(slide, srels, sPath, false);

      const data = canvas.toDataURL('image/jpeg', 0.92);
      pages.push(data);
      if (!pdf) pdf = new jspdf.jsPDF({ orientation: W >= H ? 'l' : 'p', unit: 'px', format: [W, H], compress: true, hotfixes: ['px_scaling'] });
      else pdf.addPage([W, H], W >= H ? 'l' : 'p');
      pdf.addImage(data, 'JPEG', 0, 0, W, H, undefined, 'FAST');
    }
    onProgress(slidePaths.length, slidePaths.length);
    return { blob: pdf.output('blob'), pages };
  }

  G.register({
    id: 'ppt-to-pdf', title: 'Presentation to PDF', short: 'PPT → PDF', cat: 'Documents', icon: '📊',
    desc: 'Convert PowerPoint (.pptx) slides into a clean PDF — one slide per page.',
    c: ['#e8452c', '#ff7a3c', '#7a1e0e'],
    render(root) {
      root.innerHTML = `<div class="panel">
        <div id="slot"></div>
        <div id="info" class="muted" style="margin:10px 0"></div>
        <div class="grid2">
          <label class="f">Quality<select id="q"><option value="1280">Standard (1280 px)</option><option value="1920" selected>High (1920 px)</option><option value="2560">Ultra (2560 px, bigger file)</option></select></label>
          <div class="row" style="align-items:flex-end"><button class="btn primary" id="go" disabled>Convert to PDF</button><button class="btn" id="dl" disabled>Download PDF</button></div>
        </div>
        <div class="bar hidden" id="bar" style="margin-top:14px"><i></i></div>
        <p id="msg" class="muted"></p>
        <div class="thumbs" id="th"></div>
        <p class="muted" style="font-size:13px">Supports .pptx (PowerPoint 2007+). Text, shapes, tables, pictures and backgrounds are redrawn; charts, SmartArt, animations and embedded video are approximated. For .ppt/.odp, save as .pptx first.</p>
      </div>`;
      let file = null, result = null;
      $('#slot', root).appendChild(G.drop({ accept: '.pptx', label: 'Drop a .pptx presentation here', onFiles: (f) => {
        file = f[0];
        if (!/\.pptx$/i.test(file.name)) { G.toast('Please choose a .pptx file'); file = null; return; }
        $('#info', root).textContent = `${file.name} · ${G.fmtBytes(file.size)}`; $('#go', root).disabled = false; $('#dl', root).disabled = true; $('#th', root).innerHTML = '';
      } }));
      $('#go', root).onclick = async () => {
        const bar = $('#bar', root); bar.classList.remove('hidden'); $('#go', root).disabled = true; $('#msg', root).textContent = 'Converting…';
        try {
          result = await convert(file, parseInt($('#q', root).value), (i, n) => { bar.firstElementChild.style.width = (i / n) * 100 + '%'; $('#msg', root).textContent = i < n ? `Rendering slide ${i + 1} of ${n}…` : 'Done!'; });
          $('#th', root).innerHTML = result.pages.map((p, i) => `<div><img src="${p}" alt="Slide ${i + 1}"><div class="muted" style="text-align:center;font-size:12px">Slide ${i + 1}</div></div>`).join('');
          $('#dl', root).disabled = false; G.toast('PDF ready!');
        } catch (e) { $('#msg', root).textContent = '⚠ ' + e.message; }
        $('#go', root).disabled = false;
      };
      $('#dl', root).onclick = () => result && G.download(result.blob, file.name.replace(/\.pptx$/i, '') + '.pdf');
    },
  });
})();
