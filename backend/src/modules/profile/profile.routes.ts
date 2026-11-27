// The browser holds only the anon key and row level security blocks it from the
// `users` table, so profile reads and writes go through here.
import { Router, Response } from 'express'
import { z } from 'zod'
import { requireAuth, AuthedRequest } from '../../middleware/auth.middleware'
import { supabase } from '../../config/db'
import { AppError } from '../../middleware/error.middleware'

const router = Router()
router.use(requireAuth)

const UpdateSchema = z
  .object({
    username: z.string().trim().min(2).max(32).optional(),
    fullName: z.string().trim().max(100).optional(),
    // Empty string clears the avatar back to the default initial.
    avatarUrl: z.string().trim().max(500).optional()
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), 'No fields to update')

router.get('/', async (req: AuthedRequest, res: Response) => {
  const { data, error } = await supabase
    .from('users')
    .select('username, email, avatar_url, created_at')
    .eq('id', req.user!.dbId)
    .maybeSingle()
  if (error) throw error
  res.json({
    username: data?.username ?? null,
    email: data?.email ?? req.user!.email ?? null,
    avatarUrl: data?.avatar_url ?? null,
    createdAt: data?.created_at ?? null
  })
})

router.patch('/', async (req: AuthedRequest, res: Response) => {
  const { username, fullName, avatarUrl } = UpdateSchema.parse(req.body)

  if (fullName !== undefined) {
    const { error } = await supabase.auth.admin.updateUserById(req.user!.authId, {
      user_metadata: { full_name: fullName }
    })
    if (error) throw error
  }

  if (username !== undefined) {
    const { error } = await supabase.from('users').update({ username }).eq('id', req.user!.dbId)
    // 23505 is Postgres' unique_violation: the username is taken.
    if (error?.code === '23505') throw new AppError(409, 'That username is already taken.', 'username_taken')
    if (error) throw error
  }

  if (avatarUrl !== undefined) {
    if (avatarUrl !== '') {
      try {
        new URL(avatarUrl)
      } catch {
        throw new AppError(400, 'Avatar must be a valid URL.')
      }
    }
    const { error } = await supabase
      .from('users')
      .update({ avatar_url: avatarUrl === '' ? null : avatarUrl })
      .eq('id', req.user!.dbId)
    if (error) throw error
  }

  res.json({ ok: true })
})

// Hard delete, not a soft-delete flag: every row the account owns is removed,
// child tables first, then the users row, then the Supabase auth account
// itself. dbId/authId come only from the verified token on req.user, never
// from the request body, so this can only ever delete the caller's own data.
router.delete('/', async (req: AuthedRequest, res: Response) => {
  const dbUserId = req.user!.dbId
  const authId = req.user!.authId

  const { data: sessions, error: sessionsReadError } = await supabase
    .from('learning_sessions')
    .select('id')
    .eq('user_id', dbUserId)
  if (sessionsReadError) throw sessionsReadError
  const sessionIds = (sessions ?? []).map((s) => s.id)

  let sandboxIds: string[] = []
  if (sessionIds.length > 0) {
    const { data: sandboxes, error: sandboxesReadError } = await supabase
      .from('sandboxes')
      .select('id')
      .in('session_id', sessionIds)
    if (sandboxesReadError) throw sandboxesReadError
    sandboxIds = (sandboxes ?? []).map((s) => s.id)
  }

  if (sandboxIds.length > 0) {
    const { error } = await supabase.from('attempts').delete().in('sandbox_id', sandboxIds)
    if (error) throw error
  }

  if (sessionIds.length > 0) {
    const { error } = await supabase.from('sandboxes').delete().in('session_id', sessionIds)
    if (error) throw error
  }

  {
    const { error } = await supabase.from('learning_sessions').delete().eq('user_id', dbUserId)
    if (error) throw error
  }

  {
    const { error } = await supabase.from('users').delete().eq('id', dbUserId)
    if (error) throw error
  }

  const { error: authDeleteError } = await supabase.auth.admin.deleteUser(authId)
  if (authDeleteError) throw authDeleteError

  res.status(204).end()
})

export default router
