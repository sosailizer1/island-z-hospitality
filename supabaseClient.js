import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = 'https://vuhtuarmgemjcblkjkeg.supabase.co'
const SUPABASE_ANON_KEY = 'sb_publishable_VUqQvbY1DHMeSTVyVYAQpg_vb43b4Fj'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)