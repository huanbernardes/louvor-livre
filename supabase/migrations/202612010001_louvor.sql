-- Run ONLY in a new, dedicated Louvor Livre project, separate from other apps.
create table if not exists public.louvor_store (
  id text primary key check (id = 'main'),
  revision bigint not null default 0,
  payload jsonb not null check (payload->>'format' = '1'),
  updated_at timestamptz not null default now()
);
alter table public.louvor_store enable row level security;
revoke all on public.louvor_store from anon, authenticated;
grant select on public.louvor_store to service_role;
insert into public.louvor_store (id, payload)
values ('main', '{"format":1,"users":[],"bands":[],"media":[],"sessions":{},"attempts":{}}'::jsonb)
on conflict (id) do nothing;

create or replace function public.louvor_compare_and_swap(expected_revision bigint, next_payload jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.louvor_store
     set payload = next_payload, revision = revision + 1, updated_at = now()
   where id = 'main' and revision = expected_revision;
  return found;
end;
$$;
revoke all on function public.louvor_compare_and_swap(bigint, jsonb) from public, anon, authenticated;
grant execute on function public.louvor_compare_and_swap(bigint, jsonb) to service_role;

-- Private audio; access is issued by the authenticated application API.
insert into storage.buckets (id, name, public, file_size_limit)
values ('louvor-audio', 'louvor-audio', false, 50000000)
on conflict (id) do update set public = false, file_size_limit = 50000000;
