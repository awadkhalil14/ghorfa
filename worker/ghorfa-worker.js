// Ghorfat Al-Wokala — key proxy
// Holds the provider keys server-side; the app calls this and never sees a key.
const ALLOWED = [
  'https://awadkhalil14.github.io',
  'http://localhost:8765',
  'http://127.0.0.1:8765'
];
const CORS = {
  'access-control-allow-origin': '',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
  'access-control-max-age': '86400'
};
// per-IP burst limit (per isolate, resets on cold start)
const hits = new Map();
const WINDOW = 60000, MAX_PER_WINDOW = 20;

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') || '';
    const allowed = ALLOWED.includes(origin);
    const h = Object.assign({}, CORS, allowed ? {'access-control-allow-origin': origin} : {});
    if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers: h});
    if (!allowed) return json({error: 'origin not allowed'}, 403, h);
    const url = new URL(req.url);
    if (url.pathname === '/health') return json({ok: true, providers: Object.keys(env).filter(k => k.endsWith('_KEY')).map(k => k.replace('_KEY','').toLowerCase())}, 200, h);
    if (url.pathname !== '/chat' || req.method !== 'POST') return json({error: 'not found'}, 404, h);
    const ip = req.headers.get('cf-connecting-ip') || 'x';
    const now = Date.now();
    const rec = hits.get(ip) || {t: now, n: 0};
    if (now - rec.t > WINDOW) { rec.t = now; rec.n = 0; }
    rec.n++; hits.set(ip, rec);
    if (rec.n > MAX_PER_WINDOW) return json({error: 'rate limited, try again in a minute'}, 429, h);

    let body;
    try { body = await req.json(); } catch (e) { return json({error: 'bad json'}, 400, h); }
    const provider = String(body.provider || '');
    const model = String(body.model || '');
    const messages = Array.isArray(body.messages) ? body.messages.slice(0, 12) : [];
    const maxTokens = Math.min(Number(body.max_tokens) || 900, 1200);
    if (!messages.length) return json({error: 'no messages'}, 400, h);

    try {
      if (provider === 'gemini') {
        const key = env.GEMINI_KEY;
        if (!key) return json({error: 'gemini key not configured'}, 503, h);
        const sys = messages.filter(m => m.role === 'system').map(m => m.content).join('\n');
        const contents = messages.filter(m => m.role !== 'system').map(m => ({role: m.role === 'assistant' ? 'model' : 'user', parts: [{text: m.content}]}));
        const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model || 'gemini-2.5-flash') + ':generateContent', {
          method: 'POST',
          headers: {'content-type': 'application/json', 'x-goog-api-key': key},
          body: JSON.stringify(Object.assign({contents}, sys ? {systemInstruction: {parts: [{text: sys}]}} : {}, {generationConfig: {temperature: 0.8, maxOutputTokens: maxTokens}}))
        });
        const d = await r.json();
        const text = d && d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts ? d.candidates[0].content.parts.map(p => p.text || '').join('') : '';
        return json({text, raw_error: r.ok ? undefined : d}, r.status, h);
      }
      if (provider === 'openai') {
        const ok = body.key || env.OPENAI_KEY;
        if (!ok) return json({error: 'openai key not configured'}, 503, h);
        const r = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {'content-type': 'application/json', 'authorization': 'Bearer ' + ok},
          body: JSON.stringify({model, messages, temperature: 0.8, max_tokens: maxTokens})
        });
        const d = await r.json();
        const text = d && d.choices && d.choices[0] && d.choices[0].message ? String(d.choices[0].message.content || '') : '';
        return json({text, raw_error: r.ok ? undefined : d}, r.status, h);
      }
      if (provider === 'anthropic') {
        const ok = body.key || env.ANTHROPIC_KEY;
        if (!ok) return json({error: 'anthropic key not configured'}, 503, h);
        const sysA = messages.filter(m => m.role === 'system').map(m => m.content).join('\n');
        const msgsA = messages.filter(m => m.role !== 'system').map(m => ({role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content}));
        const payloadA = {model: model || 'claude-sonnet-5-5', max_tokens: maxTokens, messages: msgsA};
        if (sysA) payloadA.system = sysA;
        const r = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {'content-type': 'application/json', 'x-api-key': ok, 'anthropic-version': '2023-06-01'},
          body: JSON.stringify(payloadA)
        });
        const d = await r.json();
        const text = d && Array.isArray(d.content) ? d.content.map(p => p.text || '').join('') : '';
        return json({text, raw_error: r.ok ? undefined : d}, r.status, h);
      }
      const cfg = (provider === 'groq' || provider === 'qwen')
        ? {url: 'https://api.groq.com/openai/v1/chat/completions', key: env.GROQ_KEY}
        : provider === 'openrouter'
        ? {url: 'https://openrouter.ai/api/v1/chat/completions', key: env.OPENROUTER_KEY}
        : null;
      if (!cfg) return json({error: 'unknown provider'}, 400, h);
      if (!cfg.key) return json({error: provider + ' key not configured'}, 503, h);
      const headers = {'content-type': 'application/json', 'authorization': 'Bearer ' + cfg.key};
      if (provider === 'openrouter') { headers['HTTP-Referer'] = 'https://awadkhalil14.github.io'; headers['X-Title'] = 'Ghorfat Al-Wokala'; }
      const r = await fetch(cfg.url, {method: 'POST', headers, body: JSON.stringify({model, messages, temperature: 0.8, max_tokens: maxTokens})});
      const d = await r.json();
      const text = d && d.choices && d.choices[0] && d.choices[0].message ? String(d.choices[0].message.content || '') : '';
      return json({text, raw_error: r.ok ? undefined : d}, r.status, h);
    } catch (e) {
      return json({error: 'upstream failed: ' + (e && e.message || e)}, 502, h);
    }
  }
};
function json(o, status, h) {
  return new Response(JSON.stringify(o), {status, headers: Object.assign({'content-type': 'application/json; charset=utf-8'}, h)});
}
