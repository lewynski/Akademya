/* Tool 6: Citation Generator — APA 7, MLA 9, Chicago 17 (bibliography), Harvard, IEEE */
(function () {
  const G = window.GEEK;
  const { $, $$, esc } = G;

  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const MLA_M = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
  const IEEE_M = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'Jun.', 'Jul.', 'Aug.', 'Sep.', 'Oct.', 'Nov.', 'Dec.'];

  const dot = (s) => (!s ? '' : /[.?!]["”')]*$/.test(s.replace(/<\/?i>/g, '')) ? s : s + '.');
  const I = (s) => (s ? `<i>${esc(s)}</i>` : '');
  const E = (s) => esc(s || '');
  const initials = (first, sep = ' ') => (first || '').trim().split(/[\s]+/).filter(Boolean).map((p) => p.split('-').map((q) => q[0].toUpperCase() + '.').join('-')).join(sep);
  const isOrg = (a) => a.last && !a.first;
  const sentenceCase = (s) => s; // we keep the user's capitalisation (never guess)
  const titleCaseSafe = (s) => s;
  const join = (arr, sep = ' ') => arr.filter(Boolean).join(sep);
  const pages = (p, dash = '–') => (p || '').replace(/\s*[-–—]\s*/, dash);
  const clean = (authors) => authors.filter((a) => (a.first || '').trim() || (a.last || '').trim()).map((a) => ({ first: (a.first || '').trim(), last: (a.last || '').trim() }));

  /* author formatters */
  const A = {
    apa(as) {
      const f = as.map((a) => (isOrg(a) ? a.last : `${a.last}, ${initials(a.first)}`));
      if (f.length === 1) return f[0];
      if (f.length === 2) return `${f[0]}, & ${f[1]}`;
      if (f.length <= 20) return f.slice(0, -1).join(', ') + ', & ' + f[f.length - 1];
      return f.slice(0, 19).join(', ') + ', . . . ' + f[f.length - 1];
    },
    mla(as) {
      const n = (a, rev) => (isOrg(a) ? a.last : rev ? `${a.last}, ${a.first}` : `${a.first} ${a.last}`);
      if (as.length === 1) return n(as[0], 1);
      if (as.length === 2) return `${n(as[0], 1)}, and ${n(as[1])}`;
      return `${n(as[0], 1)}, et al`;
    },
    chicago(as) {
      const n = (a, rev) => (isOrg(a) ? a.last : rev ? `${a.last}, ${a.first}` : `${a.first} ${a.last}`);
      if (as.length === 1) return n(as[0], 1);
      let list = as.length > 10 ? as.slice(0, 7) : as;
      const parts = list.map((a, i) => n(a, i === 0));
      if (as.length > 10) return parts.join(', ') + ', et al';
      if (parts.length === 2) return `${parts[0]}, and ${parts[1]}`;
      return parts.slice(0, -1).join(', ') + ', and ' + parts[parts.length - 1];
    },
    harvard(as) {
      const f = as.map((a) => (isOrg(a) ? a.last : `${a.last}, ${initials(a.first, '').replace(/\.-/g, '.-')}`));
      if (f.length === 1) return f[0];
      if (f.length > 3) return f[0] + ' et al';
      return f.slice(0, -1).join(', ') + ' and ' + f[f.length - 1];
    },
    ieee(as) {
      const f = as.map((a) => (isOrg(a) ? a.last : `${initials(a.first)} ${a.last}`));
      if (f.length > 6) return f[0] + ' et al';
      if (f.length === 1) return f[0];
      if (f.length === 2) return `${f[0]} and ${f[1]}`;
      return f.slice(0, -1).join(', ') + ', and ' + f[f.length - 1];
    },
  };

  function fmt(style, type, d) {
    const as = clean(d.authors); const has = as.length > 0;
    const yr = d.year || '';
    const mi = d.month ? +d.month - 1 : -1; const day = d.day || '';
    const acc = d.accessed ? new Date(d.accessed + 'T00:00:00') : null;
    const link = d.doi ? (/^https?:/.test(d.doi) ? d.doi : 'https://doi.org/' + d.doi.replace(/^doi:\s*/i, '')) : d.url || '';
    const T = d.title || '';
    const ed = (d.edition || '').replace(/\s*(ed\.?|edition)$/i, '');
    const ord = (n) => { const x = parseInt(n); if (isNaN(x)) return n; const s = ['th', 'st', 'nd', 'rd'], v = x % 100; return x + (s[(v - 20) % 10] || s[v] || s[0]); };

    if (style === 'apa') {
      const au = has ? dot(E(A.apa(as))) : '';
      let date = yr ? (type === 'web' && mi >= 0 ? `${yr}, ${MONTHS[mi]}${day ? ' ' + day : ''}` : yr) : 'n.d.';
      if (type === 'web') return join([has ? au : `${dot(I(T))}`, `(${E(date)}).`, has ? dot(I(T)) : '', dot(E(d.site)) , d.url ? E(d.url) : '']);
      if (type === 'book') return join([has ? au : '', `(${E(date)}).`, I(T) + (ed ? ` (${E(ed)} ed.).` : '.'), dot(E(d.publisher))]).replace(/\s+\./g, '.') + (link ? ' ' + E(link) : '');
      return join([has ? au : '', `(${E(date)}).`, dot(E(T)), `${I(d.journal)}${d.volume ? ', <i>' + E(d.volume) + '</i>' : ''}${d.issue ? '(' + E(d.issue) + ')' : ''}${d.pages ? ', ' + E(pages(d.pages)) : ''}.`, link ? E(link) : '']);
    }
    if (style === 'mla') {
      const au = has ? dot(E(A.mla(as))) : '';
      const dt = join([day, mi >= 0 ? MLA_M[mi] : '', yr]);
      const accStr = acc ? `Accessed ${acc.getDate()} ${MLA_M[acc.getMonth()]} ${acc.getFullYear()}.` : '';
      if (type === 'web') return join([au, `“${dot(E(T))}”`, join([I(d.site), d.publisher && d.publisher !== d.site ? E(d.publisher) : '', dt ? E(dt) : '', d.url ? E(d.url.replace(/^https?:\/\//, '')) : ''], ', ') + '.', accStr]).replace(/\.\./g, '.');
      if (type === 'book') return join([au, dot(I(T)), dot(join([ed ? E(ed) + ' ed.' : '', E(d.publisher), E(yr)], ', ').replace(/\.,/g, '.,'))]);
      return join([au, `“${dot(E(T))}”`, dot(join([I(d.journal), d.volume ? 'vol. ' + E(d.volume) : '', d.issue ? 'no. ' + E(d.issue) : '', E(yr), d.pages ? (/[-–]/.test(d.pages) ? 'pp. ' : 'p. ') + E(pages(d.pages)) : '', E(link.replace(/^https?:\/\//, ''))], ', '))]);
    }
    if (style === 'chicago') {
      const au = has ? dot(E(A.chicago(as))) : '';
      const dt = mi >= 0 ? `${MONTHS[mi]}${day ? ' ' + day : ''}, ${yr}` : yr;
      if (type === 'web') return join([au, `“${dot(E(T))}”`, dot(E(d.site)), dt ? dot(E(dt)) : '', d.url ? E(d.url) + '.' : '']);
      if (type === 'book') return join([au, dot(I(T)), ed ? E(ed) + ' ed.' : '', `${d.city ? E(d.city) + ': ' : ''}${E(d.publisher)}${yr ? ', ' + E(yr) : ''}.`]);
      return join([au, `“${dot(E(T))}”`, `${I(d.journal)}${d.volume ? ' ' + E(d.volume) : ''}${d.issue ? ', no. ' + E(d.issue) : ''}${yr ? ' (' + E(yr) + ')' : ''}${d.pages ? ': ' + E(pages(d.pages)) : ''}.`, link ? E(link) + '.' : '']);
    }
    if (style === 'harvard') {
      const au = has ? E(A.harvard(as)) : '';
      const y = `(${E(yr || 'no date')})`;
      const accStr = acc ? `(Accessed: ${acc.getDate()} ${MONTHS[acc.getMonth()]} ${acc.getFullYear()})` : '';
      if (type === 'web') return join([au || I(T), y, au ? dot(I(T)) : '', d.site ? dot(E(d.site)) : '', d.url ? `Available at: ${E(d.url)}` : '', accStr + (accStr ? '.' : '')]);
      if (type === 'book') return join([au, y, dot(I(T)), ed ? ord(E(ed)) + ' edn.' : '', `${d.city ? E(d.city) + ': ' : ''}${dot(E(d.publisher))}`]);
      return join([au, y, `‘${E(T)}’,`, `${I(d.journal)}${d.volume ? ', ' + E(d.volume) : ''}${d.issue ? '(' + E(d.issue) + ')' : ''}${d.pages ? ', ' + (/[-–]/.test(d.pages) ? 'pp. ' : 'p. ') + E(pages(d.pages)) : ''}.`, link ? (d.doi ? 'doi: ' + E(d.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, '')) + '.' : 'Available at: ' + E(link) + '.') : '']);
    }
    // ieee
    const au = has ? E(A.ieee(as)) : '';
    const mon = mi >= 0 ? IEEE_M[mi] + ' ' : '';
    if (type === 'web') return join([au ? au + ',' : '', `“${E(T)},”`, d.site ? dot(E(d.site)) : '', d.url ? E(d.url) : '', acc ? `(accessed ${IEEE_M[acc.getMonth()]} ${acc.getDate()}, ${acc.getFullYear()}).` : '']);
    if (type === 'book') return join([au ? au + ',' : '', I(T) + (ed ? `, ${E(ord(ed))} ed.` : '.'), `${d.city ? E(d.city) + ': ' : ''}${E(d.publisher)}${yr ? ', ' + E(yr) : ''}.`]).replace(/<\/i>,/, '</i>,');
    return join([au ? au + ',' : '', `“${E(T)},”`, join([I(d.journal), d.volume ? 'vol. ' + E(d.volume) : '', d.issue ? 'no. ' + E(d.issue) : '', d.pages ? (/[-–]/.test(d.pages) ? 'pp. ' : 'p. ') + E(pages(d.pages)) : '', mon + E(yr), d.doi ? 'doi: ' + E(d.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, '')) : ''].filter((x) => x.trim()), ', ') + '.']);
  }

  function inText(style, d, n) {
    const as = clean(d.authors); const y = d.year || 'n.d.';
    const nm = (a) => a.last;
    let who = '';
    if (as.length === 1) who = nm(as[0]); else if (as.length === 2) who = style === 'apa' ? `${nm(as[0])} & ${nm(as[1])}` : `${nm(as[0])} and ${nm(as[1])}`; else if (as.length > 2) who = nm(as[0]) + ' et al.';
    else who = d.title ? `“${d.title.split(' ').slice(0, 4).join(' ')}…”` : d.site || '';
    if (style === 'apa') return `(${who}, ${y})`;
    if (style === 'mla') return `(${who}${d.pages && d.type === 'journal' ? ' ' + d.pages.split(/[-–]/)[0] : ''})`;
    if (style === 'harvard') return `(${who.replace(/ & /, ' and ')} ${y})`;
    if (style === 'ieee') return `[${n}]`;
    return `(${who} ${y})`; // chicago author-date form
  }

  const STYLES = { apa: 'APA 7th', mla: 'MLA 9th', chicago: 'Chicago 17th (Bibliography)', harvard: 'Harvard', ieee: 'IEEE' };

  G.register({
    id: 'citation', title: 'Citation Generator', short: 'Citations', cat: 'Writing', icon: '📚',
    desc: 'Create correctly formatted citations in APA, MLA, Chicago, Harvard and IEEE — autofill from DOI or ISBN.',
    c: ['#ec4899', '#fb7185', '#500724'],
    render(root) {
      const saved = JSON.parse(localStorage.getItem('geek-bib') || '[]');
      root.innerHTML = `<div class="grid2">
        <div class="panel"><h3>Source details</h3>
          <div class="grid2"><label class="f">Style<select id="style">${Object.entries(STYLES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
            <label class="f">Source type<select id="type"><option value="web">Website</option><option value="book">Book</option><option value="journal">Journal article</option></select></label></div>
          <div class="row" style="margin:12px 0 4px"><input id="auto" placeholder="Autofill: paste a DOI (10.xxxx/…) or ISBN" style="flex:1"><button class="btn sm" id="autoBtn">Autofill</button></div>
          <p class="muted" id="automsg" style="font-size:12px;margin:0 0 8px"></p>
          <b style="font-size:13px">Authors <span class="muted">(leave first name empty for an organisation)</span></b>
          <div id="auth"></div><button class="btn sm" id="addA" style="margin:6px 0 12px">+ Add author</button>
          <label class="f">Title<input id="title"></label>
          <div class="grid2" style="margin-top:8px">
            <label class="f" data-for="web">Website name<input id="site"></label>
            <label class="f" data-for="journal">Journal name<input id="journal"></label>
            <label class="f" data-for="book web">Publisher<input id="publisher"></label>
            <label class="f" data-for="book">City (optional)<input id="city"></label>
            <label class="f" data-for="book">Edition (e.g. 2nd)<input id="edition"></label>
            <label class="f" data-for="journal">Volume<input id="volume"></label>
            <label class="f" data-for="journal">Issue<input id="issue"></label>
            <label class="f" data-for="journal">Pages (e.g. 120-135)<input id="pages"></label>
            <label class="f" data-for="journal book">DOI<input id="doi"></label>
          </div>
          <div class="grid3" style="margin-top:8px"><label class="f">Year<input id="year" inputmode="numeric" maxlength="4"></label>
            <label class="f">Month<select id="month"><option value="">—</option>${MONTHS.map((m, i) => `<option value="${i + 1}">${m}</option>`).join('')}</select></label>
            <label class="f">Day<input id="day" inputmode="numeric" maxlength="2"></label></div>
          <div class="grid2" style="margin-top:8px"><label class="f" data-for="web book journal">URL<input id="url" type="url"></label><label class="f">Date accessed<input id="accessed" type="date"></label></div>
        </div>
        <div>
          <div class="panel"><h3>Your citation</h3><div class="cite hang" id="prev" style="min-height:70px"></div>
            <div class="muted" style="font-size:13px">In-text: <b id="intext"></b></div>
            <div class="row" style="margin-top:12px"><button class="btn sm" id="cp">Copy</button><button class="btn primary sm" id="add">+ Add to bibliography</button></div></div>
          <div class="panel"><div class="row" style="justify-content:space-between"><h3>Bibliography (<span id="cnt">0</span>)</h3><div class="row"><button class="btn sm" id="cpAll">Copy all</button><button class="btn sm" id="dlAll">Download</button><button class="btn sm" id="clr">Clear</button></div></div>
            <div id="bib"></div></div>
        </div></div>`;

      const S = {}; ['style', 'type', 'title', 'site', 'journal', 'publisher', 'city', 'edition', 'volume', 'issue', 'pages', 'doi', 'year', 'month', 'day', 'url', 'accessed'].forEach((k) => (S[k] = $('#' + k, root)));
      let authors = [{ first: '', last: '' }];
      const drawAuthors = () => {
        $('#auth', root).innerHTML = authors.map((a, i) => `<div class="row" style="margin-top:6px"><input data-ai="${i}" data-k="first" placeholder="First / given name(s)" value="${esc(a.first)}" style="flex:1"><input data-ai="${i}" data-k="last" placeholder="Last name / organisation" value="${esc(a.last)}" style="flex:1"><button class="btn sm" data-rm="${i}" ${authors.length === 1 ? 'disabled' : ''}>✕</button></div>`).join('');
        $$('[data-ai]', root).forEach((inp) => (inp.oninput = () => { authors[+inp.dataset.ai][inp.dataset.k] = inp.value; update(); }));
        $$('[data-rm]', root).forEach((b) => (b.onclick = () => { authors.splice(+b.dataset.rm, 1); drawAuthors(); update(); }));
      };
      $('#addA', root).onclick = () => { authors.push({ first: '', last: '' }); drawAuthors(); };
      const data = () => { const d = { authors, type: S.type.value }; Object.keys(S).forEach((k) => (d[k] = S[k].value.trim())); return d; };
      let curHtml = '';
      const update = () => {
        const t = S.type.value;
        $$('[data-for]', root).forEach((el) => el.classList.toggle('hidden', !el.dataset.for.split(' ').includes(t)));
        const d = data();
        const missing = !d.title;
        curHtml = missing ? '' : fmt(S.style.value, t, d).replace(/\s+/g, ' ').replace(/\s+([.,])/g, '$1');
        $('#prev', root).innerHTML = curHtml || '<span class="muted">Fill in the title and author(s) to see your citation…</span>';
        $('#intext', root).textContent = missing ? '' : inText(S.style.value, d, saved.length + 1);
      };
      Object.values(S).forEach((el) => { el.oninput = update; el.onchange = update; });

      const renderBib = () => {
        const st = S.style.value;
        $('#cnt', root).textContent = saved.length;
        $('#bib', root).innerHTML = saved.length ? saved.map((s, i) => `<div class="cite hang" style="display:flex;gap:8px;text-indent:0;padding-left:14px"><div style="flex:1">${st === 'ieee' ? `[${i + 1}] ` : ''}${fmt(st, s.d.type, s.d).replace(/\s+/g, ' ')}</div><button class="btn sm" data-del="${i}" style="align-self:flex-start">✕</button></div>`).join('') : '<span class="muted">Nothing here yet. Add citations and they’ll be sorted for you.</span>';
        $$('[data-del]', root).forEach((b) => (b.onclick = () => { saved.splice(+b.dataset.del, 1); persist(); renderBib(); }));
      };
      const persist = () => localStorage.setItem('geek-bib', JSON.stringify(saved));
      const sortKey = (s) => (clean(s.d.authors)[0]?.last || s.d.title || '').toLowerCase();
      const bibHtml = () => { const st = S.style.value; const list = st === 'ieee' ? saved : [...saved].sort((a, b) => sortKey(a).localeCompare(sortKey(b))); return list.map((s, i) => `<p style="margin:0 0 .6em 2em;text-indent:-2em">${st === 'ieee' ? `[${i + 1}] ` : ''}${fmt(st, s.d.type, s.d)}</p>`).join(''); };
      const plain = (h) => { const t = document.createElement('div'); t.innerHTML = h.replace(/<\/p>/g, '\n'); return t.textContent.trim(); };
      const richCopy = async (html) => { try { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([plain(html)], { type: 'text/plain' }) })]); G.toast('Copied with formatting'); } catch { G.copy(plain(html)); } };
      $('#cp', root).onclick = () => curHtml && richCopy(curHtml);
      $('#add', root).onclick = () => { if (!curHtml) { G.toast('Add a title first'); return; } saved.push({ d: JSON.parse(JSON.stringify(data())) }); persist(); renderBib(); G.toast('Added to bibliography'); };
      $('#cpAll', root).onclick = () => saved.length && richCopy(bibHtml());
      $('#dlAll', root).onclick = () => saved.length && G.download(new Blob([plain(bibHtml())], { type: 'text/plain' }), 'bibliography.txt');
      $('#clr', root).onclick = () => { if (saved.length && confirm('Clear the whole bibliography?')) { saved.length = 0; persist(); renderBib(); } };
      S.style.addEventListener('change', renderBib);

      /* Autofill via Crossref (DOI) / Open Library (ISBN) */
      $('#autoBtn', root).onclick = async () => {
        const v = $('#auto', root).value.trim(); const msg = $('#automsg', root);
        if (!v) return;
        msg.textContent = 'Looking up…';
        try {
          const isbn = v.replace(/[-\s]/g, '');
          if (/^(97[89])?\d{9}[\dXx]$/.test(isbn)) {
            const r = await (await fetch(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`)).json();
            const b = r['ISBN:' + isbn]; if (!b) throw new Error('ISBN not found.');
            S.type.value = 'book'; S.title.value = b.title + (b.subtitle ? ': ' + b.subtitle : '');
            authors = (b.authors || [{ name: '' }]).map((a) => { const p = a.name.trim().split(/\s+/); return { first: p.slice(0, -1).join(' '), last: p.slice(-1)[0] || '' }; });
            S.publisher.value = (b.publishers || [])[0]?.name || ''; S.year.value = (b.publish_date || '').match(/\d{4}/)?.[0] || ''; S.city.value = (b.publish_places || [])[0]?.name || '';
          } else {
            const doi = v.replace(/^https?:\/\/(dx\.)?doi\.org\//, '').replace(/^doi:\s*/i, '');
            const r = await fetch('https://api.crossref.org/works/' + encodeURIComponent(doi)); if (!r.ok) throw new Error('DOI not found.');
            const m = (await r.json()).message;
            S.type.value = /book|monograph/.test(m.type) ? 'book' : 'journal';
            S.title.value = (m.title || [''])[0]; S.journal.value = (m['container-title'] || [''])[0]; S.volume.value = m.volume || ''; S.issue.value = m.issue || ''; S.pages.value = m.page || ''; S.publisher.value = m.publisher || ''; S.doi.value = m.DOI || doi; S.url.value = '';
            const dp = (m.issued || m['published-print'] || m['published-online'] || {})['date-parts']?.[0] || []; S.year.value = dp[0] || ''; S.month.value = ''; S.day.value = '';
            authors = (m.author || []).map((a) => ({ first: a.given || '', last: a.family || a.name || '' })); if (!authors.length) authors = [{ first: '', last: '' }];
          }
          drawAuthors(); update(); msg.textContent = '✓ Filled in — please double-check the details.';
        } catch (e) { msg.textContent = '⚠ ' + (e.message || 'Lookup failed') + ' (needs internet access).'; }
      };
      drawAuthors(); update(); renderBib();
    },
  });
})();
