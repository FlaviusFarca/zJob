import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://yokzdnkxvabnbyqzoopa.supabase.co'
const supabaseKey = 'sb_publishable_zC9WnQFLaa8cz-pGqDZt-g_B_oNXbsT'
const supabase = createClient(supabaseUrl, supabaseKey)

async function testQuery() {
  const { data, error } = await supabase
    .from('jobs')
    .select('*, companies!inner(name)')
    .eq('status', 'activ')

  console.log('Error:', error)
  console.log('Data count:', data?.length)
  console.dir(data, { depth: null })
}

testQuery()
