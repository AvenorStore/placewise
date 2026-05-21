import type { VisualBookingReservation } from "../types/visualBooking";

const STORAGE_KEY = "placewise-demo-reservations-v1";

function readAllDemoReservations() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as VisualBookingReservation[]) : [];
  } catch {
    return [];
  }
}

function writeAllDemoReservations(reservations: VisualBookingReservation[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(reservations));
  } catch {
    /* ignore */
  }
}

function reservationSignature(reservation: VisualBookingReservation) {
  return [
    reservation.customerId,
    reservation.bookableItemId,
    reservation.date,
    reservation.startTime,
    reservation.endTime,
    reservation.guestName ?? "",
    reservation.phone ?? "",
  ].join("|");
}

export function saveDemoReservation(
  reservation: Omit<VisualBookingReservation, "createdAt" | "id" | "status"> &
    Partial<Pick<VisualBookingReservation, "createdAt" | "id" | "status">>,
) {
  const nextReservation: VisualBookingReservation = {
    ...reservation,
    createdAt: reservation.createdAt ?? new Date().toISOString(),
    id:
      reservation.id ??
      `demo-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    status: reservation.status ?? "confirmed",
  };
  const reservations = readAllDemoReservations();
  const signature = reservationSignature(nextReservation);
  const withoutDuplicate = reservations.filter(
    (current) => reservationSignature(current) !== signature,
  );

  writeAllDemoReservations([nextReservation, ...withoutDuplicate].slice(0, 25));
  return nextReservation;
}

export function getDemoReservations({
  customerId,
  fromDate,
  toDate,
}: {
  customerId: string;
  fromDate?: string;
  toDate?: string;
}) {
  return readAllDemoReservations().filter((reservation) => {
    if (reservation.customerId !== customerId) return false;
    if (fromDate && reservation.date < fromDate) return false;
    if (toDate && reservation.date > toDate) return false;
    return true;
  });
}

export function mergeDemoReservations(
  reservations: VisualBookingReservation[],
  demoReservations: VisualBookingReservation[],
) {
  const existing = new Set(reservations.map(reservationSignature));
  const merged = [...reservations];

  demoReservations.forEach((reservation) => {
    const signature = reservationSignature(reservation);
    if (!existing.has(signature)) {
      existing.add(signature);
      merged.push(reservation);
    }
  });

  return merged.sort((first, second) =>
    `${first.date} ${first.startTime}`.localeCompare(
      `${second.date} ${second.startTime}`,
    ),
  );
}
