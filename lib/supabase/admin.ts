import { createClient } from '@supabase/supabase-js'

// ※このクライアントは Server Component / Server Actions 専用です（クライアント側では絶対に import しないでください）
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  )
}
