-- Replace this value with the user's UID from Supabase Authentication > Users.
do $$
declare
  owner_uid text := '547e14e9-d58f-4321-a293-e1bf28e34605';
  vehicle_owner_id uuid;
  inserted_count integer;
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'vehicles'
      and column_name = 'fleet_code'
  ) then
    raise exception 'Jalankan supabase/vehicles-fleet-sales.sql terlebih dahulu.';
  end if;

  begin
    vehicle_owner_id := owner_uid::uuid;
  exception
    when invalid_text_representation then
      raise exception 'Ganti owner_uid dengan UID pengguna dari Supabase Authentication > Users.';
  end;

  if not exists (select 1 from auth.users where id = vehicle_owner_id) then
    raise exception 'UID tidak ditemukan di auth.users. Salin UID akun yang benar dari Supabase Authentication > Users.';
  end if;

  insert into public.vehicles (owner_id, fleet_code, car_type, plate_number)
  values
    (vehicle_owner_id, 'MOB-002', 'INNOVA REBORN', 'BK 1614 AFG'),
    (vehicle_owner_id, 'MOB-003', 'ALL-NEW Avanza', 'BK 1695 AEW'),
    (vehicle_owner_id, 'MOB-004', 'ALL-NEW Avanza', 'BK 1226 AFS'),
    (vehicle_owner_id, 'MOB-005', 'ALL-NEW AVANZA', 'BK 1538 AGG'),
    (vehicle_owner_id, 'MOB-006', 'ALL-NEW AVANZA', 'BK 1833 AGO'),
    (vehicle_owner_id, 'MOB-007', 'INNOVA ZENIX G HY', 'BK 1034 AGO'),
    (vehicle_owner_id, 'MOB-009', 'Allnew Avanza', 'BK 1290 AHA'),
    (vehicle_owner_id, 'MOB-010', 'Toyota Fortuner', 'BK 1565 AEB'),
    (vehicle_owner_id, 'MOB-011', 'Agya / Brio', 'BK 1425 AFU'),
    (vehicle_owner_id, 'MOB-012', 'Toyota Zenix Q', 'B 1863 RYQ')
  on conflict do nothing;

  get diagnostics inserted_count = row_count;
  raise notice 'Berhasil menambahkan % mobil baru. Baris yang sudah ada dilewati.', inserted_count;
end
$$;
