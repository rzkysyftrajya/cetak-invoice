begin;

alter table public.vehicles
  add column if not exists fleet_code text,
  drop constraint if exists vehicles_status_check;

alter table public.vehicles
  add constraint vehicles_status_check
    check (status in ('Tersedia', 'Disewa', 'Servis', 'Terjual')) not valid;

create unique index if not exists vehicles_owner_fleet_code_key
  on public.vehicles (owner_id, fleet_code)
  where fleet_code is not null;

create table if not exists public.vehicle_sales (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete restrict,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sale_date date not null,
  buyer_name text not null check (length(trim(buyer_name)) > 0),
  sale_price bigint not null check (sale_price between 0 and 10000000000),
  cost_basis bigint not null check (cost_basis between 0 and 10000000000),
  notes text,
  created_at timestamptz not null default now(),
  constraint vehicle_sales_owner_vehicle_key unique (owner_id, vehicle_id)
);

create index if not exists vehicle_sales_owner_sale_date_idx
  on public.vehicle_sales (owner_id, sale_date desc);

alter table public.vehicle_sales enable row level security;

drop policy if exists "owners all vehicle sales" on public.vehicle_sales;
create policy "owners all vehicle sales" on public.vehicle_sales
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

grant select, insert, update, delete on public.vehicle_sales to authenticated;

create or replace function public.mark_vehicle_sold_after_sale()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.owner_id <> auth.uid() then
    raise exception 'Penjualan harus dimiliki akun yang sedang masuk';
  end if;

  if exists (
    select 1
    from public.rental_bookings
    where vehicle_id = new.vehicle_id
      and booking_status in ('Booking', 'Berjalan')
      and payment_status <> 'Dibatalkan'
      and end_date >= new.sale_date
  ) then
    raise exception 'Mobil masih memiliki jadwal rental yang belum selesai';
  end if;

  update public.vehicles
  set status = 'Terjual'
  where id = new.vehicle_id
    and owner_id = new.owner_id
    and status <> 'Terjual';

  if not found then
    raise exception 'Mobil tidak ditemukan atau sudah terjual';
  end if;

  return new;
end;
$$;

drop trigger if exists vehicle_sales_mark_vehicle_sold on public.vehicle_sales;
create trigger vehicle_sales_mark_vehicle_sold
  before insert on public.vehicle_sales
  for each row execute function public.mark_vehicle_sold_after_sale();

commit;
