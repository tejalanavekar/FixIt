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
    fullName: z.string().trim().max(100).optional()
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), 'No fields to update')

router.get('/', async (req: AuthedRequest, res: Response) => {
  const { data, error } = await supabase.from('users').select('username, email').eq('id', req.user!.dbId).maybeSingle()
  if (error) throw error
  res.json({
    username: data?.username ?? null,
    email: data?.email ?? req.user!.email ?? null
  })
})

router.patch('/', async (req: AuthedRequest, res: Response) => {
  const { username, fullName } = UpdateSchema.parse(req.body)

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

  res.json({ ok: true })
})

export default router
