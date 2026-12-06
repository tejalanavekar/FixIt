// Fail at startup with a readable message instead of a blank page and an
// opaque "supabaseUrl is required" deep inside the client.
function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Missing ${name}. Copy .env.example to .env.local and fill it in (or set it in your host's build settings).`)
  }
  return value
}

export const env = {
  supabaseUrl: required('VITE_SUPABASE_URL', import.meta.env.VITE_SUPABASE_URL),
  supabaseAnonKey: required('VITE_SUPABASE_ANON_KEY', import.meta.env.VITE_SUPABASE_ANON_KEY),
  // Same-origin by default so a reverse-proxied deploy needs no extra config.
  apiUrl: (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, ''),
  // Optional: unset means Sentry stays off, not an error.
  sentryDsn: import.meta.env.VITE_SENTRY_DSN as string | undefined
}
