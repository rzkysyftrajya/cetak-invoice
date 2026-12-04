-- Run after supabase/fleet-management.sql.
-- Allows Medan rentals and prevents overlapping active schedules per owned unit.
begin;

alter table public.rental_bookings
  drop constraint if exists rental_bookings_outside_medan_city_check,
  drop constraint if exists rental_bookings_city_check;

alter table public.rental_bookings
  add constraint rental_bookings_city_check
    check (
      length(trim(city)) > 0
      and lower(trim(city)) <> 'belum dipilih'
    ) not valid;

do $$
declare
  invalid_booking_id uuid;
  conflict record;
begin
  select id
  into invalid_booking_id
  from public.rental_bookings
  where vehicle_id is not null
    and booking_status in ('Booking', 'Berjalan')
    and payment_status <> 'Dibatalkan'
    and rental_mode = '24jam'
    and (
      start_time is null
      or end_time is null
      or (end_date + end_time) <= (start_date + start_time)
    )
  limit 1;

  if found then
    raise exception
      'Booking aktif % memiliki tanggal atau jam 24 jam yang tidak valid. Perbaiki datanya sebelum menjalankan migrasi.',
      invalid_booking_id;
  end if;

  select
    v.plate_number,
    first_booking.id as first_booking_id,
    second_booking.id as second_booking_id
  into conflict
  from public.rental_bookings first_booking
  join public.rental_bookings second_booking
    on second_booking.vehicle_id = first_booking.vehicle_id
    and second_booking.id > first_booking.id
  join public.vehicles v on v.id = first_booking.vehicle_id
  where first_booking.booking_status in ('Booking', 'Berjalan')
    and second_booking.booking_status in ('Booking', 'Berjalan')
    and first_booking.payment_status <> 'Dibatalkan'
    and second_booking.payment_status <> 'Dibatalkan'
    and tsrange(
      case
        when first_booking.rental_mode = '24jam'
          then first_booking.start_date + first_booking.start_time
        else first_booking.start_date::timestamp
      end,
      case
        when first_booking.rental_mode = '24jam'
          then first_booking.end_date + first_booking.end_time
        else (first_booking.end_date + 1)::timestamp
      end,
      '[)'
    ) && tsrange(
      case
        when second_booking.rental_mode = '24jam'
          then second_booking.start_date + second_booking.start_time
        else second_booking.start_date::timestamp
      end,
      case
        when second_booking.rental_mode = '24jam'
          then second_booking.end_date + second_booking.end_time
        else (second_booking.end_date + 1)::timestamp
      end,
      '[)'
    )
  limit 1;

  if found then
    raise exception
      'Jadwal aktif mobil % bentrok antara booking % dan %. Selesaikan bentrok sebelum menjalankan migrasi.',
      conflict.plate_number,
      conflict.first_booking_id,
      conflict.second_booking_id;
  end if;
end;
$$;

create extension if not exists btree_gist;

alter table public.rental_bookings
  drop constraint if exists rental_bookings_vehicle_schedule_excl;

alter table public.rental_bookings
  add constraint rental_bookings_vehicle_schedule_excl
  exclude using gist (
    vehicle_id with =,
    (
      tsrange(
        case
          when rental_mode = '24jam' then start_date + start_time
          else start_date::timestamp
        end,
        case
          when rental_mode = '24jam' then end_date + end_time
          else (end_date + 1)::timestamp
        end,
        '[)'
      )
    ) with &&
  )
  where (
    vehicle_id is not null
    and booking_status in ('Booking', 'Berjalan')
    and payment_status <> 'Dibatalkan'
  );

commit;
