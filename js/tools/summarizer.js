/* Tool 4: Text Summarizer — extractive (TF-IDF-style sentence ranking with redundancy control) */
(function () {
  const G = window.GEEK;
  const { $, esc } = G;

  const stem = (w) => w.replace(/(ing|edly|ed|ly|es|s)$/,'').replace(/(.)\1$/,'$1');

  function analyse(text) {
    const sents = G.sentences(text);
    const toks = sents.map((s) => G.words(s).filter((w) => !G.STOP.has(w) && w.length > 2));
    const df = {}; const tf = {};
    toks.forEach((ts) => { new Set(ts.map(stem)).forEach((w) => (df[w] = (df[w] || 0) + 1)); ts.forEach((w) => { const k = stem(w); tf[k] = (tf[k] || 0) + 1; }); });
    const N = sents.length;
    const weight = {}; Object.keys(tf).forEach((w) => (weight[w] = tf[w] * (1 + Math.log((N + 1) / (df[w] + 0.5)) * 0.35)));
    const mx = Math.max(1, ...Object.values(weight));
    return { sents, toks, weight, mx, tf };
  }

  function summarize(text, { count, ratio, mode }) {
    const a = analyse(text);
    const n = a.sents.length;
    if (n === 0) return null;
    const scores = a.sents.map((s, i) => {
      const ts = a.toks[i].map(stem);
      if (ts.length < 3) return 0;
      let sc = ts.reduce((t, w) => t + a.weight[w] / a.mx, 0) / Math.pow(ts.length, 0.7);
      if (i === 0) sc *= 1.35; else if (i === 1) sc *= 1.1; else if (i === n - 1) sc *= 1.08;
      if (/\b(in conclusion|overall|therefore|in summary|importantly|key|main|significant)\b/i.test(s)) sc *= 1.15;
      if (/\d/.test(s)) sc *= 1.05;
      if (s.length > 400) sc *= 0.8;
      return sc;
    });
    const target = mode === 'count' ? Math.min(count, n) : Math.max(1, Math.round((n * ratio) / 100));
    const order = scores.map((s, i) => [s, i]).sort((x, y) => y[0] - x[0]);
    const chosen = [];
    for (const [sc, i] of order) {
      if (chosen.length >= target) break;
      const A = new Set(a.toks[i].map(stem));
      const dup = chosen.some((j) => { const B = new Set(a.toks[j].map(stem)); const inter = [...A].filter((w) => B.has(w)).length; return inter / Math.max(1, Math.min(A.size, B.size)) > 0.7; });
      if (!dup) chosen.push(i);
    }
    chosen.sort((x, y) => x - y);
    const keywords = Object.entries(a.weight).sort((x, y) => y[1] - x[1]).slice(0, 10).map(([k]) => {
      // show a readable surface form
      const forms = {}; a.toks.flat().forEach((w) => { if (stem(w) === k) forms[w] = (forms[w] || 0) + 1; });
      return Object.entries(forms).sort((x, y) => y[1] - x[1])[0][0];
    });
    return { sentences: chosen.map((i) => a.sents[i]), keywords, total: n };
  }

  G.register({
    id: 'summarizer', title: 'Text Summarizer', short: 'Summarizer', cat: 'Writing', icon: '📝',
    desc: 'Condense articles, notes and papers into the sentences that matter — with key terms.',
    c: ['#8b5cf6', '#c084fc', '#2e1065'],
    render(root) {
      root.innerHTML = `<div class="grid2">
        <div class="panel"><h3>Your text</h3>
          <textarea id="in" placeholder="Paste an article, essay or notes here (at least a few sentences)…" style="min-height:300px"></textarea>
          <div class="row" style="margin:10px 0"><label class="btn sm" style="position:relative">Upload .txt / .docx / .pdf<input type="file" id="up" accept=".txt,.md,.docx,.pdf" hidden></label><button class="btn sm" id="sample">Try a sample</button><span class="muted" id="wc"></span></div>
          <div class="grid2">
            <label class="f">Length by<select id="mode"><option value="ratio">Percentage of original</option><option value="count">Number of sentences</option></select></label>
            <label class="f"><span id="lenl">Length: 30%</span><input type="range" id="len" min="10" max="70" value="30"></label>
          </div>
          <div class="row" style="margin-top:10px"><label class="f" style="flex:1">Format<select id="fmt"><option value="para">Paragraph</option><option value="bul">Bullet points</option></select></label><button class="btn primary" id="go" style="align-self:flex-end">Summarize</button></div>
        </div>
        <div class="panel"><div class="row" style="justify-content:space-between"><h3>Summary</h3><div class="row"><button class="btn sm" id="cp">Copy</button><button class="btn sm" id="dl">Download</button></div></div>
          <div id="stats" class="stats"></div>
          <div class="out" id="out" style="min-height:200px">Your summary will appear here.</div>
          <div style="margin-top:12px"><b>Key terms</b><div id="kw"></div></div>
        </div></div>`;
      const inp = $('#in', root), mode = $('#mode', root), len = $('#len', root);
      const wc = () => ($('#wc', root).textContent = `${G.words(inp.value).length} words`);
      inp.oninput = wc;
      const setLen = () => { if (mode.value === 'ratio') { len.min = 10; len.max = 70; if (+len.value > 70) len.value = 30; $('#lenl', root).textContent = `Length: ${len.value}%`; } else { len.min = 1; len.max = 15; if (+len.value > 15 || +len.value < 1) len.value = 5; $('#lenl', root).textContent = `Length: ${len.value} sentences`; } };
      mode.onchange = () => { len.value = mode.value === 'ratio' ? 30 : 5; setLen(); }; len.oninput = setLen;
      $('#up', root).onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { inp.value = (await G.readText(f)).trim(); wc(); G.toast('File loaded'); } catch (er) { G.toast(er.message); } };
      $('#sample', root).onclick = () => { inp.value = `Photosynthesis is the process by which green plants, algae and some bacteria convert light energy into chemical energy. During photosynthesis, plants absorb sunlight using a pigment called chlorophyll, which is found in the chloroplasts of their cells. The plant takes in carbon dioxide from the air through tiny pores called stomata and absorbs water from the soil through its roots. Using the energy from sunlight, the plant converts carbon dioxide and water into glucose and oxygen. The glucose is used as food for growth and energy, while the oxygen is released into the atmosphere. Photosynthesis is essential for life on Earth because it produces the oxygen that most organisms need to breathe. It also forms the base of nearly every food chain, since animals depend on plants directly or indirectly for energy. The process takes place in two main stages: the light-dependent reactions and the Calvin cycle. In the light-dependent reactions, solar energy splits water molecules and produces ATP and NADPH. In the Calvin cycle, those energy carriers help convert carbon dioxide into sugar. Scientists estimate that photosynthesis captures roughly 100 terawatts of energy every year, far more than humanity consumes. Factors such as light intensity, temperature and carbon dioxide concentration affect how quickly photosynthesis occurs.`; wc(); };
      let last = '';
      $('#go', root).onclick = () => {
        const text = inp.value.trim();
        if (G.words(text).length < 40 || G.sentences(text).length < 3) { $('#out', root).textContent = 'Please provide a longer text (at least ~3 sentences / 40 words) so there is something to summarize.'; return; }
        const r = summarize(text, { count: +len.value, ratio: +len.value, mode: mode.value });
        const bullets = $('#fmt', root).value === 'bul';
        last = bullets ? r.sentences.map((s) => '• ' + s).join('\n') : r.sentences.join(' ');
        $('#out', root).textContent = last;
        const ow = G.words(text).length, sw = G.words(last).length;
        $('#stats', root).innerHTML = `<div class="stat"><b>${ow}</b><span>original words</span></div><div class="stat"><b>${sw}</b><span>summary words</span></div><div class="stat"><b>${Math.round((1 - sw / ow) * 100)}%</b><span>shorter</span></div><div class="stat"><b>${r.sentences.length}/${r.total}</b><span>sentences kept</span></div>`;
        $('#kw', root).innerHTML = r.keywords.map((k) => `<span class="chip">${esc(k)}</span>`).join('');
      };
      $('#cp', root).onclick = () => last && G.copy(last);
      $('#dl', root).onclick = () => last && G.download(new Blob([last], { type: 'text/plain' }), 'summary.txt');
    },
  });
})();
