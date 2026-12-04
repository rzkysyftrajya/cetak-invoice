import { describe, expect, it } from "vitest";

import {
  isExcludedRental,
  isMedanCity,
  isSelfDriveService,
  rentalDuration,
  rentalNetProfit,
  rentalNormalCost,
  rentalTotal,
  summarizeFleet,
  summarizeOwnedVehicleProfits,
  vehicleTaxStatus,
} from "./fleet";
import type { FleetRental, FleetVehicle } from "./fleet";

const vehicle: FleetVehicle = {
  id: "vehicle-1",
  fleet_code: null,
  car_type: "Avanza",
  plate_number: "BK 1234 AA",
  brand: "Toyota",
  model: "Veloz",
  year: 2023,
  color: "Hitam",
  transmission: "Matic",
  capacity: 7,
  status: "Disewa",
  current_km: 12000,
  tax_date: null,
  stnk_date: null,
  insurance_date: null,
  default_price: 500000,
  notes: null,
};

const rental: FleetRental = {
  id: "rental-1",
  city: "Jakarta",
  vehicle_id: vehicle.id,
  rental_type: "rent_to_rent_partner_to_guest",
  partner_name: "Mitra Rental",
  car_type: vehicle.car_type,
  plate_number: vehicle.plate_number,
  customer_name: "Pelanggan",
  whatsapp: null,
  start_date: "2026-10-15",
  end_date: "2026-10-16",
  start_time: "10:00",
  end_time: "10:01",
  rental_mode: "24jam",
  service: "Dengan Sopir",
  route: null,
  normal_rate: 300000,
  daily_rate: 500000,
  delivery_fee: 0,
  selling_price: null,
  contract_setor: null,
  contract_sale: null,
  deposit: 100000,
  paid: 200000,
  driver_cost: 50000,
  payment_status: "DP",
  booking_status: "Berjalan",
  notes: null,
  created_at: "2026-10-14T12:00:00.000Z",
};

describe("fleet calculations", () => {
  it("allows rental records for Medan and other cities", () => {
    expect(isMedanCity("Medan")).toBe(false);
    expect(isMedanCity("Kota Medan, Sumatera Utara")).toBe(false);
    expect(isMedanCity("Semarang")).toBe(false);
  });

  it("counts inclusive calendar dates and rounds 24-hour rentals up", () => {
    expect(rentalDuration("2026-10-15", "2026-10-16", "Kalender")).toBe(2);
    expect(rentalDuration("2026-10-15", "2026-10-16", "24jam", "10:00", "10:01")).toBe(2);
  });

  it("rejects invalid and backwards date/time ranges", () => {
    expect(rentalDuration("2026-02-30", "2026-03-01", "Kalender")).toBe(0);
    expect(rentalDuration("2026-10-16", "2026-10-15", "Kalender")).toBe(0);
    expect(rentalDuration("2026-10-15", "2026-10-15", "24jam", "10:00", "10:00")).toBe(0);
  });

  it("calculates rental totals and excludes cancelled/no-show rentals", () => {
    expect(rentalTotal(rental)).toBe(1_000_000);
    expect(isExcludedRental({ booking_status: "No Show", payment_status: "DP" })).toBe(true);
    const noShow = { ...rental, id: "no-show", booking_status: "No Show" as const };
    const result = summarizeFleet([rental, noShow], "2026-10");
    expect(result.totalBilling).toBe(1_000_000);
    expect(result.normalCost).toBe(600_000);
    expect(result.profit).toBe(350_000);
    expect(result.deposit).toBe(100_000);
    expect(result.remaining).toBe(800_000);
  });

  it("keeps the monthly dashboard totals combined across cities", () => {
    const secondCity = { ...rental, id: "rental-2", city: "Surabaya" };
    const result = summarizeFleet([rental, secondCity], "2026-10");
    expect(result.rentalCount).toBe(2);
    expect(result.normalCost).toBe(1_200_000);
    expect(result.totalBilling).toBe(2_000_000);
  });

  it("calculates net profit using daily normal price, sale price, and driver costs", () => {
    expect(rentalNormalCost(rental)).toBe(600_000);
    expect(rentalNetProfit(rental)).toBe(350_000);
    expect(rentalNetProfit({ ...rental, normal_rate: null })).toBeNull();
  });

  it("uses an exact invoice total instead of multiplying the rounded daily sale price", () => {
    const invoicePricedRental = { ...rental, daily_rate: 233_333, selling_price: 7_000_000 };
    expect(rentalTotal(invoicePricedRental)).toBe(7_000_000);
    expect(rentalNetProfit({ ...invoicePricedRental, normal_rate: null })).toBeNull();
  });

  it("adds a one-time delivery fee to self-drive rentals, not other services", () => {
    const selfDriveRental = { ...rental, service: "Lepas Kunci", delivery_fee: 200_000 };
    expect(rentalTotal(selfDriveRental)).toBe(1_000_000);
    expect(rentalNetProfit(selfDriveRental)).toBe(550_000);
    const selfDriveSummary = summarizeFleet([selfDriveRental], "2026-10");
    expect(selfDriveSummary.totalBilling).toBe(1_000_000);
    expect(selfDriveSummary.remaining).toBe(800_000);
    expect(selfDriveSummary.profit).toBe(550_000);
    expect(rentalTotal({ ...selfDriveRental, selling_price: 7_000_000 })).toBe(7_000_000);
    expect(rentalTotal({ ...selfDriveRental, service: "Dengan Sopir" })).toBe(1_000_000);
    expect(isSelfDriveService("Rent To Rent (LK)")).toBe(true);
    expect(isSelfDriveService("Rent To Rent (All In)")).toBe(false);
  });

  it("summarizes monthly profit for each own unit without partner vehicles or canceled rentals", () => {
    const secondVehicle = { ...vehicle, id: "vehicle-2" };
    const ownRental = {
      ...rental,
      rental_type: "rent_to_rent_own_to_partner" as const,
      partner_name: null,
      normal_rate: null,
      service: "Lepas Kunci",
      delivery_fee: 100_000,
    };
    const partnerRental = { ...rental, id: "partner-rental", vehicle_id: null };
    const canceledOwnRental = {
      ...ownRental,
      id: "canceled-rental",
      booking_status: "Dibatalkan" as const,
    };
    const nextMonthRental = { ...ownRental, id: "next-month", start_date: "2026-11-01" };
    const result = summarizeOwnedVehicleProfits(
      [vehicle, secondVehicle],
      [ownRental, partnerRental, canceledOwnRental, nextMonthRental],
      "2026-10",
    );

    expect(result).toEqual([
      { vehicle_id: vehicle.id, rental_count: 1, net_profit: 1_050_000 },
      { vehicle_id: secondVehicle.id, rental_count: 0, net_profit: 0 },
    ]);
  });

  it("uses daily income without an owner cost when our own vehicle is used by a partner", () => {
    const partnerBooking = {
      ...rental,
      rental_type: "rent_to_rent_own_to_partner" as const,
      partner_name: null,
      normal_rate: null,
      daily_rate: 400_000,
      driver_cost: 50_000,
    };

    expect(rentalTotal(partnerBooking)).toBe(800_000);
    expect(rentalNormalCost(partnerBooking)).toBe(0);
    expect(rentalNetProfit(partnerBooking)).toBe(750_000);
  });

  it("uses fixed contract settlement and sale totals without applying rental days", () => {
    const partnerContract = {
      ...rental,
      rental_type: "contract_partner_vehicle" as const,
      vehicle_id: null,
      partner_name: "Pemilik Mobil",
      normal_rate: null,
      daily_rate: 0,
      selling_price: null,
      contract_setor: 2_000_000,
      contract_sale: 3_500_000,
      driver_cost: 250_000,
    };
    const ownContract = {
      ...partnerContract,
      rental_type: "contract_own_vehicle" as const,
      vehicle_id: vehicle.id,
      partner_name: null,
      contract_setor: 0,
      contract_sale: 1_200_000,
      driver_cost: 100_000,
    };

    expect(rentalTotal(partnerContract)).toBe(3_500_000);
    expect(rentalNormalCost(partnerContract)).toBe(2_000_000);
    expect(rentalNetProfit(partnerContract)).toBe(1_250_000);
    expect(rentalTotal(ownContract)).toBe(1_200_000);
    expect(rentalNormalCost(ownContract)).toBe(0);
    expect(rentalNetProfit(ownContract)).toBe(1_100_000);
  });

  it("classifies tax dates as overdue, due soon, safe, or missing", () => {
    const today = new Date(2026, 9, 15);
    expect(vehicleTaxStatus("2026-10-14", today)).toBe("Terlambat");
    expect(vehicleTaxStatus("2026-11-14", today)).toBe("Segera Jatuh Tempo");
    expect(vehicleTaxStatus("2026-12-15", today)).toBe("Aman");
    expect(vehicleTaxStatus(null, today)).toBe("Belum Diisi");
  });
});
