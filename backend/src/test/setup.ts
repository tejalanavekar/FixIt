// Fake config so env validation passes without a real .env in CI.
process.env.NODE_ENV = 'test'
process.env.SUPABASE_URL = 'https://test.supabase.co'
process.env.SUPABASE_ANON_KEY = 'test-anon-key'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key'
process.env.GROQ_API_KEY = 'test-groq-key'
process.env.CORS_ORIGIN = 'http://localhost:5173'
