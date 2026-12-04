import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";

import {
  deleteRentalBooking,
  deleteRentalBookingRequest,
  deleteVehicle,
  friendlyError,
  listRentalBookingRequests,
  listRentalBookings,
  listVehicleSales,
  listVehicles,
  saveRentalBookingRequest,
  saveRentalBooking,
  saveVehicle,
  saveVehicleSale,
  type RentalBooking,
  type RentalBookingInput,
  type RentalBookingRequest,
  type RentalBookingRequestStatus,
  type Vehicle,
  type VehicleSale,
  type VehicleSaleInput,
} from "@/lib/api";
import { googleCalendarEventUrl } from "@/lib/calendar";
import {
  FLEET_RENTAL_TYPE_LABELS,
  isExcludedRental,
  isContractRentalType,
  isOwnVehicleRentalType,
  isSelfDriveService,
  rentalDuration,
  rentalNetProfit,
  rentalNormalCost,
  rentalTotal,
  summarizeFleet,
  summarizeOwnedVehicleProfits,
  vehicleTaxStatus,
  type FleetRental,
  type FleetRentalType,
} from "@/lib/fleet";
import { formatDateRangeID, formatRupiah, formatRupiahInput } from "@/lib/invoice";
import { FleetCalendar } from "./fleet-calendar";

export type FleetSection = "dashboard" | "vehicles" | "rentals" | "calendar" | "unitIncome";
type FleetManagementProps = {
  section: FleetSection;
  onSectionChange: (section: FleetSection) => void;
  onDataChanged: () => void;
  newRentalRequest: number;
};
type RentalForm = {
  id?: string;
  vehicle_id: string;
  rental_type: FleetRentalType;
  partner_name: string;
  city: string;
  car_type: string;
  plate_number: string;
  customer_name: string;
  whatsapp: string;
  start_date: string;
  end_date: string;
  start_time: string;
  end_time: string;
  rental_mode: "Kalender" | "24jam";
  service: string;
  delivery_fee: string;
  route: string;
  normal_rate: string;
  daily_rate: string;
  selling_price: string;
  contract_setor: string;
  contract_sale: string;
  deposit: string;
  paid: string;
  driver_cost: string;
  payment_status: RentalBooking["payment_status"];
  booking_status: RentalBooking["booking_status"];
  notes: string;
};
type VehicleForm = {
  id: string;
  fleet_code: string;
  car_type: string;
  plate_number: string;
  default_price: string;
};
type VehicleSaleForm = Pick<VehicleSaleInput, "vehicle_id" | "sale_date" | "buyer_name" | "notes"> & {
  sale_price: string;
  cost_basis: string;
};
type BulkVehicleEntry = Pick<Vehicle, "fleet_code" | "car_type" | "plate_number">;
type RentalCategory = "rtr" | "contract_partner_vehicle" | "contract_own_vehicle";
type RentalTypeFilter = RentalCategory | "all";

const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const money = (value: string) => Number(value.replace(/[^\d]/g, "")) || 0;
const inputClass = "w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm";
const cardClass = "rounded-[24px] border border-border bg-white p-5 shadow-card";
const buttonClass = "rounded-xl border border-border px-3 py-2 text-sm font-semibold";
const rentalTypeOptions: RentalCategory[] = [
  "rtr",
  "contract_partner_vehicle",
  "contract_own_vehicle",
];
const initialBulkVehicleText = [
  "MOB-002 | INNOVA REBORN | BK 1614 AFG",
  "MOB-003 | ALL-NEW Avanza | BK 1695 AEW",
  "MOB-004 | ALL-NEW Avanza | BK 1226 AFS",
  "MOB-005 | ALL-NEW AVANZA | BK 1538 AGG",
  "MOB-006 | ALL-NEW AVANZA | BK 1833 AGO",
  "MOB-007 | INNOVA ZENIX G HY | BK 1034 AGO",
  "MOB-009 | Allnew Avanza | BK 1290 AHA",
  "MOB-010 | Toyota Fortuner | BK 1565 AEB",
  "MOB-011 | Agya / Brio | BK 1425 AFU",
  "MOB-012 | Toyota Zenix Q | B 1863 RYQ",
].join("\n");
const emptyVehicleForm = (): VehicleForm => ({
  id: "",
  fleet_code: "",
  car_type: "",
  plate_number: "",
  default_price: "0",
});
const emptyVehicleSaleForm = (): VehicleSaleForm => ({
  vehicle_id: "",
  sale_date: today(),
  buyer_name: "",
  sale_price: "",
  cost_basis: "",
  notes: "",
});

function parseBulkVehicleText(text: string): { entries: BulkVehicleEntry[]; errors: string[] } {
  const entries: BulkVehicleEntry[] = [];
  const errors: string[] = [];
  const seenCodes = new Set<string>();
  const seenPlates = new Set<string>();

  text.split(/\r?\n/).forEach((line, index) => {
    if (!line.trim()) return;
    const [rawCode, rawCarType, rawPlate, extra] = line.split(/[|,\t]/).map((value) => value.trim());
    const fleet_code = rawCode?.toUpperCase() ?? "";
    const car_type = rawCarType ?? "";
    const plate_number = rawPlate?.toUpperCase() ?? "";
    const lineNumber = index + 1;

    if (extra !== undefined || !fleet_code || !car_type || !plate_number) {
      errors.push(`Baris ${lineNumber}: gunakan format Kode MOB | Jenis mobil | Plat.`);
      return;
    }
    if (!/^[A-Z0-9][A-Z0-9-]{0,29}$/.test(fleet_code)) {
      errors.push(`Baris ${lineNumber}: kode mobil tidak valid.`);
      return;
    }

    const normalizedPlate = plate_number.replace(/\s+/g, " ");
    if (seenCodes.has(fleet_code) || seenPlates.has(normalizedPlate)) {
      errors.push(`Baris ${lineNumber}: kode atau plat duplikat di dalam daftar.`);
      return;
    }
    seenCodes.add(fleet_code);
    seenPlates.add(normalizedPlate);
    entries.push({ fleet_code, car_type, plate_number: normalizedPlate });
  });

  return { entries, errors };
}

function emptyRental(): RentalForm {
  return {
    vehicle_id: "",
    rental_type: "rent_to_rent_partner_to_guest",
    partner_name: "",
    city: "", car_type: "", plate_number: "", customer_name: "", whatsapp: "",
    start_date: "", end_date: "", start_time: "10:00", end_time: "10:00",
    rental_mode: "Kalender", service: "Dengan Sopir", delivery_fee: "0", route: "", normal_rate: "",
    daily_rate: "0", selling_price: "", contract_setor: "", contract_sale: "",
    deposit: "0", paid: "0", driver_cost: "0",
    payment_status: "Belum Bayar", booking_status: "Booking", notes: "",
  };
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block space-y-2 text-sm"><span className="font-medium">{label}</span>{children}</label>;
}

export function FleetManagement({ section, onSectionChange, onDataChanged, newRentalRequest }: FleetManagementProps) {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [rentals, setRentals] = useState<RentalBooking[]>([]);
  const [vehicleSales, setVehicleSales] = useState<VehicleSale[]>([]);
  const [rentalForm, setRentalForm] = useState<RentalForm>(emptyRental);
  const [vehicleForm, setVehicleForm] = useState<VehicleForm>(emptyVehicleForm);
  const [vehicleSaleForm, setVehicleSaleForm] = useState<VehicleSaleForm>(emptyVehicleSaleForm);
  const [bulkVehicleText, setBulkVehicleText] = useState(initialBulkVehicleText);
  const [rentalView, setRentalView] = useState<"inbox" | "schedule">("inbox");
  const [rentalSaving, setRentalSaving] = useState(false);
  const [deletingRentalId, setDeletingRentalId] = useState<string | null>(null);
  const [vehicleSaving, setVehicleSaving] = useState(false);
  const [saleSaving, setSaleSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [month, setMonth] = useState(today().slice(0, 7));
  const [rentalTypeFilter, setRentalTypeFilter] = useState<RentalTypeFilter>("all");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [nextVehicles, nextRentals, nextVehicleSales] = await Promise.all([
        listVehicles(),
        listRentalBookings(),
        listVehicleSales(),
      ]);
      setVehicles(nextVehicles);
      setRentals(nextRentals);
      setVehicleSales(nextVehicleSales);
    } catch (reason) {
      setError(friendlyError(reason));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    setRentalForm(emptyRental());
    if (newRentalRequest > 0) setRentalView("schedule");
  }, [newRentalRequest]);

  const dashboard = useMemo(() => summarizeFleet(rentals, month), [rentals, month]);
  const vehicleProfitById = useMemo(
    () =>
      new Map(
        summarizeOwnedVehicleProfits(vehicles, rentals, month).map((summary) => [
          summary.vehicle_id,
          summary,
        ]),
      ),
    [vehicles, rentals, month],
  );
  const isContract = isContractRentalType(rentalForm.rental_type);
  const rentalCategory: RentalCategory = isContract
    ? rentalForm.rental_type === "contract_partner_vehicle"
      ? "contract_partner_vehicle"
      : "contract_own_vehicle"
    : "rtr";
  const usesOwnVehicle = isOwnVehicleRentalType(rentalForm.rental_type);
  const usesPartnerVehicle = !usesOwnVehicle;
  const isOwnVehicleToPartner = rentalForm.rental_type === "rent_to_rent_own_to_partner";
  const searchFiltered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return rentals.filter((rental) =>
      (rentalTypeFilter === "all" ||
        (rentalTypeFilter === "rtr"
          ? rental.rental_type.startsWith("rent_to_rent")
          : rental.rental_type === rentalTypeFilter)) &&
      (!term || [rental.city, rental.car_type, rental.plate_number, rental.customer_name, rental.partner_name ?? "", rental.whatsapp ?? "", rental.route ?? ""].some((value) => value.toLocaleLowerCase().includes(term))),
    );
  }, [rentals, rentalTypeFilter, search]);
  const bookings = searchFiltered.filter((rental) => rental.booking_status === "Booking");
  const runningRentals = searchFiltered.filter((rental) => rental.booking_status === "Berjalan");
  const otherRentals = searchFiltered.filter((rental) => !["Booking", "Berjalan"].includes(rental.booking_status));
  const rentalDays = rentalDuration(
    rentalForm.start_date,
    rentalForm.end_date,
    rentalForm.rental_mode,
    rentalForm.start_time,
    rentalForm.end_time,
  );
  const deliveryFee = isSelfDriveService(rentalForm.service) ? money(rentalForm.delivery_fee) : 0;
  const baseRentalTotal = rentalForm.selling_price
    ? money(rentalForm.selling_price)
    : rentalDays * money(rentalForm.daily_rate);
  const estimatedRentalTotal = isContract ? money(rentalForm.contract_sale) : baseRentalTotal;
  const estimatedRentalCost = isContract
    ? rentalForm.contract_setor.trim()
      ? money(rentalForm.contract_setor)
      : null
    : isOwnVehicleToPartner
      ? 0
      : rentalForm.normal_rate.trim()
        ? rentalDays * money(rentalForm.normal_rate)
        : null;
  const estimatedNetProfit =
    estimatedRentalCost === null
      ? null
      : estimatedRentalTotal + deliveryFee - estimatedRentalCost - money(rentalForm.driver_cost);
  const estimatedProfitLabel =
    estimatedNetProfit === null
      ? "Isi harga setor untuk menghitung profit bersih."
      : `Estimasi laba bersih ${formatRupiah(estimatedNetProfit)}`;

  function updateRental<K extends keyof RentalForm>(key: K, value: RentalForm[K]) {
    setRentalForm((current) => ({ ...current, [key]: value }));
  }
  function selectRentalCategory(category: RentalCategory) {
    setRentalForm((current) => {
      const rentalType: FleetRentalType =
        category === "rtr"
          ? current.rental_type === "rent_to_rent_own_to_partner"
            ? current.rental_type
            : "rent_to_rent_partner_to_guest"
          : category;
      return {
        ...current,
        rental_type: rentalType,
        vehicle_id: "",
        partner_name: "",
        car_type: "",
        plate_number: "",
        customer_name: "",
        normal_rate: "",
        daily_rate: "0",
        selling_price: "",
        contract_setor: rentalType === "contract_own_vehicle" ? "0" : "",
        contract_sale: "",
      };
    });
  }
  function selectRtrVehicleSource(source: "own" | "partner") {
    setRentalForm((current) => ({
      ...current,
      rental_type: source === "own" ? "rent_to_rent_own_to_partner" : "rent_to_rent_partner_to_guest",
      vehicle_id: "",
      partner_name: "",
      car_type: "",
      plate_number: "",
      normal_rate: "",
      daily_rate: "0",
      selling_price: "",
    }));
  }
  function updateRentalCity(city: string) {
    setRentalForm((current) => ({ ...current, city }));
  }
  function selectRentalVehicle(vehicleId: string) {
    const vehicle = vehicles.find((item) => item.id === vehicleId);
    setRentalForm((current) => ({
      ...current,
      vehicle_id: vehicle?.id ?? "",
      car_type: vehicle?.car_type ?? "",
      plate_number: vehicle?.plate_number ?? "",
      ...(vehicle && !isContractRentalType(current.rental_type)
        ? { daily_rate: String(vehicle.default_price ?? 0) }
        : {}),
    }));
  }
  function editRental(rental: FleetRental) {
    setRentalForm({
      id: rental.id, vehicle_id: rental.vehicle_id ?? "", rental_type: rental.rental_type,
      partner_name: rental.partner_name ?? "", city: rental.city === "Belum dipilih" ? "" : rental.city,
      car_type: rental.car_type, plate_number: rental.plate_number, customer_name: rental.customer_name,
      whatsapp: rental.whatsapp ?? "", start_date: rental.start_date, end_date: rental.end_date,
      start_time: rental.start_time?.slice(0, 5) ?? "10:00", end_time: rental.end_time?.slice(0, 5) ?? "10:00",
      rental_mode: rental.rental_mode, service: rental.service, route: rental.route ?? "",
      normal_rate: rental.normal_rate === null ? "" : String(rental.normal_rate),
      daily_rate: String(rental.daily_rate), selling_price: rental.selling_price === null ? "" : String(rental.selling_price),
      delivery_fee: String(rental.delivery_fee),
      contract_setor: rental.contract_setor === null ? "" : String(rental.contract_setor),
      contract_sale: rental.contract_sale === null ? "" : String(rental.contract_sale),
      deposit: String(rental.deposit), paid: String(rental.paid), driver_cost: String(rental.driver_cost),
      payment_status: rental.payment_status, booking_status: rental.booking_status, notes: rental.notes ?? "",
    });
    setRentalView("schedule");
    onSectionChange("rentals");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function startRentalFromRequest(request: RentalBookingRequest) {
    setRentalForm({
      ...emptyRental(),
      car_type: request.car_type,
      customer_name: request.customer_name,
      whatsapp: request.whatsapp,
      start_date: request.booking_date ?? "",
    });
    setRentalView("schedule");
  }
  async function submitRental(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const duration = rentalDuration(rentalForm.start_date, rentalForm.end_date, rentalForm.rental_mode, rentalForm.start_time, rentalForm.end_time);
    const selectedVehicle = vehicles.find((vehicle) => vehicle.id === rentalForm.vehicle_id);
    if (usesOwnVehicle && !selectedVehicle) {
      window.alert("Pilih unit kendaraan sendiri untuk kategori ini.");
      return;
    }
    if (selectedVehicle?.status === "Terjual" && !rentalForm.id) {
      window.alert("Mobil yang sudah terjual tidak bisa dipakai untuk booking baru.");
      return;
    }
    if (usesPartnerVehicle && !rentalForm.partner_name.trim()) {
      window.alert("Nama pemilik atau mitra kendaraan wajib diisi.");
      return;
    }
    if (rentalForm.rental_type === "rent_to_rent_partner_to_guest" && !rentalForm.normal_rate.trim()) {
      window.alert("Setor per hari untuk mobil mitra wajib diisi.");
      return;
    }
    if (rentalForm.vehicle_id && !selectedVehicle) {
      window.alert("Pilih unit kendaraan sendiri yang masih tersedia.");
      return;
    }
    if (!rentalForm.city.trim() || !rentalForm.car_type.trim() || !rentalForm.plate_number.trim() || !rentalForm.customer_name.trim()) {
      window.alert("Kota, kendaraan, nomor polisi, dan nama pelanggan wajib diisi."); return;
    }
    if (!duration) { window.alert("Periksa kembali tanggal dan jam mulai/selesai booking."); return; }
    if (isContract && (!rentalForm.contract_setor.trim() || !rentalForm.contract_sale.trim())) {
      window.alert("Nilai setor dan jual kontrak wajib diisi.");
      return;
    }
    if (isSelfDriveService(rentalForm.service) && money(rentalForm.delivery_fee) <= 0) {
      window.alert("Biaya antar-jemput mobil wajib diisi untuk layanan Lepas Kunci.");
      return;
    }
    const amounts = [
      !isContract && rentalForm.rental_type === "rent_to_rent_partner_to_guest" && rentalForm.normal_rate ? money(rentalForm.normal_rate) : null,
      !isContract && rentalForm.selling_price ? money(rentalForm.selling_price) : null,
      isContract ? money(rentalForm.contract_setor) : money(rentalForm.daily_rate),
      isContract ? money(rentalForm.contract_sale) : null,
      isSelfDriveService(rentalForm.service) ? money(rentalForm.delivery_fee) : null,
      money(rentalForm.deposit),
      money(rentalForm.paid),
      money(rentalForm.driver_cost),
    ].filter((value): value is number => value !== null);
    if (amounts.some((amount) => !Number.isSafeInteger(amount) || amount < 0 || amount > 10_000_000_000)) {
      window.alert("Periksa nominal harga, deposit, pembayaran, dan biaya operasional."); return;
    }
    const payload: RentalBookingInput = {
      ...(rentalForm.id ? { id: rentalForm.id } : {}),
      vehicle_id: usesOwnVehicle ? selectedVehicle?.id ?? null : null,
      rental_type: rentalForm.rental_type,
      partner_name: usesPartnerVehicle ? rentalForm.partner_name.trim() : null,
      contract_setor: isContract ? money(rentalForm.contract_setor) : null,
      contract_sale: isContract ? money(rentalForm.contract_sale) : null,
      city: rentalForm.city.trim(), car_type: selectedVehicle?.car_type ?? rentalForm.car_type.trim(), plate_number: selectedVehicle?.plate_number ?? rentalForm.plate_number.trim(),
      customer_name: rentalForm.customer_name.trim(), whatsapp: rentalForm.whatsapp.trim() || null,
      start_date: rentalForm.start_date, end_date: rentalForm.end_date, rental_mode: rentalForm.rental_mode,
      start_time: rentalForm.rental_mode === "24jam" ? rentalForm.start_time : null,
      end_time: rentalForm.rental_mode === "24jam" ? rentalForm.end_time : null,
      service: rentalForm.service, route: rentalForm.route.trim() || null,
      normal_rate: rentalForm.rental_type === "rent_to_rent_partner_to_guest" && rentalForm.normal_rate ? money(rentalForm.normal_rate) : null,
      daily_rate: isContract ? 0 : money(rentalForm.daily_rate),
      delivery_fee: isSelfDriveService(rentalForm.service) ? money(rentalForm.delivery_fee) : 0,
      selling_price: isContract || !rentalForm.selling_price ? null : money(rentalForm.selling_price),
      deposit: money(rentalForm.deposit), paid: money(rentalForm.paid), driver_cost: money(rentalForm.driver_cost),
      payment_status: rentalForm.payment_status, booking_status: rentalForm.booking_status, notes: rentalForm.notes.trim() || null,
    };
    setRentalSaving(true);
    try {
      await saveRentalBooking(payload);
      setRentalForm(emptyRental()); await refresh(); onDataChanged();
      window.alert("Rental terjadwal berhasil disimpan.");
    } catch (reason) { window.alert(friendlyError(reason)); }
    finally { setRentalSaving(false); }
  }
  async function submitVehicle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!vehicleForm.car_type.trim() || !vehicleForm.plate_number.trim()) { window.alert("Jenis mobil dan nomor polisi wajib diisi."); return; }
    setVehicleSaving(true);
    try {
      await saveVehicle({
        ...(vehicleForm.id ? { id: vehicleForm.id } : {}),
        fleet_code: vehicleForm.fleet_code.trim().toUpperCase() || null,
        car_type: vehicleForm.car_type.trim(),
        plate_number: vehicleForm.plate_number.trim().toUpperCase(),
        default_price: money(vehicleForm.default_price),
      });
      setVehicleForm(emptyVehicleForm()); await refresh(); onDataChanged();
      window.alert("Data kendaraan berhasil disimpan.");
    } catch (reason) { window.alert(friendlyError(reason)); }
    finally { setVehicleSaving(false); }
  }
  async function importVehicles(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { entries, errors } = parseBulkVehicleText(bulkVehicleText);
    if (errors.length) {
      window.alert(errors.slice(0, 5).join("\n"));
      return;
    }
    if (!entries.length) {
      window.alert("Masukkan minimal satu mobil untuk ditambahkan.");
      return;
    }

    const existingCodes = new Set(vehicles.map((vehicle) => vehicle.fleet_code?.trim().toUpperCase()).filter(Boolean));
    const existingPlates = new Set(vehicles.map((vehicle) => vehicle.plate_number.trim().toUpperCase().replace(/\s+/g, " ")));
    const skipped: string[] = [];
    const newEntries = entries.filter((entry) => {
      const code = entry.fleet_code?.trim().toUpperCase();
      const plate = entry.plate_number.trim().toUpperCase().replace(/\s+/g, " ");
      if (existingCodes.has(code) || existingPlates.has(plate)) {
        skipped.push(`${entry.fleet_code}: kode atau plat sudah terdaftar`);
        return false;
      }
      existingCodes.add(code);
      existingPlates.add(plate);
      return true;
    });

    if (!newEntries.length) {
      window.alert(skipped.length ? `Tidak ada mobil baru.\n${skipped.join("\n")}` : "Tidak ada mobil baru untuk ditambahkan.");
      return;
    }

    setVehicleSaving(true);
    let savedCount = 0;
    try {
      for (const entry of newEntries) {
        await saveVehicle(entry);
        savedCount++;
      }
      setBulkVehicleText("");
      await refresh();
      onDataChanged();
      window.alert(`${savedCount} mobil berhasil ditambahkan.${skipped.length ? `\nDilewati:\n${skipped.join("\n")}` : ""}`);
    } catch (reason) {
      await refresh();
      if (savedCount) onDataChanged();
      window.alert(`${savedCount} mobil berhasil ditambahkan sebelum proses terhenti. ${friendlyError(reason)}`);
    } finally {
      setVehicleSaving(false);
    }
  }
  async function submitVehicleSale(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const vehicle = vehicles.find((item) => item.id === vehicleSaleForm.vehicle_id);
    if (!vehicle || vehicle.status === "Terjual") {
      window.alert("Pilih mobil sendiri yang belum terjual.");
      return;
    }
    if (!vehicleSaleForm.sale_date || !vehicleSaleForm.buyer_name.trim()) {
      window.alert("Tanggal penjualan dan nama pembeli wajib diisi.");
      return;
    }
    if (!vehicleSaleForm.sale_price.trim() || !vehicleSaleForm.cost_basis.trim()) {
      window.alert("Harga jual dan harga setor/modal mobil wajib diisi.");
      return;
    }
    const salePrice = money(vehicleSaleForm.sale_price);
    const costBasis = money(vehicleSaleForm.cost_basis);
    if ([salePrice, costBasis].some((amount) => !Number.isSafeInteger(amount) || amount < 0 || amount > 10_000_000_000)) {
      window.alert("Harga jual dan harga setor/modal harus berupa angka antara Rp0 dan Rp10.000.000.000.");
      return;
    }

    setSaleSaving(true);
    try {
      await saveVehicleSale({
        vehicle_id: vehicle.id,
        sale_date: vehicleSaleForm.sale_date,
        buyer_name: vehicleSaleForm.buyer_name.trim(),
        sale_price: salePrice,
        cost_basis: costBasis,
        notes: (vehicleSaleForm.notes ?? "").trim() || null,
      });
      setVehicleSaleForm(emptyVehicleSaleForm());
      await refresh();
      onDataChanged();
      window.alert(`Mobil ${vehicle.fleet_code ?? vehicle.car_type} berhasil dicatat terjual.`);
    } catch (reason) {
      window.alert(friendlyError(reason));
    } finally {
      setSaleSaving(false);
    }
  }
  async function removeVehicle(vehicle: Vehicle) {
    if (vehicle.status === "Terjual") {
      window.alert("Mobil yang sudah terjual tidak dapat dihapus dari riwayat armada.");
      return;
    }
    if (!window.confirm(`Hapus kendaraan ${vehicle.car_type} (${vehicle.plate_number})?`)) return;
    try { await deleteVehicle(vehicle.id); await refresh(); onDataChanged(); }
    catch (reason) { window.alert(friendlyError(reason)); }
  }

  async function removeRental(rental: FleetRental) {
    if (!["Booking", "Dibatalkan", "No Show"].includes(rental.booking_status)) {
      window.alert("Hanya booking yang belum berjalan atau sudah batal/no-show yang bisa dihapus.");
      return;
    }
    if (!window.confirm(`Hapus booking ${rental.customer_name}? Data ini tidak bisa dipulihkan.`)) return;
    setDeletingRentalId(rental.id);
    try {
      await deleteRentalBooking(rental.id);
      await refresh();
      onDataChanged();
    } catch (reason) {
      window.alert(friendlyError(reason));
    } finally {
      setDeletingRentalId(null);
    }
  }

  if (loading) return <section className={cardClass}>Memuat data booking dan armada...</section>;
  if (error) return <section className={`${cardClass} space-y-3`}><p role="alert">{error}</p><button type="button" onClick={() => void refresh()} className="rounded-xl bg-slate-950 px-4 py-2 text-white">Coba lagi</button></section>;

  return <div className="space-y-6">
    {section === "dashboard" && <>
      <section className={`${cardClass} flex flex-wrap items-center justify-between gap-4`}><div><h2 className="text-xl font-bold">Dashboard Rental</h2><p className="mt-1 text-sm text-muted-foreground">Booking dan mobil yang sedang berjalan ditampilkan terpisah.</p></div><button type="button" onClick={() => { setRentalForm(emptyRental()); onSectionChange("rentals"); }} className="rounded-xl bg-slate-950 px-5 py-3 font-semibold text-white">+ Catat Booking</button></section>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button type="button" onClick={() => onSectionChange("rentals")} className="rounded-[24px] border border-amber-200 bg-amber-50 p-5 text-left"><div className="text-sm text-amber-800">Booking</div><div className="mt-2 text-3xl font-bold text-amber-950">{bookings.length}</div><div className="text-sm text-amber-800">Belum mulai</div></button>
        <button type="button" onClick={() => onSectionChange("rentals")} className="rounded-[24px] border border-emerald-200 bg-emerald-50 p-5 text-left"><div className="text-sm text-emerald-800">Mobil sedang berjalan</div><div className="mt-2 text-3xl font-bold text-emerald-950">{runningRentals.length}</div><div className="text-sm text-emerald-800">Sedang disewa</div></button>
        {[["Total tagihan bulan ini", formatRupiah(dashboard.totalBilling)], ["Keuntungan bersih bulan ini", formatRupiah(dashboard.profit)]].map(([label, value]) => <div key={label} className={cardClass}><div className="text-sm text-muted-foreground">{label}</div><div className="mt-2 text-2xl font-bold">{value}</div></div>)}
      </section>
      <section className={cardClass}><h3 className="mb-4 text-lg font-bold">Booking</h3><RentalTable rentals={bookings.slice(0, 8)} onEdit={editRental} onDelete={removeRental} deletingRentalId={deletingRentalId} /></section>
      <section className={cardClass}><h3 className="mb-4 text-lg font-bold">Mobil sedang berjalan</h3><RentalTable rentals={runningRentals.slice(0, 8)} onEdit={editRental} /></section>
    </>}

    {section === "calendar" && (
      <FleetCalendar rentals={rentals} vehicles={vehicles} onEdit={editRental} />
    )}

    {section === "vehicles" && <section className="space-y-5"><div><h2 className="text-2xl font-bold">Data Kendaraan</h2><p className="text-sm text-muted-foreground">Tambah dan kelola kendaraan armada. Jumlah rental tercatat mencakup mobil yang dipakai teman dan tidak menghitung batal atau no-show.</p></div>
      <form onSubmit={submitVehicle} className={`${cardClass} grid gap-4 md:grid-cols-4`}>
        <Field label="Kode mobil"><input value={vehicleForm.fleet_code} onChange={(e) => setVehicleForm((v) => ({ ...v, fleet_code: e.target.value }))} placeholder="Contoh: MOB-002" className={inputClass} /></Field>
        <Field label="Jenis mobil *"><input required value={vehicleForm.car_type} onChange={(e) => setVehicleForm((v) => ({ ...v, car_type: e.target.value }))} className={inputClass} /></Field>
        <Field label="Nomor polisi *"><input required value={vehicleForm.plate_number} onChange={(e) => setVehicleForm((v) => ({ ...v, plate_number: e.target.value }))} className={inputClass} /></Field>
        <Field label="Harga sewa per hari"><input inputMode="numeric" value={formatRupiahInput(vehicleForm.default_price)} onChange={(e) => setVehicleForm((v) => ({ ...v, default_price: formatRupiahInput(e.target.value) }))} className={inputClass} /></Field>
        <div className="flex items-end gap-2"><button disabled={vehicleSaving} className="rounded-xl bg-slate-950 px-4 py-2.5 text-white disabled:opacity-50">{vehicleSaving ? "Menyimpan..." : vehicleForm.id ? "Simpan Perubahan" : "Tambah Kendaraan"}</button>{vehicleForm.id && <button type="button" onClick={() => setVehicleForm(emptyVehicleForm())} className="rounded-xl border px-4 py-2.5">Batal</button>}</div>
      </form>
      <form onSubmit={importVehicles} className={`${cardClass} space-y-3`}>
        <div><h3 className="font-bold">Tambah banyak mobil sekaligus</h3><p className="text-sm text-muted-foreground">Satu baris per mobil dengan format Kode MOB | Jenis mobil | Plat. Daftar gambar sudah disiapkan; MOB-008 tidak dimasukkan karena platnya sama dengan MOB-005.</p></div>
        <textarea aria-label="Daftar mobil untuk ditambahkan" value={bulkVehicleText} onChange={(event) => setBulkVehicleText(event.target.value)} rows={8} className={`${inputClass} font-mono`} />
        <button disabled={vehicleSaving} className="rounded-xl bg-slate-950 px-4 py-2.5 text-white disabled:opacity-50">{vehicleSaving ? "Menambahkan mobil..." : "Tambah Daftar Mobil"}</button>
      </form>
      <form onSubmit={submitVehicleSale} className={`${cardClass} space-y-4`}>
        <div><h3 className="font-bold">Jual mobil sendiri</h3><p className="text-sm text-muted-foreground">Profit penjualan = harga jual − harga setor/modal. Setelah disimpan, mobil berstatus Terjual dan tidak bisa dipilih untuk booking baru.</p></div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Field label="Mobil yang dijual *"><select required value={vehicleSaleForm.vehicle_id} onChange={(event) => setVehicleSaleForm((current) => ({ ...current, vehicle_id: event.target.value }))} className={inputClass}><option value="">Pilih mobil sendiri</option>{vehicles.filter((vehicle) => vehicle.status !== "Terjual").map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.fleet_code ? `${vehicle.fleet_code} · ` : ""}{vehicle.car_type} · {vehicle.plate_number}</option>)}</select></Field>
          <Field label="Tanggal jual *"><input required type="date" value={vehicleSaleForm.sale_date} onChange={(event) => setVehicleSaleForm((current) => ({ ...current, sale_date: event.target.value }))} className={inputClass} /></Field>
          <Field label="Nama pembeli *"><input required value={vehicleSaleForm.buyer_name} onChange={(event) => setVehicleSaleForm((current) => ({ ...current, buyer_name: event.target.value }))} className={inputClass} /></Field>
          <Field label="Harga jual mobil *"><input required inputMode="numeric" value={formatRupiahInput(vehicleSaleForm.sale_price)} onChange={(event) => setVehicleSaleForm((current) => ({ ...current, sale_price: formatRupiahInput(event.target.value) }))} className={inputClass} /></Field>
          <Field label="Harga setor / modal mobil *"><input required inputMode="numeric" value={formatRupiahInput(vehicleSaleForm.cost_basis)} onChange={(event) => setVehicleSaleForm((current) => ({ ...current, cost_basis: formatRupiahInput(event.target.value) }))} className={inputClass} /></Field>
          <Field label="Catatan penjualan"><input value={vehicleSaleForm.notes ?? ""} onChange={(event) => setVehicleSaleForm((current) => ({ ...current, notes: event.target.value }))} className={inputClass} /></Field>
        </div>
        <p className="rounded-xl bg-muted p-3 text-sm">Estimasi profit: {formatRupiah(money(vehicleSaleForm.sale_price) - money(vehicleSaleForm.cost_basis))}</p>
        <button disabled={saleSaving} className="rounded-xl bg-slate-950 px-4 py-2.5 text-white disabled:opacity-50">{saleSaving ? "Menyimpan penjualan..." : "Simpan Penjualan Mobil"}</button>
      </form>
      <div className={`${cardClass} space-y-4`}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h3 className="font-bold">Keuntungan bersih tiap unit</h3>
            <p className="text-sm text-muted-foreground">
              Profit rental mobil sendiri pada periode terpilih. Mobil mitra dan booking batal/no-show tidak dihitung.
            </p>
          </div>
          <Field label="Periode profit">
            <input
              type="month"
              value={month}
              max={today().slice(0, 7)}
              onChange={(event) => event.target.value && setMonth(event.target.value)}
              className={inputClass}
            />
          </Field>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead>
              <tr className="border-b text-muted-foreground">
                {["Kode MOB", "Mobil / Plat", "Harga / Hari", "Rental tercatat", "Profit bersih", "Status", "Pajak", "Aksi"].map((label) => (
                  <th key={label} className="p-3">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {vehicles.map((vehicle) => {
                const profit = vehicleProfitById.get(vehicle.id);
                return (
                  <tr key={vehicle.id} className="border-b">
                    <td className="p-3">{vehicle.fleet_code || "—"}</td>
                    <td className="p-3">{vehicle.car_type}<div className="text-xs text-muted-foreground">{vehicle.plate_number}</div></td>
                    <td className="p-3">{vehicle.default_price === null ? "Belum diisi" : formatRupiah(vehicle.default_price)}</td>
                    <td className="p-3 font-semibold">{rentals.filter((rental) => rental.vehicle_id === vehicle.id && !isExcludedRental(rental)).length}</td>
                    <td className="p-3 font-semibold">{formatRupiah(profit?.net_profit ?? 0)}<div className="text-xs font-normal text-muted-foreground">{profit?.rental_count ?? 0} rental periode ini</div></td>
                    <td className="p-3">{vehicle.status}</td>
                    <td className="p-3">{vehicleTaxStatus(vehicle.tax_date)}</td>
                    <td className="p-3">
                      <div className="flex gap-2">
                        <button type="button" onClick={() => setVehicleForm({ id: vehicle.id, fleet_code: vehicle.fleet_code ?? "", car_type: vehicle.car_type, plate_number: vehicle.plate_number, default_price: String(vehicle.default_price ?? 0) })} className="rounded-lg border px-3 py-1.5">Edit</button>
                        <button type="button" onClick={() => void removeVehicle(vehicle)} className="rounded-lg border border-red-200 px-3 py-1.5 text-red-700">Hapus</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {vehicles.length === 0 && <tr><td colSpan={8} className="p-5 text-center">Belum ada data kendaraan.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      <section className={cardClass}>
        <h3 className="mb-4 font-bold">Riwayat penjualan mobil</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] text-left text-sm">
            <thead><tr className="border-b text-muted-foreground">{["Tanggal", "Mobil", "Pembeli", "Harga jual", "Setor / modal", "Profit"].map((label) => <th key={label} className="p-3">{label}</th>)}</tr></thead>
            <tbody>{vehicleSales.map((sale) => {
              const soldVehicle = vehicles.find((vehicle) => vehicle.id === sale.vehicle_id);
              return <tr key={sale.id} className="border-b">
                <td className="p-3">{sale.sale_date}</td>
                <td className="p-3">{soldVehicle?.fleet_code ? `${soldVehicle.fleet_code} · ` : ""}{soldVehicle?.car_type ?? "Mobil"}<div className="text-xs text-muted-foreground">{soldVehicle?.plate_number ?? ""}</div></td>
                <td className="p-3">{sale.buyer_name}</td>
                <td className="p-3">{formatRupiah(sale.sale_price)}</td>
                <td className="p-3">{formatRupiah(sale.cost_basis)}</td>
                <td className="p-3 font-semibold">{formatRupiah(sale.sale_price - sale.cost_basis)}</td>
              </tr>;
            })}{vehicleSales.length === 0 && <tr><td colSpan={6} className="p-5 text-center text-muted-foreground">Belum ada penjualan mobil.</td></tr>}</tbody>
          </table>
        </div>
      </section>
    </section>}

    {section === "rentals" && <section className="space-y-5">
      <div className={`${cardClass} flex flex-wrap items-center justify-between gap-3`}>
        <div>
          <h2 className="text-2xl font-bold">Booking dan Rental</h2>
          <p className="mt-1 text-sm text-muted-foreground">Catat permintaan WhatsApp dulu, lengkapi jadwal saat detail rental sudah diketahui.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={rentalView === "inbox"} onClick={() => setRentalView("inbox")} className={rentalView === "inbox" ? "rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white" : buttonClass}>Booking Masuk</button>
          <button type="button" aria-pressed={rentalView === "schedule"} onClick={() => setRentalView("schedule")} className={rentalView === "schedule" ? "rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white" : buttonClass}>Jadwal Rental</button>
        </div>
      </div>
      {rentalView === "inbox" && <RentalBookingIntake onScheduleRequest={startRentalFromRequest} />}
      {rentalView === "schedule" && <>
      <div className={`${cardClass} flex flex-wrap items-center justify-between gap-3`}><div><h2 className="text-xl font-bold">{rentalForm.id ? "Edit Rental Terjadwal" : "Catat Rental Terjadwal"}</h2><p className="mt-1 text-sm text-muted-foreground">Isi kota, jadwal, kendaraan, dan harga setelah informasinya tersedia.</p></div><button type="button" onClick={() => setRentalForm(emptyRental())} className={buttonClass}>+ Rental Baru</button></div>
      <form onSubmit={submitRental} className={`${cardClass} space-y-5`}>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Field label="Jenis transaksi *"><select value={rentalCategory} onChange={(event) => selectRentalCategory(event.target.value as RentalCategory)} className={inputClass}>{rentalTypeOptions.map((category) => <option key={category} value={category}>{category === "rtr" ? "RTR" : FLEET_RENTAL_TYPE_LABELS[category]}</option>)}</select></Field>
          <Field label="Kota tujuan *"><input required value={rentalForm.city} onChange={(e) => updateRentalCity(e.target.value)} placeholder="Contoh: Jakarta" className={inputClass} /></Field>
          {rentalCategory === "rtr" && <Field label="Sumber kendaraan *"><select value={usesOwnVehicle ? "own" : "partner"} onChange={(event) => selectRtrVehicleSource(event.target.value as "own" | "partner")} className={inputClass}><option value="own">Mobil sendiri</option><option value="partner">Mobil mitra</option></select></Field>}
          {usesOwnVehicle ? <>
            <Field label="Unit kendaraan sendiri *"><select required value={rentalForm.vehicle_id} onChange={(event) => selectRentalVehicle(event.target.value)} className={inputClass}><option value="">Pilih unit armada sendiri</option>{vehicles.filter((vehicle) => vehicle.status !== "Terjual" || (Boolean(rentalForm.id) && vehicle.id === rentalForm.vehicle_id)).map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.fleet_code ? `${vehicle.fleet_code} · ` : ""}{vehicle.car_type} · {vehicle.plate_number}{vehicle.status === "Terjual" ? " · Terjual" : ""}</option>)}</select></Field>
            <div className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">Data mobil dan plat akan diambil dari armada kendaraan sendiri.</div>
          </> : <>
            <Field label="Nama pemilik / mitra *"><input required value={rentalForm.partner_name} onChange={(e) => updateRental("partner_name", e.target.value)} className={inputClass} /></Field>
            <Field label="Jenis mobil *"><input required value={rentalForm.car_type} onChange={(e) => updateRental("car_type", e.target.value)} placeholder="Contoh: Toyota Avanza" className={inputClass} /></Field>
            <Field label="Nomor polisi *"><input required value={rentalForm.plate_number} onChange={(e) => updateRental("plate_number", e.target.value)} className={inputClass} /></Field>
          </>}
          <Field label={`${isOwnVehicleToPartner ? "Nama teman / pemakai" : "Nama pelanggan / tamu"} *`}><input required value={rentalForm.customer_name} onChange={(e) => updateRental("customer_name", e.target.value)} className={inputClass} /></Field>
          <Field label="No. WhatsApp"><input inputMode="tel" value={rentalForm.whatsapp} onChange={(e) => updateRental("whatsapp", e.target.value)} className={inputClass} /></Field>
          <Field label="Mode sewa"><select value={rentalForm.rental_mode} onChange={(e) => updateRental("rental_mode", e.target.value as RentalForm["rental_mode"])} className={inputClass}><option value="Kalender">Harian (tanggal kalender)</option><option value="24jam">24 jam</option></select></Field>
          <Field label="Tanggal mulai *"><input required type="date" value={rentalForm.start_date} onChange={(e) => updateRental("start_date", e.target.value)} className={inputClass} /></Field>
          {rentalForm.rental_mode === "24jam" && <Field label="Jam mulai *"><input required type="time" value={rentalForm.start_time} onChange={(e) => updateRental("start_time", e.target.value)} className={inputClass} /></Field>}
          <Field label="Tanggal selesai *"><input required type="date" min={rentalForm.start_date} value={rentalForm.end_date} onChange={(e) => updateRental("end_date", e.target.value)} className={inputClass} /></Field>
          {rentalForm.rental_mode === "24jam" && <Field label="Jam selesai *"><input required type="time" value={rentalForm.end_time} onChange={(e) => updateRental("end_time", e.target.value)} className={inputClass} /></Field>}
          <Field label="Layanan"><select value={rentalForm.service} onChange={(e) => updateRental("service", e.target.value)} className={inputClass}><option>Dengan Sopir</option><option>Lepas Kunci</option></select></Field>
          <Field label={`Biaya antar-jemput mobil${isSelfDriveService(rentalForm.service) ? " *" : " (Lepas Kunci)"}`}><input required={isSelfDriveService(rentalForm.service)} inputMode="numeric" value={formatRupiahInput(rentalForm.delivery_fee)} onChange={(e) => updateRental("delivery_fee", formatRupiahInput(e.target.value))} className={inputClass} /><span className="text-xs text-muted-foreground">Khusus Lepas Kunci · masuk profit bersih, bukan tagihan pelanggan.</span></Field>
          <Field label="Rute"><input value={rentalForm.route} onChange={(e) => updateRental("route", e.target.value)} className={inputClass} /></Field>
          {isContract ? <>
            <Field label="Setor dalam kontrak *"><input required inputMode="numeric" value={formatRupiahInput(rentalForm.contract_setor)} onChange={(e) => updateRental("contract_setor", formatRupiahInput(e.target.value))} className={inputClass} /></Field>
            <Field label="Jual ke tamu dalam kontrak *"><input required inputMode="numeric" value={formatRupiahInput(rentalForm.contract_sale)} onChange={(e) => updateRental("contract_sale", formatRupiahInput(e.target.value))} className={inputClass} /></Field>
          </> : <>
            {rentalForm.rental_type === "rent_to_rent_partner_to_guest" && <Field label="Harga setor per hari *"><input required inputMode="numeric" value={formatRupiahInput(rentalForm.normal_rate)} onChange={(e) => updateRental("normal_rate", formatRupiahInput(e.target.value))} className={inputClass} /></Field>}
            <Field label={`${isOwnVehicleToPartner ? "Pendapatan per hari *" : "Harga jual per hari *"}`}><input required inputMode="numeric" value={formatRupiahInput(rentalForm.daily_rate)} onChange={(e) => updateRental("daily_rate", formatRupiahInput(e.target.value))} className={inputClass} /></Field>
            <Field label="Total sewa di luar antar-jemput"><input inputMode="numeric" value={formatRupiahInput(rentalForm.selling_price)} onChange={(e) => updateRental("selling_price", formatRupiahInput(e.target.value))} className={inputClass} /></Field>
          </>}
          <Field label="Deposit"><input inputMode="numeric" value={formatRupiahInput(rentalForm.deposit)} onChange={(e) => updateRental("deposit", formatRupiahInput(e.target.value))} className={inputClass} /></Field>
          <Field label="Sudah dibayar"><input inputMode="numeric" value={formatRupiahInput(rentalForm.paid)} onChange={(e) => updateRental("paid", formatRupiahInput(e.target.value))} className={inputClass} /></Field>
          <Field label="Operasional driver"><input inputMode="numeric" value={formatRupiahInput(rentalForm.driver_cost)} onChange={(e) => updateRental("driver_cost", formatRupiahInput(e.target.value))} className={inputClass} /></Field>
          <Field label="Status booking"><select value={rentalForm.booking_status} onChange={(e) => updateRental("booking_status", e.target.value as RentalForm["booking_status"])} className={inputClass}>{["Booking", "Berjalan", "Selesai", "Dibatalkan", "No Show"].map((status) => <option key={status}>{status}</option>)}</select></Field>
          <Field label="Status pembayaran"><select value={rentalForm.payment_status} onChange={(e) => updateRental("payment_status", e.target.value as RentalForm["payment_status"])} className={inputClass}>{["Belum Bayar", "DP", "Lunas", "Dibatalkan"].map((status) => <option key={status}>{status}</option>)}</select></Field>
          <Field label="Catatan"><textarea value={rentalForm.notes} onChange={(e) => updateRental("notes", e.target.value)} className={`${inputClass} min-h-20`} /></Field>
        </div>
        <p className="rounded-xl bg-muted p-3 text-sm">{isContract
          ? <>Kontrak tetap · Jual {formatRupiah(estimatedRentalTotal)} · Estimasi tagihan {formatRupiah(estimatedRentalTotal)} · Setor {formatRupiah(money(rentalForm.contract_setor))} · Antar-jemput (profit) {formatRupiah(deliveryFee)} · {estimatedProfitLabel}</>
          : <>{rentalDays} hari · Estimasi tagihan {formatRupiah(estimatedRentalTotal)} · Antar-jemput (profit) {formatRupiah(deliveryFee)} · {estimatedProfitLabel}</>
        }</p>
        <div className="flex flex-wrap gap-3"><button disabled={rentalSaving} className="rounded-xl bg-slate-950 px-5 py-3 font-semibold text-white disabled:opacity-50">{rentalSaving ? "Menyimpan..." : rentalForm.id ? "Simpan Perubahan" : "Simpan Rental"}</button>{rentalForm.id && <button type="button" onClick={() => setRentalForm(emptyRental())} className="rounded-xl border px-5 py-3">Batal Edit</button>}</div>
      </form>
      <div className="flex flex-col gap-3 sm:flex-row"><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari mobil / pelanggan / mitra" className={`${inputClass} sm:max-w-sm`} /><select aria-label="Filter jenis transaksi" value={rentalTypeFilter} onChange={(event) => setRentalTypeFilter(event.target.value as RentalTypeFilter)} className={`${inputClass} sm:max-w-sm`}><option value="all">Semua jenis transaksi</option>{rentalTypeOptions.map((category) => <option key={category} value={category}>{category === "rtr" ? "RTR" : FLEET_RENTAL_TYPE_LABELS[category]}</option>)}</select><button type="button" onClick={() => void refresh()} className={buttonClass}>Segarkan</button></div>
      <section className={cardClass}><div className="mb-4"><h3 className="text-lg font-bold">Booking · Belum berjalan ({bookings.length})</h3><p className="text-sm text-muted-foreground">Tekan tombol Google Calendar untuk membuka form acara; tekan Simpan di Google Calendar agar masuk.</p></div><RentalTable rentals={bookings} onEdit={editRental} onDelete={removeRental} deletingRentalId={deletingRentalId} showCalendar /></section>
      <section className={cardClass}><div className="mb-4"><h3 className="text-lg font-bold">Mobil sedang berjalan ({runningRentals.length})</h3><p className="text-sm text-muted-foreground">Daftar khusus kendaraan yang sedang disewa.</p></div><RentalTable rentals={runningRentals} onEdit={editRental} onDelete={removeRental} deletingRentalId={deletingRentalId} /></section>
      {otherRentals.length > 0 && <section className={cardClass}><h3 className="mb-4 text-lg font-bold">Selesai / dibatalkan / status lain ({otherRentals.length})</h3><RentalTable rentals={otherRentals} onEdit={editRental} onDelete={removeRental} deletingRentalId={deletingRentalId} /></section>}
      </>}
    </section>}

    {section === "unitIncome" && <section className="space-y-5"><div><h2 className="text-2xl font-bold">Pendapatan / Kota</h2><p className="text-sm text-muted-foreground">Ringkasan seluruh booking dan keuntungan bersih.</p></div><Field label="Periode"><input type="month" value={month} max={today().slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} className={inputClass} /></Field><section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[["Jumlah booking", rentals.filter((r) => r.start_date.startsWith(month) && !isExcludedRental(r)).length], ["Tagihan", formatRupiah(dashboard.totalBilling)], ["Dibayar", formatRupiah(rentals.filter((r) => r.start_date.startsWith(month)).reduce((sum, r) => sum + r.paid, 0))], ["Keuntungan", formatRupiah(dashboard.profit)]].map(([label, value]) => <div key={String(label)} className={cardClass}><div className="text-sm text-muted-foreground">{label}</div><div className="mt-2 text-2xl font-bold">{value}</div></div>)}</section><section className={cardClass}><RentalTable rentals={rentals.filter((r) => r.start_date.startsWith(month))} onEdit={editRental} /></section></section>}
  </div>;
}

function RentalTable({ rentals, onEdit, onDelete, deletingRentalId, showCalendar = false }: { rentals: FleetRental[]; onEdit: (rental: FleetRental) => void; onDelete?: (rental: FleetRental) => void; deletingRentalId?: string | null; showCalendar?: boolean }) {
  return <div className="overflow-x-auto"><table className="w-full min-w-[1100px] text-left text-sm"><thead><tr className="border-b text-muted-foreground">{["Kota", "Mobil / Plat", "Pelanggan", "Jadwal", "Tagihan", "Status", "Aksi"].map((label) => <th key={label} className="p-3">{label}</th>)}</tr></thead><tbody>{rentals.map((rental) => {
    const days = rentalDuration(rental.start_date, rental.end_date, rental.rental_mode, rental.start_time, rental.end_time);
    const total = rentalTotal(rental);
    const isContract = isContractRentalType(rental.rental_type);
    const canDelete = ["Booking", "Dibatalkan", "No Show"].includes(rental.booking_status);
    return <tr key={rental.id} className="border-b last:border-0"><td className="p-3">{rental.city}</td><td className="p-3 font-medium">{rental.car_type}<div className="text-xs text-muted-foreground">{rental.plate_number}</div><div className="text-xs text-muted-foreground">{FLEET_RENTAL_TYPE_LABELS[rental.rental_type]}</div></td><td className="p-3">{rental.customer_name}<div className="text-xs text-muted-foreground">{rental.partner_name ? `Pemilik / mitra: ${rental.partner_name}` : rental.whatsapp || "Tanpa WhatsApp"}</div></td><td className="p-3">{formatDateRangeID(rental.start_date, days, true)}<div className="text-xs text-muted-foreground">{isContract ? "Kontrak tetap" : <>{rental.rental_mode === "24jam" ? `${rental.start_time?.slice(0, 5)}–${rental.end_time?.slice(0, 5)} · ` : ""}{days} hari</>}</div></td><td className="p-3">{formatRupiah(total)}<div className="text-xs text-muted-foreground">{isContract ? `Setor ${formatRupiah(rental.contract_setor ?? 0)}` : `Dibayar ${formatRupiah(rental.paid)}`}</div>{isSelfDriveService(rental.service) && rental.delivery_fee > 0 && <div className="text-xs text-muted-foreground">Antar-jemput (profit) {formatRupiah(rental.delivery_fee)}</div>}</td><td className="p-3">{rental.booking_status}<div className="text-xs text-muted-foreground">{rental.payment_status}</div></td><td className="p-3"><div className="flex flex-wrap gap-2"><button type="button" onClick={() => onEdit(rental)} className="rounded-lg border px-3 py-2 text-xs font-semibold">Edit</button>{onDelete && canDelete && <button type="button" onClick={() => onDelete(rental)} disabled={deletingRentalId === rental.id} aria-label={`Hapus booking ${rental.customer_name}`} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-50">{deletingRentalId === rental.id ? "Menghapus..." : "Hapus"}</button>}{showCalendar && <a href={googleCalendarEventUrl(rental)} target="_blank" rel="noopener noreferrer" aria-label={`Tambah booking ${rental.customer_name} ke Google Calendar`} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white">Tambah ke Google Calendar</a>}</div></td></tr>;
  })}{rentals.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-muted-foreground">Belum ada data di bagian ini.</td></tr>}</tbody></table></div>;
}

type BookingRequestForm = Pick<
  RentalBookingRequest,
  "customer_name" | "whatsapp" | "car_type" | "booking_date"
>;

const emptyBookingRequest = (): BookingRequestForm => ({
  customer_name: "",
  whatsapp: "",
  car_type: "",
  booking_date: "",
});

function RentalBookingIntake({
  onScheduleRequest,
}: {
  onScheduleRequest: (request: RentalBookingRequest) => void;
}) {
  const [requests, setRequests] = useState<RentalBookingRequest[]>([]);
  const [form, setForm] = useState<BookingRequestForm>(emptyBookingRequest);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setRequests(await listRentalBookingRequests());
    } catch (reason) {
      setError(friendlyError(reason));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const request = {
      customer_name: form.customer_name.trim(),
      whatsapp: form.whatsapp.trim(),
      car_type: form.car_type.trim(),
      booking_date: form.booking_date.trim(),
    };
    if (!request.customer_name || !request.whatsapp || !request.car_type || !request.booking_date) {
      window.alert("Nama pelanggan, nomor WhatsApp, tipe mobil, dan tanggal booking wajib diisi.");
      return;
    }

    setSaving(true);
    try {
      const saved = await saveRentalBookingRequest({
        ...request,
        ...(editingId ? { id: editingId } : {}),
      });
      setRequests((current) =>
        [saved, ...current.filter((item) => item.id !== saved.id)].sort(
          (left, right) => right.created_at.localeCompare(left.created_at),
        ),
      );
      setForm(emptyBookingRequest());
      setEditingId(null);
      window.alert(editingId ? "Booking masuk berhasil diperbarui." : "Booking masuk berhasil disimpan.");
    } catch (reason) {
      window.alert(friendlyError(reason));
    } finally {
      setSaving(false);
    }
  }

  function editRequest(request: RentalBookingRequest) {
    setForm({
      customer_name: request.customer_name,
      whatsapp: request.whatsapp,
      car_type: request.car_type,
      booking_date: request.booking_date ?? "",
    });
    setEditingId(request.id);
  }

  async function updateRequestStatus(
    request: RentalBookingRequest,
    status: RentalBookingRequestStatus,
  ) {
    if (!request.booking_date) {
      window.alert("Isi tanggal booking terlebih dahulu melalui tombol Edit.");
      return;
    }
    setUpdatingStatusId(request.id);
    try {
      const updated = await saveRentalBookingRequest({
        id: request.id,
        customer_name: request.customer_name,
        whatsapp: request.whatsapp,
        car_type: request.car_type,
        booking_date: request.booking_date,
        status,
      });
      setRequests((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } catch (reason) {
      window.alert(friendlyError(reason));
    } finally {
      setUpdatingStatusId(null);
    }
  }

  async function removeRequest(request: RentalBookingRequest) {
    if (!window.confirm(`Hapus booking masuk dari ${request.customer_name}?`)) return;
    try {
      await deleteRentalBookingRequest(request.id);
      setRequests((current) => current.filter((item) => item.id !== request.id));
      if (editingId === request.id) {
        setEditingId(null);
        setForm(emptyBookingRequest());
      }
    } catch (reason) {
      window.alert(friendlyError(reason));
    }
  }

  return (
    <div className="space-y-5">
      <form onSubmit={submitRequest} className={`${cardClass} space-y-4`}>
        <div>
          <h3 className="text-lg font-bold">
            {editingId ? "Edit Booking Masuk" : "Catat Booking Masuk WhatsApp"}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Isi tanggal booking dan data yang sudah diketahui. Kota, tanggal selesai, dan harga bisa dilengkapi nanti.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Field label="Nama pelanggan *">
            <input
              required
              maxLength={120}
              value={form.customer_name}
              onChange={(event) =>
                setForm((current) => ({ ...current, customer_name: event.target.value }))
              }
              className={inputClass}
            />
          </Field>
          <Field label="Nomor WhatsApp *">
            <input
              required
              type="tel"
              inputMode="tel"
              maxLength={32}
              value={form.whatsapp}
              onChange={(event) =>
                setForm((current) => ({ ...current, whatsapp: event.target.value }))
              }
              placeholder="Contoh: 08xxxxxxxxxx"
              className={inputClass}
            />
          </Field>
          <Field label="Tipe mobil *">
            <input
              required
              maxLength={120}
              value={form.car_type}
              onChange={(event) =>
                setForm((current) => ({ ...current, car_type: event.target.value }))
              }
              placeholder="Contoh: Zenix G Hybrid"
              className={inputClass}
            />
          </Field>
          <Field label="Tanggal booking *">
            <input
              required
              type="date"
              value={form.booking_date}
              onChange={(event) =>
                setForm((current) => ({ ...current, booking_date: event.target.value }))
              }
              className={inputClass}
            />
          </Field>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-slate-950 px-5 py-3 font-semibold text-white disabled:opacity-50"
          >
            {saving ? "Menyimpan..." : editingId ? "Simpan Perubahan" : "Simpan Booking Masuk"}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(emptyBookingRequest());
              }}
              className={buttonClass}
            >
              Batal Edit
            </button>
          )}
        </div>
      </form>

      <section className={`${cardClass} space-y-4`}>
        <div>
          <h3 className="text-lg font-bold">Antrean Booking Masuk</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Booking awal tidak mengunci jadwal armada sampai detail rental dilengkapi.
          </p>
        </div>
        {error ? (
          <div className="space-y-3" role="alert">
            <p className="text-sm text-destructive">{error}</p>
            <button type="button" onClick={() => void refresh()} className={buttonClass}>
              Coba lagi
            </button>
          </div>
        ) : loading ? (
          <p className="text-sm text-muted-foreground">Memuat booking masuk...</p>
        ) : requests.length === 0 ? (
          <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">
            Belum ada booking masuk. Isi nama, nomor WhatsApp, tipe mobil, dan tanggal booking untuk mencatat permintaan baru.
          </p>
        ) : (
          <div className="space-y-3">
            {requests.map((request) => (
              <article
                key={request.id}
                className="flex flex-col gap-4 rounded-2xl border border-border p-4 lg:flex-row lg:items-center lg:justify-between"
              >
                <div>
                  <h4 className="font-semibold">{request.customer_name}</h4>
                  <p className="text-sm text-muted-foreground">{request.whatsapp}</p>
                  <p className="mt-1 text-sm font-medium">{request.car_type}</p>
                  <p className="mt-1 text-sm">
                    Tanggal booking:{" "}
                    {request.booking_date
                      ? formatDateRangeID(request.booking_date, 1, true)
                      : "Belum diisi"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Masuk {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(request.created_at))}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={`Status booking ${request.customer_name}`}
                    value={request.status}
                    disabled={updatingStatusId === request.id || !request.booking_date}
                    onChange={(event) =>
                      void updateRequestStatus(
                        request,
                        event.target.value as RentalBookingRequestStatus,
                      )
                    }
                    className="rounded-xl border border-input bg-background px-3 py-2 text-sm"
                  >
                    {(["Baru", "Diproses", "Selesai", "Batal"] as const).map((status) => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => onScheduleRequest(request)}
                    className="rounded-xl bg-slate-950 px-3 py-2 text-sm font-semibold text-white"
                  >
                    Lengkapi rental
                  </button>
                  <button type="button" onClick={() => editRequest(request)} className={buttonClass}>
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeRequest(request)}
                    className="rounded-xl border border-red-200 px-3 py-2 text-sm font-semibold text-red-700"
                  >
                    Hapus
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
