import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://yokzdnkxvabnbyqzoopa.supabase.co'
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inlva3pkbmt4dmFibmJ5cXpvb3BhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3OTk2NzE1NCwiZXhwIjoyMDk1NTQzMTU0fQ.1OyjOxXe6H9lpxyql-jfV20y_ezQreGgkkRNIjHgyg8'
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
