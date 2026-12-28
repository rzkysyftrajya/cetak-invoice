-- Additive standalone GPS foundation.
-- Run only after reviewing this migration; it has not been applied to production.
begin;

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_at timestamptz not null default now(),
  constraint organizations_name_key unique (name)
);

create table if not exists public.organization_memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'staff')),
  status text not null default 'active' check (status in ('active', 'suspended')),
  created_at timestamptz not null default now(),
  constraint organization_memberships_org_user_key unique (organization_id, user_id)
);

do $$
declare
  v_organization_id uuid;
begin
  if not exists (
    select 1
    from auth.users u
    where u.id = '547e14e9-d58f-4321-a293-e1bf28e34605'::uuid
      and u.email = 'vickyrentcarnusantara@users.cetak-invoice.invalid'
      and u.confirmed_at is not null
      and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now())
  ) then
    raise exception 'GPS owner Auth account is missing, inactive, or does not match the reviewed identity.';
  end if;

  insert into public.organizations (name, slug)
  values ('PT VICKY RENTAL NUSANTARA', 'vrn')
  on conflict (slug) do nothing;

  select o.id into v_organization_id
  from public.organizations o
  where o.slug = 'vrn' and o.name = 'PT VICKY RENTAL NUSANTARA';

  if v_organization_id is null then
    raise exception 'The existing VRN organization slug is bound to a different organization.';
  end if;

  insert into public.organization_memberships (organization_id, user_id, role, status)
  values (
    v_organization_id,
    '547e14e9-d58f-4321-a293-e1bf28e34605'::uuid,
    'owner',
    'active'
  )
  on conflict (organization_id, user_id) do nothing;

  if not exists (
    select 1
    from public.organization_memberships m
    where m.organization_id = v_organization_id
      and m.user_id = '547e14e9-d58f-4321-a293-e1bf28e34605'::uuid
      and m.role = 'owner'
      and m.status = 'active'
  ) then
    raise exception 'The existing VRN owner membership conflicts with the reviewed owner assignment.';
  end if;
end;
$$;

create table if not exists public.gps_tracking_sessions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  customer_name text not null check (length(trim(customer_name)) between 1 and 120),
  vehicle_label text not null check (length(trim(vehicle_label)) between 1 and 100),
  start_at timestamptz,
  end_at timestamptz,
  notes text check (notes is null or length(trim(notes)) <= 1000),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  status text not null default 'pending'
    check (status in ('pending', 'active', 'stopped', 'revoked', 'expired')),
  consent_at timestamptz,
  consent_version text,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint gps_tracking_sessions_window_check
    check (start_at is null or end_at is null or end_at > start_at),
  constraint gps_tracking_sessions_consent_check
    check ((consent_at is null) = (consent_version is null))
);

create table if not exists public.gps_location_points (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.gps_tracking_sessions(id) on delete cascade,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  accuracy double precision not null check (accuracy between 0 and 1000),
  received_at timestamptz not null default clock_timestamp()
);

create index if not exists organization_memberships_user_status_idx
  on public.organization_memberships (user_id, status, organization_id);
create index if not exists gps_tracking_sessions_org_status_start_idx
  on public.gps_tracking_sessions (organization_id, status, start_at, end_at);
create index if not exists gps_tracking_sessions_created_by_idx
  on public.gps_tracking_sessions (created_by, created_at desc);
create index if not exists gps_location_points_session_received_idx
  on public.gps_location_points (session_id, received_at desc);
create index if not exists gps_location_points_received_idx
  on public.gps_location_points (received_at);

create or replace function public.gps_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

drop trigger if exists gps_tracking_sessions_touch_updated_at
  on public.gps_tracking_sessions;
create trigger gps_tracking_sessions_touch_updated_at
  before update on public.gps_tracking_sessions
  for each row execute function public.gps_touch_updated_at();

alter table public.organizations enable row level security;
alter table public.organization_memberships enable row level security;
alter table public.gps_tracking_sessions enable row level security;
alter table public.gps_location_points enable row level security;

revoke all on table public.organizations from public, anon, authenticated;
revoke all on table public.organization_memberships from public, anon, authenticated;
revoke all on table public.gps_tracking_sessions from public, anon, authenticated;
revoke all on table public.gps_location_points from public, anon, authenticated;
grant select on table public.organizations to authenticated;
grant select on table public.organization_memberships to authenticated;
grant select on table public.gps_tracking_sessions to authenticated;
grant select on table public.gps_location_points to authenticated;

drop policy if exists organizations_select_active_members on public.organizations;
create policy organizations_select_active_members
  on public.organizations for select to authenticated
  using (exists (
    select 1
    from public.organization_memberships m
    where m.organization_id = organizations.id
      and m.user_id = auth.uid()
      and m.status = 'active'
  ));

drop policy if exists memberships_select_self on public.organization_memberships;
create policy memberships_select_self
  on public.organization_memberships for select to authenticated
  using (user_id = auth.uid());

create or replace function public.gps_is_manager(p_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_memberships m
    where m.organization_id = p_organization_id
      and m.user_id = auth.uid()
      and m.status = 'active'
      and m.role in ('owner', 'admin')
  );
$$;

revoke all on function public.gps_is_manager(uuid) from public, anon;
grant execute on function public.gps_is_manager(uuid) to authenticated;

drop policy if exists gps_sessions_select_managers on public.gps_tracking_sessions;
create policy gps_sessions_select_managers
  on public.gps_tracking_sessions for select to authenticated
  using (public.gps_is_manager(organization_id));

drop policy if exists gps_points_select_managers on public.gps_location_points;
create policy gps_points_select_managers
  on public.gps_location_points for select to authenticated
  using (exists (
    select 1
    from public.gps_tracking_sessions s
    where s.id = gps_location_points.session_id
      and public.gps_is_manager(s.organization_id)
  ));

create or replace function public.gps_create_session(
  p_organization_id uuid,
  p_customer_name text,
  p_vehicle_label text,
  p_notes text,
  p_token_hash text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session_id uuid;
begin
  if auth.uid() is null or not public.gps_is_manager(p_organization_id) then
    raise exception using errcode = '42501', message = 'GPS_FORBIDDEN';
  end if;
  if p_customer_name is null or length(trim(p_customer_name)) not between 1 and 120
    or p_vehicle_label is null or length(trim(p_vehicle_label)) not between 1 and 100
    or (p_notes is not null and length(trim(p_notes)) > 1000)
    or p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$'
  then
    raise exception using errcode = '22023', message = 'GPS_INVALID_PAYLOAD';
  end if;

  insert into public.gps_tracking_sessions (
    organization_id, customer_name, vehicle_label, notes,
    token_hash, status, created_by
  )
  values (
    p_organization_id, trim(p_customer_name), trim(p_vehicle_label),
    nullif(trim(p_notes), ''), p_token_hash, 'pending', auth.uid()
  )
  returning id into v_session_id;

  return v_session_id;
end;
$$;

create or replace function public.gps_get_public_session(p_token_hash text)
returns table (
  id uuid,
  customer_name text,
  vehicle_label text,
  start_at timestamptz,
  end_at timestamptz,
  status text,
  consent_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    return;
  end if;

  return query
  select s.id, s.customer_name, s.vehicle_label, s.start_at, s.end_at, s.status, s.consent_at
  from public.gps_tracking_sessions s
  where s.token_hash = p_token_hash;
end;
$$;

create or replace function public.gps_accept_consent(
  p_token_hash text,
  p_consent_version text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$'
    or p_consent_version <> 'vrn-gps-consent-v1'
  then
    raise exception using errcode = '22023', message = 'GPS_INVALID_PAYLOAD';
  end if;

  update public.gps_tracking_sessions s
  set status = 'active',
      start_at = clock_timestamp(),
      consent_at = clock_timestamp(),
      consent_version = p_consent_version
  where s.token_hash = p_token_hash
    and s.status = 'pending';

  return found;
end;
$$;

create or replace function public.gps_record_location(
  p_token_hash text,
  p_latitude double precision,
  p_longitude double precision,
  p_accuracy double precision
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.gps_tracking_sessions%rowtype;
  v_last_received_at timestamptz;
  v_received_at timestamptz := clock_timestamp();
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$'
    or p_latitude is null or p_latitude not between -90 and 90
    or p_longitude is null or p_longitude not between -180 and 180
    or p_accuracy is null or p_accuracy not between 0 and 1000
  then
    raise exception using errcode = '22023', message = 'GPS_INVALID_PAYLOAD';
  end if;

  select s.* into v_session
  from public.gps_tracking_sessions s
  where s.token_hash = p_token_hash
  for update;

  if not found or v_session.status <> 'active' or v_session.consent_at is null
    or v_session.start_at is null
  then
    raise exception using errcode = 'P0001', message = 'GPS_SESSION_UNAVAILABLE';
  end if;

  select p.received_at into v_last_received_at
  from public.gps_location_points p
  where p.session_id = v_session.id
  order by p.received_at desc
  limit 1;

  if v_last_received_at is not null
    and v_received_at < v_last_received_at + interval '8 seconds'
  then
    raise exception using errcode = 'P0001', message = 'GPS_RATE_LIMITED';
  end if;

  insert into public.gps_location_points (
    session_id, latitude, longitude, accuracy, received_at
  )
  values (
    v_session.id, p_latitude, p_longitude, p_accuracy, v_received_at
  );

  return v_received_at;
end;
$$;

create or replace function public.gps_stop_session(p_token_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception using errcode = '22023', message = 'GPS_INVALID_PAYLOAD';
  end if;

  update public.gps_tracking_sessions s
  set status = 'stopped',
      end_at = clock_timestamp(),
      updated_at = clock_timestamp()
  where s.token_hash = p_token_hash
    and s.status in ('pending', 'active');

  return found;
end;
$$;

create or replace function public.gps_revoke_session(p_session_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.gps_tracking_sessions s
  set status = 'revoked',
      end_at = clock_timestamp(),
      updated_at = clock_timestamp()
  where s.id = p_session_id
    and s.status in ('pending', 'active')
    and public.gps_is_manager(s.organization_id);

  if not found and auth.uid() is not null and not exists (
    select 1 from public.gps_tracking_sessions s
    where s.id = p_session_id and public.gps_is_manager(s.organization_id)
  ) then
    raise exception using errcode = '42501', message = 'GPS_FORBIDDEN';
  end if;

  return found;
end;
$$;

create or replace function public.gps_finish_session(p_session_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.gps_tracking_sessions s
  set status = 'stopped',
      end_at = clock_timestamp(),
      updated_at = clock_timestamp()
  where s.id = p_session_id
    and s.status in ('pending', 'active')
    and public.gps_is_manager(s.organization_id);

  if not found and auth.uid() is not null and not exists (
    select 1 from public.gps_tracking_sessions s
    where s.id = p_session_id and public.gps_is_manager(s.organization_id)
  ) then
    raise exception using errcode = '42501', message = 'GPS_FORBIDDEN';
  end if;

  return found;
end;
$$;

revoke all on function public.gps_create_session(uuid, text, text, text, text)
  from public, anon;
revoke all on function public.gps_get_public_session(text) from public, anon, authenticated;
revoke all on function public.gps_accept_consent(text, text) from public, anon, authenticated;
revoke all on function public.gps_record_location(text, double precision, double precision, double precision)
  from public, anon, authenticated;
revoke all on function public.gps_stop_session(text) from public, anon, authenticated;
revoke all on function public.gps_revoke_session(uuid) from public, anon;
revoke all on function public.gps_finish_session(uuid) from public, anon;

grant execute on function public.gps_create_session(uuid, text, text, text, text)
  to authenticated;
grant execute on function public.gps_get_public_session(text) to service_role;
grant execute on function public.gps_accept_consent(text, text) to service_role;
grant execute on function public.gps_record_location(text, double precision, double precision, double precision)
  to service_role;
grant execute on function public.gps_stop_session(text) to service_role;
grant execute on function public.gps_revoke_session(uuid) to authenticated;
grant execute on function public.gps_finish_session(uuid) to authenticated;

commit;
