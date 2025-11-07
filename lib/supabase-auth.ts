import { type User } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'

const getSupabase = () => createClient()

export interface Store {
  id: string
  name: string
  slug: string
  description: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface UserStore {
  id: string
  user_id: string
  store_id: string
  role: 'admin' | 'manager' | 'viewer'
  created_at: string
  store?: Store
}

export async function getCurrentUser(): Promise<User | null> {
  const supabase = getSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

export async function getUserStores(userId: string): Promise<UserStore[]> {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('user_stores')
    .select(`
      *,
      store:stores(*)
    `)
    .eq('user_id', userId)

  if (error) {
    console.error('Error fetching user stores:', error)
    return []
  }

  return data as UserStore[]
}

export async function signIn(email: string, password: string) {
  const supabase = getSupabase()
  return await supabase.auth.signInWithPassword({ email, password })
}

export async function signUp(email: string, password: string, fullName: string) {
  const supabase = getSupabase()
  return await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName
      }
    }
  })
}

export async function signOut() {
  const supabase = getSupabase()
  return await supabase.auth.signOut()
}
