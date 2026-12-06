/* Tool 7: Grammar & Clarity Checker — LanguageTool (optional, online) + built-in offline rules */
(function () {
  const G = window.GEEK;
  const { $, $$, esc } = G;

  const MISSPELL = { teh: 'the', recieve: 'receive', definately: 'definitely', definatly: 'definitely', seperate: 'separate', occured: 'occurred', untill: 'until', wich: 'which', becuase: 'because', beacuse: 'because', alot: 'a lot', adress: 'address', enviroment: 'environment', goverment: 'government', accomodate: 'accommodate', acheive: 'achieve', beleive: 'believe', calender: 'calendar', collegue: 'colleague', comming: 'coming', concious: 'conscious', existance: 'existence', foriegn: 'foreign', freind: 'friend', gaurd: 'guard', happend: 'happened', immediatly: 'immediately', independant: 'independent', knowlege: 'knowledge', neccessary: 'necessary', necesary: 'necessary', noticable: 'noticeable', occassion: 'occasion', persistant: 'persistent', posession: 'possession', prefered: 'preferred', publically: 'publicly', realy: 'really', refered: 'referred', relevent: 'relevant', succesful: 'successful', successfull: 'successful', tommorow: 'tomorrow', tomorow: 'tomorrow', truely: 'truly', wierd: 'weird', writting: 'writing', thier: 'their', recomend: 'recommend', reccomend: 'recommend', embarass: 'embarrass', arguement: 'argument', judgement: 'judgment', mispell: 'misspell', oppurtunity: 'opportunity', grammer: 'grammar', sentance: 'sentence', excercise: 'exercise', maintainance: 'maintenance', apparantly: 'apparently', begining: 'beginning', buisness: 'business', catagory: 'category', commited: 'committed', completly: 'completely', dissapear: 'disappear', dosent: "doesn't", doesnt: "doesn't", dont: "don't", cant: "can't", wont: "won't", isnt: "isn't", wasnt: "wasn't", didnt: "didn't", couldnt: "couldn't", wouldnt: "wouldn't", shouldnt: "shouldn't", im: "I'm", ive: "I've", thats: "that's", wheather: 'weather', tounge: 'tongue', suprise: 'surprise', speach: 'speech', responsability: 'responsibility', pursue: 'pursue' };
  delete MISSPELL.pursue;
  const WORDY = [['in order to', 'to'], ['due to the fact that', 'because'], ['at this point in time', 'now'], ['at the present time', 'now'], ['in the event that', 'if'], ['a large number of', 'many'], ['a number of', 'several'], ['the majority of', 'most'], ['for the purpose of', 'for'], ['with regard to', 'about'], ['with regards to', 'about'], ['in spite of the fact that', 'although'], ['despite the fact that', 'although'], ['has the ability to', 'can'], ['have the ability to', 'can'], ['is able to', 'can'], ['are able to', 'can'], ['it is important to note that', ''], ['it should be noted that', ''], ['in the near future', 'soon'], ['on a daily basis', 'daily'], ['each and every', 'every'], ['first and foremost', 'first'], ['in addition to', 'besides'], ['whether or not', 'whether'], ['is going to', 'will'], ['prior to', 'before'], ['subsequent to', 'after'], ['in close proximity to', 'near'], ['for the reason that', 'because'], ['in the process of', ''], ['utilize', 'use'], ['utilise', 'use'], ['commence', 'begin'], ['terminate', 'end'], ['endeavor', 'try'], ['facilitate', 'help'], ['numerous', 'many'], ['at all times', 'always'], ['take into consideration', 'consider'], ['make a decision', 'decide'], ['give consideration to', 'consider'], ['come to a conclusion', 'conclude'], ['in the absence of', 'without'], ['a majority of', 'most'], ['the fact that', 'that']];
  const FILLER = ['very', 'really', 'quite', 'just', 'actually', 'basically', 'literally', 'totally', 'extremely', 'definitely', 'simply', 'somewhat', 'rather', 'practically', 'virtually'];
  const AN_EXC = /^(user|use|used|useful|usual|usually|unit|united|universe|university|unique|uniform|union|one|once|euro|european|ubiquitous|utility|utensil|unicorn|usa|uk|u\.s)/i;
  const A_EXC = /^(hour|honest|honor|honour|heir|mba|fbi|mri|html|sql|x-ray|nba|faq|hr|fda|lcd)/i;

  /* ---------- local engine ---------- */
  function localCheck(text) {
    const out = []; let m;
    const add = (o, l, type, msg, rep, hl = true) => out.push({ offset: o, length: l, type, message: msg, replacements: rep, highlight: hl });

    const re = (rx, fn) => { rx.lastIndex = 0; while ((m = rx.exec(text))) fn(m); };
    re(/\b(\w+)(\s+)\1\b/gi, (m) => { if (!/^(had|that|very|so|no|bye|is|knock)$/i.test(m[1]) || /^(is)$/i.test(m[1])) add(m.index, m[0].length, 'g', `Repeated word “${m[1]}”.`, [m[1]]); });
    re(/\b(a)\s+([aeiou]\w*)/gi, (m) => { if (!AN_EXC.test(m[2])) add(m.index, m[1].length, 'g', `Use “an” before a vowel sound (“${m[2]}”).`, [m[1] === 'A' ? 'An' : 'an']); });
    re(/\b(an)\s+([bcdfghjklmnpqrstvwxyz]\w*)/gi, (m) => { if (!A_EXC.test(m[2])) add(m.index, m[1].length, 'g', `Use “a” before a consonant sound (“${m[2]}”).`, [m[1] === 'An' ? 'A' : 'a']); });
    re(/ {2,}/g, (m) => add(m.index, m[0].length, 'g', 'Extra spaces.', [' ']));
    re(/[ \t]+([,.;:!?])/g, (m) => add(m.index, m[0].length, 'g', 'No space needed before punctuation.', [m[1]]));
    re(/([a-z]{2,})([,;:])(?=[A-Za-z])/g, (m) => add(m.index, m[0].length, 'g', 'Add a space after punctuation.', [m[1] + m[2] + ' ']));
    re(/\b([a-z]{3,})\.([A-Z][a-z]+)/g, (m) => { if (!/^(www|com|org|net|edu|gov|io)$/i.test(m[1])) add(m.index, m[0].length, 'g', 'Add a space after the period.', [m[1] + '. ' + m[2]]); });
    re(/(^|[.!?]["”')]?\s+)([a-z])/g, (m) => add(m.index + m[1].length, 1, 'g', 'Sentences should start with a capital letter.', [m[2].toUpperCase()]));
    re(/\bi\b(?![.\-])/g, (m) => { if (text[m.index - 1] !== "'" ) add(m.index, 1, 'g', 'The pronoun “I” should be capitalized.', ['I']); });
    re(/\b([A-Za-z]+)\b/g, (m) => { const w = m[1].toLowerCase(); if (MISSPELL[w] && (m[1] === w || m[1] === m[1][0].toUpperCase() + w.slice(1))) { if (w === 'im' && m[1] !== 'im') return; let r = MISSPELL[w]; if (m[1][0] !== w[0]) r = r[0].toUpperCase() + r.slice(1); add(m.index, m[0].length, 'g', `Possible spelling mistake: “${m[1]}”.`, [r]); } });

    const pairs = [
      [/\b(he|she|it)\s+(don't|do not)\b/gi, (m) => [m[1] + (m[2].includes("'") ? " doesn't" : ' does not'), 'Use “doesn’t / does not” with he, she, it.']],
      [/\b(I|you|we|they)\s+(doesn't|does not)\b/gi, (m) => [m[1] + (m[2].includes("'") ? " don't" : ' do not'), 'Use “don’t / do not” with I, you, we, they.']],
      [/\b(he|she|it)\s+have\b/gi, (m) => [m[1] + ' has', 'Use “has” with he, she, it.']],
      [/\b(they|we|you)\s+was\b/gi, (m) => [m[1] + ' were', 'Use “were” with they, we, you.']],
      [/\b(I)\s+(is|are)\b/g, (m) => ['I am', 'Use “I am”.']],
      [/\b(could|would|should|must|might)\s+of\b/gi, (m) => [m[1] + ' have', 'Use “have”, not “of”.']],
      [/\b(more|less|better|worse|greater|rather|bigger|smaller|larger|faster|slower|higher|lower|older|younger|taller|shorter)\s+then\b/gi, (m) => [m[1] + ' than', 'Use “than” for comparisons.']],
      [/\bto\s+(much|many)\b/gi, (m) => ['too ' + m[1], 'Use “too” (meaning excessively).']],
      [/\byour\s+(welcome|right|wrong|going|not|being|doing)\b/gi, (m) => ['you’re ' + m[1], 'Did you mean “you’re” (you are)?']],
      [/\bits\s+(a|an|the|not|been|going|time|very|really|also)\b/gi, (m) => ['it’s ' + m[1], 'Did you mean “it’s” (it is)?']],
      [/\btheir\s+(is|are|was|were)\b/gi, (m) => ['there ' + m[1], 'Use “there” (location / existence).']],
      [/\birregardless\b/gi, () => ['regardless', '“Irregardless” is nonstandard; use “regardless”.']],
      [/\b(a lot of|lots of)\s+(informations|advices|furnitures|equipments)\b/gi, (m) => [m[1] + ' ' + m[2].slice(0, -1), 'This noun is uncountable and has no plural form.']],
      [/\b(informations|advices|furnitures|equipments|knowledges)\b/gi, (m) => [m[1].slice(0, -1), 'This noun is uncountable and has no plural form.']],
      [/\bless\s+(people|students|items|cars|books|words)\b/gi, (m) => ['fewer ' + m[1], 'Use “fewer” with countable nouns.']],
    ];
    pairs.forEach(([rx, fn]) => re(rx, (m) => { const [r, msg] = fn(m); add(m.index, m[0].length, 'g', msg, [r.replace(/^([a-z])/, (c) => (m[0][0] === m[0][0].toUpperCase() ? c.toUpperCase() : c))]); }));

    /* clarity / style */
    WORDY.forEach(([w, r]) => re(new RegExp('\\b' + w.replace(/ /g, '\\s+') + '\\b', 'gi'), (m) => add(m.index, m[0].length, 'c', r ? `Wordy: “${m[0]}” can be simplified.` : `“${m[0]}” adds little — consider deleting it.`, r ? [m[0][0] === m[0][0].toUpperCase() ? r[0].toUpperCase() + r.slice(1) : r] : [''])));
    re(new RegExp('\\b(' + FILLER.join('|') + ')\\s', 'gi'), (m) => add(m.index, m[0].length, 's', `“${m[1]}” is a filler word — consider removing it or using a stronger word.`, ['']));
    re(/\b(am|is|are|was|were|be|been|being)\s+((?:\w+ly\s+)?(?:\w{3,}ed|written|made|done|given|taken|seen|known|shown|found|built|chosen|driven|eaten|broken|held|kept|sent|told|thought|brought|bought|begun|spoken|taught|caught|led|paid|read|sold|worn|won))\b(\s+by\b)?/gi, (m) => { if (!/^(need|indeed|speed|feed|seed|bleed|breed|embed|proceed|exceed|succeed|red|bed|hundred|sacred|naked|wicked|crooked|rugged|tired|excited|interested|worried|confused|surprised|bored|pleased|scared|concerned|supposed|used|based|located|called|named)$/i.test(m[2].split(/\s+/).pop())) add(m.index, m[0].length, 's', 'Possible passive voice — an active sentence is often clearer.', [], true); });
    re(/\b(\w+ly)\b/gi, () => {}); // placeholder for future adverb rule

    /* long sentences + paragraph level */
    const rs = /[^.!?\n]+[.!?]*/g;
    re(rs, (m) => { const wc = (m[0].match(/\b[\w'’-]+\b/g) || []).length; if (wc > 30) add(m.index + (m[0].length - m[0].trimStart().length), m[0].trim().length, 'c', `Long sentence (${wc} words). Consider splitting it.`, [], false); });

    /* resolve overlaps */
    const hl = out.filter((o) => o.highlight).sort((a, b) => a.offset - b.offset || (a.type === 'g' ? -1 : 1) || b.length - a.length);
    const keep = []; let end = -1;
    for (const o of hl) { if (o.offset >= end) { keep.push(o); end = o.offset + o.length; } }
    // drop no-op replacements
    return keep.concat(out.filter((o) => !o.highlight)).filter((o) => !(o.replacements.length === 1 && o.replacements[0] === text.substr(o.offset, o.length)));
  }

  async function ltCheck(text) {
    const body = new URLSearchParams({ text, language: 'auto', preferredVariants: 'en-US', enabledOnly: 'false', level: 'picky' });
    const r = await fetch('https://api.languagetool.org/v2/check', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body, signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error('LanguageTool returned ' + r.status);
    const j = await r.json();
    return { lang: j.language?.name, items: j.matches.map((x) => ({ offset: x.offset, length: x.length, type: /STYLE|REDUNDANCY|PLAIN_ENGLISH|WORDINESS/i.test(x.rule.category.id + x.rule.issueType) ? 's' : 'g', message: x.message, replacements: x.replacements.slice(0, 4).map((y) => y.value), highlight: true })) };
  }

  function stats(text) {
    const sents = G.sentences(text); const words = text.match(/\b[\w'’-]+\b/g) || [];
    const syl = words.reduce((s, w) => s + G.syllables(w), 0);
    const W = words.length, S = Math.max(1, sents.length);
    const ease = 206.835 - 1.015 * (W / S) - 84.6 * (syl / Math.max(1, W));
    const grade = 0.39 * (W / S) + 11.8 * (syl / Math.max(1, W)) - 15.59;
    const lbl = ease >= 90 ? 'Very easy' : ease >= 80 ? 'Easy' : ease >= 70 ? 'Fairly easy' : ease >= 60 ? 'Plain English' : ease >= 50 ? 'Fairly difficult' : ease >= 30 ? 'Difficult' : 'Very difficult';
    return { W, S, avg: W / S, ease: Math.max(0, Math.min(100, ease)), grade: Math.max(0, grade), lbl, mins: Math.max(1, Math.round(W / 220)) };
  }

  G.register({
    id: 'grammar', title: 'Grammar & Clarity Checker', short: 'Grammar Check', cat: 'Writing', icon: '✍️',
    desc: 'Catch grammar, spelling and punctuation errors, plus wordy, passive or hard-to-read writing.',
    c: ['#06b6d4', '#22d3ee', '#083344'],
    render(root) {
      root.innerHTML = `<div class="grid2">
        <div class="panel"><h3>Your text</h3>
          <textarea id="in" placeholder="Type or paste your writing here…" style="min-height:320px"></textarea>
          <label class="chk" style="margin:10px 0"><input type="checkbox" id="online" checked> Deep grammar check using the free LanguageTool service <span class="muted">(text is sent to languagetool.org)</span></label>
          <div class="row"><button class="btn primary" id="go">Check text</button><button class="btn" id="fixall" disabled>Apply all fixes</button><button class="btn" id="sample">Sample</button><span class="muted" id="msg"></span></div>
        </div>
        <div class="panel"><h3>Report</h3><div id="stats" class="stats"></div><div id="issues" class="muted">Results will appear here.</div></div></div>
      <div class="panel hidden" id="mk"><h3>Marked text</h3><div class="out" id="marked"></div><p class="muted" style="font-size:12px"><mark class="g">Grammar/spelling</mark> <mark class="c">Wordiness</mark> <mark class="s">Style</mark> — click a highlight to jump to its suggestion.</p></div>`;
      const inp = $('#in', root); let items = [];
      $('#sample', root).onclick = () => { inp.value = `i think that their is a lot of reasons why students dont do well on tests. In order to improve, a student should utilize a variety of study methods, and it is important to note that the the best results are achieved by those who practice on a daily basis. Each and every student have different needs, and a teacher should take into consideration these differences. The assignment was completed by the students very quickly , but they was not happy with there grades.`; };

      const paint = () => {
        const text = inp.value; const hl = items.filter((x) => x.highlight).sort((a, b) => a.offset - b.offset);
        let h = '', pos = 0;
        hl.forEach((x) => { h += esc(text.slice(pos, x.offset)) + `<mark class="${x.type}" data-id="${x._id}">${esc(text.substr(x.offset, x.length)) || '␣'}</mark>`; pos = x.offset + x.length; });
        h += esc(text.slice(pos));
        $('#marked', root).innerHTML = h; $('#mk', root).classList.remove('hidden');
        $$('#marked mark', root).forEach((mk) => (mk.onclick = () => { const el = $('#is' + mk.dataset.id, root); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1200); }));
        const tl = { g: ['Grammar & spelling', 'g'], c: ['Wordiness', 'c'], s: ['Style', 's'] };
        $('#issues', root).innerHTML = items.length ? items.map((x) => `<div class="issue" id="is${x._id}"><span class="badge ${x.type}">${tl[x.type][0]}</span>
          <div style="margin:4px 0">${esc(x.message)}</div>
          ${x.highlight ? `<div class="muted" style="font-size:13px">“${esc(text.substr(x.offset, x.length))}”</div>` : ''}
          ${x.replacements.map((r, k) => `<button class="sug" data-id="${x._id}" data-k="${k}">${r === '' ? 'Delete' : '→ ' + esc(r)}</button>`).join('')}
          <button class="sug" style="background:var(--line);color:var(--ink)" data-ig="${x._id}">Ignore</button></div>`).join('') : '<b>✅ Looks great — no issues found!</b>';
        $$('[data-k]', root).forEach((b) => (b.onclick = () => apply(+b.dataset.id, +b.dataset.k)));
        $$('[data-ig]', root).forEach((b) => (b.onclick = () => { items = items.filter((x) => x._id !== +b.dataset.ig); paint(); }));
        $('#fixall', root).disabled = !items.some((x) => x.highlight && x.replacements.length);
      };
      const apply = (id, k) => {
        const x = items.find((i) => i._id === id); if (!x) return;
        const t = inp.value; let rep = x.replacements[k];
        let off = x.offset, len = x.length;
        if (rep === '' && t[off + len] === ' ' ) len++; // remove the extra space too
        if (rep === '' && /[A-Z]/.test(t[off]) ) { /* removing a capitalised start: capitalise next char */ const nx = t.slice(off + len); inp.value = t.slice(0, off) + nx.replace(/^([a-z])/, (c) => c.toUpperCase()); }
        else inp.value = t.slice(0, off) + rep + t.slice(off + len);
        const delta = (inp.value.length - t.length);
        items = items.filter((i) => i !== x); items.forEach((i) => { if (i.offset >= x.offset + x.length) i.offset += delta; else if (i.offset > x.offset) i._dead = true; });
        items = items.filter((i) => !i._dead); paint(); showStats();
      };
      const showStats = () => {
        const s = stats(inp.value);
        $('#stats', root).innerHTML = `<div class="stat"><b>${s.W}</b><span>words</span></div><div class="stat"><b>${s.S}</b><span>sentences</span></div><div class="stat"><b>${s.avg.toFixed(1)}</b><span>words / sentence</span></div><div class="stat"><b>${s.ease.toFixed(0)}</b><span>readability · ${s.lbl}</span></div><div class="stat"><b>${s.grade.toFixed(1)}</b><span>grade level</span></div><div class="stat"><b>${s.mins} min</b><span>reading time</span></div>`;
      };
      $('#go', root).onclick = async () => {
        const text = inp.value; const msg = $('#msg', root);
        if (!text.trim()) { msg.textContent = 'Enter some text first.'; return; }
        msg.textContent = 'Checking…'; $('#go', root).disabled = true;
        let local = localCheck(text), res = local, note = 'Checked with built-in rules (offline).';
        if ($('#online', root).checked) {
          try {
            const lt = await ltCheck(text.slice(0, 20000));
            // Combine: LanguageTool for grammar/spelling, local rules for clarity/style, drop overlapping
            const clar = local.filter((x) => x.type !== 'g');
            const merged = [...lt.items]; clar.forEach((c) => { if (!c.highlight || !merged.some((m) => m.highlight && c.offset < m.offset + m.length && m.offset < c.offset + c.length)) merged.push(c); });
            res = merged; note = `Checked with LanguageTool${lt.lang ? ' (' + lt.lang + ')' : ''} + clarity rules.`;
          } catch (e) { note = 'LanguageTool unavailable — used built-in rules instead.'; }
        }
        items = res.map((x, i) => Object.assign(x, { _id: i })).sort((a, b) => (a.highlight === b.highlight ? a.offset - b.offset : a.highlight ? -1 : 1));
        msg.textContent = `${note} ${items.length} suggestion(s).`;
        showStats(); paint(); $('#go', root).disabled = false;
      };
      $('#fixall', root).onclick = () => {
        const fixes = items.filter((x) => x.highlight && x.replacements.length && (x.type === 'g' || (x.type === 'c' && x.replacements[0] !== ''))).sort((a, b) => b.offset - a.offset);
        let t = inp.value; fixes.forEach((x) => { const rep = x.replacements[0]; t = t.slice(0, x.offset) + rep + t.slice(x.offset + x.length); });
        inp.value = t; items = []; paint(); showStats(); $('#msg', root).textContent = `Applied ${fixes.length} fix(es). Click “Check text” again to re-scan.`; G.toast(`Applied ${fixes.length} fix(es)`);
      };
    },
  });
})();
