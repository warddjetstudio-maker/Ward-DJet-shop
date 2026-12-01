// Cloudflare Worker — proxy Printful (gratuit, 100k req/jour)
// Secret à définir : PRINTFUL_TOKEN  (Settings > Variables and Secrets)
// Variable optionnelle : ALLOWED_ORIGIN (ex : https://tonsite.com) — sinon "*"

export default {
  async fetch(req, env) {
    const cors = {
      'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
    };
    const json = (o, s = 200) =>
      new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    const u = new URL(req.url);
    const p = u.pathname;
    const getOk = req.method === 'GET' && /^\/store\/products(\/\d+)?$/.test(p);
    const postOk = req.method === 'POST' && p === '/orders';
    if (!getOk && !postOk) return json({ error: 'Route non autorisée' }, 403);

    const target = new URL('https://api.printful.com' + p);
    if (getOk) u.searchParams.forEach((v, k) => target.searchParams.set(k, v));
    if (postOk) target.searchParams.set('confirm', 'false'); // brouillon uniquement, jamais de confirmation auto

    const r = await fetch(target, {
      method: req.method,
      headers: { Authorization: 'Bearer ' + env.PRINTFUL_TOKEN, 'Content-Type': 'application/json' },
      body: postOk ? await req.text() : undefined,
    });
    const h = { ...cors, 'Content-Type': 'application/json' };
    if (getOk) h['Cache-Control'] = 'public, max-age=60';
    return new Response(await r.text(), { status: r.status, headers: h });
  },
};
