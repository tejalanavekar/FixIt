import '@testing-library/jest-dom/vitest'

// src/lib/env.ts throws when these are missing, so every test file needs them.
Object.assign(import.meta.env, {
  VITE_SUPABASE_URL: 'https://test.supabase.co',
  VITE_SUPABASE_ANON_KEY: 'test-anon-key',
  VITE_API_URL: 'http://localhost:5000'
})
