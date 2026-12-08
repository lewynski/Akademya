/* Tool 1: Presentation (.pptx) to PDF — high-fidelity OOXML canvas renderer preserving original slide layout, backgrounds, gradients, shapes, images, tables & typography */
(function () {
  const G = window.GEEK;
  const { $ } = G;

  /* ---------- XML & path helpers ---------- */
  const parseXml = (s) => new DOMParser().parseFromString(s, 'application/xml');
  const readXml = async (zip, p) => { const f = zip.file(p); return f ? parseXml(await f.async('string')) : null; };
  const relsPath = (p) => { const i = p.lastIndexOf('/'); return p.slice(0, i) + '/_rels/' + p.slice(i + 1) + '.rels'; };
  async function readRels(zip, p) {
    const x = await readXml(zip, relsPath(p)); const m = {};
    if (x) for (const r of x.getElementsByTagName('Relationship')) m[r.getAttribute('Id')] = { target: r.getAttribute('Target'), type: r.getAttribute('Type') };
    return m;
  }
  function resolve(base, target) {
    if (!target) return '';
    if (target.startsWith('/')) return target.slice(1);
    const parts = base.split('/').slice(0, -1);
    for (const seg of target.split('/')) { if (seg === '..') parts.pop(); else if (seg !== '.') parts.push(seg); }
    return parts.join('/');
  }
  const kid = (el, name) => (el ? [...el.children].find((c) => c.tagName === name) : null);
  const kids = (el, name) => (el ? [...el.children].filter((c) => c.tagName === name) : []);
  const num = (el, a, d = 0) => { const v = el && el.getAttribute(a); if (v == null || v === '') return d; const n = parseFloat(v); return Number.isNaN(n) ? d : n; };

  /* ---------- theme colors & fonts ---------- */
  function themeColors(x) {
    const m = {}; const cs = x && x.getElementsByTagName('a:clrScheme')[0];
    if (!cs) return m;
    for (const c of cs.children) { const v = c.firstElementChild; if (v) m[c.tagName.slice(2)] = v.getAttribute('val') || v.getAttribute('lastClr'); }
    return m;
  }
  function themeFonts(x) {
    const out = { major: null, minor: null };
    const fs = x && x.getElementsByTagName('a:fontScheme')[0];
    if (!fs) return out;
    const mj = kid(fs, 'a:majorFont'), mn = kid(fs, 'a:minorFont');
    const mjL = mj && kid(mj, 'a:latin'), mnL = mn && kid(mn, 'a:latin');
    if (mjL && mjL.getAttribute('typeface')) out.major = mjL.getAttribute('typeface');
    if (mnL && mnL.getAttribute('typeface')) out.minor = mnL.getAttribute('typeface');
    return out;
  }
  function resolveFont(tf, env) {
    if (!tf) return null;
    if (tf === '+mj-lt' || tf === '+mj-ea' || tf === '+mj-cs') return env.fonts.major;
    if (tf === '+mn-lt' || tf === '+mn-ea' || tf === '+mn-cs') return env.fonts.minor;
    return tf.startsWith('+') ? env.fonts.minor : tf;
  }

  const rgb2hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2; if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; } return [h, s, l]; };
  const hsl2rgb = (h, s, l) => { if (!s) return [l * 255, l * 255, l * 255]; const f = (p, q, t) => { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }; const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; return [f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255]; };

  const PRST_CLR = {
    black: '000000', white: 'FFFFFF', red: 'FF0000', blue: '0000FF', green: '008000', lime: '00FF00',
    yellow: 'FFFF00', cyan: '00FFFF', magenta: 'FF00FF', gray: '808080', grey: '808080', silver: 'C0C0C0',
    ltGray: 'D3D3D3', dkGray: 'A9A9A9', orange: 'FFA500', purple: '800080', navy: '000080', teal: '008080',
    maroon: '800000', olive: '808000', gold: 'FFD700', brown: 'A52A2A', pink: 'FFC0CB',
  };

  function colorOf(node, env) {
    if (!node) return null;
    const c = [...node.children].find((k) => /^a:(srgbClr|schemeClr|sysClr|prstClr)$/.test(k.tagName));
    if (!c) return null;
    let hex;
    if (c.tagName === 'a:srgbClr') hex = c.getAttribute('val');
    else if (c.tagName === 'a:sysClr') hex = c.getAttribute('lastClr') || '000000';
    else if (c.tagName === 'a:prstClr') hex = PRST_CLR[c.getAttribute('val')] || '000000';
    else { let n = c.getAttribute('val'); n = env.clrMap[n] || n; hex = env.theme[n] || (n === 'phClr' ? env.phClr : null) || '000000'; }
    if (!hex || hex.length < 6) hex = '000000';
    let [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.substr(i, 2), 16));
    let lumMod = 1, lumOff = 0, tint = null, shade = null, satMod = 1, alpha = 1;
    for (const m of c.children) {
      const v = num(m, 'val', 100000) / 100000;
      if (m.tagName === 'a:lumMod') lumMod = v;
      else if (m.tagName === 'a:lumOff') lumOff = v;
      else if (m.tagName === 'a:tint') tint = v;
      else if (m.tagName === 'a:shade') shade = v;
      else if (m.tagName === 'a:satMod') satMod = v;
      else if (m.tagName === 'a:alpha') alpha = v;
    }
    if (lumMod !== 1 || lumOff || satMod !== 1) {
      let [h, s, l] = rgb2hsl(r, g, b);
      s = Math.min(1, Math.max(0, s * satMod));
      l = Math.min(1, Math.max(0, l * lumMod + lumOff));
      [r, g, b] = hsl2rgb(h, s, l);
    }
    if (tint != null) { r = r * tint + 255 * (1 - tint); g = g * tint + 255 * (1 - tint); b = b * tint + 255 * (1 - tint); }
    if (shade != null) { r *= shade; g *= shade; b *= shade; }
    return `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${alpha})`;
  }

  /* ---------- fills (solid, linear/radial gradient, picture) ---------- */
  function parseFill(spPr, env) {
    if (!spPr) return undefined;
    if (kid(spPr, 'a:noFill')) return null;
    const s = kid(spPr, 'a:solidFill');
    if (s) return { type: 'solid', color: colorOf(s, env) };
    const g = kid(spPr, 'a:gradFill');
    if (g) {
      const stops = [...g.getElementsByTagName('a:gs')]
        .map((gs) => ({ pos: Math.min(1, Math.max(0, num(gs, 'pos') / 100000)), color: colorOf(gs, env) }))
        .filter((st) => st.color)
        .sort((a, b) => a.pos - b.pos);
      if (!stops.length) return undefined;
      const lin = kid(g, 'a:lin');
      const pathEl = kid(g, 'a:path');
      return {
        type: 'grad',
        kind: pathEl ? 'radial' : 'linear',
        ang: lin ? num(lin, 'ang') / 60000 : 0,
        stops,
      };
    }
    const bf = kid(spPr, 'a:blipFill');
    if (bf) {
      const blip = kid(bf, 'a:blip');
      const rid = blip && blip.getAttribute('r:embed');
      if (rid) return { type: 'blip', rid, srcRect: kid(bf, 'a:srcRect'), tile: !!kid(bf, 'a:tile') };
    }
    return undefined;
  }

  function makeCanvasFill(ctx, fill, w, h) {
    if (!fill) return null;
    if (fill.type === 'solid') return fill.color;
    if (fill.type === 'grad') {
      let grd;
      if (fill.kind === 'radial') {
        grd = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) / 2);
      } else {
        const rad = (fill.ang * Math.PI) / 180;
        const dx = Math.cos(rad), dy = Math.sin(rad);
        const half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
        grd = ctx.createLinearGradient(w / 2 - dx * half, h / 2 - dy * half, w / 2 + dx * half, h / 2 + dy * half);
      }
      for (const st of fill.stops) grd.addColorStop(st.pos, st.color);
      return grd;
    }
    return null;
  }

  async function drawBlipFill(ctx, fill, w, h, env) {
    if (!fill || fill.type !== 'blip' || !env.image) return false;
    const img = await env.image(fill.rid);
    if (!img) return false;
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    if (!iw || !ih) return false;
    if (fill.tile) {
      const pat = ctx.createPattern(img, 'repeat');
      if (pat) { ctx.fillStyle = pat; ctx.fillRect(0, 0, w, h); return true; }
    }
    const sr = fill.srcRect;
    const l = sr ? num(sr, 'l') / 100000 : 0, t = sr ? num(sr, 't') / 100000 : 0;
    const r = sr ? num(sr, 'r') / 100000 : 0, b = sr ? num(sr, 'b') / 100000 : 0;
    const sx = iw * l, sy = ih * t, sw = Math.max(1, iw * (1 - l - r)), sh = Math.max(1, ih * (1 - t - b));
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
    return true;
  }

  /* ---------- outer shadow ---------- */
  function applyShadow(ctx, spPr, env, T) {
    const eff = spPr && kid(spPr, 'a:effectLst');
    const sh = eff && kid(eff, 'a:outerShdw');
    if (!sh) return false;
    const col = colorOf(sh, env);
    if (!col) return false;
    const blur = num(sh, 'blurRad', 0) * T.sx;
    const dist = num(sh, 'dist', 0) * T.sx;
    const dir = (num(sh, 'dir', 0) / 60000) * Math.PI / 180;
    ctx.shadowColor = col;
    ctx.shadowBlur = blur;
    ctx.shadowOffsetX = Math.cos(dir) * dist;
    ctx.shadowOffsetY = Math.sin(dir) * dist;
    return true;
  }
  function clearShadow(ctx) { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0; }

  /* ---------- line style & dashes ---------- */
  function lineDash(ln, lw) {
    const pd = ln && kid(ln, 'a:prstDash');
    const v = pd && pd.getAttribute('val');
    if (!v || v === 'solid') return [];
    const u = Math.max(1, lw);
    if (v === 'dot' || v === 'sysDot') return [u, u * 2];
    if (v === 'dash' || v === 'sysDash') return [u * 4, u * 3];
    if (v === 'lgDash') return [u * 8, u * 3];
    if (v === 'dashDot' || v === 'sysDashDot') return [u * 4, u * 2, u, u * 2];
    if (v === 'lgDashDot') return [u * 8, u * 2, u, u * 2];
    return [u * 4, u * 3];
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
      const lv = kid(s, `a:lvl${lvl + 1}pPr`) || kid(s, 'a:defPPr'); if (!lv) continue;
      const d = kid(lv, 'a:defRPr');
      if (d) {
        if (out.sz == null && d.getAttribute('sz')) out.sz = num(d, 'sz') / 100;
        if (out.b == null && d.getAttribute('b') != null) out.b = d.getAttribute('b') === '1';
        if (out.i == null && d.getAttribute('i') != null) out.i = d.getAttribute('i') === '1';
        if (out.cap == null && d.getAttribute('cap')) out.cap = d.getAttribute('cap');
        if (out.color == null) { const c = colorOf(kid(d, 'a:solidFill'), env); if (c) out.color = c; }
        if (out.font == null) { const f = kid(d, 'a:latin'); const rf = f && resolveFont(f.getAttribute('typeface'), env); if (rf) out.font = rf; }
      }
      if (out.algn == null && lv.getAttribute('algn')) out.algn = lv.getAttribute('algn');
      if (out.bu == null) { if (kid(lv, 'a:buNone')) out.bu = false; else if (kid(lv, 'a:buChar')) out.bu = kid(lv, 'a:buChar').getAttribute('char'); }
      if (out.buColor == null) { const bc = colorOf(kid(lv, 'a:buClr'), env); if (bc) out.buColor = bc; }
      if (out.marL == null && lv.getAttribute('marL')) out.marL = num(lv, 'marL');
      if (out.indent == null && lv.getAttribute('indent')) out.indent = num(lv, 'indent');
      if (out.lnSpc == null) {
        const ls = kid(lv, 'a:lnSpc');
        if (ls) {
          const pct = kid(ls, 'a:spcPct'), pts = kid(ls, 'a:spcPts');
          if (pct) out.lnSpc = { pct: num(pct, 'val', 100000) / 100000 };
          else if (pts) out.lnSpc = { pts: num(pts, 'val', 0) / 100 };
        }
      }
    }
    return out;
  }

  /* ---------- text layout + drawing ---------- */
  function drawText(ctx, sp, box, env, T, ph, opts = {}) {
    const tx = kid(sp, 'p:txBody') || kid(sp, 'a:txBody');
    if (!tx) return;
    const bodyPr = kid(tx, 'a:bodyPr');
    let anchor = opts.anchor || (bodyPr && bodyPr.getAttribute('anchor'));
    if (!anchor && ph) { const l = findPh(env.layout, ph) || findPh(env.master, ph); const bp = l && kid(kid(l, 'p:txBody'), 'a:bodyPr'); anchor = bp && bp.getAttribute('anchor'); }
    anchor = anchor || (ph && /title/i.test(ph.getAttribute('type') || '') ? 'ctr' : 't');
    const px = (e) => e * T.sx;
    const lI = px(num(bodyPr, 'lIns', 91440)), rI = px(num(bodyPr, 'rIns', 91440)), tI = px(num(bodyPr, 'tIns', 45720)), bI = px(num(bodyPr, 'bIns', 45720));
    const innerW = box.w - lI - rI, innerH = box.h - tI - bI;
    if (innerW <= 5) return;
    const wrapNone = bodyPr && bodyPr.getAttribute('wrap') === 'none';
    const na = bodyPr && kid(bodyPr, 'a:normAutofit');
    const fScaleAttr = na && na.getAttribute('fontScale') ? num(na, 'fontScale') / 100000 : 1;
    const ptPx = 12700 * T.sx;
    const fallbackFont = env.fonts.minor || 'Calibri';

    const paras = [];
    for (const p of kids(tx, 'a:p')) {
      const pPr = kid(p, 'a:pPr'); const lvl = pPr ? num(pPr, 'lvl', 0) : 0;
      const d = defRPr(env, sp, ph, lvl);
      const isBody = ph ? !/^(title|ctrTitle|subTitle|sldNum|dt|ftr|hdr)$/.test(ph.getAttribute('type') || '') : false;
      let bu = false;
      if (pPr && kid(pPr, 'a:buNone')) bu = false;
      else if (pPr && kid(pPr, 'a:buChar')) bu = kid(pPr, 'a:buChar').getAttribute('char');
      else if (pPr && kid(pPr, 'a:buAutoNum')) bu = '#';
      else if (d.bu != null) bu = d.bu;
      else if (isBody) bu = '•';
      const buColor = (pPr && colorOf(kid(pPr, 'a:buClr'), env)) || d.buColor || null;

      let lnSpc = d.lnSpc || null;
      const pLs = pPr && kid(pPr, 'a:lnSpc');
      if (pLs) {
        const pct = kid(pLs, 'a:spcPct'), pts = kid(pLs, 'a:spcPts');
        if (pct) lnSpc = { pct: num(pct, 'val', 100000) / 100000 };
        else if (pts) lnSpc = { pts: num(pts, 'val', 0) / 100 };
      }

      const runs = [];
      for (const r of p.children) {
        if (r.tagName === 'a:br') { runs.push({ br: true }); continue; }
        if (r.tagName !== 'a:r' && r.tagName !== 'a:fld') continue;
        const rPr = kid(r, 'a:rPr'); const t = kid(r, 'a:t'); if (!t) continue;
        const fc = rPr && colorOf(kid(rPr, 'a:solidFill'), env);
        const hl = rPr && colorOf(kid(rPr, 'a:highlight'), env);
        const lat = rPr && kid(rPr, 'a:latin');
        const rf = lat && resolveFont(lat.getAttribute('typeface'), env);
        const cap = (rPr && rPr.getAttribute('cap')) || d.cap || 'none';
        let txt = t.textContent;
        if (r.tagName === 'a:fld') {
          const ft = (r.getAttribute('type') || '').toLowerCase();
          if (ft === 'slidenum' && env.slideNum != null) txt = String(env.slideNum);
        }
        if (cap === 'all') txt = txt.toUpperCase();
        runs.push({
          t: txt,
          sz: rPr && rPr.getAttribute('sz') ? num(rPr, 'sz') / 100 : d.sz || 18,
          b: rPr && rPr.getAttribute('b') != null ? rPr.getAttribute('b') === '1' : !!d.b,
          i: rPr && rPr.getAttribute('i') != null ? rPr.getAttribute('i') === '1' : !!d.i,
          u: rPr && rPr.getAttribute('u') && rPr.getAttribute('u') !== 'none',
          strike: rPr && rPr.getAttribute('strike') && rPr.getAttribute('strike') !== 'noStrike',
          color: fc || d.color || env.textColor,
          highlight: hl || null,
          font: rf || d.font || fallbackFont,
        });
      }
      const end = kid(p, 'a:endParaRPr');
      const emptySz = end && end.getAttribute('sz') ? num(end, 'sz') / 100 : d.sz || 18;
      const marL = pPr && pPr.getAttribute('marL') != null ? num(pPr, 'marL') : d.marL != null ? d.marL : bu ? 342900 * (lvl + 1) : 0;
      const indent = pPr && pPr.getAttribute('indent') != null ? num(pPr, 'indent') : d.indent != null ? d.indent : bu ? -342900 : 0;
      const spcBefEl = pPr && kid(pPr, 'a:spcBef');
      const spcAftEl = pPr && kid(pPr, 'a:spcAft');
      const spcVal = (el) => {
        if (!el) return 0;
        const pts = kid(el, 'a:spcPts'); if (pts) return (num(pts, 'val') / 100) * ptPx;
        const pct = kid(el, 'a:spcPct'); if (pct) return (num(pct, 'val') / 100000) * emptySz * ptPx;
        return 0;
      };
      paras.push({
        runs, bu, buColor, lnSpc,
        marL: px(marL), indent: px(indent),
        algn: (pPr && pPr.getAttribute('algn')) || d.algn || (ph && /ctrTitle|subTitle/.test(ph.getAttribute('type') || '') ? 'ctr' : 'l'),
        emptySz, spcBef: spcVal(spcBefEl), spcAft: spcVal(spcAftEl),
      });
    }
    if (!paras.some((p) => p.runs.some((r) => r.t && r.t.trim()))) return;

    const fontStr = (r, sc) => `${r.i ? 'italic ' : ''}${r.b ? 'bold ' : ''}${Math.max(4, r.sz * ptPx * sc)}px "${r.font}", Calibri, "Segoe UI", Arial, sans-serif`;
    const lineH = (sz, sc, lnSpc) => {
      if (lnSpc && lnSpc.pts) return lnSpc.pts * ptPx * sc;
      const mult = lnSpc && lnSpc.pct ? lnSpc.pct * 1.18 : 1.2;
      return sz * ptPx * sc * mult;
    };

    function layout(sc) {
      const lines = []; let total = 0;
      for (const p of paras) {
        const firstW = wrapNone ? 1e9 : innerW - p.marL - p.indent;
        const restW = wrapNone ? 1e9 : innerW - p.marL;
        let line = { items: [], w: 0, h: 0, maxSz: 0, p, first: true };
        const maxW = () => (line.first ? firstW : restW);
        const push = () => { lines.push(line); line = { items: [], w: 0, h: 0, maxSz: 0, p, first: false }; };
        let any = false;
        for (const r of p.runs) {
          if (r.br) {
            line.h = Math.max(line.h, lineH(r.sz || p.emptySz, sc, p.lnSpc));
            push(); continue;
          }
          ctx.font = fontStr(r, sc);
          const toks = r.t.split(/(\s+)/).filter((x) => x !== '');
          for (const tk of toks) {
            const w = ctx.measureText(tk).width;
            if (line.w + w > maxW() && line.items.length && tk.trim()) push();
            if (!line.items.length && !tk.trim()) continue;
            line.items.push({ t: tk, w, r, font: ctx.font });
            line.w += w;
            line.maxSz = Math.max(line.maxSz, r.sz);
            line.h = Math.max(line.h, lineH(r.sz, sc, p.lnSpc));
            any = true;
          }
        }
        if (!any && !line.h) line.h = lineH(p.emptySz, sc, p.lnSpc);
        lines.push(line);
        lines[lines.length - 1].last = true;
      }
      for (const l of lines) {
        total += l.h + (l.first && l.p.spcBef ? l.p.spcBef * sc : 0) + (l.last && l.p.spcAft ? l.p.spcAft * sc : 0);
      }
      return { lines, total };
    }

    let sc = fScaleAttr, L = layout(sc);
    let guard = 0;
    while (!wrapNone && L.total > innerH * 1.03 && sc > fScaleAttr * 0.55 && guard++ < 12) { sc *= 0.93; L = layout(sc); }

    let y = box.y + tI;
    if (anchor === 'ctr') y += Math.max(0, (innerH - L.total) / 2);
    else if (anchor === 'b') y += Math.max(0, innerH - L.total);
    let autoN = {};
    ctx.textBaseline = 'alphabetic';
    for (const l of L.lines) {
      if (l.first && l.p.spcBef) y += l.p.spcBef * sc;
      const base = y + l.h * 0.8;
      const startX = box.x + lI + l.p.marL + (l.first ? l.p.indent : 0);
      const avail = innerW - l.p.marL - (l.first ? l.p.indent : 0);
      let x = startX;
      let w = l.w; for (let k = l.items.length - 1; k >= 0 && !l.items[k].t.trim(); k--) w -= l.items[k].w;
      if (l.p.algn === 'ctr') x = startX + (avail - w) / 2;
      else if (l.p.algn === 'r') x = startX + avail - w;
      if (l.first && l.p.bu && l.items.length) {
        const r0 = l.items[0].r; ctx.font = fontStr(r0, sc); ctx.fillStyle = l.p.buColor || r0.color;
        let ch = l.p.bu;
        if (ch === '#') { autoN[l.p.marL] = (autoN[l.p.marL] || 0) + 1; ch = autoN[l.p.marL] + '.'; }
        else if (/^[§Øüv¡]$/.test(ch)) ch = '•';
        ctx.fillText(ch, box.x + lI + l.p.marL + l.p.indent, base);
      }
      for (const it of l.items) {
        const fpx = it.r.sz * ptPx * sc;
        if (it.r.highlight) {
          ctx.fillStyle = it.r.highlight;
          ctx.fillRect(x, base - fpx * 0.85, it.w, fpx * 1.1);
        }
        ctx.font = it.font; ctx.fillStyle = it.r.color; ctx.fillText(it.t, x, base);
        if (it.r.u) { ctx.fillRect(x, base + Math.max(1, fpx * 0.08), it.w, Math.max(1, fpx * 0.06)); }
        if (it.r.strike) { ctx.fillRect(x, base - fpx * 0.3, it.w, Math.max(1, fpx * 0.06)); }
        x += it.w;
      }
      y += l.h;
      if (l.last && l.p.spcAft) y += l.p.spcAft * sc;
    }
  }

  /* ---------- shape paths (preset + custom geometry) ---------- */
  function readAdj(geom, name, def) {
    const av = geom && kid(geom, 'a:avLst');
    if (!av) return def;
    for (const gd of kids(av, 'a:gd')) {
      if (gd.getAttribute('name') === name) {
        const fmla = gd.getAttribute('fmla') || '';
        const m = fmla.match(/val\s+(-?\d+)/);
        if (m) return parseFloat(m[1]) / 100000;
      }
    }
    return def;
  }

  function traceCustGeom(ctx, cg, w, h) {
    const pl = kid(cg, 'a:pathLst'); if (!pl) return false;
    const paths = kids(pl, 'a:path'); if (!paths.length) return false;
    ctx.beginPath();
    let drew = false;
    for (const p of paths) {
      const pw = num(p, 'w') || w || 1, ph = num(p, 'h') || h || 1;
      const sx = w / pw, sy = h / ph;
      for (const cmd of p.children) {
        const t = cmd.tagName;
        if (t === 'a:moveTo') {
          const pt = kid(cmd, 'a:pt'); if (pt) { ctx.moveTo(num(pt, 'x') * sx, num(pt, 'y') * sy); drew = true; }
        } else if (t === 'a:lnTo') {
          const pt = kid(cmd, 'a:pt'); if (pt) { ctx.lineTo(num(pt, 'x') * sx, num(pt, 'y') * sy); drew = true; }
        } else if (t === 'a:cubicBezTo') {
          const pts = kids(cmd, 'a:pt');
          if (pts.length >= 3) {
            ctx.bezierCurveTo(
              num(pts[0], 'x') * sx, num(pts[0], 'y') * sy,
              num(pts[1], 'x') * sx, num(pts[1], 'y') * sy,
              num(pts[2], 'x') * sx, num(pts[2], 'y') * sy
            );
            drew = true;
          }
        } else if (t === 'a:quadBezTo') {
          const pts = kids(cmd, 'a:pt');
          if (pts.length >= 2) {
            ctx.quadraticCurveTo(num(pts[0], 'x') * sx, num(pts[0], 'y') * sy, num(pts[1], 'x') * sx, num(pts[1], 'y') * sy);
            drew = true;
          }
        } else if (t === 'a:close') {
          ctx.closePath();
        }
      }
    }
    return drew;
  }

  function traceShape(ctx, spPr, w, h) {
    const cg = spPr && kid(spPr, 'a:custGeom');
    if (cg && traceCustGeom(ctx, cg, w, h)) return true;
    const geom = spPr && kid(spPr, 'a:prstGeom');
    const prst = geom ? geom.getAttribute('prst') : 'rect';
    ctx.beginPath();
    if (prst === 'ellipse') {
      ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    } else if (prst === 'roundRect' || prst === 'snip1Rect' || prst === 'round2SameRect') {
      const r = Math.min(w, h) * Math.min(0.5, readAdj(geom, 'adj', 0.1667));
      ctx.moveTo(r, 0); ctx.arcTo(w, 0, w, h, r); ctx.arcTo(w, h, 0, h, r); ctx.arcTo(0, h, 0, 0, r); ctx.arcTo(0, 0, w, 0, r); ctx.closePath();
    } else if (prst === 'triangle') {
      ctx.moveTo(w / 2, 0); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
    } else if (prst === 'rtTriangle') {
      ctx.moveTo(0, 0); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
    } else if (prst === 'diamond') {
      ctx.moveTo(w / 2, 0); ctx.lineTo(w, h / 2); ctx.lineTo(w / 2, h); ctx.lineTo(0, h / 2); ctx.closePath();
    } else if (prst === 'parallelogram') {
      const dx = w * Math.min(0.5, readAdj(geom, 'adj', 0.25));
      ctx.moveTo(dx, 0); ctx.lineTo(w, 0); ctx.lineTo(w - dx, h); ctx.lineTo(0, h); ctx.closePath();
    } else if (prst === 'trapezoid') {
      const dx = w * Math.min(0.45, readAdj(geom, 'adj', 0.25));
      ctx.moveTo(dx, 0); ctx.lineTo(w - dx, 0); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
    } else if (prst === 'pentagon' || prst === 'homePlate') {
      const tip = w * 0.75;
      ctx.moveTo(0, 0); ctx.lineTo(tip, 0); ctx.lineTo(w, h / 2); ctx.lineTo(tip, h); ctx.lineTo(0, h); ctx.closePath();
    } else if (prst === 'chevron') {
      const d = Math.min(w * 0.4, h * 0.5);
      ctx.moveTo(0, 0); ctx.lineTo(w - d, 0); ctx.lineTo(w, h / 2); ctx.lineTo(w - d, h); ctx.lineTo(0, h); ctx.lineTo(d, h / 2); ctx.closePath();
    } else if (prst === 'hexagon') {
      const d = w * 0.25;
      ctx.moveTo(d, 0); ctx.lineTo(w - d, 0); ctx.lineTo(w, h / 2); ctx.lineTo(w - d, h); ctx.lineTo(d, h); ctx.lineTo(0, h / 2); ctx.closePath();
    } else if (prst === 'octagon') {
      const d = Math.min(w, h) * 0.29;
      ctx.moveTo(d, 0); ctx.lineTo(w - d, 0); ctx.lineTo(w, d); ctx.lineTo(w, h - d); ctx.lineTo(w - d, h); ctx.lineTo(d, h); ctx.lineTo(0, h - d); ctx.lineTo(0, d); ctx.closePath();
    } else if (prst === 'plus') {
      const d = Math.min(w, h) * 0.25;
      ctx.moveTo(d, 0); ctx.lineTo(w - d, 0); ctx.lineTo(w - d, d); ctx.lineTo(w, d); ctx.lineTo(w, h - d); ctx.lineTo(w - d, h - d);
      ctx.lineTo(w - d, h); ctx.lineTo(d, h); ctx.lineTo(d, h - d); ctx.lineTo(0, h - d); ctx.lineTo(0, d); ctx.lineTo(d, d); ctx.closePath();
    } else if (prst === 'star5' || prst === 'star4') {
      const pts = prst === 'star4' ? 4 : 5;
      const cx = w / 2, cy = h / 2, rx = w / 2, ry = h / 2, ir = prst === 'star4' ? 0.35 : 0.4;
      for (let i = 0; i < pts * 2; i++) {
        const a = (i * Math.PI) / pts - Math.PI / 2;
        const m = i % 2 === 0 ? 1 : ir;
        const px = cx + Math.cos(a) * rx * m, py = cy + Math.sin(a) * ry * m;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else if (prst === 'rightArrow') {
      ctx.moveTo(0, h * 0.25); ctx.lineTo(w * 0.6, h * 0.25); ctx.lineTo(w * 0.6, 0); ctx.lineTo(w, h / 2); ctx.lineTo(w * 0.6, h); ctx.lineTo(w * 0.6, h * 0.75); ctx.lineTo(0, h * 0.75); ctx.closePath();
    } else if (prst === 'leftArrow') {
      ctx.moveTo(w, h * 0.25); ctx.lineTo(w * 0.4, h * 0.25); ctx.lineTo(w * 0.4, 0); ctx.lineTo(0, h / 2); ctx.lineTo(w * 0.4, h); ctx.lineTo(w * 0.4, h * 0.75); ctx.lineTo(w, h * 0.75); ctx.closePath();
    } else if (prst === 'upArrow') {
      ctx.moveTo(w * 0.25, h); ctx.lineTo(w * 0.25, h * 0.4); ctx.lineTo(0, h * 0.4); ctx.lineTo(w / 2, 0); ctx.lineTo(w, h * 0.4); ctx.lineTo(w * 0.75, h * 0.4); ctx.lineTo(w * 0.75, h); ctx.closePath();
    } else if (prst === 'downArrow') {
      ctx.moveTo(w * 0.25, 0); ctx.lineTo(w * 0.25, h * 0.6); ctx.lineTo(0, h * 0.6); ctx.lineTo(w / 2, h); ctx.lineTo(w, h * 0.6); ctx.lineTo(w * 0.75, h * 0.6); ctx.lineTo(w * 0.75, 0); ctx.closePath();
    } else {
      ctx.rect(0, 0, w, h);
    }
    return true;
  }

  function drawArrowHead(ctx, x1, y1, x2, y2, lw, color) {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const len = Math.max(8, lw * 4);
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - len * Math.cos(ang - 0.45), y2 - len * Math.sin(ang - 0.45));
    ctx.lineTo(x2 - len * Math.cos(ang + 0.45), y2 - len * Math.sin(ang + 0.45));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* ---------- shape tree traversal ---------- */
  async function drawTree(ctx, tree, T, env, opts) {
    for (const el of tree.children) {
      const tag = el.tagName;
      if (tag === 'p:grpSp') {
        const xf = kid(kid(el, 'p:grpSpPr'), 'a:xfrm'); if (!xf) continue;
        const off = kid(xf, 'a:off'), ext = kid(xf, 'a:ext'), cho = kid(xf, 'a:chOff'), che = kid(xf, 'a:chExt');
        const cw = num(che, 'cx', 1) || 1, ch = num(che, 'cy', 1) || 1;
        const gw = T.sx * num(ext, 'cx'), gh = T.sy * num(ext, 'cy');
        const gx = T.ox + T.sx * num(off, 'x'), gy = T.oy + T.sy * num(off, 'y');
        const rot = (num(xf, 'rot') / 60000) * Math.PI / 180;
        const fH = xf.getAttribute('flipH') === '1', fV = xf.getAttribute('flipV') === '1';
        ctx.save();
        if (rot || fH || fV) {
          ctx.translate(gx + gw / 2, gy + gh / 2);
          if (rot) ctx.rotate(rot);
          if (fH || fV) ctx.scale(fH ? -1 : 1, fV ? -1 : 1);
          ctx.translate(-gw / 2, -gh / 2);
          const sx = gw / cw, sy = gh / ch;
          await drawTree(ctx, el, { ox: -sx * num(cho, 'x'), oy: -sy * num(cho, 'y'), sx, sy }, env, opts);
        } else {
          const nT = { sx: T.sx * (num(ext, 'cx') / cw), sy: T.sy * (num(ext, 'cy') / ch) };
          nT.ox = gx - nT.sx * num(cho, 'x'); nT.oy = gy - nT.sy * num(cho, 'y');
          await drawTree(ctx, el, nT, env, opts);
        }
        ctx.restore();
      } else if (tag === 'p:sp' || tag === 'p:cxnSp' || tag === 'p:pic' || tag === 'p:graphicFrame') {
        try { await drawShape(ctx, el, T, env, opts); } catch (e) { console.warn('shape skipped', e); }
      }
    }
  }

  async function drawShape(ctx, sp, T, env, opts) {
    const tag = sp.tagName;
    const ph = phOf(sp);
    const phType = ph ? (ph.getAttribute('type') || '') : '';
    const isHfPh = /^(sldNum|dt|ftr|hdr)$/.test(phType);
    if (opts.layer && ph) {
      if (!isHfPh) return;
      if (opts.overriddenPhs && opts.overriddenPhs.has(phType)) return;
      const rawTxt = sp.textContent.trim();
      const hasFld = !!sp.getElementsByTagName('a:fld')[0];
      if (!rawTxt && !hasFld) return;
      if (!hasFld && /^(click to edit|footer|header|<date\/time>|‹#›)$/i.test(rawTxt)) return;
    }
    if (isHfPh && !opts.layer && !(kid(sp, 'p:txBody') && (sp.textContent.trim() || sp.getElementsByTagName('a:fld')[0]))) return;
    const spPr = kid(sp, 'p:spPr');
    let xfrm = xfrmOf(sp);
    if (!xfrm && ph) { const l = findPh(env.layout, ph), m = findPh(env.master, ph); xfrm = (l && xfrmOf(l)) || (m && xfrmOf(m)); }
    if (!xfrm) return;
    const off = kid(xfrm, 'a:off') || kid(xfrm, 'p:off'), ext = kid(xfrm, 'a:ext') || kid(xfrm, 'p:ext');
    if (!off || !ext) return;
    const box = { x: T.ox + T.sx * num(off, 'x'), y: T.oy + T.sy * num(off, 'y'), w: T.sx * num(ext, 'cx'), h: T.sy * num(ext, 'cy') };
    const rot = (num(xfrm, 'rot') / 60000) * Math.PI / 180;
    const flipH = xfrm.getAttribute('flipH') === '1', flipV = xfrm.getAttribute('flipV') === '1';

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
        const hasShapeMask = spPr && (kid(spPr, 'a:prstGeom') && kid(spPr, 'a:prstGeom').getAttribute('prst') !== 'rect' || kid(spPr, 'a:custGeom'));
        ctx.save();
        applyShadow(ctx, spPr, env, T);
        if (hasShapeMask) { traceShape(ctx, spPr, box.w, box.h); ctx.clip(); }
        if (flipH) { ctx.translate(box.w, 0); ctx.scale(-1, 1); }
        if (flipV) { ctx.translate(0, box.h); ctx.scale(1, -1); }
        ctx.drawImage(img, iw * l, ih * t, Math.max(1, iw * (1 - l - r)), Math.max(1, ih * (1 - t - b)), 0, 0, box.w, box.h);
        ctx.restore();
        // Optional picture border
        const ln = spPr && kid(spPr, 'a:ln');
        if (ln && kid(ln, 'a:solidFill')) {
          const stroke = colorOf(kid(ln, 'a:solidFill'), env);
          const lw = num(ln, 'w', 12700) * T.sx;
          if (stroke) { traceShape(ctx, spPr, box.w, box.h); ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1, lw); ctx.stroke(); }
        }
      }
    } else if (tag === 'p:graphicFrame') {
      const tbl = sp.getElementsByTagName('a:tbl')[0];
      if (tbl) await drawTable(ctx, tbl, dbox, T, env);
      else {
        ctx.strokeStyle = '#bbb'; ctx.setLineDash([8, 6]); ctx.strokeRect(0, 0, box.w, box.h); ctx.setLineDash([]);
        ctx.fillStyle = '#888'; ctx.font = `${Math.max(12, box.h * 0.08)}px sans-serif`; ctx.textAlign = 'center';
        ctx.fillText('[chart / diagram]', box.w / 2, box.h / 2); ctx.textAlign = 'left';
      }
    } else {
      const geom = spPr && kid(spPr, 'a:prstGeom');
      const hasCust = spPr && kid(spPr, 'a:custGeom');
      const prst = geom ? geom.getAttribute('prst') : hasCust ? 'custom' : null;
      const style = kid(sp, 'p:style');
      let fill = parseFill(spPr, env);
      if (fill === undefined && style) {
        const fr = kid(style, 'a:fillRef');
        if (fr && num(fr, 'idx') > 0) { const c = colorOf(fr, env); if (c) fill = { type: 'solid', color: c }; }
      }
      let stroke = null, lw = 0;
      const ln = spPr && kid(spPr, 'a:ln');
      if (ln && !kid(ln, 'a:noFill') && kid(ln, 'a:solidFill')) {
        stroke = colorOf(kid(ln, 'a:solidFill'), env);
        lw = num(ln, 'w', 12700) * T.sx;
      } else if (!ln && style) {
        const lr = kid(style, 'a:lnRef');
        if (lr && num(lr, 'idx') > 0 && tag === 'p:cxnSp') { stroke = colorOf(lr, env); lw = 12700 * T.sx; }
      }

      if (tag === 'p:cxnSp' || prst === 'line' || prst === 'straightConnector1') {
        if (stroke) {
          const x1 = flipH ? box.w : 0, y1 = flipV ? box.h : 0, x2 = flipH ? 0 : box.w, y2 = flipV ? 0 : box.h;
          ctx.save();
          ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1, lw);
          ctx.setLineDash(lineDash(ln, lw));
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          ctx.setLineDash([]);
          const head = ln && kid(ln, 'a:headEnd'), tail = ln && kid(ln, 'a:tailEnd');
          if (head && head.getAttribute('type') && head.getAttribute('type') !== 'none') drawArrowHead(ctx, x2, y2, x1, y1, lw, stroke);
          if (tail && tail.getAttribute('type') && tail.getAttribute('type') !== 'none') drawArrowHead(ctx, x1, y1, x2, y2, lw, stroke);
          ctx.restore();
        }
      } else if (prst || ph) {
        ctx.save();
        if (flipH) { ctx.translate(box.w, 0); ctx.scale(-1, 1); }
        if (flipV) { ctx.translate(0, box.h); ctx.scale(1, -1); }
        if (fill) {
          applyShadow(ctx, spPr, env, T);
          traceShape(ctx, spPr, box.w, box.h);
          if (fill.type === 'blip') {
            ctx.save(); ctx.clip(); clearShadow(ctx);
            await drawBlipFill(ctx, fill, box.w, box.h, env);
            ctx.restore();
          } else {
            const cf = makeCanvasFill(ctx, fill, box.w, box.h);
            if (cf) { ctx.fillStyle = cf; ctx.fill(); }
          }
          clearShadow(ctx);
        }
        if (stroke && prst) {
          traceShape(ctx, spPr, box.w, box.h);
          ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1, lw);
          ctx.setLineDash(lineDash(ln, lw));
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.restore();
      }

      if (!opts.layer || sp.textContent.trim()) {
        const fontRef = style && kid(style, 'a:fontRef');
        const e2 = fontRef && colorOf(fontRef, env) ? Object.assign({}, env, { textColor: colorOf(fontRef, env) }) : env;
        drawText(ctx, sp, dbox, e2, T, ph);
      }
    }
    ctx.restore();
  }

  /* ---------- tables ---------- */
  async function drawTable(ctx, tbl, box, T, env) {
    const cols = kids(kid(tbl, 'a:tblGrid'), 'a:gridCol').map((c) => num(c, 'w') * T.sx);
    const rows = kids(tbl, 'a:tr');
    const rowHs = rows.map((tr) => num(tr, 'h') * T.sy);
    const tblPr = kid(tbl, 'a:tblPr');
    const hdr = tblPr && tblPr.getAttribute('firstRow') === '1';

    let y = 0;
    for (let ri = 0; ri < rows.length; ri++) {
      const tr = rows[ri], h = rowHs[ri];
      let x = 0, ci = 0;
      for (const tc of kids(tr, 'a:tc')) {
        const w = cols[ci] || 0;
        const span = num(tc, 'gridSpan', 1);
        const rspan = num(tc, 'rowSpan', 1);
        let ww = w; for (let k = 1; k < span; k++) ww += cols[ci + k] || 0;
        let hh = h; for (let k = 1; k < rspan; k++) hh += rowHs[ri + k] || 0;
        ci += span;
        if (tc.getAttribute('hMerge') === '1' || tc.getAttribute('vMerge') === '1') { x += w; continue; }

        const tcPr = kid(tc, 'a:tcPr');
        let fill = parseFill(tcPr, env);
        const usedDefaultHdr = fill === undefined && hdr && ri === 0;
        if (fill === undefined) {
          fill = {
            type: 'solid',
            color: hdr && ri === 0
              ? (env.theme.accent1 ? '#' + env.theme.accent1 : '#4472c4')
              : ri % 2 ? 'rgba(0,0,0,.04)' : 'rgba(0,0,0,.09)',
          };
        }
        if (fill) {
          if (fill.type === 'blip') {
            ctx.save(); ctx.beginPath(); ctx.rect(x, y, ww, hh); ctx.clip(); ctx.translate(x, y);
            await drawBlipFill(ctx, fill, ww, hh, env);
            ctx.restore();
          } else {
            ctx.save(); ctx.translate(x, y);
            const cf = makeCanvasFill(ctx, fill, ww, hh);
            if (cf) { ctx.fillStyle = cf; ctx.fillRect(0, 0, ww, hh); }
            ctx.restore();
          }
        }

        // Cell borders (honor explicit lnL/lnR/lnT/lnB including noFill)
        const borders = [
          ['a:lnL', x, y, x, y + hh],
          ['a:lnR', x + ww, y, x + ww, y + hh],
          ['a:lnT', x, y, x + ww, y],
          ['a:lnB', x, y + hh, x + ww, y + hh],
        ];
        let anyExplicit = false;
        for (const [bName, x1, y1, x2, y2] of borders) {
          const ln = tcPr && kid(tcPr, bName);
          if (!ln) continue;
          anyExplicit = true;
          if (kid(ln, 'a:noFill')) continue;
          const sc = colorOf(kid(ln, 'a:solidFill'), env);
          if (sc) {
            ctx.strokeStyle = sc; ctx.lineWidth = Math.max(1, num(ln, 'w', 12700) * T.sx);
            ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
          }
        }
        if (!anyExplicit) { ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 1; ctx.strokeRect(x, y, ww, hh); }

        const e2 = usedDefaultHdr ? Object.assign({}, env, { textColor: '#fff' }) : env;
        const tb = kid(tc, 'a:txBody');
        const anchor = tcPr && tcPr.getAttribute('anchor');
        drawText(ctx, { children: [tb], tagName: 'p:sp' }, { x, y, w: ww, h: hh }, e2, T, null, { anchor });
        x += ww;
      }
      y += h;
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
    const slidePaths = ids.map((id) => prels[id] && resolve('ppt/presentation.xml', prels[id].target)).filter(Boolean);
    if (!slidePaths.length) throw new Error('No slides found in this file.');

    const S = scaleW / cx; const W = Math.round(scaleW), H = Math.round(cy * S);
    // Exact PowerPoint slide size in PDF points (1 pt = 12700 EMU)
    const wPt = cx / 12700, hPt = cy / 12700;
    const imgCache = {};
    const loadImg = async (path) => {
      if (!path) return null;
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
      const themeDoc = tRel ? await readXml(zip, resolve(mPath, tRel.target)) : null;
      const theme = themeDoc ? themeColors(themeDoc) : {};
      const fonts = themeDoc ? themeFonts(themeDoc) : { major: null, minor: null };

      const clrMap = { bg1: 'lt1', tx1: 'dk1', bg2: 'lt2', tx2: 'dk2' };
      const cm = master && master.getElementsByTagName('p:clrMap')[0];
      if (cm) for (const a of cm.attributes) clrMap[a.name] = a.value;
      // Apply layout & slide-level color map overrides
      for (const d of [layout, slide]) {
        const ovr = d && d.getElementsByTagName('a:overrideClrMapping')[0];
        if (ovr) for (const a of ovr.attributes) clrMap[a.name] = a.value;
      }

      const baseEnv = { theme, fonts, clrMap, layout, master, textColor: null, slideNum: i + 1 };
      baseEnv.textColor = colorOf({ children: [{ tagName: 'a:schemeClr', getAttribute: () => 'tx1', children: [] }] }, baseEnv) || '#000';

      const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext('2d');
      const mkImage = (docPath, rels) => async (rid) => { const r = rels[rid]; return r ? loadImg(resolve(docPath, r.target)) : null; };

      // Background: slide → layout → master (solid, gradient, or image blipFill)
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
      for (const [d, rels, docPath] of [[slide, srels, sPath], [layout, lrels, lPath], [master, mrels, mPath]]) {
        if (!d) continue;
        const b = d.getElementsByTagName('p:bg')[0]; if (!b) continue;
        const bp = kid(b, 'p:bgPr');
        if (bp) {
          const bf = parseFill(bp, baseEnv);
          if (bf) {
            if (bf.type === 'blip') {
              const ok = await drawBlipFill(ctx, bf, W, H, Object.assign({}, baseEnv, { image: mkImage(docPath, rels) }));
              if (ok) break;
            } else {
              const cf = makeCanvasFill(ctx, bf, W, H);
              if (cf) { ctx.fillStyle = cf; ctx.fillRect(0, 0, W, H); break; }
            }
          }
        }
        const br = kid(b, 'p:bgRef');
        if (br) { const col = colorOf(br, baseEnv); if (col) { ctx.fillStyle = col; ctx.fillRect(0, 0, W, H); break; } }
      }

      const T0 = { ox: 0, oy: 0, sx: S, sy: S };
      const hfTypesIn = (doc) => {
        const s = new Set();
        if (!doc) return s;
        for (const p of doc.getElementsByTagName('p:ph')) {
          const t = p.getAttribute('type') || '';
          if (/^(sldNum|dt|ftr|hdr)$/.test(t)) s.add(t);
        }
        return s;
      };
      const slideHf = hfTypesIn(slide);
      const layoutHf = hfTypesIn(layout);
      const masterOverridden = new Set([...slideHf, ...layoutHf]);
      const draw = async (doc, rels, docPath, layer, overriddenPhs) => {
        if (!doc) return; const tree = doc.getElementsByTagName('p:spTree')[0]; if (!tree) return;
        const env = Object.assign({}, baseEnv, { image: mkImage(docPath, rels) });
        await drawTree(ctx, tree, T0, env, { layer, overriddenPhs });
      };
      if (master && !(layout && layout.documentElement.getAttribute('showMasterSp') === '0')) await draw(master, mrels, mPath, true, masterOverridden);
      if (layout && !(slide.documentElement.getAttribute('showMasterSp') === '0')) await draw(layout, lrels, lPath, true, slideHf);
      await draw(slide, srels, sPath, false, null);

      const data = canvas.toDataURL('image/jpeg', 0.94);
      pages.push(data);
      const orient = wPt >= hPt ? 'l' : 'p';
      if (!pdf) pdf = new jspdf.jsPDF({ orientation: orient, unit: 'pt', format: [wPt, hPt], compress: true });
      else pdf.addPage([wPt, hPt], orient);
      pdf.addImage(data, 'JPEG', 0, 0, wPt, hPt, undefined, 'FAST');
    }
    onProgress(slidePaths.length, slidePaths.length);
    return { blob: pdf.output('blob'), pages, count: pages.length };
  }

  G.register({
    id: 'ppt-to-pdf', title: 'Presentation to PDF', short: 'PPT → PDF', cat: 'Documents', icon: '📊',
    desc: 'Convert PowerPoint (.pptx) slides into a PDF that matches the original backgrounds, gradients, shapes, images and text.',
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
        <p class="muted" style="font-size:13px">Supports .pptx (PowerPoint 2007+). Preserves original slide size, image &amp; gradient backgrounds, custom &amp; preset shapes, masked pictures, tables, theme fonts and styling. For .ppt/.odp, save as .pptx first. Your file never leaves your device.</p>
      </div>`;
      let file = null, result = null;
      $('#slot', root).appendChild(G.drop({ accept: '.pptx', label: 'Drop a .pptx presentation here', onFiles: (f) => {
        file = f[0];
        if (!/\.pptx$/i.test(file.name)) { G.toast('Please choose a .pptx file'); file = null; return; }
        $('#info', root).textContent = `${file.name} · ${G.fmtBytes(file.size)}`; $('#go', root).disabled = false; $('#dl', root).disabled = true; $('#th', root).innerHTML = ''; $('#msg', root).textContent = '';
      } }));
      $('#go', root).onclick = async () => {
        const bar = $('#bar', root); bar.classList.remove('hidden'); $('#go', root).disabled = true; $('#dl', root).disabled = true; $('#msg', root).textContent = 'Converting…';
        try {
          result = await convert(file, parseInt($('#q', root).value), (i, n) => { bar.firstElementChild.style.width = (i / n) * 100 + '%'; $('#msg', root).textContent = i < n ? `Rendering slide ${i + 1} of ${n}…` : 'Finalizing PDF…'; });
          $('#th', root).innerHTML = result.pages.map((p, i) => `<div><img src="${p}" alt="Slide ${i + 1}"><div class="muted" style="text-align:center;font-size:12px">Slide ${i + 1}</div></div>`).join('');
          $('#msg', root).textContent = `Done! ${result.count} slide${result.count > 1 ? 's' : ''} · ${G.fmtBytes(result.blob.size)}`;
          $('#dl', root).disabled = false; G.toast('PDF ready!');
        } catch (e) { $('#msg', root).textContent = '⚠ ' + e.message; }
        $('#go', root).disabled = false;
      };
      $('#dl', root).onclick = () => result && G.download(result.blob, file.name.replace(/\.pptx$/i, '') + '.pdf');
    },
  });
})();
