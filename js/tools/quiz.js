/* Tool 5: Quiz Maker — builds multiple-choice, true/false and fill-in questions from your own text */
(function () {
  const G = window.GEEK;
  const { $, esc } = G;

  function candidates(sent, tfMap) {
    // returns [{term, kind, start}] answer candidates in a sentence
    const out = []; let m;
    const re = /\b(\d[\d,.]*%?|[A-Z][a-zA-Z-]{2,}(?:\s+[A-Z][a-zA-Z-]{2,})*|[a-z][a-z-]{5,})\b/g;
    while ((m = re.exec(sent))) {
      const term = m[1]; const lower = term.toLowerCase();
      if (/^\d/.test(term)) out.push({ term, kind: 'num', start: m.index, w: 3 });
      else if (/^[A-Z]/.test(term)) { if (m.index === 0 && !term.includes(' ')) continue; if (G.STOP.has(lower)) continue; out.push({ term, kind: 'name', start: m.index, w: 2.5 }); }
      else if (!G.STOP.has(lower)) out.push({ term, kind: 'word', start: m.index, w: 1 + Math.log(1 + (tfMap[lower] || 1)) });
    }
    return out;
  }

  function build(text, opts) {
    const sents = G.sentences(text).filter((s) => { const n = s.split(/\s+/).length; return n >= 7 && n <= 40; });
    const tfMap = {}; G.words(text).forEach((w) => (tfMap[w] = (tfMap[w] || 0) + 1));
    const pool = { num: new Set(), name: new Set(), word: new Set() };
    const cand = sents.map((s) => candidates(s, tfMap));
    cand.forEach((cs) => cs.forEach((c) => pool[c.kind].add(c.term)));

    const distract = (c, k = 3) => {
      let arr;
      if (c.kind === 'num') {
        const v = parseFloat(c.term.replace(/,/g, '')); const isPct = c.term.endsWith('%');
        const set = new Set(); const cand2 = [v * 2, Math.round(v / 2), v + 1, v - 1, v + 10, v * 10, Math.round(v * 1.5), Math.abs(v - 5)];
        for (const x of G.shuffle([...pool.num].map((t) => parseFloat(t.replace(/,/g, ''))).concat(cand2))) { if (isFinite(x) && x !== v && x >= 0) set.add(String(Number.isInteger(v) ? Math.round(x) : +x.toFixed(2)) + (isPct ? '%' : '')); if (set.size >= k) break; }
        return [...set].filter((x) => x !== c.term).slice(0, k);
      }
      arr = [...pool[c.kind]].filter((t) => t.toLowerCase() !== c.term.toLowerCase() && !c.term.toLowerCase().includes(t.toLowerCase()) && !t.toLowerCase().includes(c.term.toLowerCase()));
      arr.sort((a, b) => Math.abs(a.length - c.term.length) - Math.abs(b.length - c.term.length) + (Math.random() - 0.5) * 3);
      return arr.slice(0, k);
    };
    const blank = (s, c) => s.slice(0, c.start) + '_______' + s.slice(c.start + c.term.length);

    const idx = G.shuffle(sents.map((_, i) => i));
    const qs = []; const types = opts.types; let t = 0; const used = new Set();
    for (const i of idx) {
      if (qs.length >= opts.n) break;
      const cs = cand[i].filter((c) => c.term.length > 2).sort((a, b) => b.w - a.w || Math.random() - 0.5);
      if (!cs.length) continue;
      const c = cs[0]; const s = sents[i];
      if (used.has(c.term.toLowerCase()) && cs[1]) { if (!used.has(cs[1].term.toLowerCase())) { /* use second best */ cs.shift(); } }
      const pick = cs[0]; used.add(pick.term.toLowerCase());
      for (let tries = 0; tries < types.length; tries++) {
        const type = types[(t + tries) % types.length];
        if (type === 'mcq') {
          const d = distract(pick); if (d.length < 3) continue;
          qs.push({ type, q: blank(s, pick), answer: pick.term, options: G.shuffle([pick.term, ...d]), why: s, prompt: 'Choose the word or phrase that best completes the sentence.' }); break;
        }
        if (type === 'tf') {
          const d = distract(pick, 1);
          if (Math.random() < 0.5 || !d.length) qs.push({ type, q: s, answer: true, why: s });
          else qs.push({ type, q: s.slice(0, pick.start) + d[0] + s.slice(pick.start + pick.term.length), answer: false, why: `Original statement: ${s}` });
          break;
        }
        if (type === 'fill') { qs.push({ type, q: blank(s, pick), answer: pick.term, why: s, prompt: 'Fill in the blank.' }); break; }
      }
      t++;
    }
    return { qs, available: sents.length };
  }

  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9% .]/g, '').replace(/\s+/g, ' ').trim();

  G.register({
    id: 'quiz', title: 'Quiz Maker', short: 'Quiz Maker', cat: 'Study', icon: '❓',
    desc: 'Turn your notes into a practice quiz: multiple choice, true/false and fill-in-the-blank, auto-graded.',
    c: ['#f59e0b', '#fcd34d', '#7c2d12'],
    render(root) {
      root.innerHTML = `<div class="grid2">
        <div class="panel"><h3>1 · Paste your study material</h3>
          <textarea id="in" placeholder="Paste notes, a textbook paragraph or an article. The more factual sentences, the better the quiz." style="min-height:260px"></textarea>
          <div class="row" style="margin:10px 0"><label class="btn sm">Upload .txt / .docx / .pdf<input type="file" id="up" accept=".txt,.md,.docx,.pdf" hidden></label><button class="btn sm" id="sample">Try a sample</button></div>
          <div class="grid2">
            <label class="f">Number of questions<input type="number" id="n" min="1" max="50" value="8"></label>
            <div><div class="muted" style="font-size:13px;font-weight:700">Question types</div>
              <label class="chk"><input type="checkbox" class="ty" value="mcq" checked> Multiple choice</label>
              <label class="chk"><input type="checkbox" class="ty" value="tf" checked> True / False</label>
              <label class="chk"><input type="checkbox" class="ty" value="fill" checked> Fill in the blank</label></div>
          </div>
          <label class="chk" style="margin-top:10px"><input type="checkbox" id="instant"> Show answer instantly after choosing</label>
          <p id="msg" class="muted"></p>
          <button class="btn primary" id="go">Generate quiz</button>
        </div>
        <div class="panel"><div class="row" style="justify-content:space-between"><h3>2 · Take the quiz</h3><div class="row"><button class="btn sm" id="key" disabled>Print / save</button></div></div>
          <div id="quiz" class="muted">Your quiz will appear here.</div></div></div>`;
      const inp = $('#in', root);
      $('#up', root).onchange = async (e) => { const f = e.target.files[0]; if (f) { try { inp.value = (await G.readText(f)).trim(); G.toast('File loaded'); } catch (er) { G.toast(er.message); } } };
      $('#sample', root).onclick = () => { inp.value = `The mitochondria is the organelle that produces most of the ATP used by a cell. Mitochondria have their own DNA, which is inherited only from the mother. The nucleus of a cell contains the genetic material and controls cell activities. Ribosomes are small structures that build proteins by reading messenger RNA. The Golgi apparatus modifies, sorts and packages proteins for delivery to other parts of the cell. Plant cells have a rigid cell wall made of cellulose that gives them structural support. Chloroplasts capture sunlight and carry out photosynthesis in plant cells. The cell membrane is a thin barrier that controls which substances enter and leave the cell. Lysosomes contain digestive enzymes that break down waste materials and worn-out organelles. Robert Hooke first observed cells in 1665 while examining a thin slice of cork under a microscope. The endoplasmic reticulum transports materials through the cell and exists in rough and smooth forms. Most human cells are between 10 and 100 micrometers in diameter.`; };
      let quiz = [], graded = false;
      const isInstant = () => $('#instant', root).checked;
      const updateScore = () => {
        const box = $('#quiz', root);
        const done = quiz.filter((q) => q._done).length;
        const right = quiz.filter((q) => q._ok).length;
        const sc = $('#score', box);
        if (!sc) return;
        if (graded || (quiz.length && done === quiz.length)) {
          graded = true;
          sc.textContent = `${right}/${quiz.length} (${Math.round((right / quiz.length) * 100)}%)`;
          $('#sub', box).disabled = true;
        } else if (done > 0) {
          sc.textContent = `${right}/${done}`;
        } else {
          sc.textContent = '';
        }
      };
      const gradeOne = (i) => {
        const q = quiz[i];
        if (q._done) return q._ok;
        const box = $('#quiz', root);
        const el = $('#q' + i, box);
        let ok = false;
        if (q.type === 'fill') {
          const inpt = $(`[data-f="${i}"]`, el);
          ok = norm(inpt.value) === norm(q.answer) || (norm(inpt.value).length > 3 && norm(q.answer).includes(norm(inpt.value)) && norm(inpt.value).split(' ').length === norm(q.answer).split(' ').length);
          inpt.style.borderColor = ok ? '#1a9c4a' : '#c0392b';
          inpt.disabled = true;
          const btn = $(`[data-cf="${i}"]`, el);
          if (btn) btn.classList.add('hidden');
        } else {
          const sel = $('.opt.sel', el);
          const val = sel && sel.dataset.v;
          const correct = q.type === 'tf' ? (q.answer ? 'True' : 'False') : q.answer;
          ok = val === correct;
          G.$$('.opt', el).forEach((o) => { if (o.dataset.v === correct) o.classList.add('ok'); else if (o === sel) o.classList.add('no'); });
        }
        q._done = true;
        q._ok = ok;
        const why = $('.why', el); why.classList.remove('hidden');
        why.innerHTML = (ok ? '✅ Correct. ' : `❌ Answer: <b>${esc(q.type === 'tf' ? (q.answer ? 'True' : 'False') : q.answer)}</b>. `) + esc(q.why);
        updateScore();
        return ok;
      };
      const draw = () => {
        const box = $('#quiz', root);
        const inst = isInstant();
        box.innerHTML = quiz.map((q, i) => {
          let body = '';
          if (q.type === 'mcq') body = q.options.map((o, k) => `<div class="opt" data-q="${i}" data-v="${esc(o)}"><b>${'ABCD'[k]}.</b> ${esc(o)}</div>`).join('');
          else if (q.type === 'tf') body = ['True', 'False'].map((o) => `<div class="opt" data-q="${i}" data-v="${o}">${o}</div>`).join('');
          else body = `<div class="row"><input data-f="${i}" placeholder="Your answer…" style="flex:1"><button type="button" class="btn sm chk-f${inst ? '' : ' hidden'}" data-cf="${i}">Check</button></div>`;
          return `<div class="q" id="q${i}"><div class="muted" style="font-size:12px">Q${i + 1} · ${q.type === 'mcq' ? 'Multiple choice' : q.type === 'tf' ? 'True or false' : 'Fill in the blank'}</div><p style="margin:6px 0"><b>${q.type === 'tf' ? 'True or false: ' : ''}</b>${esc(q.q)}</p>${body}<div class="why hidden"></div></div>`;
        }).join('') + `<div class="row"><button class="btn primary" id="sub">Submit answers</button><button class="btn" id="redo">New questions</button><span id="score" class="big" style="margin-left:auto"></span></div>`;
        G.$$('.opt', box).forEach((o) => (o.onclick = () => {
          const qi = +o.dataset.q;
          if (graded || quiz[qi]._done) return;
          G.$$(`.opt[data-q="${qi}"]`, box).forEach((x) => x.classList.remove('sel'));
          o.classList.add('sel');
          if (isInstant()) gradeOne(qi);
        }));
        G.$$('[data-cf]', box).forEach((b) => (b.onclick = () => gradeOne(+b.dataset.cf)));
        G.$$('[data-f]', box).forEach((inp2) => (inp2.onkeydown = (e) => { if (e.key === 'Enter' && isInstant()) { e.preventDefault(); gradeOne(+inp2.dataset.f); } }));
        $('#sub', box).onclick = grade; $('#redo', box).onclick = () => $('#go', root).click();
        $('#key', root).disabled = false;
      };
      const grade = () => {
        graded = true;
        quiz.forEach((_, i) => gradeOne(i));
        updateScore();
      };
      $('#instant', root).onchange = () => {
        const inst = isInstant();
        G.$$('.chk-f', root).forEach((b) => { if (!quiz[+b.dataset.cf]?._done) b.classList.toggle('hidden', !inst); });
      };
      $('#go', root).onclick = () => {
        const types = G.$$('.ty', root).filter((c) => c.checked).map((c) => c.value);
        const msg = $('#msg', root);
        if (!types.length) { msg.textContent = 'Pick at least one question type.'; return; }
        const text = inp.value.trim();
        if (G.words(text).length < 30) { msg.textContent = 'Please paste more text (at least a few factual sentences).'; return; }
        const n = Math.max(1, Math.min(50, parseInt($('#n', root).value) || 8));
        const r = build(text, { n, types });
        if (!r.qs.length) { msg.textContent = 'Could not build questions from this text. Use full factual sentences of 8–40 words.'; return; }
        msg.textContent = r.qs.length < n ? `Only ${r.qs.length} good question(s) could be made from this text.` : '';
        quiz = r.qs; graded = false; draw();
      };
      $('#key', root).onclick = () => {
        const lines = [];
        quiz.forEach((q, i) => { lines.push(`${i + 1}. ${q.type === 'tf' ? 'True or False: ' : ''}${q.q}`); if (q.options) q.options.forEach((o, k) => lines.push(`   ${'ABCD'[k]}. ${o}`)); if (q.type === 'tf') lines.push('   ( ) True   ( ) False'); if (q.type === 'fill') lines.push('   Answer: ____________'); lines.push(''); });
        lines.push('--- ANSWER KEY ---'); quiz.forEach((q, i) => lines.push(`${i + 1}. ${q.type === 'tf' ? (q.answer ? 'True' : 'False') : q.type === 'mcq' ? 'ABCD'[q.options.indexOf(q.answer)] + '. ' + q.answer : q.answer}`));
        G.download(new Blob([lines.join('\n')], { type: 'text/plain' }), 'quiz.txt');
      };
    },
  });
})();
