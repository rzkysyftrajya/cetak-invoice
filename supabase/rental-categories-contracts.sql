-- Add rental direction and fixed contract amounts without changing daily
-- rental totals. Legacy city records follow the Medan/partner-car rule.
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

alter table public.rental_bookings
  add column if not exists rental_type text,
  add column if not exists partner_name text,
  add column if not exists contract_setor bigint,
  add column if not exists contract_sale bigint;

update public.rental_bookings
set rental_type = case
  when lower(trim(coalesce(city, ''))) like '%medan%' and vehicle_id is not null
    then 'rent_to_rent_own_to_partner'
  else 'rent_to_rent_partner_to_guest'
end
where rental_type is null;

-- Legacy out-of-Medan entries are partner-car rentals; keep their car details
-- but detach any old fleet-unit relation to match that classification.
update public.rental_bookings
set vehicle_id = null
where lower(trim(coalesce(city, ''))) not like '%medan%'
  and rental_type = 'rent_to_rent_partner_to_guest'
  and vehicle_id is not null;

alter table public.rental_bookings
  alter column rental_type set default 'rent_to_rent_partner_to_guest',
  alter column rental_type set not null;

alter table public.rental_bookings
  drop constraint if exists rental_bookings_rental_type_check,
  drop constraint if exists rental_bookings_contract_setor_check,
  drop constraint if exists rental_bookings_contract_sale_check,
  drop constraint if exists rental_bookings_contract_amounts_check,
  drop constraint if exists rental_bookings_vehicle_type_check;

alter table public.rental_bookings
  add constraint rental_bookings_rental_type_check
    check (
      rental_type in (
        'rent_to_rent_own_to_partner',
        'rent_to_rent_partner_to_guest',
        'contract_partner_vehicle',
        'contract_own_vehicle'
      )
    ) not valid,
  add constraint rental_bookings_contract_setor_check
    check (contract_setor is null or contract_setor between 0 and 10000000000) not valid,
  add constraint rental_bookings_contract_sale_check
    check (contract_sale is null or contract_sale between 0 and 10000000000) not valid,
  add constraint rental_bookings_contract_amounts_check
    check (
      (
        rental_type in ('contract_partner_vehicle', 'contract_own_vehicle')
        and contract_setor is not null
        and contract_sale is not null
      )
      or (
        rental_type in ('rent_to_rent_own_to_partner', 'rent_to_rent_partner_to_guest')
        and contract_setor is null
        and contract_sale is null
      )
    ) not valid,
  add constraint rental_bookings_vehicle_type_check
    check (
      (
        rental_type in ('rent_to_rent_own_to_partner', 'contract_own_vehicle')
        and vehicle_id is not null
      )
      or (
        rental_type in ('rent_to_rent_partner_to_guest', 'contract_partner_vehicle')
        and vehicle_id is null
      )
    ) not valid;

commit;
