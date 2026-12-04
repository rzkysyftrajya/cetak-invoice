import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  deleteRentalBooking,
  deleteRentalBookingRequest,
  listRentalBookings,
  listRentalBookingRequests,
  listVehicleSales,
  listVehicles,
  saveRentalBookingRequest,
  saveRentalBooking,
  saveVehicle,
  saveVehicleSale,
  type RentalBooking,
  type RentalBookingRequest,
  type Vehicle,
} from "@/lib/api";
import { FleetManagement } from "./fleet-management";

vi.mock("@/lib/api", () => ({
  deleteRentalBooking: vi.fn(),
  deleteVehicle: vi.fn(),
  deleteRentalBookingRequest: vi.fn(),
  friendlyError: (error: unknown) =>
    error instanceof Error ? error.message : "Terjadi kesalahan.",
  listRentalBookingRequests: vi.fn(),
  listRentalBookings: vi.fn(),
  listVehicles: vi.fn(),
  saveRentalBooking: vi.fn(),
  saveRentalBookingRequest: vi.fn(),
  saveVehicle: vi.fn(),
  listVehicleSales: vi.fn(),
  saveVehicleSale: vi.fn(),
}));

vi.mock("@/lib/invoice", () => ({
  formatDateRangeID: (date: string) => date,
  formatRupiah: (amount: number) => `Rp${amount}`,
  formatRupiahInput: (value: string) => value.replace(/\D/g, ""),
}));

const vehicle: Vehicle = {
  id: "vehicle-1",
  fleet_code: null,
  car_type: "Toyota Avanza",
  plate_number: "BK 1234 AB",
  brand: "Toyota",
  model: "Avanza",
  year: 2023,
  color: "Hitam",
  transmission: "Matic",
  capacity: 7,
  status: "Tersedia",
  current_km: 0,
  tax_date: null,
  stnk_date: null,
  insurance_date: null,
  default_price: 450_000,
  notes: null,
};

const savedRental: RentalBooking = {
  id: "rental-1",
  vehicle_id: vehicle.id,
  rental_type: "rent_to_rent_own_to_partner",
  partner_name: null,
  contract_setor: null,
  contract_sale: null,
  city: "Jakarta",
  car_type: vehicle.car_type,
  plate_number: vehicle.plate_number,
  customer_name: "Pelanggan",
  whatsapp: null,
  start_date: "2026-10-15",
  end_date: "2026-10-15",
  start_time: null,
  end_time: null,
  rental_mode: "Kalender",
  service: "Dengan Sopir",
  route: null,
  normal_rate: null,
  daily_rate: 450_000,
  delivery_fee: 0,
  selling_price: null,
  deposit: 0,
  paid: 0,
  driver_cost: 0,
  payment_status: "Belum Bayar",
  booking_status: "Booking",
  notes: null,
  created_at: "2026-10-14T12:00:00.000Z",
  updated_at: "2026-10-14T12:00:00.000Z",
};

const bookingRequest: RentalBookingRequest = {
  id: "request-1",
  customer_name: "Pelanggan WhatsApp",
  whatsapp: "08123456789",
  car_type: "Zenix G Hybrid",
  booking_date: "2026-10-22",
  status: "Baru",
  created_at: "2026-10-15T12:00:00.000Z",
  updated_at: "2026-10-15T12:00:00.000Z",
};

describe("FleetManagement", () => {
  beforeEach(() => {
    vi.mocked(listRentalBookingRequests).mockResolvedValue([]);
    vi.mocked(listVehicles).mockResolvedValue([vehicle]);
    vi.mocked(listRentalBookings).mockResolvedValue([]);
    vi.mocked(saveRentalBooking).mockResolvedValue(savedRental);
    vi.mocked(saveRentalBookingRequest).mockResolvedValue(bookingRequest);
    vi.mocked(saveVehicle).mockResolvedValue("vehicle-new");
    vi.mocked(listVehicleSales).mockResolvedValue([]);
    vi.mocked(saveVehicleSale).mockResolvedValue({
      id: "sale-1",
      vehicle_id: vehicle.id,
      owner_id: "owner-1",
      sale_date: "2026-10-15",
      buyer_name: "Pembeli",
      sale_price: 150_000_000,
      cost_basis: 100_000_000,
      notes: null,
      created_at: "2026-10-15T12:00:00.000Z",
    });
    vi.spyOn(window, "alert").mockImplementation(() => {});
  });

  it("saves an initial WhatsApp booking with only the known details", async () => {
    render(
      <FleetManagement
        section="rentals"
        onSectionChange={() => {}}
        onDataChanged={() => {}}
        newRentalRequest={0}
      />,
    );

    fireEvent.change(await screen.findByLabelText("Nama pelanggan *"), {
      target: { value: bookingRequest.customer_name },
    });
    fireEvent.change(screen.getByLabelText("Nomor WhatsApp *"), {
      target: { value: bookingRequest.whatsapp },
    });
    fireEvent.change(screen.getByLabelText("Tipe mobil *"), {
      target: { value: bookingRequest.car_type },
    });
    fireEvent.change(screen.getByLabelText("Tanggal booking *"), {
      target: { value: bookingRequest.booking_date },
    });
    expect(screen.queryByLabelText("Kota tujuan *")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Tanggal selesai *")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Simpan Booking Masuk" }));

    await waitFor(() => {
      expect(saveRentalBookingRequest).toHaveBeenCalledWith({
        customer_name: bookingRequest.customer_name,
        whatsapp: bookingRequest.whatsapp,
        car_type: bookingRequest.car_type,
        booking_date: bookingRequest.booking_date,
      });
    });
  });

  it("prefills the requested booking date without inventing a city or end date", async () => {
    vi.mocked(listRentalBookingRequests).mockResolvedValue([bookingRequest]);

    render(
      <FleetManagement
        section="rentals"
        onSectionChange={() => {}}
        onDataChanged={() => {}}
        newRentalRequest={0}
      />,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Lengkapi rental" }));

    expect(screen.getByLabelText("Nama pelanggan / tamu *")).toHaveValue(bookingRequest.customer_name);
    expect(screen.getByLabelText("No. WhatsApp")).toHaveValue(bookingRequest.whatsapp);
    expect(screen.getByLabelText("Jenis mobil *")).toHaveValue(bookingRequest.car_type);
    expect(screen.getByLabelText("Kota tujuan *")).toHaveValue("");
    expect(screen.getByLabelText("Tanggal mulai *")).toHaveValue(bookingRequest.booking_date);
    expect(screen.getByLabelText("Tanggal selesai *")).toHaveValue("");
  });

  it("deletes a pending rental booking after confirmation", async () => {
    vi.mocked(listRentalBookings).mockResolvedValue([savedRental]);
    vi.mocked(deleteRentalBooking).mockResolvedValue(undefined);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const onDataChanged = vi.fn();

    render(
      <FleetManagement
        section="rentals"
        onSectionChange={() => {}}
        onDataChanged={onDataChanged}
        newRentalRequest={0}
      />,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Jadwal Rental" }));
    fireEvent.click(await screen.findByRole("button", { name: "Hapus booking Pelanggan" }));

    await waitFor(() => {
      expect(deleteRentalBooking).toHaveBeenCalledWith(savedRental.id);
      expect(onDataChanged).toHaveBeenCalled();
    });
  });

  it("does not offer deletion for a completed rental", async () => {
    vi.mocked(listRentalBookings).mockResolvedValue([
      { ...savedRental, booking_status: "Selesai" },
    ]);

    render(
      <FleetManagement
        section="rentals"
        onSectionChange={() => {}}
        onDataChanged={() => {}}
        newRentalRequest={0}
      />,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Jadwal Rental" }));
    expect(screen.queryByRole("button", { name: "Hapus booking Pelanggan" })).not.toBeInTheDocument();
  });

  it("saves an owned vehicle booking with the selected fleet unit", async () => {
    render(
      <FleetManagement
        section="rentals"
        onSectionChange={() => {}}
        onDataChanged={() => {}}
        newRentalRequest={0}
      />,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Jadwal Rental" }));
    fireEvent.change(await screen.findByLabelText("Sumber kendaraan *"), {
      target: { value: "own" },
    });
    expect(screen.getByLabelText(/Biaya antar-jemput mobil/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Layanan"), {
      target: { value: "Lepas Kunci" },
    });
    fireEvent.change(screen.getByLabelText(/Biaya antar-jemput mobil/), {
      target: { value: "125000" },
    });
    fireEvent.change(await screen.findByLabelText("Unit kendaraan sendiri *"), {
      target: { value: vehicle.id },
    });
    fireEvent.change(screen.getByLabelText("Kota tujuan *"), {
      target: { value: "Jakarta" },
    });
    fireEvent.change(screen.getByLabelText("Nama teman / pemakai *"), {
      target: { value: "Pelanggan" },
    });
    fireEvent.change(screen.getByLabelText("Tanggal mulai *"), {
      target: { value: "2026-10-15" },
    });
    fireEvent.change(screen.getByLabelText("Tanggal selesai *"), {
      target: { value: "2026-10-15" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Simpan Rental" }));

    await waitFor(() => {
      expect(saveRentalBooking).toHaveBeenCalledWith(
        expect.objectContaining({
          vehicle_id: vehicle.id,
          rental_type: "rent_to_rent_own_to_partner",
          partner_name: null,
          city: "Jakarta",
          car_type: vehicle.car_type,
          plate_number: vehicle.plate_number,
          daily_rate: vehicle.default_price,
          delivery_fee: 125_000,
        }),
      );
    });
  });

  it("saves an owned-vehicle contract with fixed contract totals", async () => {
    render(
      <FleetManagement
        section="rentals"
        onSectionChange={() => {}}
        onDataChanged={() => {}}
        newRentalRequest={0}
      />,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Jadwal Rental" }));
    fireEvent.change(await screen.findByLabelText("Jenis transaksi *"), {
      target: { value: "contract_own_vehicle" },
    });
    fireEvent.change(screen.getByLabelText("Unit kendaraan sendiri *"), {
      target: { value: vehicle.id },
    });
    fireEvent.change(screen.getByLabelText("Kota tujuan *"), {
      target: { value: "Jakarta" },
    });
    fireEvent.change(screen.getByLabelText("Nama pelanggan / tamu *"), {
      target: { value: "Pelanggan" },
    });
    fireEvent.change(screen.getByLabelText("Jual ke tamu dalam kontrak *"), {
      target: { value: "1500000" },
    });
    fireEvent.change(screen.getByLabelText("Tanggal mulai *"), {
      target: { value: "2026-10-15" },
    });
    fireEvent.change(screen.getByLabelText("Tanggal selesai *"), {
      target: { value: "2026-10-15" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Simpan Rental" }));

    await waitFor(() => {
      expect(saveRentalBooking).toHaveBeenCalledWith(
        expect.objectContaining({
          rental_type: "contract_own_vehicle",
          vehicle_id: vehicle.id,
          contract_setor: 0,
          contract_sale: 1_500_000,
          daily_rate: 0,
          selling_price: null,
        }),
      );
    });
  });

  it("counts non-cancelled schedules for each owned vehicle", async () => {
    vi.mocked(listRentalBookings).mockResolvedValue([savedRental]);

    render(
      <FleetManagement
        section="vehicles"
        onSectionChange={() => {}}
        onDataChanged={() => {}}
        newRentalRequest={0}
      />,
    );

    expect(await screen.findByRole("cell", { name: "1" })).toBeInTheDocument();
  });

  it("shows each owned vehicle's net profit for the selected month", async () => {
    vi.mocked(listRentalBookings).mockResolvedValue([
      savedRental,
      {
        ...savedRental,
        id: "partner-rental",
        vehicle_id: null,
        rental_type: "rent_to_rent_partner_to_guest",
        partner_name: "Mitra",
      },
    ]);

    render(
      <FleetManagement
        section="vehicles"
        onSectionChange={() => {}}
        onDataChanged={() => {}}
        newRentalRequest={0}
      />,
    );

    fireEvent.change(await screen.findByLabelText("Periode profit"), {
      target: { value: "2026-10" },
    });

    const profitCell = screen.getByText("1 rental periode ini").closest("td");
    expect(profitCell).toHaveTextContent("Rp450000");
  });

  it("shows a calendar with running and completed orders", async () => {
    const now = new Date();
    const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    vi.mocked(listRentalBookings).mockResolvedValue([
      { ...savedRental, id: "running-rental", start_date: date, end_date: date, booking_status: "Berjalan" },
      {
        ...savedRental,
        id: "completed-rental",
        start_date: date,
        end_date: date,
        customer_name: "Pelanggan selesai",
        booking_status: "Selesai",
      },
    ]);

    render(
      <FleetManagement
        section="calendar"
        onSectionChange={() => {}}
        onDataChanged={() => {}}
        newRentalRequest={0}
      />,
    );

    expect(await screen.findByRole("heading", { name: "Kalender Armada" })).toBeInTheDocument();
    expect(screen.getByText("Sedang berjalan sekarang")).toBeInTheDocument();
    expect(screen.getAllByText("Pelanggan selesai").length).toBeGreaterThan(0);
    expect(screen.getByText("Selesai bulan ini")).toBeInTheDocument();
  });

  it("imports the visible fleet list with MOB codes and skips the duplicate plate", async () => {
    render(
      <FleetManagement
        section="vehicles"
        onSectionChange={() => {}}
        onDataChanged={() => {}}
        newRentalRequest={0}
      />,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Tambah Daftar Mobil" }));

    await waitFor(() => {
      expect(saveVehicle).toHaveBeenCalledTimes(10);
      expect(saveVehicle).toHaveBeenCalledWith({
        fleet_code: "MOB-002",
        car_type: "INNOVA REBORN",
        plate_number: "BK 1614 AFG",
      });
    });
    expect(saveVehicle).not.toHaveBeenCalledWith(
      expect.objectContaining({ fleet_code: "MOB-008" }),
    );
  });

  it("records own-vehicle sales and calculates profit from sale price minus cost", async () => {
    render(
      <FleetManagement
        section="vehicles"
        onSectionChange={() => {}}
        onDataChanged={() => {}}
        newRentalRequest={0}
      />,
    );

    fireEvent.change(await screen.findByLabelText("Mobil yang dijual *"), {
      target: { value: vehicle.id },
    });
    fireEvent.change(screen.getByLabelText("Tanggal jual *"), {
      target: { value: "2026-10-15" },
    });
    fireEvent.change(screen.getByLabelText("Nama pembeli *"), {
      target: { value: "Pembeli" },
    });
    fireEvent.change(screen.getByLabelText("Harga jual mobil *"), {
      target: { value: "150000000" },
    });
    fireEvent.change(screen.getByLabelText("Harga setor / modal mobil *"), {
      target: { value: "100000000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Simpan Penjualan Mobil" }));

    await waitFor(() => {
      expect(saveVehicleSale).toHaveBeenCalledWith({
        vehicle_id: vehicle.id,
        sale_date: "2026-10-15",
        buyer_name: "Pembeli",
        sale_price: 150_000_000,
        cost_basis: 100_000_000,
        notes: null,
      });
    });
  });
});
