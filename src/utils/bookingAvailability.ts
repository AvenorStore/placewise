import { BOOKING_DURATION_MINUTES } from "../config/booking";
import type {
  Reservation,
  TableAvailability,
  TableHotspot,
} from "../types/booking";
import type {
  BookableItem,
  VisualBookingReservation,
} from "../types/visualBooking";

export function timeToMinutes(time: string) {
  const [hours = "0", minutes = "0"] = time.split(":");
  return Number(hours) * 60 + Number(minutes);
}

export function minutesToTime(totalMinutes: number) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function getReservationEndTime(
  startTime: string,
  durationMinutes = BOOKING_DURATION_MINUTES,
) {
  return minutesToTime(timeToMinutes(startTime) + durationMinutes);
}

export function hasTimeOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
) {
  return timeToMinutes(startA) < timeToMinutes(endB) &&
    timeToMinutes(startB) < timeToMinutes(endA);
}

export function hasTableCapacity(table: TableHotspot, guests: number) {
  return table.seats >= guests;
}

export function isTableBooked(
  table: TableHotspot,
  date: string,
  time: string,
  reservations: Reservation[],
  durationMinutes = BOOKING_DURATION_MINUTES,
) {
  const endTime = getReservationEndTime(time, durationMinutes);

  return reservations.some(
    (reservation) =>
      reservation.tableId === table.id &&
      reservation.date === date &&
      hasTimeOverlap(
        time,
        endTime,
        reservation.startTime,
        reservation.endTime,
      ),
  );
}

export function determineTableAvailability(
  table: TableHotspot,
  date: string,
  time: string,
  guests: number,
  reservations: Reservation[],
  selectedTableId?: string | null,
  durationMinutes = BOOKING_DURATION_MINUTES,
): TableAvailability {
  if (!hasTableCapacity(table, guests)) {
    return {
      reason: "Zu wenig Plätze",
      status: "unavailable",
    };
  }

  if (
    date &&
    time &&
    isTableBooked(table, date, time, reservations, durationMinutes)
  ) {
    return {
      reason: "Bereits belegt",
      status: "unavailable",
    };
  }

  if (selectedTableId === table.id) {
    return {
      status: "selected",
    };
  }

  return {
    status: "available",
  };
}

export function hasBookableItemCapacity(item: BookableItem, guests: number) {
  return (item.capacity ?? guests) >= guests;
}

export function isBookableItemBooked(
  item: BookableItem,
  date: string,
  time: string,
  reservations: VisualBookingReservation[],
  durationMinutes = BOOKING_DURATION_MINUTES,
) {
  const endTime = getReservationEndTime(time, durationMinutes);

  return reservations.some(
    (reservation) =>
      reservation.status !== "cancelled" &&
      reservation.bookableItemId === item.id &&
      reservation.date === date &&
      hasTimeOverlap(
        time,
        endTime,
        reservation.startTime,
        reservation.endTime,
      ),
  );
}

export function determineBookableItemAvailability(
  item: BookableItem,
  date: string,
  time: string,
  guests: number,
  reservations: VisualBookingReservation[],
  selectedItemId?: string | null,
  durationMinutes = BOOKING_DURATION_MINUTES,
) {
  if (item.status !== "active") {
    return {
      reason: "Nicht verfuegbar",
      status: "unavailable" as const,
    };
  }

  if (!hasBookableItemCapacity(item, guests)) {
    return {
      reason: "Zu wenig Plaetze",
      status: "unavailable" as const,
    };
  }

  if (
    date &&
    time &&
    isBookableItemBooked(item, date, time, reservations, durationMinutes)
  ) {
    return {
      reason: "Bereits belegt",
      status: "unavailable" as const,
    };
  }

  if (selectedItemId === item.id) {
    return {
      status: "selected" as const,
    };
  }

  return {
    status: "available" as const,
  };
}
