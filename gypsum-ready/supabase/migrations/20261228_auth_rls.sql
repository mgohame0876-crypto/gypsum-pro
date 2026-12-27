create table public.staff (
  id uuid primary key references auth.users(id) on delete restrict,
  full_name text not null, phone text not null unique, job_title text not null default '',
  role text not null default 'worker' check (role in ('owner','admin','worker')),
  can_manage_staff boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.job_calculations (
  id uuid primary key default gen_random_uuid(),
  job_name text not null, created_by uuid not null references public.staff(id),
  assigned_to uuid not null references public.staff(id),
  status text not null default 'new' check (status in ('new','in_progress','done')),
  worker_notes text not null default '',
  input_json jsonb not null, result_json jsonb not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.calculator_settings (
  id text primary key default 'default', assumptions_json jsonb not null,
  pricing_json jsonb not null, updated_at timestamptz not null default now()
);
create function public.my_role() returns text language sql stable security definer set search_path = '' as
$$ select role from public.staff where id = auth.uid() and is_active $$;

create function public.guard_job() returns trigger language plpgsql set search_path = '' as $$
begin
  if public.my_role() = 'worker' and
     (to_jsonb(new) - array['status','worker_notes','updated_at']) is distinct from
     (to_jsonb(old) - array['status','worker_notes','updated_at'])
  then raise exception 'workers may change status and notes only'; end if;
  new.updated_at = now(); return new;
end $$;
create trigger guard_job before update on public.job_calculations for each row execute function public.guard_job();

alter table public.staff enable row level security;
alter table public.job_calculations enable row level security;
alter table public.calculator_settings enable row level security;
revoke all on public.staff, public.job_calculations, public.calculator_settings from anon, authenticated;
grant select on public.staff to authenticated;
grant select, insert, update, delete on public.job_calculations to authenticated;
grant select, insert, update on public.calculator_settings to authenticated;
grant all on public.staff, public.job_calculations, public.calculator_settings to service_role;

-- staff is written only by the server route (service role)
create policy staff_read on public.staff for select to authenticated
  using (public.my_role() in ('owner','admin') or id = auth.uid());
create policy jobs_read on public.job_calculations for select to authenticated
  using (public.my_role() in ('owner','admin') or (public.my_role() = 'worker' and assigned_to = auth.uid()));
create policy jobs_add on public.job_calculations for insert to authenticated
  with check (created_by = auth.uid() and (public.my_role() in ('owner','admin') or (public.my_role() = 'worker' and assigned_to = auth.uid())));
create policy jobs_edit on public.job_calculations for update to authenticated
  using (public.my_role() in ('owner','admin') or (public.my_role() = 'worker' and assigned_to = auth.uid()))
  with check (public.my_role() is not null);
create policy jobs_delete on public.job_calculations for delete to authenticated
  using (public.my_role() in ('owner','admin'));
create policy settings_read on public.calculator_settings for select to authenticated using (public.my_role() is not null);
create policy settings_add on public.calculator_settings for insert to authenticated with check (public.my_role() in ('owner','admin'));
create policy settings_edit on public.calculator_settings for update to authenticated
  using (public.my_role() in ('owner','admin')) with check (public.my_role() in ('owner','admin'));
