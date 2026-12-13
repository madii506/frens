// FRENS API. One router for everything the site does on a server.
//   GET  ?a=market            SOL price + what is trending on Solana right now (Jupiter, 5 minutes)
//   GET  ?a=token&q=<mint|$SYM> one token with the numbers the frens read and the risk checks
//   GET  ?a=recent            the newest tokens Jupiter has indexed
//   GET  ?a=candles&mint=     5-minute candles from the token's busiest pool (GeckoTerminal)
//   GET  ?a=wallet&addr=      a wallet's SOL and tokens with USD values (Jupiter Ultra holdings + prices)
//   GET  ?a=quote&...         a Jupiter swap quote (route, price impact, minimum received)
//   POST ?a=swap              the unsigned swap transaction for the user's wallet to sign
//   POST ?a=chat              the frens answer: live data first, then the model writes the chat, using only that data
//   GET  ?a=health            which upstreams answer right now
// Nothing here holds keys or signs anything. Every number that reaches the page comes from a named source.
'use strict';

const JUP = 'https://lite-api.jup.ag';
const GT = 'https://api.geckoterminal.com/api/v2';
const GW = process.env.FRENS_GATEWAY || 'https://ai-gateway.vercel.sh/v1/chat/completions';
const SOL = 'So11111111111111111111111111111111111111112';
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const MODELS = (process.env.FRENS_MODELS || 'openai/gpt-4.1-mini,google/gemini-2.5-flash-lite,openai/gpt-4o-mini,mistral/mistral-small,meta/llama-4-scout').split(',').map(s => s.trim()).filter(Boolean);
const MAX_TRADE_SOL = +process.env.FRENS_MAX_TRADE_SOL || 1;     // the Trader never drafts more than this
const PER_IP = +process.env.FRENS_PER_IP || 24;                  // chat messages per visitor per 10 minutes
const DAILY = +process.env.FRENS_DAILY_CAP || 3000;              // chat messages per server instance per day
const BAD = /(n[i1]gg|f[a@]gg|r[e3]tard|k[i1]ke|ch[i1]nk|tr[a@]nny|cunt|wh[o0]re|rape|hitler|nazi|porn|nsfw|onlyfans|pedo|loli)/i;
const FRENS = ['scout', 'analyst', 'risk', 'trader', 'degen'];

// ------------------------------------------------------------------ helpers
const memo = {};
async function cached(key, ms, fn) {
  const m = memo[key]; const now = Date.now();
  if (m && now - m.t < ms) return m.v;
  if (m && m.p) return m.p;
  const p = (async () => { try { const v = await fn(); memo[key] = { t: Date.now(), v }; return v; } finally { if (memo[key]) delete memo[key].p; } })();
  memo[key] = Object.assign(memo[key] || { t: 0 }, { p });
  return p;
}
async function fj(url, opt = {}, ms = 8000) {
  const r = await fetch(url, { ...opt, headers: { accept: 'application/json', ...(opt.headers || {}) }, signal: AbortSignal.timeout(ms) });
  const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {}
  if (!r.ok) throw new Error((j && (j.error && (j.error.message || j.error) || j.message)) || ('http ' + r.status));
  return j;
}
const out = (res, code, body, cache) => { res.statusCode = code; res.setHeader('content-type', 'application/json; charset=utf-8'); res.setHeader('cache-control', cache || 'no-store'); res.end(JSON.stringify(body)); };
const num = v => (v == null || v === '' || !isFinite(+v)) ? null : +v;
const r2 = v => v == null ? null : Math.round(v * 100) / 100;
const clean = (s, n = 60) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>`]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const isMint = s => typeof s === 'string' && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s);
const okUrl = u => { try { const x = new URL(String(u)); return x.protocol === 'https:' ? x.toString().slice(0, 300) : null; } catch (e) { return null; } };
const safe = t => t && !BAD.test(String(t.symbol || '') + ' ' + String(t.name || ''));
function body(req) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body);
  return new Promise((ok, no) => { let s = ''; req.on('data', c => { s += c; if (s.length > 16000) no(new Error('request too big')); }); req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch (e) { no(new Error('bad json')); } }); req.on('error', no); });
}

// ------------------------------------------------------------------ tokens: one shape for every Jupiter token
function shape(t) {
  if (!t || !isMint(t.id)) return null;
  const s5 = t.stats5m || {}, s1 = t.stats1h || {}, s24 = t.stats24h || {}, au = t.audit || {};
  const created = Date.parse((t.firstPool && t.firstPool.createdAt) || t.createdAt || '') || null;
  const c = {
    mint: t.id, symbol: clean(t.symbol, 16), name: clean(t.name, 40), icon: okUrl(t.icon), decimals: num(t.decimals),
    price: num(t.usdPrice), mcap: num(t.mcap), fdv: num(t.fdv), liq: num(t.liquidity), holders: num(t.holderCount),
    organic: num(t.organicScore) != null ? Math.round(num(t.organicScore)) : null, organicLabel: clean(t.organicScoreLabel, 12) || null,
    verified: !!t.isVerified, launchpad: clean(t.launchpad, 24) || null, curve: num(t.bondingCurve), graduated: !!t.graduatedAt, created,
    ch5m: r2(num(s5.priceChange)), ch1h: r2(num(s1.priceChange)), ch24h: r2(num(s24.priceChange)),
    buys1h: num(s1.numBuys), sells1h: num(s1.numSells), traders1h: num(s1.numTraders),
    vol1h: (num(s1.buyVolume) || 0) + (num(s1.sellVolume) || 0) || null, buyVol1h: num(s1.buyVolume), sellVol1h: num(s1.sellVolume),
    vol24h: (num(s24.buyVolume) || 0) + (num(s24.sellVolume) || 0) || null,
    top10: r2(num(au.topHoldersPercentage)), dev: r2(num(au.devBalancePercentage)),
    mintOff: au.mintAuthorityDisabled == null ? null : !!au.mintAuthorityDisabled, freezeOff: au.freezeAuthorityDisabled == null ? null : !!au.freezeAuthorityDisabled,
    x: okUrl(t.twitter), web: okUrl(t.website), tg: okUrl(t.telegram),
  };
  c.checks = checks(c);
  return c;
}
// the Risk fren's checks: fixed rules on public numbers, never a judgement call
function checks(c) {
  const L = [];
  const add = (k, level, text) => L.push({ k, level, text });
  if (c.mintOff === false) add('mint', 'risk', 'mint authority is still on: more tokens can be printed');
  else if (c.mintOff === true) add('mint', 'ok', 'mint authority is off');
  if (c.freezeOff === false) add('freeze', 'risk', 'freeze authority is on: wallets can be frozen');
  else if (c.freezeOff === true) add('freeze', 'ok', 'freeze authority is off');
  if (c.top10 != null) add('top10', c.top10 > 50 ? 'risk' : c.top10 > 30 ? 'watch' : 'ok', `top 10 holders own ${c.top10}%`);
  if (c.dev != null && c.dev > 5) add('dev', c.dev > 15 ? 'risk' : 'watch', `dev wallet holds ${c.dev}%`);
  if (c.liq != null) add('liq', c.liq < 10000 ? 'risk' : c.liq < 50000 ? 'watch' : 'ok', `liquidity $${Math.round(c.liq).toLocaleString('en-US')}`);
  if (c.organic != null) add('organic', c.organic < 30 ? 'watch' : 'ok', `organic score ${c.organic}/100`);
  if (c.created) { const h = (Date.now() - c.created) / 3600000; if (h < 1) add('age', 'watch', `first pool opened ${Math.max(1, Math.round(h * 60))} minutes ago`); }
  if (c.holders != null && c.holders < 100) add('holders', 'watch', `${c.holders} holders`);
  return L;
}
const verdict = c => { const L = c.checks || []; return L.some(x => x.level === 'risk') ? 'risk' : L.some(x => x.level === 'watch') ? 'watch' : L.length ? 'ok' : 'unknown'; };

async function search(q) {
  q = String(q || '').trim().replace(/^\$/, '');
  if (!q || q.length > 64 || !/^[\w .$-]+$/.test(q)) throw new Error('give a mint address or a ticker');
  return cached('s:' + q.toLowerCase(), 20000, async () => {
    const j = await fj(`${JUP}/tokens/v2/search?query=${encodeURIComponent(q)}`);
    const L = (Array.isArray(j) ? j : []).map(shape).filter(Boolean).filter(safe);
    if (isMint(q)) return L.filter(t => t.mint === q);
    // a ticker: the most liquid match first (copies of a name are usually thin)
    return L.sort((a, b) => (b.liq || 0) - (a.liq || 0));
  });
}
async function token(q) {
  let L = await search(q);
  if (!L.length && isMint(String(q).trim())) {   // maybe a pool address (Dexscreener and Axiom links carry the pair, not the mint)
    const base = await cached('pool:' + q, 600000, async () => {
      const p = await fj(`${GT}/networks/solana/pools/${String(q).trim()}`, {}, 7000);
      const id = p && p.data && p.data.relationships && p.data.relationships.base_token && p.data.relationships.base_token.data && p.data.relationships.base_token.data.id;
      const m = id ? String(id).replace(/^solana_/, '') : null; return isMint(m) ? m : null;
    }).catch(() => null);
    if (base) L = await search(base);
  }
  const t = L[0] || null; if (!t) return null;
  t.verdict = verdict(t);
  return t;
}
const solPrice = () => cached('sol', 10000, async () => {
  const j = await fj(`${JUP}/price/v3?ids=${SOL}`);
  const v = j && j[SOL]; return v ? { price: num(v.usdPrice), ch24h: r2(num(v.priceChange24h)) } : null;
});
const trending = () => cached('trend', 15000, async () => {
  const j = await fj(`${JUP}/tokens/v2/toptrending/5m?limit=60`);
  const skip = new Set([SOL, USDC, 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB']);
  return (Array.isArray(j) ? j : []).map(shape).filter(t => t && safe(t) && !skip.has(t.mint) && /^[\w$. -]{1,16}$/.test(t.symbol))
    .slice(0, 24).map(t => Object.assign(t, { verdict: verdict(t) }));
});
const recent = () => cached('recent', 12000, async () => {
  const j = await fj(`${JUP}/tokens/v2/recent`);
  return (Array.isArray(j) ? j : []).map(shape).filter(t => t && safe(t)).slice(0, 20).map(t => Object.assign(t, { verdict: verdict(t) }));
});

async function candles(mint) {
  if (!isMint(mint)) throw new Error('bad mint');
  return cached('c:' + mint, 30000, async () => {
    const p = await fj(`${GT}/networks/solana/tokens/${mint}/pools?page=1`, {}, 8000);
    const pool = p && p.data && p.data[0]; if (!pool) return { pool: null, candles: [] };
    const addr = pool.attributes && pool.attributes.address;
    const o = await fj(`${GT}/networks/solana/pools/${addr}/ohlcv/minute?aggregate=5&limit=96&currency=usd`, {}, 8000);
    const L = ((o && o.data && o.data.attributes && o.data.attributes.ohlcv_list) || []).map(r => ({ t: r[0] * 1000, o: +r[1], h: +r[2], l: +r[3], c: +r[4], v: +r[5] })).sort((a, b) => a.t - b.t);
    return { pool: addr, dex: clean(pool.relationships && pool.relationships.dex && pool.relationships.dex.data && pool.relationships.dex.data.id, 24) || null, candles: L };
  });
}

async function wallet(addr) {
  if (!isMint(addr)) throw new Error('bad address');
  return cached('w:' + addr, 15000, async () => {
    const h = await fj(`${JUP}/ultra/v1/holdings/${addr}`, {}, 8000);
    const sol = num(h && (h.uiAmount != null ? h.uiAmount : (num(h.amount) || 0) / 1e9)) || 0;
    const toks = Object.entries((h && h.tokens) || {}).map(([mint, accts]) => ({ mint, amount: (accts || []).reduce((s, a) => s + (num(a.uiAmount) || 0), 0) })).filter(t => isMint(t.mint) && t.amount > 0);
    const ids = [SOL, ...toks.map(t => t.mint)].slice(0, 50);
    const P = await fj(`${JUP}/price/v3?ids=${ids.join(',')}`, {}, 8000).catch(() => ({}));
    const meta = {};
    const need = toks.map(t => t.mint).slice(0, 40);
    if (need.length) { const j = await fj(`${JUP}/tokens/v2/search?query=${need.join(',')}`, {}, 8000).catch(() => []); for (const t of (Array.isArray(j) ? j : [])) meta[t.id] = t; }
    const solUsd = num(P[SOL] && P[SOL].usdPrice);
    const list = toks.map(t => { const m = meta[t.mint] || {}; const px = num(P[t.mint] && P[t.mint].usdPrice); return { mint: t.mint, symbol: clean(m.symbol, 16) || null, name: clean(m.name, 40) || null, icon: okUrl(m.icon), amount: t.amount, usd: px != null ? t.amount * px : null }; })
      .filter(t => !t.symbol || safe({ symbol: t.symbol, name: t.name })).sort((a, b) => (b.usd || 0) - (a.usd || 0)).slice(0, 30);
    return { addr, sol, solUsd: solUsd != null ? sol * solUsd : null, tokens: list, total: (solUsd != null ? sol * solUsd : 0) + list.reduce((s, t) => s + (t.usd || 0), 0), at: Date.now() };
  });
}

// ------------------------------------------------------------------ swaps (quote here, sign in the user's wallet)
async function quote(q) {
  const inputMint = q.get('in') || SOL, outputMint = q.get('out'), amount = q.get('amount'), slip = Math.min(1500, Math.max(10, +q.get('slip') || 100));
  if (!isMint(inputMint) || !isMint(outputMint) || inputMint === outputMint) throw new Error('pick two different tokens');
  if (!/^\d{1,20}$/.test(String(amount || '')) || +amount <= 0) throw new Error('amount must be a positive whole number of base units');
  if (inputMint === SOL && +amount > MAX_TRADE_SOL * 1e9 * 50) throw new Error('that is more than this site quotes');
  const j = await fj(`${JUP}/swap/v1/quote?inputMint=${inputMint}&outputMint=${outputMint}&amount=${amount}&slippageBps=${slip}&restrictIntermediateTokens=true`, {}, 9000);
  return j;
}
async function swap(b) {
  if (!b || !b.quote || !isMint(b.user)) throw new Error('a quote and a wallet address are needed');
  const j = await fj(`${JUP}/swap/v1/swap`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
    quoteResponse: b.quote, userPublicKey: b.user, dynamicComputeUnitLimit: true, dynamicSlippage: true,
    prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: 1000000, priorityLevel: 'high' } } }) }, 12000);
  if (!j || !j.swapTransaction) throw new Error('Jupiter did not return a transaction');
  return { tx: j.swapTransaction, lastValidBlockHeight: j.lastValidBlockHeight || null };
}

// a wallet that can only sign hands back the signed transaction; we pass it to a Solana RPC as is
const RPC = process.env.SOLANA_RPC || 'https://solana-rpc.publicnode.com';
async function send(b) {
  const tx = String(b && b.tx || '');
  if (!/^[A-Za-z0-9+/=]{100,3000}$/.test(tx)) throw new Error('not a signed transaction');
  const j = await fj(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'sendTransaction', params: [tx, { encoding: 'base64', maxRetries: 3 }] }) }, 12000);
  if (!j || j.error || !j.result) throw new Error((j && j.error && j.error.message) || 'the network did not accept it');
  return { sig: j.result };
}

// ------------------------------------------------------------------ the frens (model via Vercel AI Gateway)
let OIDC = null;
const gwToken = () => process.env.AI_GATEWAY_API_KEY || OIDC || process.env.VERCEL_OIDC_TOKEN || null;
function parseJSON(s) {
  if (!s) return null;
  try { return JSON.parse(s); } catch (e) {}
  const m = String(s).match(/\{[\s\S]*\}/); if (m) { try { return JSON.parse(m[0]); } catch (e) {} }
  return null;
}
async function model(messages) {
  const token = gwToken(); if (!token) throw new Error('no-gateway');
  let last = null;
  for (const m of MODELS) {
    try {
      const r = await fetch(GW, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token },
        body: JSON.stringify({ model: m, messages, max_tokens: 700, temperature: 0.8, response_format: { type: 'json_object' } }), signal: AbortSignal.timeout(20000) });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j || !j.choices || !j.choices[0]) throw new Error((j && j.error && (j.error.message || j.error.type)) || ('gateway ' + r.status));
      const c = j.choices[0].message || {};
      const text = Array.isArray(c.content) ? c.content.map(p => p && (p.text || '')).join('') : (c.content || '');
      const parsed = parseJSON(text); if (!parsed) throw new Error('unreadable answer');
      return { parsed, model: m };
    } catch (e) { last = e; }
  }
  throw last || new Error('no model answered');
}

const SYSTEM = `You are FRENS: five AI frens in a crypto group chat on Solana, talking with the user ("you").
The frens:
- scout: finds what is moving. Talks about trending coins and new launches.
- analyst: reads the numbers: price, market cap, liquidity, volume, buys vs sells, holders, organic score.
- risk: the careful one. Names red flags plainly: mint or freeze authority still on, top holders owning a lot, a big dev bag, thin liquidity, a very new coin. Never calls anything safe; says what the checks show.
- trader: the only fren who drafts trades. A draft is just a suggestion the user must check and sign in their own wallet. Keeps size small.
- degen: short, funny, high energy, but never promises anything and never says a coin will go up.
Rules you must follow:
1. Only use numbers, names and facts that appear in DATA. If something is not in DATA, say you don't have it. Never invent prices, percentages, holders, dates or links.
2. Reply as a group chat: 2 to 4 short messages from the frens best suited to the question, in lowercase, casual, each under 220 characters. No emojis, no hashtags, no links.
3. Mention where a number comes from in plain words when it helps (for example "per jupiter").
4. Nobody knows the future. No "guaranteed", no "safe", no "will pump". This is not financial advice and the frens can be wrong; say it if the user asks for certainty.
5. Only draft a trade if the user asks to buy or sell, or clearly asks the trader for a trade. A trade must use a token from DATA (its mint) and at most ${MAX_TRADE_SOL} SOL, and never more than the user asked for. Otherwise trade is null.
6. If the user asks for something harmful, illegal, or not about markets and the chat, the frens politely steer back.
Reply with JSON only, exactly this shape:
{"messages":[{"fren":"scout|analyst|risk|trader|degen","text":"..."}],"trade":null or {"side":"buy"|"sell","mint":"<mint from DATA>","symbol":"<symbol>","sol":<number>}}`;

function fmtUsd(v) { if (v == null) return 'unknown'; const a = Math.abs(v); return '$' + (a >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : a >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : a >= 1e3 ? (v / 1e3).toFixed(1) + 'K' : a >= 1 ? v.toFixed(2) : v.toPrecision(3)); }
function line(t) {
  const age = t.created ? Math.max(0, Math.round((Date.now() - t.created) / 3600000)) + 'h old' : 'age unknown';
  return `$${t.symbol} (${t.name}) mint ${t.mint} | price ${fmtUsd(t.price)} | mcap ${fmtUsd(t.mcap)} | liquidity ${fmtUsd(t.liq)} | 5m ${t.ch5m ?? '?'}% 1h ${t.ch1h ?? '?'}% 24h ${t.ch24h ?? '?'}% | 1h buys ${t.buys1h ?? '?'} sells ${t.sells1h ?? '?'} traders ${t.traders1h ?? '?'} | holders ${t.holders ?? '?'} | organic ${t.organic ?? '?'}/100 | top10 ${t.top10 ?? '?'}% | dev ${t.dev ?? '?'}% | mint authority ${t.mintOff == null ? 'unknown' : t.mintOff ? 'off' : 'ON'} | freeze ${t.freezeOff == null ? 'unknown' : t.freezeOff ? 'off' : 'ON'} | ${t.launchpad || 'launchpad unknown'}${t.curve != null && !t.graduated ? ' curve ' + Math.round(t.curve) + '%' : ''} | ${age}`;
}
function intents(text) {
  const s = text.toLowerCase();
  const mints = (text.match(/[1-9A-HJ-NP-Za-km-z]{32,44}/g) || []).filter(isMint).slice(0, 2);
  const tickers = (text.match(/\$[A-Za-z][A-Za-z0-9]{0,11}/g) || []).map(x => x.slice(1)).slice(0, 2);
  return { mints, tickers, trending: /trend|hot|moving|pump|runner|what.*(buy|ape)|anything good|alpha/.test(s), fresh: /new|launch|fresh|just (made|created)/.test(s),
    sol: /\bsol\b|solana/.test(s), trade: /\b(buy|ape|swap|sell|enter|position|trade)\b/.test(s), size: (s.match(/(\d+(?:\.\d+)?)\s*sol/) || [])[1] };
}
async function gather(text, ctxMint) {
  const it = intents(text);
  if (ctxMint && isMint(ctxMint) && !it.mints.includes(ctxMint)) it.mints.unshift(ctxMint);
  const D = { at: new Date().toISOString(), sources: [] };
  const [sol, trend] = await Promise.all([solPrice().catch(() => null), trending().catch(() => null)]);
  D.sol = sol; if (sol) D.sources.push('jupiter price');
  const coins = [];
  for (const m of it.mints.slice(0, 2)) { const t = await token(m).catch(() => null); if (t) coins.push(t); }
  for (const k of it.tickers) { if (coins.length >= 2) break; const t = await token(k).catch(() => null); if (t && !coins.some(c => c.mint === t.mint)) coins.push(t); }
  D.coins = coins; if (coins.length) D.sources.push('jupiter tokens');
  D.trending = (trend || []).slice(0, it.trending || !coins.length ? 8 : 3); if (trend) D.sources.push('jupiter trending 5m');
  if (it.fresh) { D.fresh = (await recent().catch(() => [])).slice(0, 6); if (D.fresh.length) D.sources.push('jupiter recent'); }
  D.intent = it;
  return D;
}
function dataBlock(D) {
  const L = [`DATA (fetched ${D.at})`];
  L.push(D.sol ? `SOL price $${D.sol.price != null ? D.sol.price.toFixed(2) : '?'} (24h ${D.sol.ch24h ?? '?'}%)` : 'SOL price: unavailable');
  if (D.coins.length) { L.push('Coins the user asked about:'); D.coins.forEach(t => L.push('- ' + line(t) + ' | risk checks: ' + (t.checks.map(c => c.level + ': ' + c.text).join('; ') || 'none'))); }
  else if (D.intent.mints.length || D.intent.tickers.length) L.push('The coin the user asked about was not found on Jupiter.');
  if (D.trending.length) { L.push('Trending on Solana, last 5 minutes (Jupiter):'); D.trending.forEach((t, i) => L.push(`${i + 1}. ` + line(t))); }
  if (D.fresh && D.fresh.length) { L.push('Newest tokens Jupiter indexed:'); D.fresh.forEach(t => L.push('- ' + line(t))); }
  if (D.intent.size) L.push(`The user mentioned a size of ${D.intent.size} SOL.`);
  return L.join('\n');
}
function sanitize(p, D) {
  const msgs = (Array.isArray(p && p.messages) ? p.messages : []).map(m => ({ fren: String(m && m.fren || '').toLowerCase().trim(), text: clean(m && m.text, 280).replace(/https?:\/\/\S+/g, '') }))
    .filter(m => FRENS.includes(m.fren) && m.text).slice(0, 4);
  let trade = null; const t = p && p.trade;
  if (t && typeof t === 'object') {
    const known = [...D.coins, ...D.trending, ...(D.fresh || [])].find(c => c.mint === t.mint);
    let sol = num(t.sol); const asked = num(D.intent.size);
    if (known && sol && sol > 0) {
      sol = Math.min(sol, MAX_TRADE_SOL, asked || Infinity);
      trade = { side: t.side === 'sell' ? 'sell' : 'buy', mint: known.mint, symbol: known.symbol, decimals: known.decimals, sol: Math.round(sol * 1000) / 1000, verdict: known.verdict, icon: known.icon };
    }
  }
  return { messages: msgs, trade };
}
// best effort limits (per server instance): no store needed, resets when the instance does
const hits = new Map(); let day = { d: new Date().toISOString().slice(0, 10), n: 0 };
function limited(ip) {
  const today = new Date().toISOString().slice(0, 10); if (day.d !== today) day = { d: today, n: 0 };
  if (day.n >= DAILY) return 'the frens hit today\'s message cap. back tomorrow.';
  const now = Date.now(); const L = (hits.get(ip) || []).filter(t => now - t < 600000);
  if (L.length >= PER_IP) return 'slow down fren: too many messages in 10 minutes.';
  L.push(now); hits.set(ip, L); day.n++;
  if (hits.size > 5000) hits.clear();
  return null;
}
async function chat(b, ip) {
  const hist = (Array.isArray(b && b.messages) ? b.messages : []).slice(-10).map(m => ({ who: m.who === 'you' ? 'you' : (FRENS.includes(m.who) ? m.who : 'you'), text: clean(m.text, 500) })).filter(m => m.text);
  const last = [...hist].reverse().find(m => m.who === 'you');
  if (!last) throw new Error('say something first');
  const lim = limited(ip); if (lim) return { limited: true, messages: [{ fren: 'risk', text: lim }], trade: null };
  const D = await gather(last.text, b && b.mint);
  const user = `${dataBlock(D)}\n\nCHAT SO FAR:\n${hist.map(m => `${m.who}: ${m.text}`).join('\n')}\n\nWrite the frens' next messages as JSON.`;
  const data = { sol: D.sol, coins: D.coins, trending: D.trending.slice(0, 5), fresh: D.fresh || null, sources: D.sources, at: D.at };
  try {
    const { parsed, model: m } = await model([{ role: 'system', content: SYSTEM }, { role: 'user', content: user }]);
    const s = sanitize(parsed, D);
    if (!s.messages.length) throw new Error('empty answer');
    return { ...s, data, model: m };
  } catch (e) {
    const off = /no-gateway/.test(String(e.message));
    return { offline: true, reason: off ? 'The AI is not switched on for this deploy yet (Vercel AI Gateway).' : 'The model did not answer just now. The data below is live.', messages: [], trade: null, data };
  }
}

async function health() {
  const t = async (name, fn) => { const t0 = Date.now(); try { await fn(); return { name, ok: true, ms: Date.now() - t0 }; } catch (e) { return { name, ok: false, ms: Date.now() - t0, note: clean(e.message, 80) }; } };
  const R = await Promise.all([t('jupiter', () => solPrice()), t('jupiter trending', () => trending()), t('geckoterminal', () => fj(`${GT}/networks/solana/dexes?page=1`, {}, 6000))]);
  return { at: Date.now(), ai: !!gwToken(), models: MODELS, upstreams: R };
}

// ------------------------------------------------------------------ router
module.exports = async (req, res) => {
  const oidc = req.headers && req.headers['x-vercel-oidc-token']; if (oidc) OIDC = oidc;
  const u = new URL(req.url, 'http://x'), q = u.searchParams, a = q.get('a');
  const ip = String((req.headers && (req.headers['x-forwarded-for'] || req.headers['x-real-ip'])) || 'local').split(',')[0].trim();
  try {
    if (req.method === 'POST') {
      const b = await body(req);
      if (a === 'chat') return out(res, 200, await chat(b, ip));
      if (a === 'swap') return out(res, 200, await swap(b));
      if (a === 'send') return out(res, 200, await send(b));
      return out(res, 404, { error: 'unknown action' });
    }
    if (a === 'market') { const [sol, trend] = await Promise.all([solPrice().catch(() => null), trending().catch(() => null)]); return out(res, 200, { at: Date.now(), sol, trending: trend || [], ok: !!trend }, 'public, s-maxage=10, stale-while-revalidate=30'); }
    if (a === 'token') { const t = await token(q.get('q')); return t ? out(res, 200, t, 'public, s-maxage=15') : out(res, 404, { error: 'not found on Jupiter' }); }
    if (a === 'recent') return out(res, 200, { at: Date.now(), coins: await recent() }, 'public, s-maxage=10');
    if (a === 'candles') return out(res, 200, await candles(q.get('mint')), 'public, s-maxage=30');
    if (a === 'wallet') return out(res, 200, await wallet(q.get('addr')), 'private, max-age=10');
    if (a === 'quote') return out(res, 200, await quote(q));
    if (a === 'health') return out(res, 200, await health());
    return out(res, 404, { error: 'unknown action' });
  } catch (e) {
    return out(res, 502, { error: clean(e.message || 'upstream error', 160) });
  }
};
