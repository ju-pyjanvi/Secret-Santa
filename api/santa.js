import { randomInt } from 'node:crypto';
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const STARTER = { text: 'Hello, stranger. You were the first one on the sleigh, so this is from the person who built it. I hope next year surprises you in good ways.', link: '', from: 'India' };
const OPEN = process.env.OPEN_AT || '2026-12-25T00:00:00Z';
const BAD = /\b(fuck|shit|bitch|slut|nude|sex|kill yourself|kys)\w*/i;

// only real country names appear on the public wall, never free text
const names = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' });
const COUNTRIES = new Map([['usa', 'United States'], ['uk', 'United Kingdom'], ['uae', 'United Arab Emirates']]);
for (let a = 65; a < 91; a++) for (let c = 65; c < 91; c++) {
  const n = names.of(String.fromCharCode(a, c));
  if (n && n !== 'Unknown Region') COUNTRIES.set(n.toLowerCase(), n);
}

async function db(...cmd) {
  const r = await fetch(URL_, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}` }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}
const get = async k => JSON.parse(await db('GET', k));
const set = (k, v) => db('SET', k, JSON.stringify(v));
const clean = (s, n) => String(s || '').trim().slice(0, n);
const opensAt = u => Date.parse(OPEN) + u.tz * 60000;
const makeCode = () => {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const part = () => Array.from({ length: 5 }, () => abc[randomInt(abc.length)]).join('');
  return part() + '-' + part();
};

export default async function handler(req, res) {
  const fail = m => res.status(400).json({ error: m });
  try {
    if (req.method !== 'POST') return fail('Use POST');
    const b = req.body || {};

    if (b.action === 'visit') {
      const visits = Number(await db('INCR', 'visits')) || 1;
      return res.json({ visits });
    }

    if (b.action === 'wall') {
      return res.json({ total: Number(await db('GET', 'total')) || 0, countries: await db('LRANGE', 'wall', 0, 23) || [] });
    }

    // Create a personal shareable Christmas Stocking / Tree link (DecoMyTree style)
    if (b.action === 'create_stocking') {
      const name = clean(b.name, 24);
      if (!name || BAD.test(name)) return fail('Please enter a kind nickname.');
      const key = makeCode();
      await set('user:' + key, { name, country: '', pool: 'stocking', tz: Number(b.tz) || 0 });
      return res.json({ key, name });
    }

    // Public lookup of a stocking owner's name and wish count (never exposes notes)
    if (b.action === 'stocking_info') {
      const sid = clean(b.stocking, 20).toUpperCase();
      const owner = await get('user:' + sid);
      if (!owner || owner.pool !== 'stocking') return fail('This Christmas stocking link could not be found.');
      const count = Number(await db('LLEN', 'stocking:' + sid)) || 0;
      return res.json({ name: owner.name, count });
    }

    // Leave a wish on someone's personal stocking link
    if (b.action === 'wish') {
      const sid = clean(b.stocking, 20).toUpperCase();
      const owner = await get('user:' + sid);
      if (!owner || owner.pool !== 'stocking') return fail('This Christmas stocking link could not be found.');
      const from = clean(b.name, 24) || 'A Secret Friend';
      const text = clean(b.text, 600);
      const link = clean(b.link, 300);
      if (!text || BAD.test(text)) return fail('Write a kind wish first.');
      if (BAD.test(from)) return fail('Please keep your nickname kind.');
      if (link && !link.startsWith('https://')) return fail('Links must start with https://');
      const count = Number(await db('LLEN', 'stocking:' + sid)) || 0;
      if (count >= 100) return fail('This stocking is overflowing with 100 wishes!');
      await db('RPUSH', 'stocking:' + sid, JSON.stringify({ from, text, link }));
      await db('INCR', 'total');
      return res.json({ ok: true, to: owner.name });
    }

    if (b.action === 'join') {
      const name = clean(b.name, 24), country = clean(b.country, 40);
      const pool = clean(b.room, 20).toLowerCase().replace(/[^a-z0-9-]/g, '') || 'world';
      const world = pool === 'world', text = clean(b.text, 600), link = clean(b.link, 300);
      if (!world && await get('ring:' + pool)) return fail('This room is already matched. Start a new room.');
      if (world && (!text || BAD.test(text))) return fail('Write a kind gift first.');
      if (link && !link.startsWith('https://')) return fail('Links must start with https://');
      if (!name || !country || (pool === 'world' && !b.adult)) return fail('Add your nickname and country. The global pool is 18+ only.');
      if (BAD.test(name + ' ' + country)) return fail('Please keep it kind.');
      const key = makeCode();
      await set('user:' + key, { name, country, pool, tz: Number(b.tz) || 0 });
      if (world) {
        // atomic swap: leave my gift in the pool, take the one already waiting
        const prev = await db('SET', 'waiting', JSON.stringify({ text, link, from: country, by: key }), 'GET');
        await set('gift:' + key, prev ? JSON.parse(prev) : STARTER);
        await db('INCR', 'total');
        await db('LPUSH', 'wall', COUNTRIES.get(country.toLowerCase()) || 'Somewhere lovely');
        await db('LTRIM', 'wall', 0, 23);
      } else {
        await db('SADD', 'pool:' + pool, key);
        await db('SET', 'host:' + pool, key, 'NX');
      }
      return res.json({ key });
    }

    b.key = clean(b.key, 40).toUpperCase();
    const me = await get('user:' + clean(b.key, 40));
    if (!me) return fail('That code does not match any gift.');

    const open = Date.now() >= opensAt(me);

    // Personal Stocking owner dashboard
    if (me.pool === 'stocking') {
      const raw = await db('LRANGE', 'stocking:' + b.key, 0, 99) || [];
      const wishes = raw.map(x => JSON.parse(x));
      if (b.action === 'report' && typeof b.index === 'number' && wishes[b.index]) {
        await db('RPUSH', 'reports', JSON.stringify({ kind: 'stocking_wish', to: b.key, ...wishes[b.index] }));
        await db('LSET', 'stocking:' + b.key, b.index, '__DELETED__');
        await db('LREM', 'stocking:' + b.key, 1, '__DELETED__');
        return res.json({ ok: true });
      }
      return res.json({
        name: me.name,
        room: 'stocking',
        opensAt: opensAt(me),
        wishCount: wishes.length,
        wishes: open ? wishes : null
      });
    }

    const world = me.pool === 'world';
    const host = !world && await db('GET', 'host:' + me.pool) === b.key;
    let order = world ? null : await get('ring:' + me.pool);

    if (b.action === 'match') {
      if (!host) return fail('Only the host can match the room.');
      if (!order) {
        const ids = await db('SMEMBERS', 'pool:' + me.pool);
        if (ids.length < 3) return fail('You need at least 3 people.');
        for (let n = ids.length - 1; n > 0; n--) {
          const j = randomInt(n + 1); [ids[n], ids[j]] = [ids[j], ids[n]];
        }
        await db('SET', 'ring:' + me.pool, JSON.stringify(ids), 'NX');
      }
      return res.json({ ok: true });
    }

    const i = order ? order.indexOf(b.key) : -1;
    const toId = i < 0 ? null : order[(i + 1) % order.length];
    const fromId = i < 0 ? null : order[(i - 1 + order.length) % order.length];
    const to = toId && await get('user:' + toId);

    if (b.action === 'gift' || b.action === 'thanks') {
      const text = clean(b.text, 600), link = clean(b.link, 300);
      if (!text || BAD.test(text)) return fail('Write something kind first.');
      if (link && !link.startsWith('https://')) return fail('Links must start with https://');
      if (b.action === 'gift') {
        if (!to) return fail('You have not been matched yet.');
        if (Date.now() >= opensAt(to)) return fail('Their gift has already opened.');
        await set('gift:' + toId, { text, link });
      } else {
        const writer = world ? (await get('gift:' + b.key))?.by : fromId;
        if (!open) return fail('Open your gift first.');
        if (!writer) return fail('This gift came from us, so no reply is needed.');
        await set('thanks:' + writer, { text });
      }
      return res.json({ ok: true });
    }

    if (b.action === 'report') {
      const kind = b.kind === 'thanks' ? 'thanks' : 'gift';
      const item = await get(`${kind}:${b.key}`);
      if (item) {
        await db('RPUSH', 'reports', JSON.stringify({ kind, to: b.key, ...item }));
        await db('DEL', `${kind}:${b.key}`);
      }
      return res.json({ ok: true });
    }

    let gift = null;
    if (open) {
      gift = await get('gift:' + b.key) || { text: 'Merry Christmas from all of us! Your Santa got stuck in a chimney, so here is a backup hug. May next year be gentle and bright for you.' };
      if (fromId) gift.from = (await get('user:' + fromId)).country;
      gift = { text: gift.text, link: gift.link, from: gift.from || 'the North Pole' }; // never expose the writer's key
    }

    res.json({
      name: me.name, country: me.country, room: me.pool, opensAt: opensAt(me), gift, host, matched: !!order,
      count: world ? 0 : await db('SCARD', 'pool:' + me.pool),
      match: to ? { name: to.name, country: to.country } : null,
      sent: toId ? await get('gift:' + toId) : null,
      thanks: await get('thanks:' + b.key)
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'The sleigh hit a snag. Try again in a minute.' });
  }
}
