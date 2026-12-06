/* Tool 9: GPA & Grade Calculator */
(function () {
  const G = window.GEEK;
  const { $, $$, esc } = G;

  const US_PM = [['A', 4.0], ['A-', 3.7], ['B+', 3.3], ['B', 3.0], ['B-', 2.7], ['C+', 2.3], ['C', 2.0], ['C-', 1.7], ['D+', 1.3], ['D', 1.0], ['D-', 0.7], ['F', 0]];
  const US = [['A', 4.0], ['B', 3.0], ['C', 2.0], ['D', 1.0], ['F', 0]];
  const PH = [['1.00', 1.0], ['1.25', 1.25], ['1.50', 1.5], ['1.75', 1.75], ['2.00', 2.0], ['2.25', 2.25], ['2.50', 2.5], ['2.75', 2.75], ['3.00', 3.0], ['4.00 (Cond.)', 4.0], ['5.00 (Failed)', 5.0]];
  const pctToLetter = (p) => (p >= 93 ? 'A' : p >= 90 ? 'A-' : p >= 87 ? 'B+' : p >= 83 ? 'B' : p >= 80 ? 'B-' : p >= 77 ? 'C+' : p >= 73 ? 'C' : p >= 70 ? 'C-' : p >= 67 ? 'D+' : p >= 63 ? 'D' : p >= 60 ? 'D-' : 'F');
  const letterOf = (p) => (p >= 90 ? 'A' : p >= 80 ? 'B' : p >= 70 ? 'C' : p >= 60 ? 'D' : 'F');
  const SCALES = { us_pm: { name: 'US 4.0 scale (A, A-, B+ …)', opts: US_PM, max: 4 }, us: { name: 'US 4.0 scale (A–F, no plus/minus)', opts: US, max: 4 }, pct: { name: 'Percentage grades → US 4.0', opts: null, max: 4 }, ph: { name: 'Philippines 1.00–5.00 (1.00 is highest)', opts: PH, max: 5 } };
  const BONUS = { reg: 0, hon: 0.5, ap: 1 };
  const r2 = (x) => (Math.round(x * 100) / 100).toFixed(2);

  function standingUS(g) { return g >= 3.9 ? 'Outstanding' : g >= 3.5 ? 'Excellent — dean’s list territory' : g >= 3.0 ? 'Good standing' : g >= 2.0 ? 'Satisfactory' : 'Below satisfactory — consider academic support'; }
  function standingPH(g) { return g <= 1.25 ? 'Excellent' : g <= 1.75 ? 'Very good' : g <= 2.25 ? 'Good' : g <= 3.0 ? 'Passing' : 'Failing / needs improvement'; }

  G.register({
    id: 'gpa', title: 'GPA & Grade Calculator', short: 'GPA Calc', cat: 'Study', icon: '🎓',
    desc: 'Compute semester & cumulative GPA (US and Philippine scales), weighted course grades, and the final exam score you need.',
    c: ['#ef4444', '#f87171', '#450a0a'],
    render(root) {
      root.innerHTML = `<div id="t"></div><div id="b"></div>`;
      $('#t', root).appendChild(G.tabs([{ id: 'gpa', label: '🎓 GPA' }, { id: 'grade', label: '📊 Course grade' }, { id: 'final', label: '🎯 Final exam needed' }], (id) => ({ gpa, grade, final }[id]($('#b', root)))));
    },
  });

  function gpa(el) {
    el.innerHTML = `<div class="panel"><div class="grid2"><label class="f">Grading scale<select id="sc">${Object.entries(SCALES).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('')}</select></label>
      <div class="grid2"><label class="f">Previous cumulative GPA <span style="font-weight:400">(optional)</span><input id="pg" type="number" step="0.01" min="0" placeholder="e.g. 3.40"></label><label class="f">Previous credits / units<input id="pc" type="number" step="0.5" min="0" placeholder="e.g. 45"></label></div></div>
      <div id="rows" style="margin-top:14px"></div><div class="row" style="margin-top:10px"><button class="btn sm" id="add">+ Add course</button><button class="btn sm" id="clr">Reset</button></div>
      <div class="out" style="margin-top:14px;text-align:center"><div class="muted">Semester GPA</div><div class="big" id="sem">—</div><div class="muted" id="stand"></div><div id="cum" style="margin-top:8px"></div></div></div>`;
    let rows = [{ n: '', c: 3, g: '', t: 'reg' }, { n: '', c: 3, g: '', t: 'reg' }, { n: '', c: 3, g: '', t: 'reg' }];
    const sc = () => SCALES[$('#sc', el).value]; const key = () => $('#sc', el).value;
    const draw = () => {
      const s = sc();
      $('#rows', el).innerHTML = `<div class="grid3" style="grid-template-columns:2fr 1fr 1.4fr ${key() === 'ph' ? '' : '1.2fr'} auto;font-size:12px;font-weight:700;color:var(--muted)"><span>Course</span><span>${key() === 'ph' ? 'Units' : 'Credits'}</span><span>${key() === 'pct' ? 'Grade (%)' : 'Grade'}</span>${key() === 'ph' ? '' : '<span>Type</span>'}<span></span></div>` + rows.map((r, i) => `<div class="grid3" style="grid-template-columns:2fr 1fr 1.4fr ${key() === 'ph' ? '' : '1.2fr'} auto;margin-top:6px;align-items:center">
        <input data-i="${i}" data-k="n" placeholder="Course ${i + 1}" value="${esc(r.n)}">
        <input data-i="${i}" data-k="c" type="number" min="0" step="0.5" value="${r.c}">
        ${s.opts ? `<select data-i="${i}" data-k="g"><option value="">—</option>${s.opts.map(([l, v]) => `<option value="${v}" ${String(r.g) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>` : `<input data-i="${i}" data-k="g" type="number" min="0" max="100" step="0.01" placeholder="0–100" value="${r.g}">`}
        ${key() === 'ph' ? '' : `<select data-i="${i}" data-k="t"><option value="reg" ${r.t === 'reg' ? 'selected' : ''}>Regular</option><option value="hon" ${r.t === 'hon' ? 'selected' : ''}>Honors (+0.5)</option><option value="ap" ${r.t === 'ap' ? 'selected' : ''}>AP/IB (+1.0)</option></select>`}
        <button class="btn sm" data-rm="${i}">✕</button></div>`).join('');
      $$('[data-k]', el).forEach((x) => { x.oninput = x.onchange = () => { rows[+x.dataset.i][x.dataset.k] = x.value; calc(); }; });
      $$('[data-rm]', el).forEach((b) => (b.onclick = () => { rows.splice(+b.dataset.rm, 1); if (!rows.length) rows.push({ n: '', c: 3, g: '', t: 'reg' }); draw(); calc(); }));
      calc();
    };
    const points = (r) => {
      const k = key(); if (r.g === '' || r.g == null) return null;
      if (k === 'pct') { const p = parseFloat(r.g); if (isNaN(p) || p < 0 || p > 100) return null; const l = pctToLetter(p); const base = Object.fromEntries(US_PM)[l]; return base > 0 ? base + BONUS[r.t] : 0; }
      const v = parseFloat(r.g); if (isNaN(v)) return null;
      if (k === 'ph') return v;
      return v > 0 ? v + BONUS[r.t] : 0;
    };
    const calc = () => {
      const k = key(); let tp = 0, tc = 0;
      rows.forEach((r) => { const p = points(r), c = parseFloat(r.c); if (p != null && c > 0) { tp += p * c; tc += c; } });
      if (!tc) { $('#sem', el).textContent = '—'; $('#stand', el).textContent = 'Add credits and grades to calculate.'; $('#cum', el).textContent = ''; return; }
      const g = tp / tc; $('#sem', el).textContent = r2(g) + (k === 'ph' ? '' : ` / ${k === 'us' || k === 'us_pm' || k === 'pct' ? '4.00' : ''}`);
      $('#stand', el).textContent = `${tc} ${k === 'ph' ? 'units' : 'credits'} · ` + (k === 'ph' ? standingPH(g) : standingUS(g));
      const pg = parseFloat($('#pg', el).value), pc = parseFloat($('#pc', el).value);
      $('#cum', el).innerHTML = pg >= 0 && pc > 0 ? `<span class="muted">Cumulative GPA</span> <b class="big" style="font-size:28px">${r2((pg * pc + tp) / (pc + tc))}</b> <span class="muted">over ${pc + tc} ${k === 'ph' ? 'units' : 'credits'}</span>` : '';
    };
    $('#sc', el).onchange = () => { rows.forEach((r) => (r.g = '')); draw(); };
    $('#pg', el).oninput = $('#pc', el).oninput = calc;
    $('#add', el).onclick = () => { rows.push({ n: '', c: 3, g: '', t: 'reg' }); draw(); };
    $('#clr', el).onclick = () => { rows = [{ n: '', c: 3, g: '', t: 'reg' }]; draw(); };
    draw();
  }

  function grade(el) {
    el.innerHTML = `<div class="panel"><p class="muted" style="margin-top:0">Add each graded item with its score and its weight in the course (weights don’t need to total 100 — only completed work is counted).</p>
      <div id="rows"></div><div class="row" style="margin-top:10px"><button class="btn sm" id="add">+ Add item</button><button class="btn sm" id="clr">Reset</button></div>
      <div class="out" style="margin-top:14px;text-align:center"><div class="muted">Current grade</div><div class="big" id="res">—</div><div class="muted" id="sub"></div></div></div>`;
    let rows = [{ n: 'Quizzes', s: '', m: 100, w: 20 }, { n: 'Homework', s: '', m: 100, w: 20 }, { n: 'Midterm', s: '', m: 100, w: 25 }, { n: 'Project', s: '', m: 100, w: 15 }];
    const draw = () => {
      $('#rows', el).innerHTML = `<div class="grid3" style="grid-template-columns:2fr 1fr 1fr 1fr auto;font-size:12px;font-weight:700;color:var(--muted)"><span>Item</span><span>Score</span><span>Out of</span><span>Weight %</span><span></span></div>` + rows.map((r, i) => `<div class="grid3" style="grid-template-columns:2fr 1fr 1fr 1fr auto;margin-top:6px"><input data-i="${i}" data-k="n" value="${esc(r.n)}" placeholder="Item"><input data-i="${i}" data-k="s" type="number" step="any" min="0" value="${r.s}"><input data-i="${i}" data-k="m" type="number" step="any" min="0" value="${r.m}"><input data-i="${i}" data-k="w" type="number" step="any" min="0" value="${r.w}"><button class="btn sm" data-rm="${i}">✕</button></div>`).join('');
      $$('[data-k]', el).forEach((x) => (x.oninput = () => { rows[+x.dataset.i][x.dataset.k] = x.value; calc(); }));
      $$('[data-rm]', el).forEach((b) => (b.onclick = () => { rows.splice(+b.dataset.rm, 1); draw(); }));
      calc();
    };
    const calc = () => {
      let num = 0, den = 0, tw = 0;
      rows.forEach((r) => { const s = parseFloat(r.s), m = parseFloat(r.m), w = parseFloat(r.w); if (!isNaN(s) && m > 0 && w > 0) { num += (s / m) * w; den += w; } if (w > 0) tw += w; });
      if (!den) { $('#res', el).textContent = '—'; $('#sub', el).textContent = 'Enter at least one score.'; return; }
      const p = (num / den) * 100;
      $('#res', el).textContent = `${r2(p)}%  (${pctToLetter(p)})`;
      $('#sub', el).textContent = `Based on ${den}% of the course completed${tw !== 100 ? ` · weights total ${tw}%` : ''}. If you earned this for the rest of the course, your final grade would be ${r2(p)}%.`;
    };
    $('#add', el).onclick = () => { rows.push({ n: '', s: '', m: 100, w: 10 }); draw(); };
    $('#clr', el).onclick = () => { rows = [{ n: '', s: '', m: 100, w: 10 }]; draw(); };
    draw();
  }

  function final(el) {
    el.innerHTML = `<div class="panel"><div class="grid3"><label class="f">Current grade (%)<input id="cur" type="number" step="any" placeholder="e.g. 84"></label><label class="f">Final exam weight (%)<input id="w" type="number" step="any" value="30"></label><label class="f">Grade you want (%)<input id="tg" type="number" step="any" value="90"></label></div>
      <div class="out" style="margin-top:14px;text-align:center"><div class="muted">You need on the final exam</div><div class="big" id="res">—</div><div class="muted" id="sub"></div></div>
      <details style="margin-top:12px"><summary>Quick table: what each target needs</summary><table class="res" id="tbl" style="margin-top:8px"></table></details></div>`;
    const calc = () => {
      const c = parseFloat($('#cur', el).value), w = parseFloat($('#w', el).value) / 100, t = parseFloat($('#tg', el).value);
      const need = (t0) => (t0 - c * (1 - w)) / w;
      if (isNaN(c) || isNaN(w) || isNaN(t) || w <= 0 || w > 1) { $('#res', el).textContent = '—'; $('#sub', el).textContent = 'Enter your current grade and the exam weight (1–100%).'; $('#tbl', el).innerHTML = ''; return; }
      const n = need(t);
      $('#res', el).textContent = r2(n) + '%';
      $('#sub', el).textContent = n > 100 ? `Out of reach: even a perfect exam gives ${r2(c * (1 - w) + 100 * w)}%.` : n <= 0 ? 'You already have it — even a 0 on the final keeps you at or above the target.' : `Score at least ${r2(n)}% on the final to finish with ${r2(t)}%.`;
      $('#tbl', el).innerHTML = '<tr><th>Target</th><th>Needed on final</th></tr>' + [60, 70, 80, 90, 93].map((x) => { const v = need(x); return `<tr><td>${x}% (${letterOf(x)})</td><td>${v > 100 ? 'not possible (' + r2(v) + '%)' : v <= 0 ? 'already secured' : r2(v) + '%'}</td></tr>`; }).join('');
    };
    ['cur', 'w', 'tg'].forEach((i) => ($('#' + i, el).oninput = calc)); calc();
  }
})();
