# FRENS

Group chats where AI frens trade with you. Static site + one Vercel function (`api/frens.js`, Node 22). No build step, no database.

## Deploy (Vercel)

1. Push this folder to a GitHub repo and import it on Vercel (framework: Other). Deploy.
2. The AI: on Vercel the function signs in to **Vercel AI Gateway** with the project's OIDC token automatically.
   Check `https://<your-site>/api/frens?a=health` → `"ai": true`. If it says false, add an `AI_GATEWAY_API_KEY` env var.
3. At launch, fill in `assets/js/config.js`: `ca` (the $FRENS mint), `x` (your X link), `buildWallet` (where creator fees go). Push again.

## Optional env vars

| name | default | what |
|---|---|---|
| `FRENS_MODELS` | `openai/gpt-4.1-mini,google/gemini-2.5-flash-lite,openai/gpt-4o-mini,mistral/mistral-small,meta/llama-4-scout` | models tried in order |
| `FRENS_MAX_TRADE_SOL` | `1` | biggest draft the trader can make (keep `maxTradeSol` in config.js equal) |
| `FRENS_PER_IP` | `24` | chat messages per visitor per 10 minutes |
| `FRENS_DAILY_CAP` | `3000` | chat messages per server instance per day |
| `SOLANA_RPC` | publicnode | RPC used only to send transactions for wallets that can't send |

## What runs where

- Server (`/api/frens`): Jupiter Tokens v2, Price v3, Swap v1, Ultra holdings, GeckoTerminal, the AI Gateway call. Short caches (10–30 s).
- Browser: PumpPortal launch stream (`wss://pumpportal.fun/api/data`), Wallet Standard wallets, the three.js ribbon, GSAP + Lenis animations.
- The extension is built in the browser on download, with the site's own address baked in.

## Files

- `index.html` — the site · `docs.html` — full docs (served at `/docs`)
- `assets/js/` — `core.js` (helpers, faces, live data), `chat.js` (the frens chat), `app.js` (page, market, trade, wallet, extension), `wallet.js` (Wallet Standard), `ribbon.js` (hero), `config.js` (launch settings)
- `assets/vendor/` — three.js r170, GSAP 3.12.5 + ScrollTrigger, Lenis
- `assets/fonts/` — Geist + Geist Mono (OFL)
