-- Never trust user-editable signup metadata when assigning privileged roles.
-- Keep the trigger compatible with both profiles table variants in this project.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, first_name, last_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'first_name', ''),
    coalesce(new.raw_user_meta_data->>'last_name', ''),
    case
      when new.raw_user_meta_data->>'role' in ('candidat', 'angajator')
        then new.raw_user_meta_data->>'role'
      else 'candidat'
    end
  )
  on conflict (id) do nothing;

  return new;
end;
$$;
