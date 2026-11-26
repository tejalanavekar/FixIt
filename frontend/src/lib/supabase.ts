import { createClient } from '@supabase/supabase-js'
import { env } from './env'

export const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey)

// In frontend we use import.meta.env to access environment variables
// In backend we use process.env to access environment variables
