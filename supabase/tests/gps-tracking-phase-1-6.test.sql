-- LOCAL/DISPOSABLE DATABASE ONLY.
-- Creates synthetic GPS fixtures inside a transaction and rolls them back.
-- Run through `supabase test db` with the local Supabase stack only.
-- The local-only gps.test_environment setting is checked before any fixture is created.
do $$
begin
  if current_setting('gps.test_environment', true) is distinct from 'disposable' then
    raise exception 'GPS SQL tests require the disposable local Supabase database.';
  end if;
end;
$$;

begin;

select plan(34);

create temporary table gps_phase_16_fixture (
  organization_id uuid not null,
  user_id uuid not null,
  original_role text not null,
  pending_session_id uuid not null,
  pending_hash text not null,
  active_session_id uuid not null,
  active_hash text not null,
  revoked_hash text not null,
  stopped_hash text not null,
  expired_hash text not null,
  inconsistent_hash text not null,
  old_point_id uuid not null,
  recent_point_id uuid not null
) on commit drop;

do $$
declare
  v_organization_id uuid;
  v_user_id uuid;
  v_role text;
  v_pending_id uuid := gen_random_uuid();
  v_active_id uuid := gen_random_uuid();
  v_revoked_id uuid := gen_random_uuid();
  v_stopped_id uuid := gen_random_uuid();
  v_expired_id uuid := gen_random_uuid();
  v_inconsistent_id uuid := gen_random_uuid();
  v_pending_hash text := md5(gen_random_uuid()::text) || md5(gen_random_uuid()::text);
  v_active_hash text := md5(gen_random_uuid()::text) || md5(gen_random_uuid()::text);
  v_revoked_hash text := md5(gen_random_uuid()::text) || md5(gen_random_uuid()::text);
  v_stopped_hash text := md5(gen_random_uuid()::text) || md5(gen_random_uuid()::text);
  v_expired_hash text := md5(gen_random_uuid()::text) || md5(gen_random_uuid()::text);
  v_inconsistent_hash text := md5(gen_random_uuid()::text) || md5(gen_random_uuid()::text);
  v_old_point_id uuid := gen_random_uuid();
  v_recent_point_id uuid := gen_random_uuid();
  v_terminal_start_at timestamptz;
  v_terminal_consent_at timestamptz;
begin
  select o.id, m.user_id, m.role
  into v_organization_id, v_user_id, v_role
  from public.organizations o
  join public.organization_memberships m on m.organization_id = o.id
  where o.slug = 'vrn'
    and m.status = 'active'
    and m.role in ('owner', 'admin')
  order by (m.role = 'owner') desc
  limit 1;

  if v_user_id is null then
    raise exception 'Local GPS tests require an active VRN owner/admin membership fixture.';
  end if;

  v_terminal_start_at := clock_timestamp() - interval '2 hours';
  v_terminal_consent_at := v_terminal_start_at + interval '1 minute';

  insert into public.gps_tracking_sessions (
    id, organization_id, customer_name, vehicle_label, start_at, end_at,
    token_hash, status, consent_at, consent_version, created_by, updated_at
  )
  values
    (v_pending_id, v_organization_id, 'GPS test fixture', 'TEST vehicle', null, null,
     v_pending_hash, 'pending', null, null, v_user_id, '2000-01-01T00:00:00Z'),
    (v_active_id, v_organization_id, 'GPS test fixture', 'TEST vehicle',
     clock_timestamp() - interval '1 hour', null, v_active_hash, 'active',
     clock_timestamp() - interval '1 hour', 'vrn-gps-consent-v1', v_user_id, now()),
    (v_revoked_id, v_organization_id, 'GPS test fixture', 'TEST vehicle',
     v_terminal_start_at, null, v_revoked_hash, 'revoked', v_terminal_consent_at,
     'vrn-gps-consent-v1', v_user_id, now()),
    (v_stopped_id, v_organization_id, 'GPS test fixture', 'TEST vehicle',
     v_terminal_start_at, null, v_stopped_hash, 'stopped', v_terminal_consent_at,
     'vrn-gps-consent-v1', v_user_id, now()),
    (v_expired_id, v_organization_id, 'GPS test fixture', 'TEST vehicle',
     v_terminal_start_at, null, v_expired_hash, 'expired', v_terminal_consent_at,
     'vrn-gps-consent-v1', v_user_id, now()),
    (v_inconsistent_id, v_organization_id, 'GPS test fixture', 'TEST vehicle',
     null, null, v_inconsistent_hash, 'active', null, null, v_user_id, now());

  insert into public.gps_location_points (
    id, session_id, latitude, longitude, accuracy, received_at
  )
  values
    (v_old_point_id, v_active_id, 0, 0, 5, clock_timestamp() - interval '8 days'),
    (v_recent_point_id, v_active_id, 0, 0, 5, clock_timestamp() - interval '6 days');

  insert into pg_temp.gps_phase_16_fixture values (
    v_organization_id, v_user_id, v_role, v_pending_id, v_pending_hash,
    v_active_id, v_active_hash, v_revoked_hash, v_stopped_hash, v_expired_hash,
    v_inconsistent_hash,
    v_old_point_id, v_recent_point_id
  );
end;
$$;

do $$
declare
  v_user_id uuid;
begin
  select user_id into v_user_id from pg_temp.gps_phase_16_fixture;
  perform set_config('request.jwt.claim.sub', v_user_id::text, true);
  perform set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', v_user_id, 'role', 'authenticated')::text,
    true
  );
end;
$$;

select is(
  (select count(*)::integer from public.gps_get_public_session(f.pending_hash)),
  1,
  'valid pending token returns metadata before consent'
) from pg_temp.gps_phase_16_fixture f;

select is(
  (select count(*)::integer from public.gps_get_public_session(f.active_hash)),
  1,
  'valid active token returns metadata'
) from pg_temp.gps_phase_16_fixture f;

select is(
  (select count(*)::integer from public.gps_get_public_session('not-a-token-hash')),
  0,
  'malformed token hash returns no metadata'
);

select is(
  (select count(*)::integer from public.gps_get_public_session(repeat('f', 64))),
  0,
  'unknown token returns no metadata'
);

select is(
  (select count(*)::integer
   from public.gps_tracking_sessions s
   join pg_temp.gps_phase_16_fixture f
     on s.token_hash = any(array[f.revoked_hash, f.stopped_hash, f.expired_hash])
   where (
       (s.token_hash = f.revoked_hash and s.status = 'revoked')
       or (s.token_hash = f.stopped_hash and s.status = 'stopped')
       or (s.token_hash = f.expired_hash and s.status = 'expired')
     )
     and s.end_at is null
     and s.start_at is not null
     and s.consent_at is not null
     and s.consent_version = 'vrn-gps-consent-v1'
     and s.start_at = (
       select min(s2.start_at)
       from public.gps_tracking_sessions s2
       where s2.token_hash = any(array[f.revoked_hash, f.stopped_hash, f.expired_hash])
     )
     and s.consent_at = (
       select min(s2.consent_at)
       from public.gps_tracking_sessions s2
       where s2.token_hash = any(array[f.revoked_hash, f.stopped_hash, f.expired_hash])
     )),
  3,
  'terminal fixtures have null end_at and identical, otherwise valid lifecycle timestamps'
) from pg_temp.gps_phase_16_fixture f;

select is(
  (select count(*)::integer from public.gps_get_public_session(f.revoked_hash)),
  0,
  'revoked token returns no metadata'
) from pg_temp.gps_phase_16_fixture f;

select is(
  (select count(*)::integer from public.gps_get_public_session(f.stopped_hash)),
  0,
  'stopped token returns no metadata'
) from pg_temp.gps_phase_16_fixture f;

select is(
  (select count(*)::integer from public.gps_get_public_session(f.expired_hash)),
  0,
  'expired token returns no metadata'
) from pg_temp.gps_phase_16_fixture f;

select is(
  (select count(*)::integer from public.gps_get_public_session(f.inconsistent_hash)),
  0,
  'active session with missing consent/start lifecycle fields returns no metadata'
) from pg_temp.gps_phase_16_fixture f;

select is(
  public.gps_is_manager(f.organization_id),
  true,
  'active owner membership is authorized'
) from pg_temp.gps_phase_16_fixture f;

do $$
begin
  update public.organization_memberships m
  set role = 'admin'
  from pg_temp.gps_phase_16_fixture f
  where m.organization_id = f.organization_id
    and m.user_id = f.user_id;
end;
$$;

select is(
  public.gps_is_manager(f.organization_id),
  true,
  'active admin membership is authorized'
) from pg_temp.gps_phase_16_fixture f;

do $$
begin
  update public.organization_memberships m
  set status = 'suspended'
  from pg_temp.gps_phase_16_fixture f
  where m.organization_id = f.organization_id
    and m.user_id = f.user_id;
end;
$$;

select is(
  public.gps_is_manager(f.organization_id),
  false,
  'suspended membership is not authorized'
) from pg_temp.gps_phase_16_fixture f;

select throws_ok(
  $$select public.gps_create_session(
      (select organization_id from pg_temp.gps_phase_16_fixture),
      'GPS test fixture', 'TEST vehicle', null,
      repeat('a', 64)
    )$$,
  '42501',
  'GPS_FORBIDDEN',
  'suspended membership cannot create a GPS session'
);

select throws_ok(
  $$select public.gps_revoke_session(
      (select pending_session_id from pg_temp.gps_phase_16_fixture)
    )$$,
  '42501',
  'GPS_FORBIDDEN',
  'suspended membership cannot revoke a GPS session'
);

select throws_ok(
  $$select public.gps_finish_session(
      (select pending_session_id from pg_temp.gps_phase_16_fixture)
    )$$,
  '42501',
  'GPS_FORBIDDEN',
  'suspended membership cannot finish a GPS session'
);

do $$
begin
  update public.organization_memberships m
  set role = f.original_role, status = 'active'
  from pg_temp.gps_phase_16_fixture f
  where m.organization_id = f.organization_id
    and m.user_id = f.user_id;
end;
$$;

select ok(
  public.gps_purge_location_points() >= 1,
  'purge removes points older than the retention window'
);

select is(
  (select count(*)::integer
   from public.gps_location_points p
   join pg_temp.gps_phase_16_fixture f on f.old_point_id = p.id),
  0,
  'purge removes the test point older than seven days'
);

select is(
  (select count(*)::integer
   from public.gps_location_points p
   join pg_temp.gps_phase_16_fixture f on f.recent_point_id = p.id),
  1,
  'purge preserves the test point newer than seven days'
);

select ok(
  exists (
    select 1 from public.gps_tracking_sessions s
    join pg_temp.gps_phase_16_fixture f on f.active_session_id = s.id
  ),
  'purge preserves session metadata'
);

select is(
  (select count(*)::integer from public.gps_get_public_session(f.active_hash)),
  1,
  'active session metadata remains available after point purge'
) from pg_temp.gps_phase_16_fixture f;

select is(
  has_function_privilege('anon', 'public.gps_get_public_session(text)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.gps_get_public_session(text)', 'EXECUTE')
    or not has_function_privilege('service_role', 'public.gps_get_public_session(text)', 'EXECUTE'),
  false,
  'public-session lookup is executable only by the server role'
);

select is(
  has_function_privilege('anon', 'public.gps_accept_consent(text, text)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.gps_accept_consent(text, text)', 'EXECUTE')
    or not has_function_privilege('service_role', 'public.gps_accept_consent(text, text)', 'EXECUTE'),
  false,
  'consent RPC is executable only by the server role'
);

select is(
  has_function_privilege('anon', 'public.gps_record_location(text, double precision, double precision, double precision)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.gps_record_location(text, double precision, double precision, double precision)', 'EXECUTE')
    or not has_function_privilege('service_role', 'public.gps_record_location(text, double precision, double precision, double precision)', 'EXECUTE'),
  false,
  'location RPC is executable only by the server role'
);

select is(
  has_function_privilege('anon', 'public.gps_stop_session(text)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.gps_stop_session(text)', 'EXECUTE')
    or not has_function_privilege('service_role', 'public.gps_stop_session(text)', 'EXECUTE'),
  false,
  'customer stop RPC is executable only by the server role'
);

select is(
  has_function_privilege('anon', 'public.gps_create_session(uuid, text, text, text, text)', 'EXECUTE')
    or not has_function_privilege('authenticated', 'public.gps_create_session(uuid, text, text, text, text)', 'EXECUTE'),
  false,
  'session creation is granted to authenticated administrators, not anon'
);

select is(
  has_function_privilege('anon', 'public.gps_revoke_session(uuid)', 'EXECUTE')
    or not has_function_privilege('authenticated', 'public.gps_revoke_session(uuid)', 'EXECUTE'),
  false,
  'session revocation is granted to authenticated administrators, not anon'
);

select is(
  has_function_privilege('anon', 'public.gps_finish_session(uuid)', 'EXECUTE')
    or not has_function_privilege('authenticated', 'public.gps_finish_session(uuid)', 'EXECUTE'),
  false,
  'session finish is granted to authenticated administrators, not anon'
);

select is(
  has_function_privilege('anon', 'public.gps_is_manager(uuid)', 'EXECUTE')
    or not has_function_privilege('authenticated', 'public.gps_is_manager(uuid)', 'EXECUTE'),
  false,
  'membership helper is granted to authenticated administrators, not anon'
);

select ok(
  not has_function_privilege('anon', 'public.gps_purge_location_points()', 'EXECUTE')
    and not has_function_privilege('authenticated', 'public.gps_purge_location_points()', 'EXECUTE')
    and not has_function_privilege('service_role', 'public.gps_purge_location_points()', 'EXECUTE')
    and has_function_privilege(current_user, 'public.gps_purge_location_points()', 'EXECUTE')
    and exists (
      select 1
      from pg_proc p
      join pg_roles r on r.oid = p.proowner
      where p.oid = 'public.gps_purge_location_points()'::regprocedure
        and r.rolname = current_user
    ),
  'purge is callable by its owner/scheduler role only'
);

select ok(
  not has_function_privilege('anon', 'public.gps_touch_updated_at()', 'EXECUTE')
    and not has_function_privilege('authenticated', 'public.gps_touch_updated_at()', 'EXECUTE')
    and not has_function_privilege('service_role', 'public.gps_touch_updated_at()', 'EXECUTE'),
  'trigger function has no direct EXECUTE grants'
);

select ok(
  exists (
    select 1 from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'gps_tracking_sessions'
      and t.tgname = 'gps_tracking_sessions_touch_updated_at'
      and not t.tgisinternal
  ),
  'updated_at trigger remains installed'
);

do $$
begin
  update public.gps_tracking_sessions s
  set notes = 'trigger test'
  from pg_temp.gps_phase_16_fixture f
  where s.id = f.pending_session_id;
end;
$$;

select ok(
  (select s.updated_at > '2000-01-01T00:00:00Z'::timestamptz
   from public.gps_tracking_sessions s
   join pg_temp.gps_phase_16_fixture f on f.pending_session_id = s.id),
  'updated_at trigger still updates the session timestamp'
);

do $$
begin
  perform cron.schedule(
    'gps-location-retention-purge',
    '*/15 * * * *',
    'select public.gps_purge_location_points();'
  );
  perform cron.schedule(
    'gps-location-retention-purge',
    '*/15 * * * *',
    'select public.gps_purge_location_points();'
  );
end;
$$;

select is(
  (select count(*)::integer from cron.job
   where jobname = 'gps-location-retention-purge'
     and schedule = '*/15 * * * *'
     and username = current_user
     and database = current_database()
     and command = 'select public.gps_purge_location_points();'
     and active),
  1,
  'repeated scheduling leaves one active job running as the purge owner'
);

select ok(
  to_regclass('cron.job_run_details') is not null,
  'cron run history is available to identify failed executions'
);

select * from finish();
rollback;
