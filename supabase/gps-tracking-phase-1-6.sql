-- Forward-only GPS hardening patch for the already-created GPS foundation.
-- NOT APPLIED. Do not run the old foundation SQL again or register this as an
-- applied baseline until the live schema has been reconciled deliberately.
begin;

do $preflight$
declare
  v_item record;
  v_function_oid oid;
  v_function_owner oid;
  v_function_def text;
  v_result_type text;
  v_result_shape text;
  v_returns_set boolean;
  v_security_definer boolean;
  v_function_config text[];
  v_input_arg_names text[];
  v_current_role_oid oid;
  v_purge_owner oid;
  v_policy_qual text;
  v_token text;
begin
  select r.oid into v_current_role_oid
  from pg_roles r
  where r.rolname = current_user;

  if v_current_role_oid is null then
    raise exception 'Could not resolve the migration role; refusing GPS hardening.';
  end if;

  if current_user in ('anon', 'authenticated', 'service_role', 'authenticator') then
    raise exception 'GPS preflight failed: use a trusted migration role, not an API role, as function/scheduler owner.';
  end if;

  for v_item in
    select * from (values
      ('organizations', 'id', 'uuid', 'NO'),
      ('organizations', 'name', 'text', 'NO'),
      ('organizations', 'slug', 'text', 'NO'),
      ('organizations', 'created_at', 'timestamptz', 'NO'),
      ('organization_memberships', 'id', 'uuid', 'NO'),
      ('organization_memberships', 'organization_id', 'uuid', 'NO'),
      ('organization_memberships', 'user_id', 'uuid', 'NO'),
      ('organization_memberships', 'role', 'text', 'NO'),
      ('organization_memberships', 'status', 'text', 'NO'),
      ('organization_memberships', 'created_at', 'timestamptz', 'NO'),
      ('gps_tracking_sessions', 'id', 'uuid', 'NO'),
      ('gps_tracking_sessions', 'organization_id', 'uuid', 'NO'),
      ('gps_tracking_sessions', 'customer_name', 'text', 'NO'),
      ('gps_tracking_sessions', 'vehicle_label', 'text', 'NO'),
      ('gps_tracking_sessions', 'start_at', 'timestamptz', 'YES'),
      ('gps_tracking_sessions', 'end_at', 'timestamptz', 'YES'),
      ('gps_tracking_sessions', 'notes', 'text', 'YES'),
      ('gps_tracking_sessions', 'token_hash', 'text', 'NO'),
      ('gps_tracking_sessions', 'status', 'text', 'NO'),
      ('gps_tracking_sessions', 'consent_at', 'timestamptz', 'YES'),
      ('gps_tracking_sessions', 'consent_version', 'text', 'YES'),
      ('gps_tracking_sessions', 'created_by', 'uuid', 'NO'),
      ('gps_tracking_sessions', 'created_at', 'timestamptz', 'NO'),
      ('gps_tracking_sessions', 'updated_at', 'timestamptz', 'NO'),
      ('gps_location_points', 'id', 'uuid', 'NO'),
      ('gps_location_points', 'session_id', 'uuid', 'NO'),
      ('gps_location_points', 'latitude', 'float8', 'NO'),
      ('gps_location_points', 'longitude', 'float8', 'NO'),
      ('gps_location_points', 'accuracy', 'float8', 'NO'),
      ('gps_location_points', 'received_at', 'timestamptz', 'NO')
    ) as required(table_name, column_name, udt_name, is_nullable)
  loop
    if not exists (
      select 1
      from information_schema.columns c
      where c.table_schema = 'public'
        and c.table_name = v_item.table_name
        and c.column_name = v_item.column_name
        and c.udt_name = v_item.udt_name
        and c.is_nullable = v_item.is_nullable
    ) then
      raise exception 'GPS preflight failed: public.%.% must be % and nullable=%',
        v_item.table_name, v_item.column_name, v_item.udt_name, v_item.is_nullable;
    end if;
  end loop;

  for v_item in
    select * from (values
      ('organizations', 'organizations_pkey', 'p', null::text[]),
      ('organizations', 'organizations_slug_key', 'u', array['slug']::text[]),
      ('organizations', 'organizations_name_key', 'u', array['name']::text[]),
      ('organization_memberships', 'organization_memberships_pkey', 'p', null::text[]),
      ('organization_memberships', 'organization_memberships_org_user_key', 'u',
        array['organization_id', 'user_id']::text[]),
      ('organization_memberships', 'organization_memberships_role_check', 'c',
        array['owner', 'admin', 'staff']::text[]),
      ('organization_memberships', 'organization_memberships_status_check', 'c',
        array['active', 'suspended']::text[]),
      ('gps_tracking_sessions', 'gps_tracking_sessions_pkey', 'p', null::text[]),
      ('gps_tracking_sessions', 'gps_tracking_sessions_token_hash_key', 'u',
        array['token_hash']::text[]),
      ('gps_tracking_sessions', 'gps_tracking_sessions_token_hash_check', 'c',
        array['token_hash', '^[0-9a-f]{64}$']::text[]),
      ('gps_tracking_sessions', 'gps_tracking_sessions_status_check', 'c',
        array['pending', 'active', 'stopped', 'revoked', 'expired']::text[]),
      ('gps_tracking_sessions', 'gps_tracking_sessions_window_check', 'c',
        array['start_at', 'end_at', '>']::text[]),
      ('gps_tracking_sessions', 'gps_tracking_sessions_consent_check', 'c',
        array['consent_at', 'consent_version', 'is null']::text[]),
      ('gps_location_points', 'gps_location_points_pkey', 'p', null::text[]),
      ('gps_location_points', 'gps_location_points_latitude_check', 'c',
        array['latitude', '-90', '90']::text[]),
      ('gps_location_points', 'gps_location_points_longitude_check', 'c',
        array['longitude', '-180', '180']::text[]),
      ('gps_location_points', 'gps_location_points_accuracy_check', 'c',
        array['accuracy', '0', '1000']::text[])
    ) as required(table_name, constraint_name, constraint_type, definition_tokens)
  loop
    if not exists (
      select 1
      from pg_constraint c
      join pg_class t on t.oid = c.conrelid
      join pg_namespace n on n.oid = t.relnamespace
      where n.nspname = 'public'
        and t.relname = v_item.table_name
        and c.conname = v_item.constraint_name
        and c.contype::text = v_item.constraint_type
    ) then
      raise exception 'GPS preflight failed: required constraint public.%.% is missing or has the wrong type',
        v_item.table_name, v_item.constraint_name;
    end if;

    if v_item.definition_tokens is not null then
      select lower(pg_get_constraintdef(c.oid)) into v_function_def
      from pg_constraint c
      join pg_class t on t.oid = c.conrelid
      join pg_namespace n on n.oid = t.relnamespace
      where n.nspname = 'public'
        and t.relname = v_item.table_name
        and c.conname = v_item.constraint_name;

      foreach v_token in array v_item.definition_tokens
      loop
        if position(lower(v_token) in coalesce(v_function_def, '')) = 0 then
          raise exception 'GPS preflight failed: constraint public.%.% does not contain required definition token %',
            v_item.table_name, v_item.constraint_name, v_token;
        end if;
      end loop;
    end if;
  end loop;

  for v_item in
    select * from (values
      ('organization_memberships', 'organization_memberships_organization_id_fkey', 'public', 'organizations', 'c'),
      ('organization_memberships', 'organization_memberships_user_id_fkey', 'auth', 'users', 'c'),
      ('gps_tracking_sessions', 'gps_tracking_sessions_organization_id_fkey', 'public', 'organizations', 'r'),
      ('gps_tracking_sessions', 'gps_tracking_sessions_created_by_fkey', 'auth', 'users', 'r'),
      ('gps_location_points', 'gps_location_points_session_id_fkey', 'public', 'gps_tracking_sessions', 'c')
    ) as required(table_name, constraint_name, target_schema, target_table, delete_action)
  loop
    if not exists (
      select 1
      from pg_constraint c
      join pg_class t on t.oid = c.conrelid
      join pg_namespace n on n.oid = t.relnamespace
      join pg_class target on target.oid = c.confrelid
      join pg_namespace target_ns on target_ns.oid = target.relnamespace
      where n.nspname = 'public'
        and t.relname = v_item.table_name
        and c.conname = v_item.constraint_name
        and c.contype::text = 'f'
        and target_ns.nspname = v_item.target_schema
        and target.relname = v_item.target_table
        and c.confdeltype::text = v_item.delete_action
    ) then
      raise exception 'GPS preflight failed: foreign key public.%.% has unexpected target or delete behavior',
        v_item.table_name, v_item.constraint_name;
    end if;
  end loop;

  for v_item in
    select * from (values
      ('organization_memberships_user_status_idx', 'organization_memberships', array['user_id', 'status', 'organization_id']::text[]),
      ('gps_tracking_sessions_org_status_start_idx', 'gps_tracking_sessions', array['organization_id', 'status', 'start_at', 'end_at']::text[]),
      ('gps_tracking_sessions_created_by_idx', 'gps_tracking_sessions', array['created_by', 'created_at']::text[]),
      ('gps_location_points_session_received_idx', 'gps_location_points', array['session_id', 'received_at']::text[]),
      ('gps_location_points_received_idx', 'gps_location_points', array['received_at']::text[])
    ) as required(index_name, table_name, definition_tokens)
  loop
    if not exists (
      select 1
      from pg_index i
      join pg_class idx on idx.oid = i.indexrelid
      join pg_class tbl on tbl.oid = i.indrelid
      join pg_namespace n on n.oid = tbl.relnamespace
      where n.nspname = 'public'
        and tbl.relname = v_item.table_name
        and idx.relname = v_item.index_name
        and i.indisvalid
        and i.indisready
    ) then
      raise exception 'GPS preflight failed: required valid index public.% is missing',
        v_item.index_name;
    end if;

    select lower(pg_get_indexdef(i.indexrelid)) into v_function_def
    from pg_index i
    join pg_class idx on idx.oid = i.indexrelid
    join pg_namespace idx_ns on idx_ns.oid = idx.relnamespace
    where idx_ns.nspname = 'public'
      and idx.relname = v_item.index_name;

    foreach v_token in array v_item.definition_tokens
    loop
      if position(lower(v_token) in coalesce(v_function_def, '')) = 0 then
        raise exception 'GPS preflight failed: index public.% does not contain required column %',
          v_item.index_name, v_token;
      end if;
    end loop;
  end loop;

  for v_item in
    select * from (values
      ('organizations', 'organizations_select_active_members',
        array['organization_memberships', 'auth.uid()', 'active']::text[]),
      ('organization_memberships', 'memberships_select_self',
        array['user_id', 'auth.uid()']::text[]),
      ('gps_tracking_sessions', 'gps_sessions_select_managers',
        array['gps_is_manager']::text[]),
      ('gps_location_points', 'gps_points_select_managers',
        array['gps_is_manager', 'gps_tracking_sessions']::text[])
    ) as required(table_name, policy_name, required_tokens)
  loop
    select lower(coalesce(p.qual, '')) into v_policy_qual
    from pg_policies p
    where p.schemaname = 'public'
      and p.tablename = v_item.table_name
      and p.policyname = v_item.policy_name
      and p.cmd = 'SELECT'
      and p.roles = array['authenticated']::name[];

    if not found then
      raise exception 'GPS preflight failed: expected authenticated SELECT policy public.%.% is missing or has unexpected roles',
        v_item.table_name, v_item.policy_name;
    end if;

    foreach v_token in array v_item.required_tokens
    loop
      if position(lower(v_token) in coalesce(v_policy_qual, '')) = 0 then
        raise exception 'GPS preflight failed: policy public.%.% is missing required predicate %',
          v_item.table_name, v_item.policy_name, v_token;
      end if;
    end loop;
  end loop;

  if exists (
    select 1
    from pg_class t
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname in (
        'organizations', 'organization_memberships',
        'gps_tracking_sessions', 'gps_location_points'
      )
      and not t.relrowsecurity
  ) then
    raise exception 'GPS preflight failed: RLS must be enabled on every organization and GPS table.';
  end if;

  if exists (
    select 1 from pg_policies p
    where p.schemaname = 'public'
      and p.tablename in (
        'organizations', 'organization_memberships',
        'gps_tracking_sessions', 'gps_location_points'
      )
      and p.roles && array['anon', 'public']::name[]
  ) then
    raise exception 'GPS preflight failed: an anon or PUBLIC policy exists on an organization or GPS table.';
  end if;

  for v_item in
    select unnest(array[
      'public.organizations',
      'public.organization_memberships',
      'public.gps_tracking_sessions',
      'public.gps_location_points'
    ]) as table_name
  loop
    if has_table_privilege('anon', v_item.table_name, 'SELECT')
      or has_table_privilege('anon', v_item.table_name, 'INSERT')
      or has_table_privilege('anon', v_item.table_name, 'UPDATE')
      or has_table_privilege('anon', v_item.table_name, 'DELETE')
      or has_table_privilege('anon', v_item.table_name, 'TRUNCATE')
      or has_table_privilege('anon', v_item.table_name, 'REFERENCES')
      or has_table_privilege('anon', v_item.table_name, 'TRIGGER')
    then
      raise exception 'GPS preflight failed: anon has a direct table privilege on %',
        v_item.table_name;
    end if;

    if not has_table_privilege('authenticated', v_item.table_name, 'SELECT') then
      raise exception 'GPS preflight failed: authenticated is missing required SELECT on %',
        v_item.table_name;
    end if;
  end loop;

  for v_item in
    select * from (values
      ('public.gps_is_manager(uuid)', true, 'boolean', false, 'authenticated',
        array['p_organization_id']::text[]),
      ('public.gps_create_session(uuid, text, text, text, text)', true, 'uuid', false, 'authenticated',
        array['p_organization_id', 'p_customer_name', 'p_vehicle_label', 'p_notes', 'p_token_hash']::text[]),
      ('public.gps_get_public_session(text)', true, 'record', true, 'service',
        array['p_token_hash']::text[]),
      ('public.gps_accept_consent(text, text)', true, 'boolean', false, 'service',
        array['p_token_hash', 'p_consent_version']::text[]),
      ('public.gps_record_location(text, double precision, double precision, double precision)', true,
        'timestamp with time zone', false, 'service',
        array['p_token_hash', 'p_latitude', 'p_longitude', 'p_accuracy']::text[]),
      ('public.gps_stop_session(text)', true, 'boolean', false, 'service',
        array['p_token_hash']::text[]),
      ('public.gps_revoke_session(uuid)', true, 'boolean', false, 'authenticated',
        array['p_session_id']::text[]),
      ('public.gps_finish_session(uuid)', true, 'boolean', false, 'authenticated',
        array['p_session_id']::text[]),
      ('public.gps_touch_updated_at()', false, 'trigger', false, 'trigger',
        array[]::text[])
    ) as expected(signature, security_definer, result_type, returns_set, access_mode, argument_names)
  loop
    v_function_oid := to_regprocedure(v_item.signature);
    if v_function_oid is null then
      raise exception 'GPS preflight failed: expected function signature % is missing',
        v_item.signature;
    end if;

    select p.proowner, p.prosecdef, p.proconfig, format_type(p.prorettype, null), p.proretset,
      coalesce(p.proargnames[1:p.pronargs], array[]::text[])
    into v_function_owner, v_security_definer, v_function_config, v_result_type, v_returns_set,
      v_input_arg_names
    from pg_proc p
    where p.oid = v_function_oid;

    if v_function_owner is distinct from v_current_role_oid
      or v_security_definer is distinct from v_item.security_definer
      or v_result_type is distinct from v_item.result_type
      or v_returns_set is distinct from v_item.returns_set
    then
      raise exception 'GPS preflight failed: function % has an unexpected owner, security, or return definition',
        v_item.signature;
    end if;

    if v_input_arg_names is distinct from v_item.argument_names then
      raise exception 'GPS preflight failed: function % has unexpected input parameter names',
        v_item.signature;
    end if;

    if array_position(coalesce(v_function_config, array[]::text[]), 'search_path=""') is null then
      raise exception 'GPS preflight failed: function % must have an empty search_path',
        v_item.signature;
    end if;

    if v_item.access_mode = 'service' then
      if has_function_privilege('anon', v_function_oid, 'EXECUTE')
        or has_function_privilege('authenticated', v_function_oid, 'EXECUTE')
        or not has_function_privilege('service_role', v_function_oid, 'EXECUTE')
      then
        raise exception 'GPS preflight failed: customer function % has unexpected EXECUTE grants',
          v_item.signature;
      end if;
    elsif v_item.access_mode = 'authenticated' then
      if has_function_privilege('anon', v_function_oid, 'EXECUTE')
        or not has_function_privilege('authenticated', v_function_oid, 'EXECUTE')
      then
        raise exception 'GPS preflight failed: admin function % has unexpected EXECUTE grants',
          v_item.signature;
      end if;
    end if;
  end loop;

  select replace(lower(pg_get_function_result(
    to_regprocedure('public.gps_get_public_session(text)')
  )), ' ', '')
  into v_result_shape;
  if v_result_shape is distinct from
    'table(iduuid,customer_nametext,vehicle_labeltext,start_attimestampwithtimezone,end_attimestampwithtimezone,statustext,consent_attimestampwithtimezone)'
  then
    raise exception 'GPS preflight failed: gps_get_public_session return columns do not match the application contract.';
  end if;

  for v_item in
    select unnest(array[
      'public.gps_create_session(uuid, text, text, text, text)',
      'public.gps_revoke_session(uuid)',
      'public.gps_finish_session(uuid)'
    ]) as signature
  loop
    v_function_oid := to_regprocedure(v_item.signature);
    select pg_get_functiondef(v_function_oid) into v_function_def;
    if position('gps_is_manager' in lower(v_function_def)) = 0 then
      raise exception 'GPS preflight failed: admin function % does not check organization membership',
        v_item.signature;
    end if;
  end loop;

  select pg_get_functiondef(to_regprocedure('public.gps_is_manager(uuid)'))
  into v_function_def;
  if position('auth.uid()' in lower(v_function_def)) = 0
    or position('status = ''active''' in lower(v_function_def)) = 0
    or position('owner' in lower(v_function_def)) = 0
    or position('admin' in lower(v_function_def)) = 0
  then
    raise exception 'GPS preflight failed: gps_is_manager does not enforce an active owner/admin membership.';
  end if;

  if not exists (
    select 1
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'gps_tracking_sessions'
      and t.tgname = 'gps_tracking_sessions_touch_updated_at'
      and not t.tgisinternal
      and t.tgenabled <> 'D'
      and position('gps_touch_updated_at' in lower(pg_get_triggerdef(t.oid))) > 0
  ) then
    raise exception 'GPS preflight failed: updated_at trigger is missing, disabled, or has unexpected function.';
  end if;

  if to_regprocedure('public.gps_purge_location_points()') is not null then
    v_function_oid := to_regprocedure('public.gps_purge_location_points()');
    select p.proowner, p.prosecdef, p.proconfig, format_type(p.prorettype, null)
    into v_purge_owner, v_security_definer, v_function_config, v_result_type
    from pg_proc p
    where p.oid = v_function_oid;

    if v_purge_owner <> v_current_role_oid
      or not v_security_definer
      or v_result_type <> 'bigint'
      or array_position(coalesce(v_function_config, array[]::text[]), 'search_path=""') is null
      or has_function_privilege('anon', v_function_oid, 'EXECUTE')
      or has_function_privilege('authenticated', v_function_oid, 'EXECUTE')
      or has_function_privilege('service_role', v_function_oid, 'EXECUTE')
    then
      raise exception 'GPS preflight failed: existing purge function owner, security, search_path, or grants are unsafe.';
    end if;
  end if;

  if exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'gps_purge_location_points'
      and p.oid <> coalesce(to_regprocedure('public.gps_purge_location_points()'), 0::oid)
  ) then
    raise exception 'GPS preflight failed: unexpected overloaded gps_purge_location_points function exists.';
  end if;

  if not exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    raise exception 'pg_cron is unavailable; configure and verify an external scheduler instead.';
  end if;
end;
$preflight$;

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
  where s.token_hash = p_token_hash
    and s.end_at is null
    and (
      (
        s.status = 'pending'
        and s.start_at is null
        and s.consent_at is null
        and s.consent_version is null
      )
      or (
        s.status = 'active'
        and s.start_at is not null
        and s.consent_at is not null
        and s.consent_version is not null
      )
    );
end;
$$;

revoke all on function public.gps_get_public_session(text)
  from public, anon, authenticated;
grant execute on function public.gps_get_public_session(text) to service_role;

revoke all on function public.gps_touch_updated_at()
  from public, anon, authenticated, service_role;

create or replace function public.gps_purge_location_points()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted_count bigint;
begin
  delete from public.gps_location_points
  where received_at < clock_timestamp() - interval '7 days';

  get diagnostics v_deleted_count = row_count;
  return v_deleted_count;
end;
$$;

revoke all on function public.gps_purge_location_points()
  from public, anon, authenticated, service_role;

do $postflight$
declare
  v_function_oid oid;
  v_current_role_oid oid;
begin
  select r.oid into v_current_role_oid
  from pg_roles r
  where r.rolname = current_user;

  if has_function_privilege('anon', 'public.gps_get_public_session(text)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.gps_get_public_session(text)', 'EXECUTE')
    or not has_function_privilege('service_role', 'public.gps_get_public_session(text)', 'EXECUTE')
  then
    raise exception 'GPS postflight failed: public-session lookup EXECUTE grants are incorrect.';
  end if;

  if has_function_privilege('anon', 'public.gps_accept_consent(text, text)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.gps_accept_consent(text, text)', 'EXECUTE')
    or not has_function_privilege('service_role', 'public.gps_accept_consent(text, text)', 'EXECUTE')
    or has_function_privilege('anon', 'public.gps_record_location(text, double precision, double precision, double precision)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.gps_record_location(text, double precision, double precision, double precision)', 'EXECUTE')
    or not has_function_privilege('service_role', 'public.gps_record_location(text, double precision, double precision, double precision)', 'EXECUTE')
    or has_function_privilege('anon', 'public.gps_stop_session(text)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.gps_stop_session(text)', 'EXECUTE')
    or not has_function_privilege('service_role', 'public.gps_stop_session(text)', 'EXECUTE')
  then
    raise exception 'GPS postflight failed: customer function EXECUTE grants are incorrect.';
  end if;

  if has_function_privilege('anon', 'public.gps_create_session(uuid, text, text, text, text)', 'EXECUTE')
    or not has_function_privilege('authenticated', 'public.gps_create_session(uuid, text, text, text, text)', 'EXECUTE')
    or has_function_privilege('anon', 'public.gps_revoke_session(uuid)', 'EXECUTE')
    or not has_function_privilege('authenticated', 'public.gps_revoke_session(uuid)', 'EXECUTE')
    or has_function_privilege('anon', 'public.gps_finish_session(uuid)', 'EXECUTE')
    or not has_function_privilege('authenticated', 'public.gps_finish_session(uuid)', 'EXECUTE')
  then
    raise exception 'GPS postflight failed: admin function EXECUTE grants are incorrect.';
  end if;

  if has_function_privilege('anon', 'public.gps_touch_updated_at()', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.gps_touch_updated_at()', 'EXECUTE')
    or has_function_privilege('service_role', 'public.gps_touch_updated_at()', 'EXECUTE')
  then
    raise exception 'GPS postflight failed: trigger function still has direct EXECUTE grants.';
  end if;

  v_function_oid := to_regprocedure('public.gps_purge_location_points()');
  if v_function_oid is null
    or not has_function_privilege(current_user, v_function_oid, 'EXECUTE')
    or has_function_privilege('anon', v_function_oid, 'EXECUTE')
    or has_function_privilege('authenticated', v_function_oid, 'EXECUTE')
    or has_function_privilege('service_role', v_function_oid, 'EXECUTE')
    or not exists (
      select 1 from pg_proc p
      where p.oid = v_function_oid
        and p.proowner = v_current_role_oid
        and p.prosecdef
        and coalesce(p.proconfig, array[]::text[]) @> array['search_path=""']::text[]
    )
  then
    raise exception 'GPS postflight failed: purge function must be owner-only SECURITY DEFINER with empty search_path.';
  end if;
end;
$postflight$;

create extension if not exists pg_cron;

do $scheduler_preflight$
begin
  if to_regnamespace('cron') is null
    or to_regclass('cron.job') is null
    or to_regclass('cron.job_run_details') is null
  then
    raise exception 'pg_cron is installed but cron schema/job history tables are unavailable.';
  end if;

  if not has_schema_privilege(current_user, 'cron', 'USAGE')
    or not has_table_privilege(current_user, 'cron.job', 'SELECT')
    or not has_table_privilege(current_user, 'cron.job_run_details', 'SELECT')
    or to_regprocedure('cron.schedule(text, text, text)') is null
    or not has_function_privilege(current_user, 'cron.schedule(text, text, text)', 'EXECUTE')
    or not has_function_privilege(current_user, 'public.gps_purge_location_points()', 'EXECUTE')
  then
    raise exception 'pg_cron preflight failed: migration role cannot schedule, verify runs, or execute the purge function.';
  end if;

  if exists (
    select 1
    from cron.job
    where jobname = 'gps-location-retention-purge'
      and username <> current_user
  ) then
    raise exception 'A retention job with this name belongs to another role; manual scheduler reconciliation is required.';
  end if;
end;
$scheduler_preflight$;

-- Scheduling the same name as the same role updates the existing job on rerun.
select cron.schedule(
  'gps-location-retention-purge',
  '*/15 * * * *',
  'select public.gps_purge_location_points();'
);

do $scheduler_postflight$
declare
  v_function_oid oid;
  v_function_owner oid;
  v_job_count integer;
begin
  v_function_oid := to_regprocedure('public.gps_purge_location_points()');
  select p.proowner into v_function_owner
  from pg_proc p
  where p.oid = v_function_oid;

  select count(*) into v_job_count
  from cron.job j
  where j.jobname = 'gps-location-retention-purge';

  if v_job_count <> 1
    or not exists (
      select 1
      from cron.job j
      join pg_roles r on r.rolname = j.username
      where j.jobname = 'gps-location-retention-purge'
        and j.schedule = '*/15 * * * *'
        and j.command = 'select public.gps_purge_location_points();'
        and j.active
        and j.database = current_database()
        and j.username = current_user
        and r.oid = v_function_owner
    )
  then
    raise exception 'GPS scheduler postflight failed: exactly one active job must run as the purge function owner in this database.';
  end if;
end;
$scheduler_postflight$;

-- Retention is best-effort on this 15-minute schedule; scheduler outages delay purge.
-- Verify configuration:
-- select jobid, username, database, schedule, command, active
-- from cron.job where jobname = 'gps-location-retention-purge';
-- Verify successful runs and detect failures (no successful run means retention is unverified):
-- select j.jobid, j.username, r.status, r.return_message, r.start_time, r.end_time
-- from cron.job j
-- left join cron.job_run_details r using (jobid)
-- where j.jobname = 'gps-location-retention-purge'
-- order by r.start_time desc nulls last
-- limit 20;

commit;
