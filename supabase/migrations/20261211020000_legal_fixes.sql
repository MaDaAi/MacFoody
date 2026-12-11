-- Legal/privacy fixes (2026-12-11)

-- 1. Public usernames must not reveal the email address. New accounts get a random handle;
--    handles that were derived from the email local part and never changed are replaced.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  uni uuid;
begin
  select id into uni from public.universities where split_part(new.email, '@', 2) = any(email_domains) limit 1;
  insert into public.profiles (id, username, university_id, verified_student)
  values (new.id, 'student_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10), uni,
          uni is not null and new.email_confirmed_at is not null);
  return new;
end;
$$;

update public.profiles p
set username = 'student_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)
from auth.users u
where u.id = p.id
  and p.username = left(
        case when char_length(regexp_replace(lower(split_part(u.email, '@', 1)), '[^a-z0-9_]', '', 'g')) < 3 then 'student'
             else regexp_replace(lower(split_part(u.email, '@', 1)), '[^a-z0-9_]', '', 'g') end, 16)
      || '_' || substr(md5(u.id::text), 1, 5);

-- 2. Record which version of the terms each account accepted (append-only, private to the user).
create table public.terms_acceptances (
  user_id uuid not null references public.profiles(id) on delete cascade,
  version text not null check (version ~ '^\d{4}-\d{2}-\d{2}$'),
  accepted_at timestamptz not null default now(),
  primary key (user_id, version)
);
alter table public.terms_acceptances enable row level security;
create policy "own acceptances readable" on public.terms_acceptances for select using (user_id = auth.uid());
create policy "record own acceptance" on public.terms_acceptances for insert with check (user_id = auth.uid());
revoke all on public.terms_acceptances from anon;
grant select, insert on public.terms_acceptances to authenticated;

create or replace function private.terms_acceptance_server_fields() returns trigger
language plpgsql as $$
begin
  new.accepted_at := now();
  return new;
end;
$$;
create trigger terms_acceptances_server_fields before insert on public.terms_acceptances
  for each row execute function private.terms_acceptance_server_fields();
revoke execute on function private.terms_acceptance_server_fields() from public, anon, authenticated;

-- 3. Copyright complaints about uploaded photos or reviews (Copyright Act notice-and-notice).
alter type public.report_kind add value if not exists 'copyright';
