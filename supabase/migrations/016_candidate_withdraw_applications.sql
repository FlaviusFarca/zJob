-- Let candidates withdraw applications that are still in progress.
create policy "Candidates can withdraw in-progress applications"
  on public.applications for delete
  using (
    candidate_id = auth.uid()
    and status in ('noua', 'vizualizata')
  );

grant delete on public.applications to authenticated;
