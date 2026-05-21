import type { Reservation, TableHotspot } from "../types/booking";
import { getReservationEndTime } from "../utils/bookingAvailability";
import {
  getAuthenticatedApiHeaders,
  getRestUrl,
  readSupabaseError,
} from "./supabaseClient";

type ReservationStatus = "confirmed" | "cancelled";

type AdminReservationRow = {
  created_at: string;
  email?: string | null;
  end_time: string;
  guest_name: string;
  id: string;
  notes?: string | null;
  party_size: number;
  phone: string;
  reservation_date: string;
  restaurant_id: string;
  start_time: string;
  status: ReservationStatus;
  table_id: string;
  table_number?: number | null;
  updated_at?: string | null;
};

type StaffMembershipRow = {
  created_at: string;
  restaurant_id: string;
  role: string;
  user_id: string;
};

export type StaffMembership = {
  createdAt: string;
  restaurantId: string;
  role: string;
  userId: string;
};

export type AdminReservation = Reservation & {
  status: ReservationStatus;
  updatedAt?: string;
};

export type GetAdminReservationsForDateParams = {
  accessToken: string;
  date: string;
  restaurantId: string;
};

export type CreateAdminReservationParams = {
  accessToken: string;
  date: string;
  durationMinutes: number;
  email?: string;
  guestName: string;
  notes?: string;
  partySize: number;
  phone: string;
  restaurantId: string;
  startTime: string;
  table: TableHotspot;
};

export type CancelReservationParams = {
  accessToken: string;
  id: string;
  restaurantId: string;
};

function normalizeTime(time: string) {
  return time.slice(0, 5);
}

function rowToAdminReservation(row: AdminReservationRow): AdminReservation {
  return {
    createdAt: row.created_at,
    date: row.reservation_date,
    email: row.email ?? undefined,
    endTime: normalizeTime(row.end_time),
    guestName: row.guest_name,
    guests: row.party_size,
    id: row.id,
    notes: row.notes ?? undefined,
    phone: row.phone,
    restaurantId: row.restaurant_id,
    startTime: normalizeTime(row.start_time),
    status: row.status,
    tableId: row.table_id,
    tableNumber: row.table_number ?? undefined,
    updatedAt: row.updated_at ?? undefined,
  };
}

function rowToStaffMembership(row: StaffMembershipRow): StaffMembership {
  return {
    createdAt: row.created_at,
    restaurantId: row.restaurant_id,
    role: row.role,
    userId: row.user_id,
  };
}

export async function getStaffMemberships(accessToken: string) {
  const query = new URLSearchParams();
  query.set("select", "user_id,restaurant_id,role,created_at");

  const response = await fetch(getRestUrl(`restaurant_staff?${query}`), {
    headers: getAuthenticatedApiHeaders(accessToken),
  });

  if (!response.ok) {
    throw new Error(
      await readSupabaseError(
        response,
        "Restaurant-Zugriff konnte nicht geladen werden.",
      ),
    );
  }

  const rows = (await response.json()) as StaffMembershipRow[];
  return rows.map(rowToStaffMembership);
}

export async function getAdminReservationsForDate({
  accessToken,
  date,
  restaurantId,
}: GetAdminReservationsForDateParams) {
  const query = new URLSearchParams();
  query.set("restaurant_id", `eq.${restaurantId}`);
  query.set("reservation_date", `eq.${date}`);
  query.set(
    "select",
    "id,restaurant_id,table_id,table_number,reservation_date,start_time,end_time,party_size,guest_name,phone,email,notes,status,created_at,updated_at",
  );
  query.set("order", "start_time.asc,created_at.asc");

  const response = await fetch(getRestUrl(`reservations?${query}`), {
    headers: getAuthenticatedApiHeaders(accessToken),
  });

  if (!response.ok) {
    throw new Error(
      await readSupabaseError(
        response,
        "Reservierungen konnten nicht geladen werden.",
      ),
    );
  }

  const rows = (await response.json()) as AdminReservationRow[];
  return rows.map(rowToAdminReservation);
}

export async function createAdminReservation({
  accessToken,
  date,
  durationMinutes,
  email,
  guestName,
  notes,
  partySize,
  phone,
  restaurantId,
  startTime,
  table,
}: CreateAdminReservationParams) {
  const payload = {
    email: email?.trim() || null,
    end_time: getReservationEndTime(startTime, durationMinutes),
    guest_name: guestName.trim(),
    notes: notes?.trim() || null,
    party_size: partySize,
    phone: phone.trim(),
    reservation_date: date,
    restaurant_id: restaurantId,
    start_time: startTime,
    status: "confirmed",
    table_id: table.id,
    table_number: table.tableNumber ?? null,
  };

  const response = await fetch(getRestUrl("reservations"), {
    body: JSON.stringify(payload),
    headers: {
      ...getAuthenticatedApiHeaders(accessToken),
      Prefer: "return=minimal",
    },
    method: "POST",
  });

  if (response.status === 409) {
    throw new Error("Dieser Tisch ist fuer diese Zeit bereits reserviert.");
  }

  if (!response.ok) {
    throw new Error(
      await readSupabaseError(
        response,
        "Reservierung konnte nicht gespeichert werden.",
      ),
    );
  }
}

export async function cancelReservation({
  accessToken,
  id,
  restaurantId,
}: CancelReservationParams) {
  const query = new URLSearchParams();
  query.set("id", `eq.${id}`);
  query.set("restaurant_id", `eq.${restaurantId}`);

  const response = await fetch(getRestUrl(`reservations?${query}`), {
    body: JSON.stringify({ status: "cancelled" }),
    headers: {
      ...getAuthenticatedApiHeaders(accessToken),
      Prefer: "return=minimal",
    },
    method: "PATCH",
  });

  if (!response.ok) {
    throw new Error(
      await readSupabaseError(
        response,
        "Reservierung konnte nicht storniert werden.",
      ),
    );
  }
}
