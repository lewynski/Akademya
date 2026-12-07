/* Tool 11: TikTok Video Downloader (No Watermark) */
(function () {
  const G = window.GEEK;
  const { $, esc } = G;

  const absUrl = (u) => (!u ? '' : /^https?:\/\//i.test(u) ? u : 'https://www.tikwm.com' + (u.startsWith('/') ? u : '/' + u));
  const isTikTok = (u) => {
    try { const x = new URL(u); return (x.protocol === 'http:' || x.protocol === 'https:') && /(^|\.)tiktok\.com$/i.test(x.hostname); }
    catch { return false; }
  };
  const fmtNum = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : String(n || 0));
  const fmtDur = (s) => { s = Math.round(s || 0); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  /* Uses Vercel /api/tiktok when deployed; falls back to direct TikWM API locally */
  async function fetchTikTok(rawUrl) {
    let useApi = false;
    try {
      const r = await fetch('/api/tiktok?url=' + encodeURIComponent(rawUrl));
      const ct = r.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || 'Could not fetch video.');
        return { video: j.video, hasApi: true };
      }
      // 404 HTML from local python http.server -> fall through to direct client call
      if (r.status !== 404) useApi = true;
    } catch (e) {
      if (useApi || (e.message && !/fetch|json|404/i.test(e.message))) throw e;
    }

    const r = await fetch('https://www.tikwm.com/api/?url=' + encodeURIComponent(rawUrl) + '&hd=1');
    if (!r.ok) throw new Error('TikTok service returned HTTP ' + r.status);
    const j = await r.json();
    if (j.code !== 0 || !j.data) throw new Error(j.msg || 'Video not found. Make sure the link is public.');
    const d = j.data;
    return {
      hasApi: false,
      video: {
        id: d.id || '',
        title: d.title || 'TikTok Video',
        cover: absUrl(d.cover || d.origin_cover),
        duration: d.duration || 0,
        author: { name: d.author?.nickname || 'TikTok User', handle: d.author?.unique_id || '' },
        play: absUrl(d.play),
        hdplay: absUrl(d.hdplay),
        music: absUrl(d.music),
        images: Array.isArray(d.images) ? d.images.map(absUrl) : [],
        stats: { plays: d.play_count || 0, likes: d.digg_count || 0, comments: d.comment_count || 0, shares: d.share_count || 0 },
      },
    };
  }

  async function saveMedia(url, filename, hasApi) {
    if (hasApi) {
      const a = document.createElement('a');
      a.href = `/api/tiktok?download=${encodeURIComponent(url)}&name=${encodeURIComponent(filename)}`;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      G.toast('Downloading ' + filename);
      return;
    }
    try {
      G.toast('Downloading…');
      const r = await fetch(url);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      G.download(await r.blob(), filename);
      G.toast('Saved ' + filename);
    } catch {
      window.open(url, '_blank', 'noopener');
      G.toast('Opened media in a new tab (right-click → Save)');
    }
  }

  G.register({
    id: 'tiktok', title: 'TikTok Downloader', short: 'TikTok DL', cat: 'Media', icon: '🎬',
    desc: 'Paste any public TikTok link to download the video without watermark (SD, HD, or MP3 audio).',
    c: ['#3f787d', '#c44b28', '#2b2118'],
    render(root) {
      root.innerHTML = `<div class="panel">
        <label class="f">TikTok video URL
          <div class="row" style="margin-top:4px">
            <input id="url" type="url" placeholder="https://www.tiktok.com/@user/video/... or https://vt.tiktok.com/..." style="flex:1">
            <button type="button" class="btn sm" id="paste">Paste</button>
            <button type="button" class="btn sm" id="clr">Clear</button>
          </div>
        </label>
        <div class="row" style="margin-top:12px">
          <button type="button" class="btn primary" id="go">Get Video (No Watermark)</button>
          <span id="msg" class="muted"></span>
        </div>
        <p class="muted" style="font-size:12px;margin:10px 0 0">Works with public TikTok links (tiktok.com, vt.tiktok.com, vm.tiktok.com). Private or deleted videos cannot be downloaded.</p>
      </div>
      <div class="panel hidden" id="res"></div>`;

      const inp = $('#url', root), msg = $('#msg', root), res = $('#res', root), goBtn = $('#go', root);

      $('#paste', root).onclick = async () => {
        try { const t = await navigator.clipboard.readText(); if (t) { inp.value = t.trim(); G.toast('Pasted link'); } }
        catch { G.toast('Press Ctrl+V in the box to paste'); inp.focus(); }
      };
      $('#clr', root).onclick = () => { inp.value = ''; msg.textContent = ''; res.classList.add('hidden'); res.innerHTML = ''; inp.focus(); };

      const run = async () => {
        const raw = inp.value.trim();
        if (!raw) { msg.textContent = 'Paste a TikTok link first.'; return; }
        if (!isTikTok(raw)) { msg.textContent = '⚠ That does not look like a TikTok link (e.g. https://www.tiktok.com/... or https://vt.tiktok.com/...).'; return; }
        goBtn.disabled = true;
        msg.textContent = 'Fetching video…';
        res.classList.add('hidden');
        try {
          const { video: v, hasApi } = await fetchTikTok(raw);
          const base = `akademya-tiktok-${v.id || Date.now()}`;
          const isSlideshow = v.images && v.images.length > 0;
          res.innerHTML = `<div class="grid2">
            <div>
              ${isSlideshow
                ? `<img src="${esc(v.cover || v.images[0])}" alt="TikTok cover" style="width:100%;max-height:380px;object-fit:contain;border:3px solid var(--ink);background:var(--paper)">`
                : `<video controls playsinline poster="${esc(v.cover)}" src="${esc(v.play)}" style="width:100%;max-height:420px;border:3px solid var(--ink);background:#000"></video>`}
            </div>
            <div>
              <h3 style="margin-bottom:6px">${esc(v.author.name)}${v.author.handle ? ` <span class="muted">(@${esc(v.author.handle)})</span>` : ''}</h3>
              <p style="margin:0 0 12px">${esc(v.title)}</p>
              <div class="stats">
                ${v.duration ? `<div class="stat"><b>${fmtDur(v.duration)}</b><span>duration</span></div>` : ''}
                <div class="stat"><b>${fmtNum(v.stats.plays)}</b><span>views</span></div>
                <div class="stat"><b>${fmtNum(v.stats.likes)}</b><span>likes</span></div>
              </div>
              <div class="list" style="margin-top:14px">
                ${!isSlideshow && v.play ? `<button type="button" class="btn primary" id="dlSd">⬇ Download MP4 (No Watermark)</button>` : ''}
                ${!isSlideshow && v.hdplay ? `<button type="button" class="btn" id="dlHd">⬇ Download HD MP4 (No Watermark)</button>` : ''}
                ${v.music ? `<button type="button" class="btn" id="dlMp3">🎵 Download Audio (MP3)</button>` : ''}
              </div>
              ${isSlideshow ? `<div style="margin-top:14px"><b>Slideshow Photos (${v.images.length})</b><div class="thumbs">${v.images.map((im, i) => `<div><img src="${esc(im)}" alt="Photo ${i + 1}"><button type="button" class="btn sm" data-im="${i}" style="width:100%;margin-top:4px;justify-content:center">⬇ Photo ${i + 1}</button></div>`).join('')}</div></div>` : ''}
            </div>
          </div>`;
          res.classList.remove('hidden');
          msg.textContent = 'Ready to download!';
          if ($('#dlSd', res)) $('#dlSd', res).onclick = () => saveMedia(v.play, `${base}.mp4`, hasApi);
          if ($('#dlHd', res)) $('#dlHd', res).onclick = () => saveMedia(v.hdplay, `${base}-hd.mp4`, hasApi);
          if ($('#dlMp3', res)) $('#dlMp3', res).onclick = () => saveMedia(v.music, `${base}.mp3`, hasApi);
          G.$$('[data-im]', res).forEach((b) => (b.onclick = () => saveMedia(v.images[+b.dataset.im], `${base}-photo-${+b.dataset.im + 1}.jpg`, hasApi)));
        } catch (e) {
          msg.textContent = '⚠ ' + e.message;
        }
        goBtn.disabled = false;
      };

      goBtn.onclick = run;
      inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); run(); } };
    },
  });
})();
