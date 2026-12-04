-- Run after supabase/fleet-management.sql.
-- Tracks one-time self-drive delivery/pickup profit separately from customer billing.
begin;

alter table public.rental_bookings
  add column if not exists delivery_fee bigint not null default 0;

alter table public.rental_bookings
  drop constraint if exists rental_bookings_delivery_fee_check;

alter table public.rental_bookings
  add constraint rental_bookings_delivery_fee_check
    check (delivery_fee between 0 and 10000000000) not valid;

comment on column public.rental_bookings.delivery_fee is
  'Internal self-drive delivery/pickup profit; excluded from customer billing.';

commit;
