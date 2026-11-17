// src/lib/jobActions.js
import { supabase } from './supabaseClient'

export async function duplicateJobListing(jobId, userId) {
  const { data: source, error: fetchError } = await supabase
    .from('jobs')
    .select('*')
    .eq('id', jobId)
    .single()

  if (fetchError) throw fetchError

  const {
    id: _id,
    created_at: _createdAt,
    updated_at: _updatedAt,
    ...rest
  } = source

  const { data: copy, error: insertError } = await supabase
    .from('jobs')
    .insert({
      ...rest,
      title: `${source.title} (Copie)`,
      posted_by: userId,
      status: 'suspendat',
    })
    .select()
    .single()

  if (insertError) throw insertError
  return copy
}

export async function updateJobStatus(jobId, nextStatus) {
  const { error } = await supabase
    .from('jobs')
    .update({ status: nextStatus })
    .eq('id', jobId)

  if (error) throw error
}