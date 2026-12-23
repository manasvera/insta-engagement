// Standalone Instagram Lead Inbox service.
//
// The live Muse Space version reads/replies through Manas's connected
// Instagram account. This standalone service is the deployable equivalent:
// it talks to Meta's Graph API with Manas's own Meta app token (see
// .env.example) and exposes the inbox API below for any frontend/CRM.
//
//   GET    /api/leads?status=new        genuine comment/DM queue
//   POST   /api/leads/:id/reply         { text, channel: "comment" | "dm" }
//   PATCH  /api/leads/:id               { status: replied|converted|dismissed }
//   POST   /api/ingest                  candidate comments/DMs from a scan
//   GET/POST /webhooks/meta             Meta webhook verification + events
//
// Replies are always the exact text Manas typed; nothing auto-sends.

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { classify, TEMPLATES } = require('./classifier');

const PORT = process.env.PORT || 3000;
const leads = new Map();

function sendJson(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => { data += c; });
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); } catch { resolve({}); }
    });
  });
}

async function metaPost(pathname, payload) {
  const token = process.env.META_ACCESS_TOKEN;
  if (!token) throw new Error('META_ACCESS_TOKEN is not configured');
  const res = await fetch(`https://graph.facebook.com/v21.0/${pathname}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...payload, access_token: token }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error?.message || `Meta API ${res.status}`);
  return body;
}

async function sendReply(lead, text, channel) {
  if (channel === 'dm') {
    // Instagram Messaging API: reply inside the existing DM thread.
    return metaPost(`${process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID}/messages`, {
      recipient: { id: lead.authorId },
      message: { text },
    });
  }
  // Public comment reply, tagging the person.
  const tagged = lead.username ? `@${lead.username} ${text}` : text;
  return metaPost(`${lead.commentId}/replies`, { message: tagged });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname === '/' && req.method === 'GET') {
    const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return res.end(html);
  }

  if (url.pathname === '/webhooks/meta' && req.method === 'GET') {
    const mode = url.searchParams.get('hub.mode');
    const token = url.searchParams.get('hub.verify_token');
    if (mode === 'subscribe' && token === process.env.META_WEBHOOK_VERIFY_TOKEN) {
      res.writeHead(200); return res.end(url.searchParams.get('hub.challenge') || '');
    }
    res.writeHead(403); return res.end();
  }

  if (url.pathname === '/api/leads' && req.method === 'GET') {
    const status = url.searchParams.get('status') || 'new';
    const rows = [...leads.values()]
      .filter((l) => status === 'all' || l.status === status)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return sendJson(res, 200, { leads: rows });
  }

  if (url.pathname === '/api/ingest' && req.method === 'POST') {
    const { items = [] } = await readBody(req);
    let added = 0;
    for (const item of items) {
      const verdict = classify(item.text);
      if (!verdict || leads.has(item.id)) continue;
      leads.set(item.id, {
        ...item,
        category: verdict.category,
        flags: verdict.flags,
        suggestedReply: TEMPLATES[verdict.category],
        status: 'new',
      });
      added += 1;
    }
    return sendJson(res, 200, { added });
  }

  const replyMatch = url.pathname.match(/^\/api\/leads\/([^/]+)\/reply$/);
  if (replyMatch && req.method === 'POST') {
    const lead = leads.get(decodeURIComponent(replyMatch[1]));
    if (!lead) return sendJson(res, 404, { error: 'lead not found' });
    const { text, channel } = await readBody(req);
    if (!text?.trim()) return sendJson(res, 400, { error: 'text is required' });
    try {
      const result = await sendReply(lead, text.trim(), channel || lead.source);
      lead.status = 'replied';
      lead.replyText = text.trim();
      return sendJson(res, 200, { ok: true, result });
    } catch (err) {
      return sendJson(res, 502, { ok: false, error: err.message });
    }
  }

  const patchMatch = url.pathname.match(/^\/api\/leads\/([^/]+)$/);
  if (patchMatch && req.method === 'PATCH') {
    const lead = leads.get(decodeURIComponent(patchMatch[1]));
    if (!lead) return sendJson(res, 404, { error: 'lead not found' });
    const { status } = await readBody(req);
    if (['new', 'replied', 'converted', 'dismissed'].includes(status)) lead.status = status;
    return sendJson(res, 200, { lead });
  }

  return sendJson(res, 404, { error: 'not found' });
});

server.listen(PORT, () => console.log(`insta-engagement listening on :${PORT}`));
