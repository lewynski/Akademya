// Vercel Serverless Function: TikTok no-watermark metadata + download proxy
const TIKTOK_HOSTS = /(^|\.)(tiktok\.com|tiktokv\.com|tiktokcdn\.com|tikwm\.com|byteoversea\.com|ibytedtos\.com|ibyteimg\.com|muscdn\.com)$/i;

function isAllowedHost(rawUrl, strictTikTok = false) {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    if (strictTikTok) return /(^|\.)tiktok\.com$/i.test(u.hostname);
    return TIKTOK_HOSTS.test(u.hostname);
  } catch {
    return false;
  }
}

function absUrl(u) {
  if (!u) return '';
  if (/^https?:\/\//i.test(u)) return u;
  return 'https://www.tikwm.com' + (u.startsWith('/') ? u : '/' + u);
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();

  const { url, download, name } = req.query || {};

  // Mode 1: Stream file download with attachment header
  if (download) {
    if (!isAllowedHost(download, false)) {
      return res.status(400).json({ error: 'Invalid media URL.' });
    }
    try {
      const upstream = await fetch(download, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      });
      if (!upstream.ok) return res.status(502).json({ error: 'Could not download media from source.' });
      const safeName = String(name || 'tiktok-video.mp4').replace(/[^a-zA-Z0-9._-]/g, '_');
      const ct = upstream.headers.get('content-type') || (safeName.endsWith('.mp3') ? 'audio/mpeg' : 'video/mp4');
      res.setHeader('Content-Type', ct);
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
      const buf = Buffer.from(await upstream.arrayBuffer());
      return res.status(200).send(buf);
    } catch (e) {
      return res.status(500).json({ error: 'Download failed: ' + e.message });
    }
  }

  // Mode 2: Fetch TikTok metadata & no-watermark URLs
  if (!url) return res.status(400).json({ error: 'Please provide a TikTok URL.' });
  if (!isAllowedHost(url, true)) {
    return res.status(400).json({ error: 'Please paste a valid TikTok link (tiktok.com, vt.tiktok.com, or vm.tiktok.com).' });
  }

  try {
    const body = new URLSearchParams({ url: String(url).trim(), hd: '1' });
    const r = await fetch('https://www.tikwm.com/api/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
      body,
    });
    if (!r.ok) return res.status(502).json({ error: 'TikTok service returned HTTP ' + r.status });
    const json = await r.json();
    if (json.code !== 0 || !json.data) {
      return res.status(404).json({ error: json.msg || 'Video not found. Make sure the TikTok link is public.' });
    }
    const d = json.data;
    return res.status(200).json({
      ok: true,
      video: {
        id: d.id || '',
        title: d.title || 'TikTok Video',
        cover: absUrl(d.cover || d.origin_cover),
        duration: d.duration || 0,
        author: {
          name: d.author?.nickname || 'TikTok User',
          handle: d.author?.unique_id || '',
        },
        play: absUrl(d.play),
        hdplay: absUrl(d.hdplay),
        music: absUrl(d.music),
        images: Array.isArray(d.images) ? d.images.map(absUrl) : [],
        stats: {
          plays: d.play_count || 0,
          likes: d.digg_count || 0,
          comments: d.comment_count || 0,
          shares: d.share_count || 0,
        },
      },
    });
  } catch (e) {
    return res.status(500).json({ error: 'Failed to fetch video: ' + e.message });
  }
}
