import { useMemo, useState } from "react";

import type { Vehicle } from "@/lib/api";
import {
  isExcludedRental,
  rentalDuration,
  type FleetBookingStatus,
  type FleetRental,
} from "@/lib/fleet";
import { formatDateRangeID } from "@/lib/invoice";

type FleetCalendarProps = {
  rentals: FleetRental[];
  vehicles: Vehicle[];
  onEdit: (rental: FleetRental) => void;
};

type CalendarStatusFilter = "all" | "Booking" | "Berjalan" | "Selesai";

const weekdays = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const statusClass: Record<FleetBookingStatus, string> = {
  Booking: "border-amber-200 bg-amber-50 text-amber-900",
  Berjalan: "border-emerald-200 bg-emerald-50 text-emerald-900",
  Selesai: "border-slate-200 bg-slate-100 text-slate-700",
  Dibatalkan: "border-rose-200 bg-rose-50 text-rose-800",
  "No Show": "border-gray-200 bg-gray-100 text-gray-600",
};

function toISODate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function monthDays(month: string): string[] {
  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5, 7));
  const firstDay = new Date(year, monthNumber - 1, 1);
  const gridStart = new Date(year, monthNumber - 1, 1 - firstDay.getDay());
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    return toISODate(date);
  });
}

function monthEnd(month: string): string {
  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5, 7));
  return toISODate(new Date(year, monthNumber, 0));
}

function monthTitle(month: string): string {
  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5, 7));
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, monthNumber - 1, 1));
}

function longDate(date: string): string {
  const year = Number(date.slice(0, 4));
  const monthNumber = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(year, monthNumber - 1, day));
}

function fleetVehicleName(rental: FleetRental, vehiclesById: Map<string, Vehicle>): string {
  const vehicle = rental.vehicle_id ? vehiclesById.get(rental.vehicle_id) : undefined;
  return `${vehicle?.fleet_code ? `${vehicle.fleet_code} · ` : ""}${rental.car_type}`;
}

function RentalCard({
  rental,
  vehiclesById,
  onEdit,
}: {
  rental: FleetRental;
  vehiclesById: Map<string, Vehicle>;
  onEdit: (rental: FleetRental) => void;
}) {
  const duration = rentalDuration(
    rental.start_date,
    rental.end_date,
    rental.rental_mode,
    rental.start_time,
    rental.end_time,
  );

  return (
    <article className="rounded-2xl border border-border bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-bold">{fleetVehicleName(rental, vehiclesById)}</div>
          <div className="text-sm text-muted-foreground">{rental.plate_number}</div>
        </div>
        <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${statusClass[rental.booking_status]}`}>
          {rental.booking_status}
        </span>
      </div>
      <div className="mt-3 grid gap-1 text-sm">
        <div className="font-medium">{rental.customer_name}</div>
        {rental.partner_name && (
          <div className="text-muted-foreground">Mitra: {rental.partner_name}</div>
        )}
        <div className="text-muted-foreground">
          {rental.city} · {formatDateRangeID(rental.start_date, duration, true)}
        </div>
      </div>
      <button
        type="button"
        onClick={() => onEdit(rental)}
        aria-label={`Edit ${rental.customer_name} - ${rental.plate_number}`}
        className="mt-3 rounded-lg border border-border px-3 py-2 text-sm font-semibold hover:bg-muted"
      >
        Lihat / Edit order
      </button>
    </article>
  );
}

function RentalList({
  title,
  rentals,
  emptyMessage,
  vehiclesById,
  onEdit,
}: {
  title: string;
  rentals: FleetRental[];
  emptyMessage: string;
  vehiclesById: Map<string, Vehicle>;
  onEdit: (rental: FleetRental) => void;
}) {
  return (
    <section className="rounded-[24px] border border-border bg-white p-5 shadow-card">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="font-bold">{title}</h3>
        <span className="rounded-full bg-muted px-3 py-1 text-sm font-semibold">{rentals.length}</span>
      </div>
      <div className="max-h-[28rem] space-y-3 overflow-y-auto">
        {rentals.map((rental) => (
          <RentalCard
            key={rental.id}
            rental={rental}
            vehiclesById={vehiclesById}
            onEdit={onEdit}
          />
        ))}
        {rentals.length === 0 && (
          <p className="rounded-2xl bg-muted/60 p-4 text-sm text-muted-foreground">
            {emptyMessage}
          </p>
        )}
      </div>
    </section>
  );
}

export function FleetCalendar({ rentals, vehicles, onEdit }: FleetCalendarProps) {
  const today = toISODate(new Date());
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(today);
  const [statusFilter, setStatusFilter] = useState<CalendarStatusFilter>("all");
  const vehiclesById = useMemo(
    () => new Map(vehicles.map((vehicle) => [vehicle.id, vehicle])),
    [vehicles],
  );

  const activeRentals = useMemo(
    () => rentals.filter((rental) => !isExcludedRental(rental)),
    [rentals],
  );
  const firstDate = `${month}-01`;
  const lastDate = monthEnd(month);
  const monthRentals = activeRentals
    .filter((rental) => rental.start_date <= lastDate && rental.end_date >= firstDate)
    .filter((rental) => statusFilter === "all" || rental.booking_status === statusFilter)
    .sort((left, right) => left.start_date.localeCompare(right.start_date));
  const runningRentals = activeRentals.filter((rental) => rental.booking_status === "Berjalan");
  const runningVehicleCount = new Set(
    runningRentals.map(
      (rental) => rental.vehicle_id ?? `${rental.car_type}:${rental.plate_number}`,
    ),
  ).size;
  const upcomingBookings = activeRentals.filter((rental) => rental.booking_status === "Booking");
  const completedThisMonth = activeRentals.filter(
    (rental) =>
      rental.booking_status === "Selesai" &&
      rental.end_date >= firstDate &&
      rental.end_date <= lastDate,
  );
  const selectedDateRentals = monthRentals.filter(
    (rental) => rental.start_date <= selectedDate && rental.end_date >= selectedDate,
  );
  const days = monthDays(month);

  function changeMonth(offset: number) {
    const year = Number(month.slice(0, 4));
    const monthNumber = Number(month.slice(5, 7));
    const next = new Date(year, monthNumber - 1 + offset, 1);
    const nextMonth = toISODate(next).slice(0, 7);
    setMonth(nextMonth);
    setSelectedDate(`${nextMonth}-01`);
  }

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-[24px] border border-border bg-white p-5 shadow-card">
        <div>
          <h2 className="text-2xl font-bold">Kalender Armada</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Pantau jadwal mobil, order yang sedang berjalan, dan order yang selesai.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setMonth(today.slice(0, 7));
            setSelectedDate(today);
          }}
          className="rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white"
        >
          Hari ini
        </button>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Mobil sedang jalan", runningVehicleCount, "bg-emerald-50 text-emerald-950"],
          ["Order berjalan", runningRentals.length, "bg-green-50 text-green-950"],
          ["Booking", upcomingBookings.length, "bg-amber-50 text-amber-950"],
          ["Selesai bulan ini", completedThisMonth.length, "bg-slate-100 text-slate-900"],
        ].map(([label, count, color]) => (
          <div key={String(label)} className={`rounded-2xl border border-white p-4 ${color}`}>
            <div className="text-sm font-medium">{label}</div>
            <div className="mt-1 text-3xl font-bold">{count}</div>
          </div>
        ))}
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,0.8fr)]">
        <section className="rounded-[24px] border border-border bg-white p-4 shadow-card sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Bulan sebelumnya"
                onClick={() => changeMonth(-1)}
                className="grid h-10 w-10 place-items-center rounded-xl border border-border text-lg hover:bg-muted"
              >
                ‹
              </button>
              <h3 className="min-w-36 text-center text-lg font-bold capitalize">{monthTitle(month)}</h3>
              <button
                type="button"
                aria-label="Bulan berikutnya"
                onClick={() => changeMonth(1)}
                className="grid h-10 w-10 place-items-center rounded-xl border border-border text-lg hover:bg-muted"
              >
                ›
              </button>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <span className="sr-only">Filter status kalender</span>
              <select
                aria-label="Filter status kalender"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value as CalendarStatusFilter)}
                className="rounded-xl border border-input bg-background px-3 py-2"
              >
                <option value="all">Semua status</option>
                <option value="Booking">Booking</option>
                <option value="Berjalan">Berjalan</option>
                <option value="Selesai">Selesai</option>
              </select>
            </label>
          </div>

          <div className="mb-2 grid grid-cols-7 text-center text-xs font-semibold text-muted-foreground">
            {weekdays.map((weekday) => (
              <div key={weekday} className="py-2">{weekday}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 overflow-hidden rounded-2xl border border-border">
            {days.map((date) => {
              const isCurrentMonth = date.startsWith(month);
              const dayRentals = monthRentals.filter(
                (rental) => rental.start_date <= date && rental.end_date >= date,
              );
              const uniqueStatuses = [...new Set(dayRentals.map((rental) => rental.booking_status))];
              const isSelected = selectedDate === date;
              return (
                <button
                  type="button"
                  key={date}
                  aria-label={`${longDate(date)}, ${dayRentals.length} order`}
                  aria-pressed={isSelected}
                  onClick={() => {
                    if (!isCurrentMonth) setMonth(date.slice(0, 7));
                    setSelectedDate(date);
                  }}
                  className={`min-h-[64px] border-b border-r border-border p-1 text-left transition last:border-r-0 sm:min-h-[112px] sm:p-2 ${
                    isCurrentMonth ? "bg-white" : "bg-slate-50 text-slate-400"
                  } ${isSelected ? "relative z-10 ring-2 ring-inset ring-slate-900" : "hover:bg-muted/50"} ${
                    date === today ? "font-bold" : ""
                  }`}
                >
                  <span className="flex items-center justify-between text-xs sm:text-sm">
                    <span>{Number(date.slice(-2))}</span>
                    {dayRentals.length > 0 && (
                      <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-700">
                        {dayRentals.length}
                      </span>
                    )}
                  </span>
                  <span className="mt-1 flex gap-1 sm:hidden" aria-hidden="true">
                    {uniqueStatuses.slice(0, 3).map((status) => (
                      <span
                        key={status}
                        className={`h-1.5 w-1.5 rounded-full ${
                          status === "Berjalan"
                            ? "bg-emerald-500"
                            : status === "Booking"
                              ? "bg-amber-500"
                              : "bg-slate-400"
                        }`}
                      />
                    ))}
                  </span>
                  <span className="mt-1 hidden space-y-1 sm:block">
                    {dayRentals.slice(0, 2).map((rental) => (
                      <span
                        key={rental.id}
                        className={`block truncate rounded-md border px-1.5 py-1 text-[10px] leading-tight ${statusClass[rental.booking_status]}`}
                      >
                        {fleetVehicleName(rental, vehiclesById)} · {rental.customer_name}
                      </span>
                    ))}
                    {dayRentals.length > 2 && (
                      <span className="block text-[10px] text-muted-foreground">
                        +{dayRentals.length - 2} order
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-3 text-xs">
            {(["Booking", "Berjalan", "Selesai"] as const).map((status) => (
              <span key={status} className="flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-full ${
                  status === "Berjalan" ? "bg-emerald-500" : status === "Booking" ? "bg-amber-500" : "bg-slate-400"
                }`} />
                {status}
              </span>
            ))}
          </div>
        </section>

        <section className="rounded-[24px] border border-border bg-white p-5 shadow-card">
          <div className="mb-4">
            <div className="text-sm text-muted-foreground">Order pada tanggal</div>
            <h3 className="mt-1 text-lg font-bold capitalize">{longDate(selectedDate)}</h3>
          </div>
          <div className="max-h-[38rem] space-y-3 overflow-y-auto">
            {selectedDateRentals.map((rental) => (
              <RentalCard
                key={rental.id}
                rental={rental}
                vehiclesById={vehiclesById}
                onEdit={onEdit}
              />
            ))}
            {selectedDateRentals.length === 0 && (
              <p className="rounded-2xl bg-muted/60 p-4 text-sm text-muted-foreground">
                Tidak ada order pada tanggal ini.
              </p>
            )}
          </div>
        </section>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <RentalList
          title="Sedang berjalan sekarang"
          rentals={runningRentals}
          emptyMessage="Belum ada mobil atau order yang sedang berjalan."
          vehiclesById={vehiclesById}
          onEdit={onEdit}
        />
        <RentalList
          title={`Order selesai · ${monthTitle(month)}`}
          rentals={completedThisMonth}
          emptyMessage="Belum ada order selesai pada bulan ini."
          vehiclesById={vehiclesById}
          onEdit={onEdit}
        />
      </div>
    </section>
  );
}
