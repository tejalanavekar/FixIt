-- Lock the tables down to the backend.
--
-- The anon key ships inside the frontend bundle, so with RLS disabled anyone can
-- read and write every row through Supabase's REST endpoint. The frontend only
-- ever uses Supabase for auth; all table access goes through this API with the
-- service-role key, which bypasses RLS. Enabling RLS with no policies therefore
-- blocks anon/authenticated clients completely and changes nothing for the API.
--
-- Run once against production (Supabase SQL editor or `supabase db push`).

alter table public.users            enable row level security;
alter table public.learning_sessions enable row level security;
alter table public.sandboxes         enable row level security;
alter table public.attempts          enable row level security;

-- Belt and braces: drop the implicit grants the API roles get on new tables.
revoke all on public.users            from anon, authenticated;
revoke all on public.learning_sessions from anon, authenticated;
revoke all on public.sandboxes         from anon, authenticated;
revoke all on public.attempts          from anon, authenticated;
