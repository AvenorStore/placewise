import type { BookingRequest, Reservation, TableHotspot } from "../types/booking";
import { getReservationEndTime } from "../utils/bookingAvailability";
import {
  getPublicApiHeaders,
  getRestUrl,
  isSupabaseConfigured,
} from "./supabaseClient";

type ReservationRow = {
  created_at: string;
  email?: string | null;
  end_time: string;
  guest_name?: string | null;
  id: string;
  notes?: string | null;
  party_size: number;
  phone?: string | null;
  reservation_date: string;
  restaurant_id: string;
  start_time: string;
  status?: "confirmed" | "cancelled";
  table_id: string;
  table_number?: number | null;
};

type FetchReservationsParams = {
  fromDate: string;
  restaurantId: string;
  toDate: string;
};

type CreateReservationParams = {
  durationMinutes: number;
  request: BookingRequest;
  restaurantId: string;
  table: TableHotspot;
};

function normalizeTime(time: string) {
  return time.slice(0, 5);
}

function rowToReservation(row: ReservationRow): Reservation {
  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    tableId: row.table_id,
    tableNumber: row.table_number ?? undefined,
    date: row.reservation_date,
    startTime: normalizeTime(row.start_time),
    endTime: normalizeTime(row.end_time),
    guests: row.party_size,
    guestName: row.guest_name ?? undefined,
    phone: row.phone ?? undefined,
    email: row.email ?? undefined,
    notes: row.notes ?? undefined,
    status: row.status,
    createdAt: row.created_at,
  };
}

export function isReservationsApiConfigured() {
  return isSupabaseConfigured();
}

export async function fetchReservationsForRange({
  fromDate,
  restaurantId,
  toDate,
}: FetchReservationsParams) {
  const query = new URLSearchParams();
  query.set("restaurant_id", `eq.${restaurantId}`);
  query.append("reservation_date", `gte.${fromDate}`);
  query.append("reservation_date", `lte.${toDate}`);
  query.set("status", "eq.confirmed");
  query.set(
    "select",
    "id,restaurant_id,table_id,table_number,reservation_date,start_time,end_time,party_size,status,created_at",
  );
  const url = getRestUrl(`reservation_availability?${query.toString()}`);
  const response = await fetch(url, {
    headers: getPublicApiHeaders(),
  });

  if (!response.ok) {
    throw new Error("Reservierungen konnten nicht geladen werden.");
  }

  const rows = (await response.json()) as ReservationRow[];
  return rows.map(rowToReservation);
}

export async function createReservation({
  durationMinutes,
  request,
  restaurantId,
  table,
}: CreateReservationParams) {
  const payload = {
    restaurant_id: restaurantId,
    table_id: table.id,
    table_number: table.tableNumber ?? null,
    reservation_date: request.date,
    start_time: request.time,
    end_time: getReservationEndTime(request.time, durationMinutes),
    party_size: request.guests,
    guest_name: request.name.trim(),
    phone: request.phone.trim(),
    email: request.email?.trim() || null,
    notes: request.notes?.trim() || null,
    status: "confirmed",
  };

  const response = await fetch(getRestUrl("reservations"), {
    body: JSON.stringify(payload),
    headers: {
      ...getPublicApiHeaders(),
      Prefer: "return=minimal",
    },
    method: "POST",
  });

  if (response.status === 409) {
    throw new Error("Dieser Tisch wurde gerade für diese Zeit gebucht.");
  }

  if (!response.ok) {
    throw new Error("Reservierung konnte nicht gespeichert werden.");
  }
}
