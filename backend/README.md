# OmniClaw Backend Adapter

FastAPI adapter that normalizes responses from the official Python package `omniclaw`.

## 1) Setup

```powershell
cd E:\hackathon\omniclaw-main-demo
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements.txt
Copy-Item backend\.env.example backend\.env
```

Fill `backend/.env` with real values (minimum: `CIRCLE_API_KEY`, usually `CIRCLE_WALLET_ID` for payments).

## 2) Run backend

```powershell
uvicorn backend.main:app --port 8090 --reload
```

## 3) Routes

- `GET /health`
- `GET /config/status`
- `GET /balance`
- `GET /transactions`
- `POST /inspect`
- `POST /pay`
- `POST /guards/budget`
- `POST /guards/recipient`
- `POST /seller/start-demo`
- `POST /deposit`
- `POST /withdraw`

Every route returns normalized JSON:

```json
{
  "ok": true,
  "unavailable": false,
  "blocked": false,
  "error": null,
  "data": {}
}
```

## 4) Seller demo mode

The backend supports starting a seller gate using CLI serve mode via `POST /seller/start-demo`.

Windows-safe command (manual):

```powershell
omniclaw-cli serve --price 0.01 --endpoint /ping --exec "python -c \"import json; print(json.dumps({'pong': True}))\"" --port 8000
```

If CLI seller startup is unavailable in your shell, backend returns a clear simulated label:

`Seller response simulated; payment path uses official OmniClaw SDK.`

## 5) Notes

- Secrets stay server-side only.
- ArcScan link is returned only when a real tx hash exists.
- Deposit/withdraw are disabled by API when the installed SDK does not expose those methods.
- This adapter blocks `app.stripe.com` in demo policy checks by default.
- Optional judge-proof mode:
  - Set `OMNICLAW_FORCE_ONCHAIN_PROOF=true`
  - Set `OMNICLAW_PROOF_RECIPIENT=0x...`
  - When endpoint payment falls back to custodial mode, adapter executes a second onchain proof transfer and returns its tx hash/ArcScan link.
