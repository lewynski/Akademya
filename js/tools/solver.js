/* Tool 10: Equation & Matrix Solver — exact fractions for linear algebra, exact/numeric roots for equations */
(function () {
  const G = window.GEEK;
  const { $, $$, esc } = G;

  /* ---------- formatting ---------- */
  const fmtN = (x) => { if (Math.abs(x - Math.round(x)) < 1e-9) return String(Math.round(x)); return String(parseFloat(x.toPrecision(10))); };
  const fmtC = (re, im) => {
    if (Math.abs(im) < 1e-9 * (1 + Math.abs(re))) return fmtN(re);
    const r = Math.abs(re) < 1e-12 ? '' : fmtN(re); const i = fmtN(Math.abs(im)); const ii = (i === '1' ? '' : i) + 'i';
    return r ? `${r} ${im < 0 ? '−' : '+'} ${ii}` : `${im < 0 ? '−' : ''}${ii}`;
  };
  const F = (x) => math.fraction(x);
  const fF = (f) => { const v = f.s * f.n; return f.d === 1 ? String(v === 0 ? 0 : v) : `${v}/${f.d}`; };
  const dec = (f) => fmtN(f.valueOf());
  const isOne = (f) => f.n === 1 && f.d === 1 && f.s === 1;
  const isZero = (f) => f.n === 0;

  function parseCell(s) {
    s = String(s).trim().replace(/−/g, '-'); if (s === '') return F(0);
    try { return F(s); } catch (e) { /* fall through */ }
    try { const v = math.evaluate(s); if (typeof v === 'number' && isFinite(v)) return F(v); } catch (e) { /* ignore */ }
    throw new Error(`“${s}” is not a valid number or fraction.`);
  }
  const readMatrix = (st) => st.map((r) => r.map(parseCell));
  const clone = (M) => M.map((r) => r.slice());
  const mhtml = (M, hl) => `<table class="mres">${M.map((r) => `<tr>${r.map((x) => `<td title="${dec(x)}">${fF(x)}</td>`).join('')}</tr>`).join('')}</table>`;
  const mtext = (M) => M.map((r) => '[ ' + r.map(fF).join('  ') + ' ]').join('\n');

  /* ---------- exact matrix algebra ---------- */
  function rref(M, steps, augCols = 0) {
    const A = clone(M); const R = A.length, C = A[0].length; let lead = 0; const piv = []; let sign = 1;
    for (let c = 0; c < C - augCols && lead < R; c++) {
      let p = -1; for (let r = lead; r < R; r++) if (!isZero(A[r][c])) { p = r; break; }
      if (p < 0) continue;
      if (p !== lead) { [A[p], A[lead]] = [A[lead], A[p]]; sign = -sign; steps && steps.push([`R${lead + 1} ↔ R${p + 1}`, clone(A)]); }
      const pv = A[lead][c];
      if (!isOne(pv)) { A[lead] = A[lead].map((x) => math.divide(x, pv)); steps && steps.push([`R${lead + 1} ← R${lead + 1} ÷ ${fF(pv)}`, clone(A)]); }
      for (let r = 0; r < R; r++) {
        if (r === lead || isZero(A[r][c])) continue;
        const f = A[r][c]; A[r] = A[r].map((x, j) => math.subtract(x, math.multiply(f, A[lead][j])));
        steps && steps.push([`R${r + 1} ← R${r + 1} − (${fF(f)})·R${lead + 1}`, clone(A)]);
      }
      piv.push(c); lead++;
    }
    return { A, piv, sign };
  }
  function det(M) {
    const n = M.length; const A = clone(M); let d = F(1);
    for (let c = 0; c < n; c++) {
      let p = -1; for (let r = c; r < n; r++) if (!isZero(A[r][c])) { p = r; break; }
      if (p < 0) return F(0);
      if (p !== c) { [A[p], A[c]] = [A[c], A[p]]; d = math.multiply(d, F(-1)); }
      d = math.multiply(d, A[c][c]);
      for (let r = c + 1; r < n; r++) { const f = math.divide(A[r][c], A[c][c]); for (let j = c; j < n; j++) A[r][j] = math.subtract(A[r][j], math.multiply(f, A[c][j])); }
    }
    return d;
  }
  const mul = (A, B) => A.map((r) => B[0].map((_, j) => r.reduce((s, x, k) => math.add(s, math.multiply(x, B[k][j])), F(0))));
  const ident = (n) => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => F(i === j ? 1 : 0)));
  const transpose = (A) => A[0].map((_, j) => A.map((r) => r[j]));
  function inverse(M, steps) {
    const n = M.length; const aug = M.map((r, i) => r.concat(ident(n)[i]));
    const { A, piv } = rref(aug, steps, n);
    if (piv.length < n || !A.every((r, i) => isOne(r[i]) )) return null;
    return A.map((r) => r.slice(n));
  }

  /* ---------- polynomial helpers ---------- */
  function vandermondeFit(f, d) {
    const xs = Array.from({ length: d + 1 }, (_, i) => i - d / 2 + 0.5 + 0.0371);
    const ys = xs.map((x) => f(x)); if (ys.some((y) => typeof y !== 'number' || !isFinite(y))) return null;
    const n = d + 1; const A = xs.map((x, i) => Array.from({ length: n }, (_, j) => Math.pow(x, j)).concat([ys[i]]));
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      if (Math.abs(A[p][c]) < 1e-14) return null; [A[p], A[c]] = [A[c], A[p]];
      for (let r = 0; r < n; r++) { if (r === c) continue; const k = A[r][c] / A[c][c]; for (let j = c; j <= n; j++) A[r][j] -= k * A[c][j]; }
    }
    return A.map((r, i) => r[n] / r[i]);
  }
  function detectPoly(f) {
    const tests = [-3.3, -1.7, 0.31, 2.9, 4.7, -0.77, 6.1];
    for (let d = 0; d <= 8; d++) {
      let co = d === 0 ? [f(0.0371)] : vandermondeFit(f, d); if (!co || co.some((c) => typeof c !== 'number' || !isFinite(c))) { if (d === 0) return null; continue; }
      const ok = tests.every((t) => { const y = f(t); if (typeof y !== 'number' || !isFinite(y)) return false; const p = co.reduce((s, c, i) => s + c * Math.pow(t, i), 0); return Math.abs(p - y) <= 1e-6 * (1 + Math.abs(y)); });
      if (ok) {
        co = co.map((c) => (Math.abs(c) < 1e-8 ? 0 : parseFloat(c.toFixed(8))));
        while (co.length > 1 && co[co.length - 1] === 0) co.pop();
        return co;
      }
    }
    return null;
  }
  const toInts = (co) => { for (let m = 1; m <= 2000; m++) { if (co.every((c) => Math.abs(c * m - Math.round(c * m)) < 1e-6)) return co.map((c) => Math.round(c * m)); } return null; };
  const divisors = (n) => { n = Math.abs(n); const out = []; for (let i = 1; i * i <= n; i++) if (n % i === 0) { out.push(i); if (i * i !== n) out.push(n / i); } return out; };
  function polyStr(co, v) {
    let s = '';
    for (let i = co.length - 1; i >= 0; i--) {
      const c = co[i]; if (c === 0) continue; const a = Math.abs(c);
      const term = i === 0 ? fmtN(a) : (a === 1 ? '' : fmtN(a)) + v + (i > 1 ? '^' + i : '');
      s += s === '' ? (c < 0 ? '−' : '') + term : ` ${c < 0 ? '−' : '+'} ${term}`;
    }
    return s || '0';
  }
  function dk(co) { // Durand–Kerner, coefficients low→high, returns [[re,im],…]
    const n = co.length - 1; const a = co.map((c) => c / co[n]);
    const cm = (x, y) => [x[0] * y[0] - x[1] * y[1], x[0] * y[1] + x[1] * y[0]];
    const cd = (x, y) => { const d = y[0] * y[0] + y[1] * y[1]; return [(x[0] * y[0] + x[1] * y[1]) / d, (x[1] * y[0] - x[0] * y[1]) / d]; };
    const R = 1 + Math.max(...a.slice(0, n).map(Math.abs));
    let z = Array.from({ length: n }, (_, k) => [R * 0.6 * Math.cos(2 * Math.PI * k / n + 0.4), R * 0.6 * Math.sin(2 * Math.PI * k / n + 0.4)]);
    const P = (x) => { let r = [1, 0]; for (let i = n - 1; i >= 0; i--) { r = cm(r, x); r[0] += a[i]; } return r; };
    for (let it = 0; it < 2000; it++) {
      let mv = 0;
      z = z.map((zi, i) => { let den = [1, 0]; z.forEach((zj, j) => { if (j !== i) den = cm(den, [zi[0] - zj[0], zi[1] - zj[1]]); }); const d = cd(P(zi), den); mv = Math.max(mv, Math.abs(d[0]) + Math.abs(d[1])); return [zi[0] - d[0], zi[1] - d[1]]; });
      if (mv < 1e-14) break;
    }
    return z;
  }
  function quadSolve(a, b, c, v, out) {
    // returns roots as [{html, val}] and pushes steps
    const D = b * b - 4 * a * c;
    out.steps.push(`Quadratic: ${polyStr([c, b, a], v)} = 0   (a = ${fmtN(a)}, b = ${fmtN(b)}, c = ${fmtN(c)})`);
    out.steps.push(`Discriminant Δ = b² − 4ac = ${fmtN(b)}² − 4(${fmtN(a)})(${fmtN(c)}) = ${fmtN(D)}`);
    const ints = [a, b, c].every((x) => Number.isInteger(x));
    if (D > 1e-12) {
      const s = Math.sqrt(D); out.steps.push(`Δ > 0 → two distinct real roots: ${v} = (−b ± √Δ) / 2a`);
      let ex = null;
      if (ints) { const r = Math.round(s); if (r * r === D) { const x1 = F(-b + r).div(2 * a), x2 = F(-b - r).div(2 * a); ex = [fF(x1), fF(x2)]; } else { let k = 1, m = D; for (let i = 2; i * i <= m; i++) while (m % (i * i) === 0) { m /= i * i; k *= i; } ex = [`(${-b} + ${k > 1 ? k : ''}√${m}) / ${2 * a}`, `(${-b} − ${k > 1 ? k : ''}√${m}) / ${2 * a}`]; } }
      const r = [(-b + s) / (2 * a), (-b - s) / (2 * a)];
      return r.map((x, i) => ({ val: x, text: `${v}${r.length > 1 ? '₁₂'[i] : ''} = ${fmtN(x)}${ex && !/^-?\d+(\/\d+)?$/.test(ex[i]) ? `   (exact: ${ex[i]})` : ''}` }));
    }
    if (Math.abs(D) <= 1e-12) { out.steps.push('Δ = 0 → one repeated real root: x = −b / 2a'); const x = -b / (2 * a); return [{ val: x, text: `${v} = ${fmtN(x)}   (double root)` }]; }
    out.steps.push('Δ < 0 → no real roots; two complex conjugate roots.');
    const re = -b / (2 * a), im = Math.sqrt(-D) / (2 * Math.abs(a));
    return [{ cx: true, text: `${v}₁ = ${fmtC(re, im)}` }, { cx: true, text: `${v}₂ = ${fmtC(re, -im)}` }];
  }

  function solveEquation(src, lo, hi) {
    const s = src.replace(/\u2212/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/²/g, '^2').replace(/³/g, '^3').replace(/π/g, 'pi').replace(/√/g, 'sqrt').replace(/\bln\s*\(/g, 'log(').replace(/(?<![a-zA-Z_.\d])(\d+(?:\.\d+)?)\s*([a-zA-Z(])/g, '$1*$2').replace(/\)\s*([a-zA-Z0-9(])/g, ')*$1').trim();
    if (!s) throw new Error('Type an equation first, e.g. x^2 − 5x + 6 = 0');
    const parts = s.split('='); if (parts.length > 2) throw new Error('Only one “=” sign is allowed.');
    const expr = parts.length === 2 ? `(${parts[0]})-(${parts[1]})` : `(${parts[0]})`;
    let node; try { node = math.parse(expr); } catch (e) { throw new Error('Could not read the equation: ' + e.message); }
    const vars = new Set(); node.traverse((n, path, parent) => { if (n.isSymbolNode && !(parent && parent.isFunctionNode && path === 'fn') && math[n.name] === undefined) vars.add(n.name); });
    if (vars.size > 1) throw new Error(`This has several unknowns (${[...vars].join(', ')}). Use the “Linear system” tab for simultaneous equations.`);
    const code = node.compile(); const out = { steps: [], roots: [], note: '' };
    if (vars.size === 0) { const v = code.evaluate(); out.note = Math.abs(v) < 1e-9 ? 'This statement is always true.' : 'This statement is false.'; return out; }
    const v = [...vars][0];
    const f = (x) => { try { const r = code.evaluate({ [v]: x }); return typeof r === 'number' ? r : NaN; } catch (e) { return NaN; } };
    const co = detectPoly(f);
    if (co) {
      const deg = co.length - 1; out.steps.push(`Rearranged to standard form: ${polyStr(co, v)} = 0  (degree ${deg})`);
      if (deg === 0) { out.note = co[0] === 0 ? 'Every real number is a solution (identity).' : 'No solution (the equation is a contradiction).'; return out; }
      if (deg === 1) {
        const fr = toInts(co); const val = -co[0] / co[1];
        if (fr) { const r = F(-fr[0]).div(fr[1]); out.steps.push(`${fr[1] !== 1 ? fmtN(fr[1]) : ''}${v} = ${fmtN(-fr[0])}`, `${v} = ${fmtN(-fr[0])} / ${fmtN(fr[1])} = ${fF(r)}`); out.roots.push({ val, text: `${v} = ${fF(r)}${r.d !== 1 ? `  ≈ ${fmtN(val)}` : ''}` }); }
        else out.roots.push({ val, text: `${v} = ${fmtN(val)}` });
        return out;
      }
      if (deg === 2) { out.roots = quadSolve(co[2], co[1], co[0], v, out); return out; }
      // degree ≥ 3
      const ints = toInts(co); let rem = co.slice(); const found = [];
      if (ints) {
        let P = ints.slice(); out.steps.push(`Integer form: ${polyStr(P, v)} = 0 — trying rational roots (±p/q, p | constant, q | leading coefficient).`);
        const evalF = (P, r) => P.reduceRight((s, c) => math.add(math.multiply(s, r), F(c)), F(0));
        let guard = 0;
        while (P.length > 3 && guard++ < 20) {
          if (P[0] === 0) { found.push(F(0)); P = P.slice(1); out.steps.push(`x = 0 is a root (factor out ${v}).`); continue; }
          let hit = null;
          outer: for (const p of divisors(P[0])) for (const q of divisors(P[P.length - 1])) for (const sg of [1, -1]) { const r = F(sg * p).div(q); if (isZero(evalF(P, r))) { hit = r; break outer; } }
          if (!hit) break;
          found.push(hit); out.steps.push(`${v} = ${fF(hit)} is a root → divide by (${v} ${hit.s < 0 ? '+' : '−'} ${fF(F(Math.abs(hit.valueOf())))})`);
          // synthetic division with fractions
          const Q = []; let carry = F(0); for (let i = P.length - 1; i >= 1; i--) { carry = math.add(math.multiply(carry, hit), F(P[i])); Q.unshift(carry); }
          const qi = toInts(Q.map((x) => x.valueOf())); P = qi || Q.map((x) => x.valueOf());
        }
        rem = P;
      }
      found.forEach((r) => out.roots.push({ val: r.valueOf(), text: `${v} = ${fF(r)}${r.d !== 1 ? `  ≈ ${fmtN(r.valueOf())}` : ''}` }));
      if (rem.length === 3) { out.steps.push(`Remaining quadratic: ${polyStr(rem, v)} = 0`); out.roots.push(...quadSolve(rem[2], rem[1], rem[0], v, out)); }
      else if (rem.length === 2) out.roots.push({ val: -rem[0] / rem[1], text: `${v} = ${fmtN(-rem[0] / rem[1])}` });
      else if (rem.length > 3) {
        out.steps.push(`No more rational roots — solving the remaining degree-${rem.length - 1} polynomial numerically (Durand–Kerner).`);
        dk(rem).forEach((z, i) => { const t = Math.abs(z[1]) < 1e-7 * (1 + Math.abs(z[0])); out.roots.push(t ? { val: z[0], text: `${v} ≈ ${fmtN(z[0])}` } : { cx: true, text: `${v} ≈ ${fmtC(z[0], z[1])}` }); });
      }
      out.roots.sort((a, b) => (a.cx ? 1 : 0) - (b.cx ? 1 : 0) || (a.val || 0) - (b.val || 0));
      out.roots.forEach((r, i) => { r.text = r.text.replace(/^(\S+?)(₁₂)?\s/, `${v}${'₁₂₃₄₅₆₇₈'[i]} `); });
      return out;
    }
    // non-polynomial: numeric scan
    out.steps.push(`Not a polynomial → searching for real roots of f(${v}) between ${lo} and ${hi} (sign changes + bisection).`);
    const N = 40000, h = (hi - lo) / N; const roots = []; let px = lo, py = f(lo);
    const add = (r) => { if (Math.abs(f(r)) < 1e-6 * Math.max(1, Math.abs(r)) && !roots.some((q) => Math.abs(q - r) < 1e-6 * (1 + Math.abs(r)))) roots.push(r); };
    const ys = [py];
    for (let i = 1; i <= N; i++) { const x = lo + i * h, y = f(x); ys.push(y); if (isFinite(py) && isFinite(y) && py * y < 0) { let a = px, b = x, fa = py; for (let k = 0; k < 200; k++) { const m = (a + b) / 2, fm = f(m); if (fm * fa <= 0) b = m; else { a = m; fa = fm; } } add((a + b) / 2); } else if (y === 0) add(x); px = x; py = y; }
    for (let i = 1; i < N; i++) { const a = ys[i - 1], b = ys[i], c = ys[i + 1]; if ([a, b, c].every(isFinite) && Math.abs(b) <= Math.abs(a) && Math.abs(b) <= Math.abs(c) && Math.abs(b) < 1e-4 && a * c >= 0 && b !== 0) { let x0 = lo + i * h, best = x0; for (let k = 0; k < 60; k++) { const l = best - h / Math.pow(1.5, k), r = best + h / Math.pow(1.5, k); [l, r].forEach((q) => { if (Math.abs(f(q)) < Math.abs(f(best))) best = q; }); } add(best); } }
    roots.sort((a, b) => a - b);
    out.roots = roots.slice(0, 60).map((r, i) => ({ val: r, text: `${v}${roots.length > 1 ? '₁₂₃₄₅₆₇₈₉'[i] || ` #${i + 1}` : ''} ≈ ${fmtN(parseFloat(r.toPrecision(10)))}` }));
    if (roots.length > 60) out.note = `Showing the first 60 of ${roots.length} roots (periodic function).`;
    if (!roots.length) out.note = `No real solutions found in [${lo}, ${hi}]. Try widening the search range.`;
    return out;
  }

  /* ---------- UI ---------- */
  G.register({
    id: 'solver', title: 'Equation & Matrix Solver', short: 'Equation Solver', cat: 'Math', icon: '🧮',
    desc: 'Solve equations (linear, quadratic, polynomial, trig/exp), linear systems with steps, and matrix operations — with exact fractions.',
    c: ['#6366f1', '#818cf8', '#1e1b4b'],
    render(root) {
      root.innerHTML = `<div id="t"></div><div id="b"><div class="panel muted">Loading math engine…</div></div>`;
      G.lib('mathjs').then(() => {
        $('#t', root).appendChild(G.tabs([{ id: 'eq', label: '𝑥 Equation' }, { id: 'sys', label: '≡ Linear system' }, { id: 'mat', label: '▦ Matrix operations' }], (id) => ({ eq: eqTab, sys: sysTab, mat: matTab }[id]($('#b', root)))));
      }).catch((e) => { $('#b', root).innerHTML = `<div class="panel err">${esc(e.message)}</div>`; });
    },
  });

  function eqTab(el) {
    el.innerHTML = `<div class="panel"><label class="f">Equation (one unknown)<input id="e" value="x^2 - 5x + 6 = 0" spellcheck="false" style="font-size:20px;font-family:ui-monospace,Consolas,monospace"></label>
      <div style="margin:8px 0">${['x^2 - 5x + 6 = 0', '2x + 3 = 11', 'x^3 - 6x^2 + 11x - 6 = 0', 'x^2 + 2x + 5 = 0', '3(x-2) = 2x + 5', 'sin(x) = 0.5', 'e^x = 10', 'x^4 - 5x^2 + 4 = 0'].map((s) => `<button class="chip" style="border:0;cursor:pointer" data-ex="${s}">${esc(s)}</button>`).join('')}</div>
      <div class="grid3"><label class="f">Search range from (non-polynomial)<input id="lo" type="number" value="-100"></label><label class="f">to<input id="hi" type="number" value="100"></label><div class="row" style="align-items:flex-end"><button class="btn primary" id="go">Solve</button></div></div>
      <p class="muted" style="font-size:12px">Supports + − * / ^, parentheses, implicit multiplication (2x), sqrt, sin, cos, tan, log, ln→log, exp, abs, pi, e. Use * for products of unknown with functions e.g. x*sin(x).</p>
      <div id="res"></div></div>`;
    const run = () => {
      const res = $('#res', el);
      try {
        const o = solveEquation($('#e', el).value, parseFloat($('#lo', el).value), parseFloat($('#hi', el).value));
        res.innerHTML = (o.roots.length ? `<h3>Solution${o.roots.length > 1 ? 's' : ''}</h3><div class="out">${o.roots.map((r) => esc(r.text)).join('\n')}</div>` : '') + (o.note ? `<p><b>${esc(o.note)}</b></p>` : '') + (o.steps.length ? `<details open><summary>Steps</summary><div class="steps out">${o.steps.map(esc).join('\n')}</div></details>` : '');
      } catch (e) { res.innerHTML = `<p style="color:#c0392b"><b>⚠ ${esc(e.message)}</b></p>`; }
    };
    $('#go', el).onclick = run; $('#e', el).onkeydown = (e) => e.key === 'Enter' && run();
    $$('[data-ex]', el).forEach((b) => (b.onclick = () => { $('#e', el).value = b.dataset.ex; run(); }));
    run();
  }

  /* editable grid */
  function grid(host, st, label) {
    host.innerHTML = `<table class="mx">${st.map((r, i) => `<tr>${r.map((v, j) => `<td><input data-r="${i}" data-c="${j}" value="${esc(v)}" ${label ? `title="${label(i, j)}"` : ''}></td>`).join('')}</tr>`).join('')}</table>`;
    $$('input', host).forEach((inp) => (inp.oninput = () => (st[+inp.dataset.r][+inp.dataset.c] = inp.value)));
  }
  const resize = (st, r, c) => Array.from({ length: r }, (_, i) => Array.from({ length: c }, (_, j) => (st[i] && st[i][j] !== undefined ? st[i][j] : '0')));

  function sysTab(el) {
    el.innerHTML = `<div class="panel"><div class="row"><label class="f">Equations<select id="m">${[1, 2, 3, 4, 5, 6].map((n) => `<option ${n === 3 ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label class="f">Unknowns<select id="n">${[1, 2, 3, 4, 5, 6].map((n) => `<option ${n === 3 ? 'selected' : ''}>${n}</option>`).join('')}</select></label><button class="btn primary" id="go" style="align-self:flex-end">Solve</button></div>
      <p class="muted" style="font-size:13px">Enter coefficients (integers, decimals or fractions like 1/3). Each row is one equation: a₁x₁ + a₂x₂ + … = b.</p>
      <div id="g"></div><div id="res"></div></div>`;
    let st = [['2', '1', '-1', '8'], ['-3', '-1', '2', '-11'], ['-2', '1', '2', '-3']];
    const names = (n) => (n <= 3 ? ['x', 'y', 'z'].slice(0, n) : Array.from({ length: n }, (_, i) => 'x' + (i + 1)));
    const draw = () => {
      const m = +$('#m', el).value, n = +$('#n', el).value; st = resize(st, m, n + 1); const nm = names(n);
      grid($('#g', el), st, (i, j) => (j < n ? `coefficient of ${nm[j]}` : 'constant term'));
      const head = $('#g tr', el); head.insertAdjacentHTML('beforebegin', `<tr>${nm.map((x) => `<th>${x}</th>`).join('')}<th>= b</th></tr>`);
    };
    $('#m', el).onchange = $('#n', el).onchange = draw;
    $('#go', el).onclick = () => {
      const res = $('#res', el);
      try {
        const m = st.length, n = st[0].length - 1, nm = names(n);
        const M = readMatrix(st); const steps = [['Augmented matrix', clone(M)]];
        const { A, piv } = rref(M, steps, 1);
        let html = '';
        const bad = A.find((r) => r.slice(0, n).every(isZero) && !isZero(r[n]));
        if (bad) html = `<h3>❌ No solution</h3><p>The equations contradict each other (a row reduces to 0 = ${fF(bad[n])}).</p>`;
        else if (piv.length === n) html = `<h3>✅ Unique solution</h3><div class="out">${nm.map((x, i) => `${x} = ${fF(A[i][n])}${A[i][n].d !== 1 ? `   (≈ ${dec(A[i][n])})` : ''}`).join('\n')}</div>`;
        else {
          const free = nm.filter((_, j) => !piv.includes(j));
          html = `<h3>♾ Infinitely many solutions</h3><p class="muted">Free variable${free.length > 1 ? 's' : ''}: ${free.join(', ')} (any real value)</p><div class="out">${nm.map((x, j) => {
            if (!piv.includes(j)) return `${x} = ${x} (free)`;
            const r = piv.indexOf(j); let s = fF(A[r][n]); const terms = [];
            nm.forEach((y, k) => { if (!piv.includes(k) && !isZero(A[r][k])) { const c = math.multiply(A[r][k], F(-1)); terms.push(`${c.s * c.n < 0 ? '−' : '+'} ${isOne(math.abs(c)) ? '' : fF(math.abs(c)) + '·'}${y}`); } });
            return `${x} = ${s}${terms.length ? ' ' + terms.join(' ') : ''}`;
          }).join('\n')}</div>`;
        }
        html += `<details><summary>Show row-reduction steps (Gauss–Jordan)</summary>${steps.map(([op, M2]) => `<div style="margin:8px 0"><div class="muted">${esc(op)}</div>${mhtml(M2)}</div>`).join('')}</details>`;
        html += `<p class="muted" style="font-size:13px">Rank = ${piv.length}, unknowns = ${n}.</p>`;
        res.innerHTML = html;
      } catch (e) { res.innerHTML = `<p style="color:#c0392b"><b>⚠ ${esc(e.message)}</b></p>`; }
    };
    draw(); $('#go', el).click();
  }

  function matTab(el) {
    el.innerHTML = `<div class="panel"><div class="grid2">
      <div><b>Matrix A</b> <span class="row" style="display:inline-flex"><select id="ar">${[1, 2, 3, 4, 5, 6].map((n) => `<option ${n === 2 ? 'selected' : ''}>${n}</option>`).join('')}</select>×<select id="ac">${[1, 2, 3, 4, 5, 6].map((n) => `<option ${n === 2 ? 'selected' : ''}>${n}</option>`).join('')}</select></span><div id="ga" style="overflow:auto"></div></div>
      <div><b>Matrix B</b> <span class="row" style="display:inline-flex"><select id="br">${[1, 2, 3, 4, 5, 6].map((n) => `<option ${n === 2 ? 'selected' : ''}>${n}</option>`).join('')}</select>×<select id="bc">${[1, 2, 3, 4, 5, 6].map((n) => `<option ${n === 2 ? 'selected' : ''}>${n}</option>`).join('')}</select></span><div id="gb" style="overflow:auto"></div></div></div>
      <div class="grid3" style="margin-top:12px"><label class="f">Operation<select id="op">
        <optgroup label="Two matrices"><option value="add">A + B</option><option value="sub">A − B</option><option value="mul">A × B</option><option value="mulba">B × A</option></optgroup>
        <optgroup label="Matrix A"><option value="det">Determinant det(A)</option><option value="inv">Inverse A⁻¹</option><option value="tr">Transpose Aᵀ</option><option value="rank">Rank</option><option value="rref">Row-reduced form (RREF)</option><option value="trace">Trace</option><option value="pow">Power Aⁿ</option><option value="scal">Scalar × A</option><option value="eig">Eigenvalues</option></optgroup></select></label>
        <label class="f">n / scalar k (for Aⁿ, k·A)<input id="k" value="2"></label><div class="row" style="align-items:flex-end"><button class="btn primary" id="go">Calculate</button></div></div>
      <div id="res" style="margin-top:12px"></div></div>`;
    let A = [['1', '2'], ['3', '4']], B = [['5', '6'], ['7', '8']];
    const drawA = () => { A = resize(A, +$('#ar', el).value, +$('#ac', el).value); grid($('#ga', el), A); };
    const drawB = () => { B = resize(B, +$('#br', el).value, +$('#bc', el).value); grid($('#gb', el), B); };
    $('#ar', el).onchange = $('#ac', el).onchange = drawA; $('#br', el).onchange = $('#bc', el).onchange = drawB;
    $('#go', el).onclick = () => {
      const res = $('#res', el); const op = $('#op', el).value;
      try {
        const a = readMatrix(A), b = readMatrix(B); const ar = a.length, ac = a[0].length, br = b.length, bc = b[0].length;
        const square = () => { if (ar !== ac) throw new Error('This operation needs a square matrix A (same number of rows and columns).'); };
        let html = '';
        const show = (title, M) => `<h3>${title}</h3>${mhtml(M)}<div class="row"><button class="btn sm" data-cp>Copy</button></div>`;
        let last = '';
        if (op === 'add' || op === 'sub') { if (ar !== br || ac !== bc) throw new Error(`A is ${ar}×${ac} but B is ${br}×${bc} — sizes must match.`); const R = a.map((r, i) => r.map((x, j) => (op === 'add' ? math.add : math.subtract)(x, b[i][j]))); html = show(op === 'add' ? 'A + B' : 'A − B', R); last = mtext(R); }
        else if (op === 'mul' || op === 'mulba') { const [X, Y, nx, ny] = op === 'mul' ? [a, b, 'A', 'B'] : [b, a, 'B', 'A']; if (X[0].length !== Y.length) throw new Error(`${nx} has ${X[0].length} columns but ${ny} has ${Y.length} rows — they must be equal to multiply.`); const R = mul(X, Y); html = show(`${nx} × ${ny}  (${R.length}×${R[0].length})`, R); last = mtext(R); }
        else if (op === 'det') { square(); const d = det(a); html = `<h3>det(A) = ${fF(d)}</h3>${d.d !== 1 ? `<p class="muted">≈ ${dec(d)}</p>` : ''}<p>${isZero(d) ? 'det = 0 → A is singular (not invertible).' : 'det ≠ 0 → A is invertible.'}</p>`; last = fF(d); }
        else if (op === 'inv') { square(); const steps = []; const R = inverse(a, steps); html = R ? show('A⁻¹', R) + `<details><summary>Show steps (Gauss–Jordan on [A | I])</summary>${steps.map(([o, M2]) => `<div style="margin:8px 0"><div class="muted">${esc(o)}</div>${mhtml(M2)}</div>`).join('')}</details>` : '<h3>❌ Not invertible</h3><p>A is singular (determinant = 0).</p>'; last = R ? mtext(R) : ''; }
        else if (op === 'tr') { const R = transpose(a); html = show('Aᵀ', R); last = mtext(R); }
        else if (op === 'rank') { const { piv } = rref(a); html = `<h3>rank(A) = ${piv.length}</h3>`; last = String(piv.length); }
        else if (op === 'rref') { const steps = []; const { A: R } = rref(a, steps); html = show('RREF(A)', R) + `<details><summary>Show steps</summary>${steps.map(([o, M2]) => `<div style="margin:8px 0"><div class="muted">${esc(o)}</div>${mhtml(M2)}</div>`).join('')}</details>`; last = mtext(R); }
        else if (op === 'trace') { square(); const t = a.reduce((s, r, i) => math.add(s, r[i]), F(0)); html = `<h3>trace(A) = ${fF(t)}</h3>`; last = fF(t); }
        else if (op === 'pow') { square(); const n = parseInt($('#k', el).value); if (!(n >= 0 && n <= 50)) throw new Error('Enter an integer power between 0 and 50.'); let R = ident(ar); for (let i = 0; i < n; i++) R = mul(R, a); html = show(`A^${n}`, R); last = mtext(R); }
        else if (op === 'scal') { const k = parseCell($('#k', el).value); const R = a.map((r) => r.map((x) => math.multiply(x, k))); html = show(`${fF(k)} · A`, R); last = mtext(R); }
        else if (op === 'eig') { square(); const num = a.map((r) => r.map((x) => x.valueOf())); const e = math.eigs(num); let vals = e.values; vals = vals.toArray ? vals.toArray() : vals; html = `<h3>Eigenvalues of A</h3><div class="out">${vals.map((v, i) => `λ${i + 1} = ${esc(math.format(v, { precision: 8 }))}`).join('\n')}</div>`; last = vals.map((v) => math.format(v, { precision: 8 })).join(', '); }
        res.innerHTML = html;
        $$('[data-cp]', res).forEach((b) => (b.onclick = () => G.copy(last)));
      } catch (e) { res.innerHTML = `<p style="color:#c0392b"><b>⚠ ${esc(e.message)}</b></p>`; }
    };
    drawA(); drawB(); $('#go', el).click();
  }
})();
