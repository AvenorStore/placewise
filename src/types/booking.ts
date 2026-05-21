import type { FloorplanHotspot } from "../config/restaurant";

export type TableHotspot = Extract<FloorplanHotspot, { type: "table" }>;

export type Reservation = {
  id: string;
  tableId: string;
  tableNumber?: number;
  date: string;
  startTime: string;
  endTime: string;
  guests: number;
  guestName?: string;
  phone?: string;
  email?: string;
  notes?: string;
  restaurantId: string;
  status?: "confirmed" | "cancelled";
  createdAt: string;
};

export type BookingRequest = {
  tableId: string;
  date: string;
  time: string;
  guests: number;
  name: string;
  phone: string;
  email?: string;
  notes?: string;
};

export type TableAvailabilityStatus = "available" | "selected" | "unavailable";

export type TableAvailability = {
  reason?: "Bereits belegt" | "Zu wenig Plätze";
  status: TableAvailabilityStatus;
};
