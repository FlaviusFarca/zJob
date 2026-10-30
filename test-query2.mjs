import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://yokzdnkxvabnbyqzoopa.supabase.co'
const supabaseKey = 'sb_publishable_zC9WnQFLaa8cz-pGqDZt-g_B_oNXbsT'
const supabase = createClient(supabaseUrl, supabaseKey)

async function testQuery() {
  console.log('Querying jobs...')
  const { data: jobs, error: err1 } = await supabase
    .from('jobs')
    .select('*')
  console.log('Jobs:', err1, jobs?.length)

  console.log('Querying companies...')
  const { data: comps, error: err2 } = await supabase
    .from('companies')
    .select('*')
  console.log('Companies:', err2, comps?.length)
}

testQuery()
