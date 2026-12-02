function escapeCalendarText(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function calendarDate(date: string) {
  return date.replace(/-/g, "");
}

function nextCalendarDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  return `${next.getUTCFullYear()}${String(next.getUTCMonth() + 1).padStart(2, "0")}${String(next.getUTCDate()).padStart(2, "0")}`;
}

function calendarDateTime(date: string, time: string) {
  return `${calendarDate(date)}T${time.replace(":", "")}00`;
}

export type RentalCalendarEvent = {
  id: string;
  car_type: string;
  plate_number: string;
  customer_name: string;
  whatsapp: string | null;
  city: string;
  route: string | null;
  service: string;
  start_date: string;
  end_date: string;
  start_time: string | null;
  end_time: string | null;
  rental_mode: "Kalender" | "24jam";
  booking_status: string;
};

/** Build an iCalendar event. The alarm is included for calendar apps that support imported reminders. */
export function rentalToICalendar(event: RentalCalendarEvent) {
  const isTimed = event.rental_mode === "24jam";
  const start = isTimed
    ? `DTSTART:${calendarDateTime(event.start_date, event.start_time?.slice(0, 5) || "10:00")}`
    : `DTSTART;VALUE=DATE:${calendarDate(event.start_date)}`;
  const end = isTimed
    ? `DTEND:${calendarDateTime(event.end_date, event.end_time?.slice(0, 5) || "10:00")}`
    : `DTEND;VALUE=DATE:${nextCalendarDate(event.end_date)}`;
  const summary = `Booking rental - ${event.car_type} (${event.plate_number})`;
  const description = [
    `Pelanggan: ${event.customer_name}`,
    event.whatsapp ? `WhatsApp: ${event.whatsapp}` : "",
    `Layanan: ${event.service}`,
    `Status: ${event.booking_status}`,
    event.route ? `Rute: ${event.route}` : "",
  ]
    .filter(Boolean)
    .join("\\n");
  const location = [event.city, event.route].filter(Boolean).join(" - ");
  const uid = `${event.id}@cetak-invoice`;
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Cetak Invoice//Booking Rental//ID",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${escapeCalendarText(uid)}`,
    `DTSTAMP:${stamp}`,
    start,
    end,
    `SUMMARY:${escapeCalendarText(summary)}`,
    `DESCRIPTION:${escapeCalendarText(description)}`,
    `LOCATION:${escapeCalendarText(location)}`,
    "BEGIN:VALARM",
    "TRIGGER:-P1D",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeCalendarText(`Pengingat booking besok: ${event.customer_name} - ${event.car_type}`)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

export function downloadRentalCalendarEvent(event: RentalCalendarEvent) {
  const file = new Blob([rentalToICalendar(event)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(file);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `booking-${event.start_date}-${event.plate_number.replace(/[^\w-]/g, "")}.ics`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
