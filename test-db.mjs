import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'node:fs'

const localEnv = Object.fromEntries(
  readFileSync(new URL('.env', import.meta.url), 'utf8')
    .split(/\r?\n/)
    .filter(line => line.trim() && !line.trim().startsWith('#'))
    .map(line => {
      const separator = line.indexOf('=')
      return separator < 0 ? [line.trim(), ''] : [line.slice(0, separator).trim(), line.slice(separator + 1).trim()]
    })
)
const supabaseUrl = process.env.VITE_SUPABASE_URL || localEnv.VITE_SUPABASE_URL
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || localEnv.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Configurează VITE_SUPABASE_URL și SUPABASE_SERVICE_ROLE_KEY în .env înainte de a verifica baza de date.')
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { autoRefreshToken: false, persistSession: false }
})
async function checkAccess() {
  const { data, error } = await supabase.from('profiles').select('id, role').limit(5)
  if (error) {
    console.error('Eroare conectare:', error)
  } else {
    console.log(`Succes! Acces DB confirmat cu Service Role. S-au gasit ${data.length} profile.`)
  }
}

checkAccess()

