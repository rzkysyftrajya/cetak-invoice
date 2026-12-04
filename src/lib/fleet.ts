export type FleetCarStatus = "Tersedia" | "Disewa" | "Servis" | "Terjual";
export type FleetBookingStatus = "Booking" | "Berjalan" | "Selesai" | "Dibatalkan" | "No Show";
export type FleetPaymentStatus = "Belum Bayar" | "DP" | "Lunas" | "Dibatalkan";
export type FleetRentalMode = "Kalender" | "24jam";
export type FleetRentalType =
  | "rent_to_rent_own_to_partner"
  | "rent_to_rent_partner_to_guest"
  | "contract_partner_vehicle"
  | "contract_own_vehicle";

export const FLEET_RENTAL_TYPE_LABELS: Record<FleetRentalType, string> = {
  rent_to_rent_own_to_partner: "RTR",
  rent_to_rent_partner_to_guest: "RTR",
  contract_partner_vehicle: "Kontrak (RTR)",
  contract_own_vehicle: "Kontrak (Mobil Sendiri)",
};

export type FleetVehicle = {
  id: string;
  fleet_code: string | null;
  car_type: string;
  plate_number: string;
  brand: string | null;
  model: string | null;
  year: number | null;
  color: string | null;
  transmission: string;
  capacity: number | null;
  status: FleetCarStatus;
  current_km: number;
  tax_date: string | null;
  stnk_date: string | null;
  insurance_date: string | null;
  default_price: number | null;
  notes: string | null;
};

export type FleetRental = {
  id: string;
  city: string;
  vehicle_id: string | null;
  rental_type: FleetRentalType;
  partner_name: string | null;
  car_type: string;
  plate_number: string;
  customer_name: string;
  whatsapp: string | null;
  start_date: string;
  end_date: string;
  start_time: string | null;
  end_time: string | null;
  rental_mode: FleetRentalMode;
  service: string;
  route: string | null;
  normal_rate: number | null;
  daily_rate: number;
  delivery_fee: number;
  selling_price: number | null;
  contract_setor: number | null;
  contract_sale: number | null;
  deposit: number;
  paid: number;
  driver_cost: number;
  payment_status: FleetPaymentStatus;
  booking_status: FleetBookingStatus;
  notes: string | null;
  created_at: string;
};

/**
 * Compatibility predicate used by older rental forms to validate city eligibility.
 * All cities, including Medan, are now accepted for rental records.
 */
export function isMedanCity(_city: string): boolean {
  return false;
}

function dateTimeValue(date: string, time: string): number | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const timeMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!dateMatch || !timeMatch) return null;
  const [, year, month, day] = dateMatch;
  const value = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(timeMatch[1]),
    Number(timeMatch[2]),
  );
  const parsed = new Date(value);
  if (
    parsed.getUTCFullYear() !== Number(year) ||
    parsed.getUTCMonth() !== Number(month) - 1 ||
    parsed.getUTCDate() !== Number(day)
  )
    return null;
  return value;
}

export function rentalDuration(
  startDate: string,
  endDate: string,
  mode: FleetRentalMode,
  startTime?: string | null,
  endTime?: string | null,
): number {
  if (mode === "24jam") {
    const start = dateTimeValue(startDate, startTime ?? "");
    const end = dateTimeValue(endDate, endTime ?? "");
    if (start === null || end === null || end <= start) return 0;
    return Math.ceil((end - start) / 86_400_000);
  }

  const start = dateTimeValue(startDate, "00:00");
  const end = dateTimeValue(endDate, "00:00");
  if (start === null || end === null || end < start) return 0;
  return Math.floor((end - start) / 86_400_000) + 1;
}

export function isContractRentalType(type: FleetRentalType): boolean {
  return type === "contract_partner_vehicle" || type === "contract_own_vehicle";
}

export function isOwnVehicleRentalType(type: FleetRentalType): boolean {
  return type === "rent_to_rent_own_to_partner" || type === "contract_own_vehicle";
}

export function isSelfDriveService(service: string): boolean {
  const normalized = service.toLowerCase();
  return normalized.includes("lepas kunci") || normalized.includes("(lk)");
}

export function rentalTotal(
  rental: Pick<
    FleetRental,
    | "rental_type"
    | "contract_sale"
    | "start_date"
    | "end_date"
    | "rental_mode"
    | "start_time"
    | "end_time"
    | "daily_rate"
    | "selling_price"
  >,
): number {
  if (isContractRentalType(rental.rental_type)) {
    if (rental.contract_sale === null) throw new Error("Nilai jual kontrak belum diisi");
    return rental.contract_sale;
  }
  if (rental.selling_price !== null) return rental.selling_price;
  return (
    rentalDuration(
      rental.start_date,
      rental.end_date,
      rental.rental_mode,
      rental.start_time,
      rental.end_time,
    ) * rental.daily_rate
  );
}

export function rentalNormalCost(
  rental: Pick<
    FleetRental,
    | "rental_type"
    | "contract_setor"
    | "start_date"
    | "end_date"
    | "rental_mode"
    | "start_time"
    | "end_time"
    | "normal_rate"
  >,
): number | null {
  if (isContractRentalType(rental.rental_type)) {
    if (rental.contract_setor === null) throw new Error("Setor kontrak belum diisi");
    return rental.contract_setor;
  }
  if (rental.rental_type === "rent_to_rent_own_to_partner") return 0;
  if (rental.normal_rate === null) return null;
  return (
    rentalDuration(
      rental.start_date,
      rental.end_date,
      rental.rental_mode,
      rental.start_time,
      rental.end_time,
    ) * rental.normal_rate
  );
}

export function rentalNetProfit(
  rental: Pick<
    FleetRental,
    | "start_date"
    | "end_date"
    | "rental_mode"
    | "start_time"
    | "end_time"
    | "normal_rate"
    | "daily_rate"
    | "selling_price"
    | "rental_type"
    | "service"
    | "delivery_fee"
    | "contract_setor"
    | "contract_sale"
    | "driver_cost"
  >,
): number | null {
  const normalCost = rentalNormalCost(rental);
  if (normalCost === null) return null;
  const deliveryProfit = isSelfDriveService(rental.service) ? rental.delivery_fee : 0;
  return rentalTotal(rental) - normalCost - rental.driver_cost + deliveryProfit;
}

export function isExcludedRental(
  rental: Pick<FleetRental, "booking_status" | "payment_status">,
): boolean {
  return (
    rental.booking_status === "Dibatalkan" ||
    rental.booking_status === "No Show" ||
    rental.payment_status === "Dibatalkan"
  );
}

export function vehicleTaxStatus(taxDate: string | null, today = new Date()): string {
  if (!taxDate) return "Belum Diisi";
  const parsed = dateTimeValue(taxDate, "00:00");
  if (parsed === null) return "Belum Diisi";
  const current = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const daysRemaining = Math.ceil((parsed - current) / 86_400_000);
  if (daysRemaining < 0) return "Terlambat";
  if (daysRemaining <= 30) return "Segera Jatuh Tempo";
  return "Aman";
}

export function rentalMonth(rental: Pick<FleetRental, "start_date" | "created_at">): string {
  return rental.start_date || rental.created_at.slice(0, 7);
}

export function summarizeFleet(rentals: FleetRental[], month: string) {
  const monthRentals = rentals.filter((rental) => rentalMonth(rental).startsWith(month));
  const included = monthRentals.filter((rental) => !isExcludedRental(rental));
  const totalBilling = included.reduce((sum, rental) => sum + rentalTotal(rental), 0);
  const pricedRentals = included.filter((rental) => rentalNormalCost(rental) !== null);
  const profit = pricedRentals.reduce((sum, rental) => sum + (rentalNetProfit(rental) ?? 0), 0);

  return {
    rentalCount: included.length,
    completed: monthRentals.filter((rental) => rental.booking_status === "Selesai").length,
    missingNormalRate: included.length - pricedRentals.length,
    totalBilling,
    normalCost: pricedRentals.reduce((sum, rental) => sum + (rentalNormalCost(rental) ?? 0), 0),
    profit,
    deposit: included.reduce((sum, rental) => sum + rental.deposit, 0),
    remaining: included.reduce(
      (sum, rental) => sum + Math.max(0, rentalTotal(rental) - rental.paid),
      0,
    ),
    rentals: monthRentals,
  };
}

export function summarizeOwnedVehicleProfits(
  vehicles: Pick<FleetVehicle, "id">[],
  rentals: FleetRental[],
  month: string,
) {
  const eligibleRentals = rentals.filter(
    (rental) =>
      rental.vehicle_id !== null &&
      isOwnVehicleRentalType(rental.rental_type) &&
      rentalMonth(rental).startsWith(month) &&
      !isExcludedRental(rental),
  );

  return vehicles.map((vehicle) => {
    const vehicleRentals = eligibleRentals.filter((rental) => rental.vehicle_id === vehicle.id);
    return {
      vehicle_id: vehicle.id,
      rental_count: vehicleRentals.length,
      net_profit: vehicleRentals.reduce((sum, rental) => sum + (rentalNetProfit(rental) ?? 0), 0),
    };
  });
}
