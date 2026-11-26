// Verifies the Supabase access token sent as "Authorization: Bearer <token>" and attaches the user to the request.
import { Request, Response, NextFunction } from 'express'
import { supabase } from '../config/db'

export interface AuthedRequest extends Request {
  user?: { authId: string; email: string | undefined; dbId: string }
}

// Row level security blocks the browser from `users`, so this is the only place a
// profile row is created — for OAuth and email/password sign-ups alike. The
// username the sign-up form collected arrives in the auth user's metadata.
async function getOrCreateDbUserId(
  authId: string,
  email: string | undefined,
  metadataUsername?: unknown
): Promise<string> {
  const { data: existing } = await supabase.from('users').select('id').eq('auth_id', authId).maybeSingle()
  if (existing) return existing.id

  const chosen = typeof metadataUsername === 'string' ? metadataUsername.trim() : ''
  const username = chosen
    ? `${chosen.slice(0, 24)}-${authId.slice(0, 4)}`
    : `${(email?.split('@')[0] || 'user').slice(0, 24)}-${authId.slice(0, 8)}`
  const { data: created, error } = await supabase
    .from('users')
    .insert({ auth_id: authId, username, email: email ?? `${authId}@unknown.local` })
    .select('id')
    .single()

  // Two concurrent first requests from the same new user both miss the select
  // above; the loser hits the auth_id unique constraint, so re-read instead.
  if (error) {
    const { data: raced } = await supabase.from('users').select('id').eq('auth_id', authId).maybeSingle()
    if (raced) return raced.id
    throw error
  }
  return created.id
}

export const requireAuth = async (req: AuthedRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null

  if (!token) {
    return res.status(401).json({ error: 'Missing access token' })
  }

  try {
    const { data, error } = await supabase.auth.getUser(token)

    if (error || !data.user) {
      return res.status(401).json({ error: 'Invalid or expired session' })
    }

    const dbId = await getOrCreateDbUserId(data.user.id, data.user.email, data.user.user_metadata?.username)
    req.user = { authId: data.user.id, email: data.user.email, dbId }
    next()
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Failed to resolve user profile' })
  }
}
