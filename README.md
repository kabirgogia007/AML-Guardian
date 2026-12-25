# AML Guardian

Explore simulated wallet activity in the Smurf Hunter dashboard. The React app draws a directed graph with D3, lets you look up individual wallet scores and shows all 25 demo wallets in the Ledger. No API key or Python installation is needed for this demo.

## Run the dashboard

Use Node.js 22.12+ or Node.js 24 with npm. Open a terminal in the extracted **AML-Guardian** folder, alongside `package.json` and `index.html`. Run every command below from that folder.

```sh
npm ci
npm run dev
```

Open [the dashboard](http://127.0.0.1:5173). Search for `WALLET_15` and press Enter to see a score of **13.17**. Click a node or open **Graph Explorer** to pan and zoom. **Ledger** opens the wallet list. On phones, tap a numbered node to inspect its wallet. Pinch to zoom or tap the expand arrow for Graph Explorer.

The first install requires internet access. Vite serves the JavaScript, Tailwind styles and fonts locally. Opening the HTML file directly skips the TypeScript build.

## Optional FastAPI backend

The Python service provides separate wallet endpoints and powers **AI Scan Analysis**. Leave Vite running and use a second terminal in the same folder. Use Python 3.11 or newer (tested on 3.12).

**macOS or Linux**

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

**Windows PowerShell**

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Check [service health](http://127.0.0.1:8000/health), browse [API docs](http://127.0.0.1:8000/docs) or open [a wallet explanation](http://127.0.0.1:8000/wallet/WALLET_015/explain).

### Enable Gemini scans

1. Copy `.env.example` to `.env` in the project root. Use `cp .env.example .env` on macOS or Linux, or `Copy-Item .env.example .env` in PowerShell.
2. Set `GEMINI_API_KEY` in the copy with a key from [Google AI Studio](https://aistudio.google.com/apikey). The default model is `gemini-3.1-flash-lite`. Set `GEMINI_MODEL` to another available model supporting structured JSON output if needed.
3. Restart FastAPI, then select **AI Scan Analysis**. Look under **Analysis Results** on Monitor. Without a key, the service returns HTTP 503 for scans and the wallet endpoints still work.

Vite forwards `/api/analyze` to FastAPI. A scan sends only numeric suspicion scores and directed pairs of array indices to Gemini. Wallet IDs stay in the browser. Calls may consume quota or incur charges. Keep the key on the server. Never commit `.env`, prefix the key with `VITE_` or put it in browser code.

This setup is for local use. Before exposing scans publicly, add authentication, rate limits and a trusted HTTPS reverse proxy, and update the allowed origins in `analysis.py`. A static deployment of `dist/` alone runs the dashboard without AI scans.

## Data and limitations

| Component | Data source | Example |
| --- | --- | --- |
| Dashboard | 25 demo scores in `constants.tsx` and simulated links from `graphProcessor.ts` | `WALLET_15` |
| Wallet API | 100 synthetic records in `wallet_scores.csv`, loaded by `data.py` | `WALLET_015` |

The two datasets use different score scales. The dashboard does not read the API's CSV. Running `python generate_data.py` **overwrites** that CSV with a new sample. Restart FastAPI to refresh its cache. No regeneration is needed to run the project.

The graph and AI summaries are for demonstration only. They cannot establish illicit activity. Choose **View connections** on a wallet with transfers to inspect its immediate neighbors. In **Ledger**, select a risk level and use **Export CSV** to download the displayed wallets.

## Build and test

```sh
npm run typecheck
npm run build
npm run preview
```

Open [the local preview](http://127.0.0.1:4173). Both Vite commands use fixed ports. Stop any conflicting process if a port is busy. Press Ctrl+C in the relevant terminal to stop a server.

With the Python environment activated, run `python -m unittest discover -s tests -v`. In PowerShell use `.\.venv\Scripts\python.exe -m unittest discover -s tests -v`. The tests use simulated Gemini responses and make no paid requests.
