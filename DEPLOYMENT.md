# Deploying FixIt

FixIt is two deployables: an Express API (`backend/`) and a static React bundle
(`frontend/`). Supabase holds auth and Postgres; Groq serves the model.

## 1. Supabase

1. Run `backend/supabase/schema.sql` once if the tables do not exist yet.
2. Run `backend/supabase/migrations/001_enable_rls.sql`.

   **This step is required.** The anon key is embedded in the frontend bundle,
   so until row level security is enabled anyone can read and write every row
   in `users`, `learning_sessions`, `sandboxes` and `attempts` through
   Supabase's public REST endpoint. The API uses the service-role key, which
   bypasses RLS, so enabling it changes nothing for the app.
3. Auth → URL configuration: set the site URL and redirect URLs to your
   frontend domain, or OAuth sign-in will bounce back to localhost.

## 2. Backend

Deploy the image (`backend/Dockerfile`) or run `npm ci && npm run build && npm start`
on Node 20+. Render, Railway, Fly.io and Cloud Run all work unchanged.

Environment variables — see `backend/.env.example`:

| Variable | Notes |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | Most hosts inject this |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Supabase → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only. Never expose to a browser |
| `GROQ_API_KEY` | https://console.groq.com/keys |
| `GROQ_MODEL` | Defaults to `openai/gpt-oss-120b` |
| `CORS_ORIGIN` | Comma-separated frontend origins, e.g. `https://fixit.app` |
| `AI_RATE_LIMIT_PER_HOUR` | Per-user generation cap, default 30 |
| `REDIS_URL` | Optional. Without it, rate limits reset per process — running N instances multiplies the effective cap by N. Set this before scaling past one instance (Render, Railway, Upstash all have a one-click add-on). A Redis outage fails open (rate limiting is skipped, not a 500). |
| `SENTRY_DSN` | Optional. Without it, errors are logged to the console only. sentry.io → New Project → Node/Express. |

Probes: `GET /api/health` (liveness, no dependencies) and
`GET /api/health/ready` (checks Supabase, returns 503 when it is down). Point
the platform's health check at `/api/health` so a Supabase blip does not cause
a restart loop.

## 3. Frontend

Static build, any CDN host. `frontend/vercel.json` carries the SPA rewrite and
cache headers for Vercel; on Netlify add `public/_redirects` with
`/* /index.html 200`, and on nginx use `try_files $uri /index.html`. Without
that rewrite, reloading `/playground` returns 404.

Build-time variables (public, baked into the bundle):
`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_URL`, and optionally
`VITE_SENTRY_DSN` (sentry.io → New Project → React; a separate DSN from the
backend's).

Set `VITE_API_URL` to the backend's public URL, and add that frontend origin to
the backend's `CORS_ORIGIN`.

## 4. Pipeline

- `.github/workflows/ci.yml` — typecheck, test and build both apps on every push
  and pull request, plus a backend image build.
- `.github/workflows/deploy.yml` — on green CI on `main`, pushes
  `ghcr.io/<owner>/<repo>/fixit-backend` and then, if the matching secret is
  set, calls the host deploy hook and deploys the frontend:
  - `RENDER_DEPLOY_HOOK` — backend rollout URL
  - `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` — frontend

  Steps without their secret are skipped, so the workflow is safe to merge
  before the hosts exist.

## 5. Model upkeep

Groq retires open models on a few months' notice; `llama-3.3-70b-versatile`
was shut down on 2026-08-16. The model id is config, not code: check
https://console.groq.com/docs/deprecations, then change `GROQ_MODEL` and
restart. A retired id surfaces as HTTP 503 `ai_model_unavailable`, and
`curl https://api.groq.com/openai/v1/models -H "Authorization: Bearer $GROQ_API_KEY"`
lists what your key can still call.

## 6. Not covered yet

- No metrics/tracing beyond Sentry's own (OpenTelemetry) are wired up.
- Branch protection and the CI workflow's `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY`/`VITE_API_URL` repo variables need to be set once in GitHub settings (see the CI workflow file for exact names).
