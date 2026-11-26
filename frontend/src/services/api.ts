import axios from 'axios'
import { supabase } from '../lib/supabase'
import { env } from '../lib/env'

export const apiClient = axios.create({
  baseURL: env.apiUrl,
  // Generation goes through an LLM; the server caps itself at 60s.
  timeout: 70_000
})

apiClient.interceptors.request.use(async (config) => {
  const { data: { session } } = await supabase.auth.getSession()
  if (session?.access_token) {
    config.headers.Authorization = `Bearer ${session.access_token}`
  }
  return config
})

apiClient.interceptors.response.use(undefined, async (error) => {
  // An expired access token is the common 401; one refresh is cheaper than
  // bouncing the user to the sign-in page mid-session.
  if (axios.isAxiosError(error) && error.response?.status === 401 && !(error.config as { _retried?: boolean })?._retried) {
    const { data } = await supabase.auth.refreshSession()
    if (data.session?.access_token && error.config) {
      ;(error.config as { _retried?: boolean })._retried = true
      error.config.headers.Authorization = `Bearer ${data.session.access_token}`
      return apiClient.request(error.config)
    }
  }
  return Promise.reject(error)
})

/** The server's own message when it sent one, otherwise a safe fallback. */
export function apiErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(error)) {
    if (error.code === 'ECONNABORTED') return 'That took too long. Please try again.'
    const data = error.response?.data as { error?: string } | undefined
    if (typeof data?.error === 'string') return data.error
    if (!error.response) return 'Cannot reach the server. Check your connection.'
  }
  return fallback
}
