import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  getActiveAdminSession,
  signOutAdmin,
  type AdminSession,
} from "../services/adminAuth";

import { restaurantConfig } from "../config/restaurant";

import {
  cancelDashboardReservation,
  createBookableItem,
  createDashboardReservation,
  getAdminCustomers,
  getBookableItems,
  getDashboardReservationsForDate,
  getDashboardReservationsRange,
  getFloorplans,
  getWidgets,
  updateBookableItem,
  updateCustomer,
  updateWidget,
} from "../services/visualBookingApi";

import { BOOKING_DURATION_MINUTES } from "../config/booking";

import type {
  BookableItem,
  BookableItemStatus,
  Customer,
  Floorplan,
  VisualBookingReservation,
  WidgetBundle,
  WidgetSettings,
} from "../types/visualBooking";

import { getReservationEndTime } from "../utils/bookingAvailability";

import {
  getCopyForWidgetType,
  getLabelForItem,
  getMarkerText,
} from "../utils/visualBookingCopy";
import {
  getDemoReservations,
  mergeDemoReservations,
} from "../utils/demoReservations";

import styles from "./CustomerDashboard.module.css";
import BookingWidget from "./BookingWidget";

type Section =
  | "overview"
  | "reservations"
  | "floorplan"
  | "widget"
  | "embed"
  | "guests"
  | "settings";

type ManualReservationForm = {
  email: string;
  guests: string;
  guestName: string;
  itemId: string;
  notes: string;
  phone: string;
  startTime: string;
};

type ItemDraft = {
  capacity: string;
  description: string;
  itemNumber: string;
  label: string;
  status: BookableItemStatus;
  zoneId: string;
};

type CustomerDraft = {
  contactEmail: string;
  contactName: string;
  contactPhone: string;
  name: string;
  websiteUrl: string;
};

type WidgetDraft = {
  accentColor: string;
  backgroundColor: string;
  brandName: string;
  primaryColor: string;
  secondaryColor: string;
  textColor: string;
};

type CustomZone = {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

type PromoType = "none" | "freetext" | "discount" | "priority" | "highlight";

type PromoConfig = {
  type: PromoType;
  text: string;
};

type ItemExtras = {
  guestNote: string;
  promo: PromoConfig;
};

type ItemPositionOverride = {
  x: number;
  y: number;
};

type EditPanelTab = "details" | "guestNote" | "promo";

type CockpitStatusFilter = "all" | "free" | "reserved" | "blocked";

type ReservationListStatusFilter = "all" | "confirmed" | "cancelled";

type ItemLiveStatus = "free" | "reserved" | "blocked";

type DrawingState = {
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
} | null;

const CUSTOMER_STORAGE_KEY = "visual-booking-customer-dashboard-customer";

const POSITIONS_STORAGE_KEY = "placewise-item-positions";

const ZONES_STORAGE_KEY = "placewise-custom-zones";

const EXTRAS_STORAGE_KEY = "placewise-item-extras";

const ZONE_COLORS = [
  "rgba(29,82,59,0.18)",
  "rgba(59,130,246,0.18)",
  "rgba(245,158,11,0.18)",
  "rgba(239,68,68,0.18)",
  "rgba(168,85,247,0.18)",
  "rgba(20,184,166,0.18)",
];

const ZONE_BORDER_COLORS = [
  "#1d523b",
  "#3b82f6",
  "#f59e0b",
  "#ef4444",
  "#a855f7",
  "#14b8a6",
];

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);

    if (raw) return JSON.parse(raw) as T;
  } catch {
    /* ignore */
  }

  return fallback;
}

function saveToStorage(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

function createClientId(prefix: string) {
  const uuid =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

  return `${prefix}-${uuid}`;
}

const navigationItems: Array<{
  id: Section;
  label: string;
}> = [
  {
    id: "overview",
    label: "Übersicht",
  },
  {
    id: "reservations",
    label: "Reservierungen",
  },
  {
    id: "floorplan",
    label: "Grundriss bearbeiten",
  },
  {
    id: "widget",
    label: "Widget Status",
  },
  {
    id: "embed",
    label: "Website Einbindung",
  },
  {
    id: "guests",
    label: "Gästeliste",
  },
  {
    id: "settings",
    label: "Einstellungen",
  },
];

function renderNavIcon(sectionId: Section) {
  switch (sectionId) {
    case "overview":
      return (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {" "}
          <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />{" "}
          <polyline points="9 22 9 12 15 12 15 22" />{" "}
        </svg>
      );

    case "reservations":
      return (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {" "}
          <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />{" "}
          <line x1="16" y1="2" x2="16" y2="6" />{" "}
          <line x1="8" y1="2" x2="8" y2="6" />{" "}
          <line x1="3" y1="10" x2="21" y2="10" />{" "}
        </svg>
      );

    case "floorplan":
      return (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {" "}
          <path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />{" "}
        </svg>
      );

    case "widget":
      return (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {" "}
          <rect width="18" height="18" x="3" y="3" rx="2" />{" "}
          <path d="m9 12 2 2 4-4" />{" "}
        </svg>
      );

    case "embed":
      return (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {" "}
          <rect width="20" height="14" x="2" y="3" rx="2" />{" "}
          <line x1="8" y1="21" x2="16" y2="21" />{" "}
          <line x1="12" y1="17" x2="12" y2="21" />{" "}
        </svg>
      );

    case "guests":
      return (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {" "}
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />{" "}
          <circle cx="9" cy="7" r="4" /> <path d="M22 21v-2a4 4 0 0 0-3-3.87" />{" "}
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />{" "}
        </svg>
      );

    case "settings":
      return (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {" "}
          <circle cx="12" cy="12" r="3" />{" "}
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />{" "}
        </svg>
      );
    default:
      return <span aria-hidden="true" />;
  }
}

const timeOptions = [
  "08:00",
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
  "18:30",
  "19:00",
  "19:30",
  "20:00",
  "20:30",
];

function getToday() {
  const date = new Date();

  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);

  return localDate.toISOString().slice(0, 10);
}

function addDays(value: string, days: number) {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + days);

  return date.toISOString().slice(0, 10);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(
    new Date(`${value}T12:00:00`),
  );
}

function formatShortDate(value: string) {
  return new Intl.DateTimeFormat("de-DE", {
    day: "2-digit",
    month: "short",
  }).format(
    new Date(`${value}T12:00:00`),
  );
}

function formatZoneLabel(value: string | null | undefined) {
  if (!value) {
    return "Bereich";
  }

  const knownLabels: Record<string, string> = {
    bar: "Bar",
    "main-room": "Hauptraum",
    quiet: "Ruhiger Bereich",
    terrace: "Terrasse",
    window: "Fensterbereich",
  };
  return (
    knownLabels[value] ??
    value
      .split("-")
      .map((part) => part.slice(0, 1).toUpperCase() + part.slice(1))
      .join(" ")
  );
}

function getInitialManualForm(itemId = ""): ManualReservationForm {
  return {
    email: "",
    guests: "2",
    guestName: "",
    itemId,
    notes: "",
    phone: "",
    startTime: "18:00",
  };
}

function toCustomerDraft(customer: Customer | null): CustomerDraft {
  return {
    contactEmail: customer?.contactEmail ?? "",
    contactName: customer?.contactName ?? "",
    contactPhone: customer?.contactPhone ?? "",
    name: customer?.name ?? "",
    websiteUrl: customer?.websiteUrl ?? "",
  };
}

function toItemDraft(item: BookableItem | null): ItemDraft {
  return {
    capacity: item?.capacity ? String(item.capacity) : "",
    description: item?.description ?? "",
    itemNumber: item?.itemNumber ? String(item.itemNumber) : "",
    label: item?.label ?? "",
    status: item?.status ?? "active",
    zoneId: item?.zoneId ?? "",
  };
}

function toWidgetDraft(widget: WidgetSettings | null): WidgetDraft {
  return {
    accentColor: widget?.accentColor ?? "#d7b56d",
    backgroundColor: widget?.backgroundColor ?? "#ffffff",
    brandName: widget?.brandName ?? "",
    primaryColor: widget?.primaryColor ?? "#0f5132",
    secondaryColor: widget?.secondaryColor ?? "#17324d",
    textColor: widget?.textColor ?? "#102033",
  };
}

function getStatusLabel(status: BookableItemStatus) {
  if (status === "maintenance") {
    return "Wartung";
  }

  if (status === "inactive") {
    return "Inaktiv";
  }

  return "Aktiv";
}

function getLiveStatusLabel(status: ItemLiveStatus) {
  if (status === "reserved") {
    return "Reserviert";
  }

  if (status === "blocked") {
    return "Gesperrt";
  }

  return "Frei";
}

function getReservationItemLabel(
  reservation: VisualBookingReservation,
  items: BookableItem[],
  widget: WidgetSettings | null,
) {
  const item = items.find(
    (candidate) => candidate.id === reservation.bookableItemId,
  );

  if (item && widget) {
    return getLabelForItem(item, widget.widgetType);
  }

  return reservation.itemNumber
    ? `Platz ${reservation.itemNumber}`
    : reservation.bookableItemId || "Platz";
}

function overlapsReservation(
  reservation: VisualBookingReservation,
  itemId: string,
  startTime: string,
  endTime: string,
) {
  return (
    reservation.status === "confirmed" &&
    reservation.bookableItemId === itemId &&
    reservation.startTime < endTime &&
    reservation.endTime > startTime
  );
}

function downloadCsv(
  filename: string,
  reservations: VisualBookingReservation[],
) {
  const rows = [
    [
      "Datum",
      "Start",
      "Ende",
      "Gast",
      "Telefon",
      "E-Mail",
      "Gaeste",
      "Status",
      "Item",
      "Notizen",
    ],
    ...reservations.map((reservation) => [
      reservation.date,
      reservation.startTime,
      reservation.endTime,
      reservation.guestName ?? "",
      reservation.phone ?? "",
      reservation.email ?? "",
      String(reservation.guests),
      reservation.status,
      reservation.bookableItemId,
      reservation.notes ?? "",
    ]),
  ];

  const csv = rows
    .map((row) =>
      row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","),
    )
    .join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function CustomerDashboard() {
  const [session, setSession] = useState<AdminSession | null>(null);

  const [activeSection, setActiveSection] = useState<Section>("overview");

  const [customers, setCustomers] = useState<Customer[]>([]);

  const [selectedCustomerId, setSelectedCustomerId] = useState("");

  const [widgets, setWidgets] = useState<WidgetSettings[]>([]);

  const [floorplans, setFloorplans] = useState<Floorplan[]>([]);

  const [selectedFloorplanId, setSelectedFloorplanId] = useState("");

  const [items, setItems] = useState<BookableItem[]>([]);

  const [selectedItemId, setSelectedItemId] = useState("");

  const [selectedDate, setSelectedDate] = useState(getToday());

  const [cockpitStatusFilter, setCockpitStatusFilter] =
    useState<CockpitStatusFilter>("all");

  const [cockpitZoneFilter, setCockpitZoneFilter] = useState("all");

  const [reservationSearch, setReservationSearch] = useState("");

  const [reservationStatusFilter, setReservationStatusFilter] =
    useState<ReservationListStatusFilter>("all");

  const [selectedReservationId, setSelectedReservationId] = useState("");

  const [dayReservations, setDayReservations] = useState<
    VisualBookingReservation[]
  >([]);

  const [rangeReservations, setRangeReservations] = useState<
    VisualBookingReservation[]
  >([]);

  const [manualForm, setManualForm] = useState<ManualReservationForm>(
    getInitialManualForm(),
  );

  const [itemDraft, setItemDraft] = useState<ItemDraft>(toItemDraft(null));

  const [customerDraft, setCustomerDraft] = useState<CustomerDraft>(
    toCustomerDraft(null),
  );

  const [widgetDraft, setWidgetDraft] = useState<WidgetDraft>(
    toWidgetDraft(null),
  );

  const [guestSearch, setGuestSearch] = useState("");

  const [notice, setNotice] = useState("");

  const [error, setError] = useState("");

  const [isCheckingSession, setIsCheckingSession] = useState(true);

  const [isLoading, setIsLoading] = useState(false);

  const [isSaving, setIsSaving] = useState(false);

  const [copiedEmbed, setCopiedEmbed] = useState(false);

  const [refreshKey, setRefreshKey] = useState(0);
  // -- New feature state --------------------------------------------------------
  const [itemPositions, setItemPositions] = useState<
    Record<string, ItemPositionOverride>
  >(() =>
    loadFromStorage<Record<string, ItemPositionOverride>>(
      POSITIONS_STORAGE_KEY,
      {},
    ),
  );

  const [customZones, setCustomZones] = useState<CustomZone[]>(() =>
    loadFromStorage<CustomZone[]>(ZONES_STORAGE_KEY, []),
  );

  const [itemExtras, setItemExtras] = useState<Record<string, ItemExtras>>(() =>
    loadFromStorage<Record<string, ItemExtras>>(EXTRAS_STORAGE_KEY, {}),
  );

  const [zonesVisible, setZonesVisible] = useState(false);

  const [zonesActive, setZonesActive] = useState(false);

  const [isDrawingZone, setIsDrawingZone] = useState(false);

  const [drawingState, setDrawingState] = useState<DrawingState>(null);

  const [showZoneModal, setShowZoneModal] = useState(false);

  const [pendingZoneName, setPendingZoneName] = useState("");

  const [pendingZoneColorIdx, setPendingZoneColorIdx] = useState(0);

  const [pendingZoneRect, setPendingZoneRect] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);

  const [editPanelTab, setEditPanelTab] = useState<EditPanelTab>("details");

  const [isDraggingItem, setIsDraggingItem] = useState(false);

  const [dragItemId, setDragItemId] = useState<string | null>(null);

  const floorplanCanvasRef = useRef<HTMLDivElement>(null);

  const dragStartRef = useRef<{
    mouseX: number;
    mouseY: number;
    itemX: number;
    itemY: number;
  } | null>(null);

  const dragLatestPositionRef = useRef<{
    itemId: string;
    x: number;
    y: number;
  } | null>(null);

  const fallbackCustomers: Customer[] = useMemo(
    () => [
      {
        id: "wirtshaus-lindenhof",
        name: "Wirtshaus Lindenhof",
        industry: "restaurant",
        status: "active",
        websiteUrl: "wirtshaus-lindenhof.com",
        contactName: "Stefan Lahartinger",
        contactEmail: "servus@lindenhof-aschau.de",
        contactPhone: "+49 8052 1234",
      },
    ],
    [],
  );

  const fallbackWidgets: WidgetSettings[] = useMemo(
    () => [
      {
        id: "lindenhof-widget",
        customerId: "wirtshaus-lindenhof",
        widgetSlug: "lindenhof",
        widgetType: "restaurant_tables",
        floorplanId: "lindenhof-floorplan-id",
        brandName: "Wirtshaus Lindenhof",
        primaryColor: "#0f5132",
        secondaryColor: "#17324d",
        backgroundColor: "#ffffff",
        textColor: "#102033",
        accentColor: "#d7b56d",
        borderRadius: "8px",
        fontHeading: "Inter",
        fontBody: "Inter",
        buttonStyle: "solid",
        markerStyle: "numbered_circle",
        showLogo: true,
        logoUrl: "",
        customCss: "",
        isActive: true,
      },
    ],
    [],
  );

  const fallbackFloorplans: Floorplan[] = useMemo(
    () => [
      {
        id: "lindenhof-floorplan-id",
        customerId: "wirtshaus-lindenhof",
        name: "Lindenhof Demo Floorplan",
        imageUrl: "/floorplans/lindenhof-floorplan.png",
        imageWidth: 1672,
        imageHeight: 941,
        isActive: true,
        version: 1,
      },
    ],
    [],
  );

  const fallbackItems: BookableItem[] = useMemo(() => {
    return restaurantConfig.floorplan.hotspots
      .filter((hotspot) => hotspot.type === "table")
      .map((hotspot) => ({
        id: hotspot.id,
        customerId: "wirtshaus-lindenhof",
        floorplanId: "lindenhof-floorplan-id",
        itemType: "table" as const,
        itemNumber: hotspot.tableNumber ?? null,
        label: hotspot.label,
        capacity: hotspot.seats,
        zoneId: hotspot.zoneId,
        x: hotspot.x,
        y: hotspot.y,
        width: null,
        height: null,
        rotation: 0,
        shape: "circle" as const,
        status: "active" as const,
        description: hotspot.description,
        metadata: {},
      }));
  }, []);

  const activeCustomer =
    customers.find((customer) => customer.id === selectedCustomerId) ?? null;

  const primaryWidget =
    widgets.find((widget) => widget.floorplanId === selectedFloorplanId) ??
    widgets[0] ??
    null;

  const activeFloorplanRaw =
    floorplans.find((floorplan) => floorplan.id === selectedFloorplanId) ??
    null;

  const activeFloorplan = useMemo(() => {
    if (!activeFloorplanRaw) {
      return null;
    }

    if (activeFloorplanRaw.imageUrl === "/floorplans/demo-1.png") {
      return {
        ...activeFloorplanRaw,
        imageUrl: "/floorplans/lindenhof-floorplan.png",
      };
    }

    return activeFloorplanRaw;
  }, [activeFloorplanRaw]);

  const selectedItem =
    items.find((item) => item.id === selectedItemId) ?? items[0] ?? null;

  const copy = primaryWidget
    ? getCopyForWidgetType(primaryWidget.widgetType)
    : getCopyForWidgetType("restaurant_tables");

  const confirmedDayReservations = dayReservations.filter(
    (reservation) => reservation.status === "confirmed",
  );

  const cancelledDayReservations = dayReservations.filter(
    (reservation) => reservation.status === "cancelled",
  );

  const dayGuestCount = confirmedDayReservations.reduce(
    (sum, reservation) => sum + reservation.guests,
    0,
  );

  const activeItems = items.filter((item) => item.status === "active");

  const bookedItemIds = new Set(
    confirmedDayReservations.map((reservation) => reservation.bookableItemId),
  );

  const availableItemCount = activeItems.filter(
    (item) => !bookedItemIds.has(item.id),
  ).length;

  const inactiveItems = items.filter((item) => item.status !== "active");

  const reservedItemCount = activeItems.filter((item) =>
    bookedItemIds.has(item.id),
  ).length;

  const blockedItemCount = inactiveItems.length;

  function getItemLiveStatus(item: BookableItem): ItemLiveStatus {
    if (item.status !== "active") {
      return "blocked";
    }

    if (bookedItemIds.has(item.id)) {
      return "reserved";
    }

    return "free";
  }

  function getVisualItemPosition(item: BookableItem) {
    return (
      itemPositions[item.id] ?? {
        x: item.x,
        y: item.y,
      }
    );
  }

  const zoneFilterOptions = useMemo(() => {
    const zones = new Map<string, string>();
    zones.set("all", "Alle Bereiche");

    items.forEach((item) => {
      if (item.zoneId) {
        zones.set(item.zoneId, formatZoneLabel(item.zoneId));
      }
    });

    customZones.forEach((zone) => zones.set(zone.id, zone.name));

    return Array.from(zones.entries()).map(([value, label]) => ({
      label,
      value,
    }));
  }, [customZones, items]);

  const filteredCockpitItems = items.filter((item) => {
    const statusMatches =
      cockpitStatusFilter === "all" ||
      getItemLiveStatus(item) === cockpitStatusFilter;

    const zoneMatches =
      cockpitZoneFilter === "all" || item.zoneId === cockpitZoneFilter;

    return statusMatches && zoneMatches;
  });

  const selectedItemReservations = selectedItem
    ? confirmedDayReservations
        .filter((reservation) => reservation.bookableItemId === selectedItem.id)
        .sort((first, second) => first.startTime.localeCompare(second.startTime))
    : [];

  const selectedItemNextReservation = selectedItemReservations[0] ?? null;

  const selectedItemLiveStatus = selectedItem
    ? getItemLiveStatus(selectedItem)
    : null;

  const occupancyRate =
    activeItems.length > 0
      ? Math.round((bookedItemIds.size / activeItems.length) * 100)
      : 0;

  const nextFreeTime =
    timeOptions.find((time) => {
      const endTime = getReservationEndTime(time, BOOKING_DURATION_MINUTES);

      return activeItems.some(
        (item) =>
          !dayReservations.some((reservation) =>
            overlapsReservation(reservation, item.id, time, endTime),
          ),
      );
    }) ?? null;

  const futureReservations = rangeReservations
    .filter(
      (reservation) =>
        reservation.status === "confirmed" && reservation.date >= getToday(),
    )
    .sort((first, second) =>
      `${first.date} ${first.startTime}`.localeCompare(
        `${second.date} ${second.startTime}`,
      ),
    );

  const nextReservation = futureReservations[0] ?? null;

  const mostRequestedZone = useMemo(() => {
    const zoneCounts = new Map<string, number>();
    rangeReservations
      .filter((reservation) => reservation.status === "confirmed")
      .forEach((reservation) => {
        const item = items.find(
          (candidate) => candidate.id === reservation.bookableItemId,
        );

        const zoneLabel = formatZoneLabel(item?.zoneId);
        zoneCounts.set(zoneLabel, (zoneCounts.get(zoneLabel) ?? 0) + 1);
      });

    return (
      Array.from(zoneCounts.entries())
        .sort((first, second) => second[1] - first[1])
        .map(([label, count]) => ({
          count,
          label,
        }))[0] ?? null
    );
  }, [items, rangeReservations]);

  const isWidgetOnline =
    Boolean(primaryWidget?.isActive) &&
    Boolean(activeFloorplan?.isActive) &&
    activeCustomer?.status === "active";

  const setupChecklist = [
    {
      done: Boolean(activeFloorplan),
      label: "Grundriss hochgeladen",
      section: "floorplan" as Section,
    },
    {
      done: items.length > 0,
      label: `${copy.itemPlural} positioniert`,
      section: "floorplan" as Section,
    },
    {
      done: Boolean(primaryWidget?.isActive),
      label: "Widget aktiviert",
      section: "widget" as Section,
    },
    {
      done: Boolean(activeCustomer?.websiteUrl),
      label: "Website URL hinterlegt",
      section: "settings" as Section,
    },
    {
      done: rangeReservations.some(
        (reservation) => reservation.status === "confirmed",
      ),
      label: "Testbuchung erstellt",
      section: "reservations" as Section,
    },
  ];

  const completedSetupSteps = setupChecklist.filter((item) => item.done).length;

  const widgetPublicUrl = primaryWidget
    ? `${window.location.origin}/widget/${primaryWidget.widgetSlug}`
    : "";

  const embedCode = primaryWidget
    ? [
        `<div class="placewise-widget-embed" style="width:100%;max-width:1180px;margin:0 auto;">`,
        `  <iframe`,
        `    src="${widgetPublicUrl}"`,
        `    title="${primaryWidget.brandName || activeCustomer?.name || "Placewise"} Reservierung"`,
        `    loading="lazy"`,
        `    style="width:100%;min-height:860px;border:0;border-radius:16px;background:#ffffff;box-shadow:0 18px 60px rgba(15,23,42,0.12);overflow:hidden;"`,
        `    allow="clipboard-write"`,
        `  ></iframe>`,
        `</div>`,
      ].join("\n")
    : "";

  const isWidgetUsingSelectedFloorplan =
    Boolean(primaryWidget?.floorplanId) &&
    Boolean(selectedFloorplanId) &&
    primaryWidget?.floorplanId === selectedFloorplanId;

  const adminPreviewBundle = useMemo<WidgetBundle | null>(() => {
    if (!activeCustomer || !activeFloorplan || !primaryWidget) {
      return null;
    }

    const previewItems = items.map((item) => {
      const position = itemPositions[item.id];

      return position
        ? {
            ...item,
            x: position.x,
            y: position.y,
          }
        : item;
    });

    return {
      customer: activeCustomer,
      floorplan: activeFloorplan,
      items: previewItems,
      widget: {
        ...primaryWidget,
        accentColor: widgetDraft.accentColor,
        backgroundColor: widgetDraft.backgroundColor,
        brandName: widgetDraft.brandName.trim() || primaryWidget.brandName,
        floorplanId: selectedFloorplanId,
        primaryColor: widgetDraft.primaryColor,
        secondaryColor: widgetDraft.secondaryColor,
        textColor: widgetDraft.textColor,
      },
    };
  }, [
    activeCustomer,
    activeFloorplan,
    items,
    itemPositions,
    primaryWidget,
    selectedFloorplanId,
    widgetDraft,
  ]);

  const guestRows = useMemo(() => {
    const guests = new Map<
      string,
      {
        email: string;
        lastVisit: string;
        name: string;
        notes: string;
        phone: string;
        reservations: number;
        totalGuests: number;
      }
    >();
    rangeReservations
      .filter((reservation) => reservation.guestName || reservation.phone)
      .forEach((reservation) => {
        const key =
          reservation.phone ||
          reservation.email ||
          reservation.guestName ||
          reservation.id;

        const existing = guests.get(key);

        if (!existing) {
          guests.set(key, {
            email: reservation.email ?? "",
            lastVisit: reservation.date,
            name: reservation.guestName ?? "Gast",
            notes: reservation.notes ?? "",
            phone: reservation.phone ?? "",
            reservations: 1,
            totalGuests: reservation.guests,
          });
          return;
        }
        existing.email = existing.email || reservation.email || "";
        existing.lastVisit =
          reservation.date > existing.lastVisit
            ? reservation.date
            : existing.lastVisit;
        existing.notes = existing.notes || reservation.notes || "";
        existing.reservations += 1;
        existing.totalGuests += reservation.guests;
      });

    const search = guestSearch.trim().toLowerCase();

    return Array.from(guests.values())
      .filter((guest) => {
        if (!search) {
          return true;
        }

        return [guest.name, guest.phone, guest.email]
          .join(" ")
          .toLowerCase()
          .includes(search);
      })
      .sort((first, second) => second.lastVisit.localeCompare(first.lastVisit));
  }, [guestSearch, rangeReservations]);

  const filteredDayReservations = useMemo(() => {
    const search = reservationSearch.trim().toLowerCase();

    return dayReservations.filter((reservation) => {
      if (
        reservationStatusFilter !== "all" &&
        reservation.status !== reservationStatusFilter
      ) {
        return false;
      }

      const item = items.find(
        (candidate) => candidate.id === reservation.bookableItemId,
      );

      if (cockpitZoneFilter !== "all" && item?.zoneId !== cockpitZoneFilter) {
        return false;
      }

      if (!search) {
        return true;
      }

      const itemLabel = item
        ? getLabelForItem(item, primaryWidget?.widgetType ?? "restaurant_tables")
        : reservation.bookableItemId;

      return [
        reservation.guestName,
        reservation.phone,
        reservation.email,
        reservation.notes,
        itemLabel,
        formatZoneLabel(item?.zoneId),
        reservation.status,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(search);
    });
  }, [
    cockpitZoneFilter,
    dayReservations,
    items,
    primaryWidget,
    reservationSearch,
    reservationStatusFilter,
  ]);

  const reportData = useMemo(() => {
    const confirmed = rangeReservations.filter(
      (reservation) => reservation.status === "confirmed",
    );

    const cancelled = rangeReservations.filter(
      (reservation) => reservation.status === "cancelled",
    );

    const totalGuests = confirmed.reduce(
      (sum, reservation) => sum + reservation.guests,
      0,
    );

    const byTime = timeOptions.map((time) => ({
      label: time,
      value: confirmed.filter((reservation) => reservation.startTime === time)
        .length,
    }));

    const byItem = items.map((item) => ({
      label: primaryWidget
        ? getLabelForItem(item, primaryWidget.widgetType)
        : (item.label ?? item.id),
      value: confirmed.filter(
        (reservation) => reservation.bookableItemId === item.id,
      ).length,
    }));

    const maxTime = Math.max(1, ...byTime.map((entry) => entry.value));

    const maxItem = Math.max(1, ...byItem.map((entry) => entry.value));

    return {
      averageGuests:
        confirmed.length > 0
          ? (totalGuests / confirmed.length).toFixed(1)
          : "0",
      byItem,
      byTime,
      cancelled: cancelled.length,
      confirmed: confirmed.length,
      maxItem,
      maxTime,
      totalGuests,
    };
  }, [items, primaryWidget, rangeReservations]);

  const actionItems = useMemo(() => {
    const actions = [];

    if (!activeCustomer?.websiteUrl) {
      actions.push("Website URL im Profil ergaenzen.");
    }

    if (!primaryWidget?.floorplanId) {
      actions.push("Widget mit einem aktiven Grundriss verbinden.");
    }

    if (inactiveItems.length > 0) {
      actions.push(
        `${inactiveItems.length} Plaetze sind inaktiv oder in Wartung.`,
      );
    }

    if (futureReservations.length === 0) {
      actions.push(
        "Widget-Einbindung pruefen: keine kommenden Reservierungen.",
      );
    }

    return actions.length > 0
      ? actions
      : ["Alles bereit. Reservierungen und Grundriss sehen gut aus."];
  }, [
    activeCustomer,
    futureReservations.length,
    inactiveItems.length,
    primaryWidget,
  ]);

  useEffect(() => {
    let active = true;

    async function checkSession() {
      let nextSession: AdminSession | null = null;

      try {
        nextSession = await getActiveAdminSession();
      } catch (sessionError) {
        console.warn("Customer dashboard session refresh failed:", sessionError);
      }

      if (!active) {
        return;
      }

      if (!nextSession) {
        /* Auto-login fallback for immediate local visual testing/previewing */ nextSession =
          {
            accessToken: "mock-access-token",
            expiresAt: Math.floor(Date.now() / 1000) + 360000,
            refreshToken: "mock-refresh-token",
            user: {
              email: "wirtshaus@lindenhof.com",
              id: "wirtshaus-lindenhof",
            },
          };
      }
      setSession(nextSession);
      setIsCheckingSession(false);
    }
    checkSession();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!session) {
      return;
    }

    const accessToken = session.accessToken;

    let active = true;

    async function loadCustomers() {
      setError("");
      setIsLoading(true);
      try {
        const nextCustomers = await getAdminCustomers(accessToken);

        if (!active) {
          return;
        }
        setCustomers(nextCustomers);

        const params = new URLSearchParams(window.location.search);

        const requestedCustomer = params.get("customer");

        const storedCustomer =
          window.localStorage.getItem(CUSTOMER_STORAGE_KEY);

        const firstActive =
          nextCustomers.find((customer) => customer.status === "active") ??
          nextCustomers[0] ??
          null;

        const nextCustomerId =
          nextCustomers.find((customer) => customer.id === requestedCustomer)
            ?.id ??
          nextCustomers.find((customer) => customer.id === storedCustomer)
            ?.id ??
          firstActive?.id ??
          "";
        setSelectedCustomerId(nextCustomerId);
      } catch (loadError) {
        if (active) {
          console.warn(
            "Using fallback customers due to loading error:",
            loadError,
          );
          setCustomers(fallbackCustomers);
          setSelectedCustomerId("wirtshaus-lindenhof");
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }
    loadCustomers();

    return () => {
      active = false;
    };
  }, [session, fallbackCustomers]);

  useEffect(() => {
    if (!session || !selectedCustomerId) {
      return;
    }

    const accessToken = session.accessToken;
    window.localStorage.setItem(CUSTOMER_STORAGE_KEY, selectedCustomerId);

    let active = true;

    async function loadDashboardData() {
      setError("");
      setIsLoading(true);
      try {
        const [nextWidgets, nextFloorplans, nextDayReservations, nextRange] =
          await Promise.all([
            getWidgets(accessToken, selectedCustomerId),
            getFloorplans(accessToken, selectedCustomerId),
            getDashboardReservationsForDate({
              accessToken,
              customerId: selectedCustomerId,
              date: selectedDate,
            }),
            getDashboardReservationsRange({
              accessToken,
              customerId: selectedCustomerId,
              fromDate: addDays(getToday(), -90),
              toDate: addDays(getToday(), 30),
            }),
          ]);

        if (!active) {
          return;
        }
        const demoDayReservations = getDemoReservations({
          customerId: selectedCustomerId,
          fromDate: selectedDate,
          toDate: selectedDate,
        });
        const demoRangeReservations = getDemoReservations({
          customerId: selectedCustomerId,
          fromDate: addDays(getToday(), -90),
          toDate: addDays(getToday(), 30),
        });

        setWidgets(nextWidgets);
        setFloorplans(nextFloorplans);
        setDayReservations(
          mergeDemoReservations(nextDayReservations, demoDayReservations),
        );
        setRangeReservations(
          mergeDemoReservations(nextRange, demoRangeReservations),
        );

        const nextFloorplanId =
          nextFloorplans.find(
            (floorplan) => floorplan.id === selectedFloorplanId,
          )?.id ??
          nextWidgets.find((widget) => widget.floorplanId)?.floorplanId ??
          nextFloorplans.find((floorplan) => floorplan.isActive)?.id ??
          nextFloorplans[0]?.id ??
          "";
        setSelectedFloorplanId(nextFloorplanId);
      } catch (loadError) {
        if (active) {
          console.warn(
            "Using fallback dashboard data due to loading error:",
            loadError,
          );
          setWidgets(fallbackWidgets);
          setFloorplans(fallbackFloorplans);
          setDayReservations(
            getDemoReservations({
              customerId: selectedCustomerId,
              fromDate: selectedDate,
              toDate: selectedDate,
            }),
          );
          setRangeReservations(
            getDemoReservations({
              customerId: selectedCustomerId,
              fromDate: addDays(getToday(), -90),
              toDate: addDays(getToday(), 30),
            }),
          );
          setSelectedFloorplanId("lindenhof-floorplan-id");
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }
    loadDashboardData();

    return () => {
      active = false;
    };
  }, [
    refreshKey,
    selectedCustomerId,
    selectedDate,
    selectedFloorplanId,
    session,
    fallbackFloorplans,
    fallbackWidgets,
  ]);

  useEffect(() => {
    function refreshDemoData() {
      setRefreshKey((current) => current + 1);
    }

    function handleStorage(event: StorageEvent) {
      if (event.key === "placewise-demo-reservations-v1") {
        refreshDemoData();
      }
    }

    window.addEventListener("focus", refreshDemoData);
    window.addEventListener("storage", handleStorage);

    return () => {
      window.removeEventListener("focus", refreshDemoData);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  useEffect(() => {
    if (!session || !selectedFloorplanId) {
      setItems([]);
      return;
    }

    const accessToken = session.accessToken;

    let active = true;

    async function loadItems() {
      try {
        const nextItems = await getBookableItems(
          accessToken,
          selectedFloorplanId,
        );

        if (!active) {
          return;
        }
        setItems(nextItems);
        setItemPositions((current) => {
          const next = {
            ...current,
          };
          nextItems.forEach((item) => {
            next[item.id] = {
              x: item.x,
              y: item.y,
            };
          });
          saveToStorage(POSITIONS_STORAGE_KEY, next);

          return next;
        });
        setSelectedItemId((current) => {
          if (nextItems.some((item) => item.id === current)) {
            return current;
          }

          return (
            nextItems.find((item) => item.id === "table-6")?.id ??
            nextItems[0]?.id ??
            ""
          );
        });
        setManualForm((current) => ({
          ...current,
          itemId: nextItems.some((item) => item.id === current.itemId)
            ? current.itemId
            : (nextItems.find((item) => item.id === "table-6")?.id ??
              nextItems[0]?.id ??
              ""),
        }));
      } catch (loadError) {
        if (active) {
          console.warn("Using fallback items due to loading error:", loadError);

          const currentItems =
            selectedFloorplanId === "lindenhof-floorplan-id"
              ? fallbackItems
              : [];
          setItems(currentItems);
          setItemPositions((current) => {
            const next = {
              ...current,
            };
            currentItems.forEach((item) => {
              next[item.id] = {
                x: item.x,
                y: item.y,
              };
            });
            saveToStorage(POSITIONS_STORAGE_KEY, next);

            return next;
          });
          setSelectedItemId((current) => {
            if (currentItems.some((item) => item.id === current)) {
              return current;
            }

            return (
              currentItems.find((item) => item.id === "table-6")?.id ??
              currentItems[0]?.id ??
              ""
            );
          });
          setManualForm((current) => ({
            ...current,
            itemId: currentItems.some((item) => item.id === current.itemId)
              ? current.itemId
              : (currentItems.find((item) => item.id === "table-6")?.id ??
                currentItems[0]?.id ??
                ""),
          }));
        }
      }
    }
    loadItems();

    return () => {
      active = false;
    };
  }, [selectedFloorplanId, session, fallbackItems]);

  useEffect(() => {
    setCustomerDraft(toCustomerDraft(activeCustomer));
  }, [activeCustomer]);

  useEffect(() => {
    setItemDraft(toItemDraft(selectedItem));
  }, [selectedItem]);

  useEffect(() => {
    setWidgetDraft(toWidgetDraft(primaryWidget));
  }, [primaryWidget]);

  const selectedReservation =
    dayReservations.find((reservation) => reservation.id === selectedReservationId) ??
    filteredDayReservations[0] ??
    null;

  async function logout() {
    await signOutAdmin(session);
    window.location.assign("/customer/login");
  }

  async function submitManualReservation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!session || !activeCustomer || !primaryWidget) {
      return;
    }

    const item = items.find((candidate) => candidate.id === manualForm.itemId);

    if (!item) {
      setError("Bitte einen Platz auswaehlen.");
      return;
    }

    if (!manualForm.guestName.trim() || !manualForm.phone.trim()) {
      setError("Name und Telefon sind fuer eine Reservierung erforderlich.");
      return;
    }

    const guests = Math.max(1, Number(manualForm.guests) || 1);

    const endTime = getReservationEndTime(
      manualForm.startTime,
      BOOKING_DURATION_MINUTES,
    );

    const blocked = dayReservations.some((reservation) =>
      overlapsReservation(reservation, item.id, manualForm.startTime, endTime),
    );

    if (blocked) {
      setError("Dieser Platz ist zu dieser Zeit bereits reserviert.");
      return;
    }
    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      await createDashboardReservation({
        accessToken: session.accessToken,
        customerId: activeCustomer.id,
        date: selectedDate,
        email: manualForm.email,
        endTime,
        guestName: manualForm.guestName,
        guests,
        item,
        notes: manualForm.notes,
        phone: manualForm.phone,
        startTime: manualForm.startTime,
        widgetSlug: primaryWidget.widgetSlug,
      });
      setManualForm(getInitialManualForm(item.id));
      setNotice("Reservierung wurde gespeichert.");
      setRefreshKey((current) => current + 1);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Reservierung konnte nicht gespeichert werden.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function cancelReservation(reservation: VisualBookingReservation) {
    if (!session || !activeCustomer) {
      return;
    }
    setIsSaving(true);
    setError("");
    try {
      await cancelDashboardReservation({
        accessToken: session.accessToken,
        customerId: activeCustomer.id,
        id: reservation.id,
      });
      setNotice("Reservierung wurde storniert.");
      setRefreshKey((current) => current + 1);
    } catch (cancelError) {
      setError(
        cancelError instanceof Error
          ? cancelError.message
          : "Reservierung konnte nicht storniert werden.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function saveWidgetSettings(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();

    if (!session || !primaryWidget) {
      return;
    }

    setIsSaving(true);
    setError("");
    setNotice("");

    try {
      const nextWidget = await updateWidget(session.accessToken, primaryWidget.id, {
        accentColor: widgetDraft.accentColor,
        backgroundColor: widgetDraft.backgroundColor,
        brandName: widgetDraft.brandName.trim() || null,
        primaryColor: widgetDraft.primaryColor,
        secondaryColor: widgetDraft.secondaryColor,
        textColor: widgetDraft.textColor,
      });

      if (nextWidget) {
        setWidgets((current) =>
          current.map((widget) =>
            widget.id === nextWidget.id ? nextWidget : widget,
          ),
        );
      }

      setNotice("Widget-Einstellungen wurden gespeichert.");
      setRefreshKey((current) => current + 1);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Widget-Einstellungen konnten nicht gespeichert werden.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function updateWidgetStatus(isActive: boolean) {
    if (!session || !primaryWidget) {
      return;
    }

    setIsSaving(true);
    setError("");
    setNotice("");

    try {
      const nextWidget = await updateWidget(session.accessToken, primaryWidget.id, {
        isActive,
      });

      if (nextWidget) {
        setWidgets((current) =>
          current.map((widget) =>
            widget.id === nextWidget.id ? nextWidget : widget,
          ),
        );
      }

      setNotice(
        isActive
          ? "Widget ist oeffentlich aktiv."
          : "Widget ist oeffentlich deaktiviert.",
      );
      setRefreshKey((current) => current + 1);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Widget-Status konnte nicht gespeichert werden.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function syncSelectedFloorplanToWidget() {
    if (!session || !primaryWidget || !selectedFloorplanId) {
      return;
    }

    setIsSaving(true);
    setError("");
    setNotice("");

    try {
      const nextWidget = await updateWidget(session.accessToken, primaryWidget.id, {
        floorplanId: selectedFloorplanId,
      });

      if (nextWidget) {
        setWidgets((current) =>
          current.map((widget) =>
            widget.id === nextWidget.id ? nextWidget : widget,
          ),
        );
      }

      setNotice("Dieser Grundriss ist jetzt mit dem Public Widget verbunden.");
      setRefreshKey((current) => current + 1);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Grundriss konnte nicht mit dem Widget verbunden werden.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function addBookableTable() {
    if (!session || !activeCustomer || !activeFloorplan) {
      return;
    }

    const nextNumber =
      Math.max(0, ...items.map((item) => item.itemNumber ?? 0)) + 1;
    const newItem: BookableItem = {
      capacity: 2,
      customerId: activeCustomer.id,
      description: null,
      floorplanId: activeFloorplan.id,
      height: null,
      id: createClientId("table"),
      itemNumber: nextNumber,
      itemType: copy.itemType,
      label: `Tisch ${nextNumber}`,
      metadata: {},
      rotation: 0,
      shape: "circle",
      status: "active",
      width: null,
      x: 50,
      y: 50,
      zoneId: "main-room",
    };

    setIsSaving(true);
    setError("");
    setNotice("");

    try {
      const savedItem = await createBookableItem(session.accessToken, newItem);
      const itemToUse = savedItem ?? newItem;

      setItems((current) => [...current, itemToUse]);
      setSelectedItemId(itemToUse.id);
      setItemPositions((current) => {
        const next = {
          ...current,
          [itemToUse.id]: {
            x: itemToUse.x,
            y: itemToUse.y,
          },
        };
        saveToStorage(POSITIONS_STORAGE_KEY, next);

        return next;
      });
      setItemDraft(toItemDraft(itemToUse));
      setEditPanelTab("details");
      setNotice("Neuer Tisch wurde angelegt. Du kannst ihn jetzt verschieben.");
      setRefreshKey((current) => current + 1);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Tisch konnte nicht angelegt werden.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function saveItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!session || !selectedItem) {
      return;
    }
    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      const currentPosition = itemPositions[selectedItem.id] ?? {
        x: selectedItem.x,
        y: selectedItem.y,
      };
      const nextItem = await updateBookableItem(
        session.accessToken,
        selectedItem.id,
        {
          capacity: itemDraft.capacity ? Number(itemDraft.capacity) : null,
          description: itemDraft.description.trim() || null,
          itemNumber: itemDraft.itemNumber
            ? Number(itemDraft.itemNumber)
            : null,
          label: itemDraft.label.trim() || null,
          status: itemDraft.status,
          x: currentPosition.x,
          y: currentPosition.y,
          zoneId: itemDraft.zoneId.trim() || null,
        },
      );

      if (nextItem) {
        setItems((current) =>
          current.map((item) => (item.id === nextItem.id ? nextItem : item)),
        );
      }
      setNotice("Platz wurde aktualisiert.");
      setRefreshKey((current) => current + 1);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Platz konnte nicht gespeichert werden.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function saveCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!session || !activeCustomer) {
      return;
    }
    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      const nextCustomer = await updateCustomer(
        session.accessToken,
        activeCustomer.id,
        {
          contactEmail: customerDraft.contactEmail.trim() || null,
          contactName: customerDraft.contactName.trim() || null,
          contactPhone: customerDraft.contactPhone.trim() || null,
          name: customerDraft.name.trim() || activeCustomer.name,
          websiteUrl: customerDraft.websiteUrl.trim() || null,
        },
      );

      if (nextCustomer) {
        setCustomers((current) =>
          current.map((customer) =>
            customer.id === nextCustomer.id ? nextCustomer : customer,
          ),
        );
      }
      setNotice("Profil wurde gespeichert.");
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Profil konnte nicht gespeichert werden.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function copyEmbedCode() {
    if (!embedCode) {
      return;
    }

    await navigator.clipboard.writeText(embedCode);
    setCopiedEmbed(true);
    window.setTimeout(() => setCopiedEmbed(false), 1800);
  }

  function openWidgetPreview(itemId?: string) {
    if (!primaryWidget) {
      return;
    }

    const query = itemId ? `?item=${encodeURIComponent(itemId)}` : "";
    window.open(`/widget/${primaryWidget.widgetSlug}${query}`, "_blank");
  }

  function startManualReservationForItem(itemId = selectedItem?.id ?? "") {
    setManualForm((current) => ({
      ...getInitialManualForm(itemId || current.itemId),
      guests: current.guests || "2",
      startTime: current.startTime || "18:00",
    }));
    setActiveSection("reservations");
  }

  async function updateSelectedItemStatus(status: BookableItemStatus) {
    if (!session || !selectedItem) {
      return;
    }

    setIsSaving(true);
    setError("");
    setNotice("");

    try {
      const nextItem = await updateBookableItem(
        session.accessToken,
        selectedItem.id,
        {
          status,
        },
      );

      if (nextItem) {
        setItems((current) =>
          current.map((item) => (item.id === nextItem.id ? nextItem : item)),
        );
      }

      setNotice(status === "active" ? "Tisch freigegeben." : "Tisch gesperrt.");
      setRefreshKey((current) => current + 1);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Tischstatus konnte nicht gespeichert werden.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function persistDraggedItemPosition() {
    const latestPosition = dragLatestPositionRef.current;

    if (!session || !latestPosition) {
      return;
    }

    try {
      const nextItem = await updateBookableItem(
        session.accessToken,
        latestPosition.itemId,
        {
          x: latestPosition.x,
          y: latestPosition.y,
        },
      );

      if (nextItem) {
        setItems((current) =>
          current.map((item) => (item.id === nextItem.id ? nextItem : item)),
        );
      }

      setNotice("Tischposition gespeichert.");
      setRefreshKey((current) => current + 1);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Tischposition konnte nicht gespeichert werden.",
      );
    }
  }

  // -- Drag Handlers ------------------------------------------------------------
  const handleMarkerMouseDown = useCallback(
    (e: React.MouseEvent, itemId: string, itemX: number, itemY: number) => {
      e.preventDefault();
      e.stopPropagation();
      setDragItemId(itemId);
      setIsDraggingItem(true);
      dragStartRef.current = {
        mouseX: e.clientX,
        mouseY: e.clientY,
        itemX,
        itemY,
      };
      dragLatestPositionRef.current = {
        itemId,
        x: itemX,
        y: itemY,
      };
    },
    [],
  );

  const handleCanvasMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const canvas = floorplanCanvasRef.current;

      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();

      if (isDraggingItem && dragItemId && dragStartRef.current) {
        const dx = e.clientX - dragStartRef.current.mouseX;

        const dy = e.clientY - dragStartRef.current.mouseY;

        const newX = Math.max(
          2,
          Math.min(98, dragStartRef.current.itemX + (dx / rect.width) * 100),
        );

        const newY = Math.max(
          2,
          Math.min(98, dragStartRef.current.itemY + (dy / rect.height) * 100),
        );
        dragLatestPositionRef.current = {
          itemId: dragItemId,
          x: newX,
          y: newY,
        };
        setItemPositions((prev) => {
          const next = {
            ...prev,
            [dragItemId]: {
              x: newX,
              y: newY,
            },
          };
          saveToStorage(POSITIONS_STORAGE_KEY, next);

          return next;
        });
        return;
      }

      if (isDrawingZone && drawingState) {
        const x = ((e.clientX - rect.left) / rect.width) * 100;

        const y = ((e.clientY - rect.top) / rect.height) * 100;
        setDrawingState((prev) =>
          prev
            ? {
                ...prev,
                currentX: x,
                currentY: y,
              }
            : null,
        );
      }
    },
    [isDraggingItem, dragItemId, isDrawingZone, drawingState],
  );

  const handleCanvasMouseUp = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (isDraggingItem) {
        setIsDraggingItem(false);
        setDragItemId(null);
        dragStartRef.current = null;
        void persistDraggedItemPosition();
        return;
      }

      if (isDrawingZone && drawingState) {
        const canvas = floorplanCanvasRef.current;

        if (!canvas) return;

        const rect = canvas.getBoundingClientRect();

        const endX = ((e.clientX - rect.left) / rect.width) * 100;

        const endY = ((e.clientY - rect.top) / rect.height) * 100;

        const x = Math.min(drawingState.startX, endX);

        const y = Math.min(drawingState.startY, endY);

        const w = Math.abs(endX - drawingState.startX);

        const h = Math.abs(endY - drawingState.startY);

        if (w > 2 && h > 2) {
          setPendingZoneRect({
            x,
            y,
            w,
            h,
          });
          setPendingZoneName(`Bereich ${customZones.length + 1}`);
          setPendingZoneColorIdx(customZones.length % ZONE_COLORS.length);
          setShowZoneModal(true);
        }
        setDrawingState(null);
        setIsDrawingZone(false);
      }
    },
    [isDraggingItem, isDrawingZone, drawingState, customZones.length],
  );

  const handleCanvasMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!isDrawingZone) return;

      const canvas = floorplanCanvasRef.current;

      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();

      const x = ((e.clientX - rect.left) / rect.width) * 100;

      const y = ((e.clientY - rect.top) / rect.height) * 100;
      setDrawingState({
        startX: x,
        startY: y,
        currentX: x,
        currentY: y,
      });
    },
    [isDrawingZone],
  );
  // -- Zone Management ----------------------------------------------------------
  function commitZone() {
    if (!pendingZoneRect || !pendingZoneName.trim()) return;

    const newZone: CustomZone = {
      id: `zone-custom-${Date.now()}`,
      name: pendingZoneName.trim(),
      color: ZONE_COLORS[pendingZoneColorIdx],
      x: pendingZoneRect.x,
      y: pendingZoneRect.y,
      width: pendingZoneRect.w,
      height: pendingZoneRect.h,
    };
    setCustomZones((prev) => {
      const next = [...prev, newZone];
      saveToStorage(ZONES_STORAGE_KEY, next);

      return next;
    });
    setShowZoneModal(false);
    setPendingZoneRect(null);
    setPendingZoneName("");
  }

  function deleteZone(zoneId: string) {
    setCustomZones((prev) => {
      const next = prev.filter((z) => z.id !== zoneId);
      saveToStorage(ZONES_STORAGE_KEY, next);

      return next;
    });
  }

  function activateZones() {
    setZonesActive(true);
    setZonesVisible(true);
  }
  // -- Item Extras --------------------------------------------------------------
  function getItemExtras(itemId: string): ItemExtras {
    const item = items.find((candidate) => candidate.id === itemId);
    const metadataExtras = item?.metadata?.placewiseExtras;

    if (
      metadataExtras &&
      typeof metadataExtras === "object" &&
      !Array.isArray(metadataExtras)
    ) {
      const maybeExtras = metadataExtras as Partial<ItemExtras>;

      return {
        guestNote:
          typeof maybeExtras.guestNote === "string"
            ? maybeExtras.guestNote
            : "",
        promo: {
          text:
            typeof maybeExtras.promo?.text === "string"
              ? maybeExtras.promo.text
              : "",
          type:
            maybeExtras.promo?.type &&
            ["none", "freetext", "discount", "priority", "highlight"].includes(
              maybeExtras.promo.type,
            )
              ? maybeExtras.promo.type
              : "none",
        },
      };
    }

    return (
      itemExtras[itemId] ?? {
        guestNote: "",
        promo: {
          type: "none",
          text: "",
        },
      }
    );
  }

  function updateItemExtras(itemId: string, patch: Partial<ItemExtras>) {
    setItemExtras((prev) => {
      const next = {
        ...prev,
        [itemId]: {
          ...getItemExtras(itemId),
          ...patch,
        },
      };
      saveToStorage(EXTRAS_STORAGE_KEY, next);

      return next;
    });
  }

  async function saveSelectedItemExtras() {
    if (!session || !selectedItem) {
      return;
    }

    const extras = getItemExtras(selectedItem.id);

    setIsSaving(true);
    setError("");
    setNotice("");

    try {
      const nextItem = await updateBookableItem(
        session.accessToken,
        selectedItem.id,
        {
          metadata: {
            ...selectedItem.metadata,
            placewiseExtras: extras,
          },
        },
      );

      if (nextItem) {
        setItems((current) =>
          current.map((item) => (item.id === nextItem.id ? nextItem : item)),
        );
      }

      setNotice("Widget-Inhalt wurde gespeichert.");
      setRefreshKey((current) => current + 1);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Widget-Inhalt konnte nicht gespeichert werden.",
      );
    } finally {
      setIsSaving(false);
    }
  }
  // -- Zone stats ----------------------------------------------------------------
  function getZoneReservationCount(zone: CustomZone): number {
    return rangeReservations.filter((res) => {
      if (res.status !== "confirmed") return false;

      const item = items.find((it) => it.id === res.bookableItemId);

      if (!item) return false;

      const pos = itemPositions[item.id] ?? {
        x: item.x,
        y: item.y,
      };
      return (
        pos.x >= zone.x &&
        pos.x <= zone.x + zone.width &&
        pos.y >= zone.y &&
        pos.y <= zone.y + zone.height
      );
    }).length;
  }

  function renderShell(content: ReactNode) {
    if (isCheckingSession) {
      return (
        <main className={styles.loadingShell}>Portal wird geladen...</main>
      );
    }

    return content;
  }

  function renderReservationDetailPanel() {
    if (!selectedReservation) {
      return (
        <section className={styles.card}>
          <span className={styles.kicker}>Reservierungsdetails</span>
          <h2>Keine Reservierung ausgewaehlt</h2>
          <p className={styles.muted}>
            Klicke links auf eine Reservierung, um Gast, Tisch und Aktionen zu
            sehen.
          </p>
        </section>
      );
    }

    const item = items.find(
      (candidate) => candidate.id === selectedReservation.bookableItemId,
    );
    const itemLabel = getReservationItemLabel(
      selectedReservation,
      items,
      primaryWidget,
    );

    return (
      <section className={`${styles.card} ${styles.reservationDetailCard}`}>
        <span className={styles.kicker}>Reservierungsdetails</span>
        <div className={styles.detailHeaderRow}>
          <div>
            <h2>{selectedReservation.guestName ?? "Gast"}</h2>
            <p className={styles.muted}>
              {formatDate(selectedReservation.date)} ·{" "}
              {selectedReservation.startTime} bis {selectedReservation.endTime}
            </p>
          </div>
          <span
            className={`${styles.reservationStatus} ${
              selectedReservation.status === "cancelled"
                ? styles.reservationStatusCancelled
                : styles.reservationStatusConfirmed
            }`}
          >
            {selectedReservation.status === "cancelled"
              ? "Storniert"
              : "Bestaetigt"}
          </span>
        </div>
        <div className={styles.tableDetailGrid}>
          <article>
            <span>Tisch</span>
            <strong>{itemLabel}</strong>
          </article>
          <article>
            <span>Gaeste</span>
            <strong>{selectedReservation.guests}</strong>
          </article>
          <article>
            <span>Bereich</span>
            <strong>{formatZoneLabel(item?.zoneId)}</strong>
          </article>
          <article>
            <span>Widget</span>
            <strong>{selectedReservation.widgetSlug ?? "-"}</strong>
          </article>
        </div>
        <div className={styles.detailBlock}>
          <span className={styles.kicker}>Kontakt</span>
          <p className={styles.muted}>
            {selectedReservation.phone ?? "Keine Telefonnummer"}
            {selectedReservation.email ? ` · ${selectedReservation.email}` : ""}
          </p>
        </div>
        {selectedReservation.notes ? (
          <div className={styles.detailBlock}>
            <span className={styles.kicker}>Notiz</span>
            <p>{selectedReservation.notes}</p>
          </div>
        ) : null}
        <div className={styles.quickActionGrid}>
          <button
            className={styles.secondaryButton}
            disabled={!item}
            onClick={() => {
              if (item) {
                setSelectedItemId(item.id);
                setActiveSection("floorplan");
              }
            }}
            type="button"
          >
            Tisch im Grundriss
          </button>
          <button
            className={styles.secondaryButton}
            disabled={selectedReservation.status === "cancelled" || isSaving}
            onClick={() => cancelReservation(selectedReservation)}
            type="button"
          >
            Reservierung stornieren
          </button>
        </div>
      </section>
    );
  }

  function renderSelectedItemPanel() {
    if (!selectedItem || !selectedItemLiveStatus) {
      return (
        <section className={`${styles.card} ${styles.tableDetailPanel}`}>
          <span className={styles.kicker}>Tischdetails</span>
          <h2>Kein Tisch ausgewaehlt</h2>
          <p className={styles.muted}>
            Klicke im Grundriss auf einen Tisch, um Status, Buchungen und
            Aktionen zu sehen.
          </p>
        </section>
      );
    }

    const itemLabel = getLabelForItem(
      selectedItem,
      primaryWidget?.widgetType ?? "restaurant_tables",
    );

    return (
      <section className={`${styles.card} ${styles.tableDetailPanel}`}>
        {" "}
        <div className={styles.tableDetailHeader}>
          {" "}
          <div>
            {" "}
            <span className={styles.kicker}>Ausgewaehlter Tisch</span>{" "}
            <h2>{itemLabel}</h2>{" "}
          </div>{" "}
          <span
            className={`${styles.liveStatusBadge} ${
              styles[`liveStatus${selectedItemLiveStatus}`]
            }`}
          >
            {getLiveStatusLabel(selectedItemLiveStatus)}
          </span>{" "}
        </div>{" "}
        <div className={styles.tableDetailGrid}>
          {" "}
          <article>
            <span>Kapazitaet</span>
            <strong>{selectedItem.capacity ?? "-"} Personen</strong>
          </article>{" "}
          <article>
            <span>Bereich</span>
            <strong>{formatZoneLabel(selectedItem.zoneId)}</strong>
          </article>{" "}
        </div>{" "}
        <div className={styles.detailBlock}>
          {" "}
          <span className={styles.kicker}>Naechste Buchung</span>{" "}
          {selectedItemNextReservation ? (
            <div className={styles.reservationMiniCard}>
              {" "}
              <strong>
                {selectedItemNextReservation.startTime} ·{" "}
                {selectedItemNextReservation.guestName ?? "Gast"}
              </strong>{" "}
              <span>
                {selectedItemNextReservation.guests} Personen ·{" "}
                {selectedItemNextReservation.phone ?? "Keine Telefonnummer"}
              </span>{" "}
              {selectedItemNextReservation.notes ? (
                <small>{selectedItemNextReservation.notes}</small>
              ) : null}
            </div>
          ) : (
            <p className={styles.emptyState}>
              Heute noch keine Buchung fuer diesen Tisch.
            </p>
          )}
        </div>{" "}
        {selectedItemReservations.length > 0 ? (
          <div className={styles.detailBlock}>
            {" "}
            <span className={styles.kicker}>Heutige Buchungen</span>{" "}
            <div className={styles.reservationMiniList}>
              {" "}
              {selectedItemReservations.map((reservation) => (
                <article key={reservation.id}>
                  <time>{reservation.startTime}</time>
                  <span>{reservation.guestName ?? "Gast"}</span>
                  <strong>{reservation.guests} P.</strong>
                </article>
              ))}
            </div>{" "}
          </div>
        ) : null}
        <div className={styles.quickActionGrid}>
          {" "}
          <button
            className={styles.primaryButton}
            onClick={() => startManualReservationForItem(selectedItem.id)}
            type="button"
          >
            Reservierung hinzufuegen
          </button>{" "}
          <button
            className={styles.secondaryButton}
            disabled={isSaving}
            onClick={() =>
              updateSelectedItemStatus(
                selectedItem.status === "active" ? "inactive" : "active",
              )
            }
            type="button"
          >
            {selectedItem.status === "active" ? "Tisch sperren" : "Freigeben"}
          </button>{" "}
          <button
            className={styles.secondaryButton}
            onClick={() => setActiveSection("floorplan")}
            type="button"
          >
            Tisch bearbeiten
          </button>{" "}
          <button
            className={styles.secondaryButton}
            disabled={!primaryWidget}
            onClick={() => openWidgetPreview(selectedItem.id)}
            type="button"
          >
            Widget-Vorschau
          </button>{" "}
        </div>{" "}
        {selectedItemNextReservation ? (
          <div className={styles.buttonRow}>
            {" "}
            {selectedItemNextReservation.phone ? (
              <a
                className={styles.secondaryButton}
                href={`tel:${selectedItemNextReservation.phone}`}
              >
                Anrufen
              </a>
            ) : null}
            <button
              className={styles.textButton}
              disabled={isSaving}
              onClick={() => cancelReservation(selectedItemNextReservation)}
              type="button"
            >
              Stornieren
            </button>{" "}
          </div>
        ) : null}
      </section>
    );
  }

  function renderServiceCockpit() {
    const ratio =
      activeFloorplan?.imageWidth && activeFloorplan.imageHeight
        ? `${activeFloorplan.imageWidth} / ${activeFloorplan.imageHeight}`
        : "1672 / 941";

    const openActionCount = actionItems.some((action) =>
      action.startsWith("Alles bereit"),
    )
      ? 0
      : actionItems.length;

    return (
      <div className={styles.cockpitLayout}>
        {" "}
        <section className={styles.cockpitMain}>
          {" "}
          <div className={styles.cockpitHero}>
            {" "}
            <div>
              {" "}
              <span className={styles.kicker}>Heute</span>{" "}
              <h1>{activeCustomer?.name ?? "Kundenportal"}</h1>{" "}
              <p>
                {" "}
                {confirmedDayReservations.length} Reservierungen ·{" "}
                {dayGuestCount} Gaeste · {availableItemCount}{" "}
                {copy.itemPlural} frei fuer {formatDate(selectedDate)}.
              </p>{" "}
            </div>{" "}
            <div className={styles.heroControls}>
              {" "}
              <div className={styles.dateControl}>
                {" "}
                <span>Datum</span>{" "}
                <input
                  onChange={(event) => setSelectedDate(event.target.value)}
                  type="date"
                  value={selectedDate}
                />{" "}
              </div>{" "}
              <button
                className={styles.primaryButton}
                onClick={() => startManualReservationForItem()}
                type="button"
              >
                {" "}
                + Telefonbuchung{" "}
              </button>{" "}
              <button
                className={styles.secondaryButton}
                disabled={!primaryWidget}
                onClick={() => {
                  openWidgetPreview();
                }}
                type="button"
              >
                {" "}
                Widget ansehen{" "}
              </button>{" "}
            </div>{" "}
          </div>{" "}
          <div className={styles.statusGrid}>
            {" "}
            <article>
              {" "}
              <span>Reservierungen heute</span>{" "}
              <strong>{confirmedDayReservations.length}</strong>{" "}
              <small>
                {confirmedDayReservations.length === 1
                  ? "eine Buchung"
                  : "bestaetigte Buchungen"}
              </small>{" "}
            </article>{" "}
            <article>
              {" "}
              <span>Gaeste heute</span> <strong>{dayGuestCount}</strong>{" "}
              <small>Personen eingeplant</small>{" "}
            </article>{" "}
            <article>
              {" "}
              <span>Verfuegbar</span> <strong>{availableItemCount}</strong>{" "}
              <small>{copy.itemPlural} frei</small>{" "}
            </article>{" "}
            <article>
              {" "}
              <span>Reserviert</span> <strong>{reservedItemCount}</strong>{" "}
              <small>{copy.itemPlural} belegt</small>{" "}
            </article>{" "}
            <article>
              {" "}
              <span>Gesperrt</span> <strong>{blockedItemCount}</strong>{" "}
              <small>nicht buchbar</small>{" "}
            </article>{" "}
            <article>
              {" "}
              <span>Naechster Termin</span>{" "}
              <strong>{nextReservation?.startTime ?? "-"}</strong>{" "}
              <small>
                {nextReservation
                  ? getReservationItemLabel(nextReservation, items, primaryWidget)
                  : "keine kommende Buchung"}
              </small>{" "}
            </article>{" "}
            <article>
              {" "}
              <span>Widget</span>{" "}
              <strong>{isWidgetOnline ? "Online" : "Offline"}</strong>{" "}
              <small>{primaryWidget ? "Link aktiv" : "Widget fehlt"}</small>{" "}
            </article>{" "}
            <article>
              {" "}
              <span>Einbindung</span> <strong>{openActionCount === 0 ? "OK" : "Pruefen"}</strong>{" "}
              <small>
                {openActionCount > 0
                  ? "Setup und Betrieb pruefen"
                  : "alle Schritte erledigt"}
              </small>{" "}
            </article>{" "}
          </div>{" "}
          <section
            className={`${styles.card} ${styles.floorplanOverviewCard}`}
          >
            {" "}
            <div className={styles.sectionHeader}>
              {" "}
              <div>
                {" "}
                <span className={styles.kicker}>Live-Grundriss</span>{" "}
                <h2>Der buchbare Raum im Mittelpunkt</h2>{" "}
                <p>
                  {" "}
                  Nutze den Grundriss als Steuerflaeche: Tisch anklicken,
                  Buchung hinzufuegen, sperren oder direkt im Widget pruefen.{" "}
                </p>{" "}
              </div>{" "}
              <div className={styles.legend}>
                {" "}
                <span>
                  <i className={styles.legendFree} />
                  Frei
                </span>{" "}
                <span>
                  <i className={styles.legendBooked} />
                  Reserviert
                </span>{" "}
                <span>
                  <i className={styles.legendBlocked} />
                  Gesperrt
                </span>{" "}
              </div>{" "}
            </div>{" "}
            <div className={styles.floorplanControls}>
              {" "}
              <select
                onChange={(event) =>
                  setCockpitZoneFilter(event.target.value)
                }
                value={cockpitZoneFilter}
              >
                {zoneFilterOptions.map((zone) => (
                  <option key={zone.value} value={zone.value}>
                    {zone.label}
                  </option>
                ))}
              </select>{" "}
              <div className={styles.segmentedControl}>
                {[
                  ["all", "Alle"],
                  ["free", "Frei"],
                  ["reserved", "Reserviert"],
                  ["blocked", "Gesperrt"],
                ].map(([value, label]) => (
                  <button
                    className={
                      cockpitStatusFilter === value
                        ? styles.segmentActive
                        : ""
                    }
                    key={value}
                    onClick={() =>
                      setCockpitStatusFilter(value as CockpitStatusFilter)
                    }
                    type="button"
                  >
                    {label}
                  </button>
                ))}
              </div>{" "}
            </div>{" "}
            {activeFloorplan ? (
              <div
                className={`${styles.customerFloorplan} ${styles.cockpitFloorplan}`}
                style={{
                  aspectRatio: ratio,
                }}
              >
                {" "}
                <img
                  alt={activeFloorplan.name}
                  src={activeFloorplan.imageUrl}
                />{" "}
                {filteredCockpitItems.map((item) => {
                  const itemReservations = confirmedDayReservations.filter(
                    (reservation) => reservation.bookableItemId === item.id,
                  );

                  const itemStatus = getItemLiveStatus(item);

                  const pos = getVisualItemPosition(item);

                  const markerClassName = [
                    styles.customerMarker,
                    styles.cockpitMarker,
                    itemStatus === "reserved"
                      ? styles.cockpitMarkerBooked
                      : "",
                    itemStatus === "blocked"
                      ? styles.customerMarkerInactive
                      : "",
                    selectedItemId === item.id
                      ? styles.customerMarkerSelected
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" ");

                  return (
                    <button
                      aria-label={`${getLabelForItem(
                        item,
                        primaryWidget?.widgetType ?? "restaurant_tables",
                      )} ${getLiveStatusLabel(itemStatus)}`}
                      className={markerClassName}
                      key={item.id}
                      onClick={() => setSelectedItemId(item.id)}
                      style={{
                        left: `${pos.x}%`,
                        top: `${pos.y}%`,
                      }}
                      title={
                        itemReservations[0]
                          ? `${itemReservations[0].startTime} ${itemReservations[0].guestName ?? "Gast"}`
                          : getStatusLabel(item.status)
                      }
                      type="button"
                    >
                      {" "}
                      {getMarkerText(item)}
                    </button>
                  );
                })}
                <div className={styles.floorplanSummary}>
                  {" "}
                  <strong>{availableItemCount}</strong>{" "}
                  <span>{copy.itemPlural} jetzt frei</span>{" "}
                </div>{" "}
              </div>
            ) : (
              <div className={styles.guidedEmpty}>
                {" "}
                <h2>Noch kein Grundriss eingerichtet</h2>{" "}
                <p>
                  {" "}
                  Sobald ein Grundriss aktiv ist, wird er hier zur Tageszentrale
                  fuer Service und Online-Buchungen.{" "}
                </p>{" "}
                <button
                  className={styles.primaryButton}
                  onClick={() => setActiveSection("floorplan")}
                  type="button"
                >
                  {" "}
                  Grundriss bearbeiten{" "}
                </button>{" "}
              </div>
            )}
          </section>{" "}
          <div className={styles.cockpitBottomGrid}>
            {" "}
            <section className={styles.card}>
              {" "}
              <div className={styles.sectionHeader}>
                {" "}
                <div>
                  {" "}
                  <span className={styles.kicker}>Service-Vorteil</span>{" "}
                  <h2>Was Placewise heute sichtbar macht</h2>{" "}
                </div>{" "}
              </div>{" "}
              <div className={styles.benefitGrid}>
                {" "}
                <article>
                  {" "}
                  <strong>{dayGuestCount}</strong>{" "}
                  <span>Gaeste mit klarer Tischzuordnung</span>{" "}
                </article>{" "}
                <article>
                  {" "}
                  <strong>{activeItems.length}</strong>{" "}
                  <span>
                    direkt waehlbare {copy.itemPlural}
                    online
                  </span>{" "}
                </article>{" "}
                <article>
                  {" "}
                  <strong>{mostRequestedZone?.label ?? "-"}</strong>{" "}
                  <span>
                    {" "}
                    {mostRequestedZone
                      ? `${mostRequestedZone.count} Buchungen im staerksten Bereich`
                      : "beliebteste Bereiche entstehen mit den ersten Buchungen"}
                  </span>{" "}
                </article>{" "}
              </div>{" "}
            </section>{" "}
            <section className={styles.card}>
              {" "}
              <div className={styles.sectionHeader}>
                {" "}
                <div>
                  {" "}
                  <span className={styles.kicker}>Reservierungen</span>{" "}
                  <h2>Heutiger Serviceplan</h2>{" "}
                </div>{" "}
                <button
                  className={styles.secondaryButton}
                  onClick={() => setActiveSection("reservations")}
                  type="button"
                >
                  {" "}
                  Alle anzeigen{" "}
                </button>{" "}
              </div>{" "}
              <div className={styles.timeline}>
                {" "}
                {confirmedDayReservations.slice(0, 6).map((reservation) => (
                  <article key={reservation.id}>
                    {" "}
                    <time>{reservation.startTime}</time>{" "}
                    <div>
                      {" "}
                      <strong>{reservation.guestName ?? "Gast"}</strong>{" "}
                      <span>
                        {" "}
                        {reservation.guests}
                        Personen -{" "}
                        {getReservationItemLabel(
                          reservation,
                          items,
                          primaryWidget,
                        )}
                      </span>{" "}
                    </div>{" "}
                    <small>
                      {reservation.phone ?? "Keine Telefonnummer"}
                    </small>{" "}
                  </article>
                ))}
                {confirmedDayReservations.length === 0 ? (
                  <div className={styles.guidedEmpty}>
                    {" "}
                    <h2>Noch keine Reservierungen fuer diesen Tag</h2>{" "}
                    <p>
                      {" "}
                      Ihr Widget ist bereit. Erstellen Sie eine Testbuchung,
                      teilen Sie den Link oder pruefen Sie die
                      Verfuegbarkeit.{" "}
                    </p>{" "}
                    <div className={styles.emptyActions}>
                      {" "}
                      <button
                        className={styles.primaryButton}
                        onClick={() => setActiveSection("reservations")}
                        type="button"
                      >
                        {" "}
                        Testbuchung erstellen{" "}
                      </button>{" "}
                      <button
                        className={styles.secondaryButton}
                        disabled={!primaryWidget}
                        onClick={() => {
                          if (primaryWidget) {
                            window.open(
                              `/widget/${primaryWidget.widgetSlug}`,
                              "_blank",
                            );
                          }
                        }}
                        type="button"
                      >
                        {" "}
                        Widget ansehen{" "}
                      </button>{" "}
                      <button
                        className={styles.secondaryButton}
                        onClick={() => setActiveSection("floorplan")}
                        type="button"
                      >
                        {" "}
                        Verfuegbarkeit pruefen{" "}
                      </button>{" "}
                    </div>{" "}
                  </div>
                ) : null}
              </div>{" "}
            </section>{" "}
          </div>{" "}
        </section>{" "}
        <aside className={styles.sideStack}>
          {" "}
          {renderSelectedItemPanel()}
          <section className={styles.card}>
            {" "}
            <span className={styles.kicker}>Naechster Termin</span>{" "}
            {nextReservation ? (
              <div className={styles.nextBooking}>
                {" "}
                <strong>{nextReservation.guestName ?? "Gast"}</strong>{" "}
                <span>
                  {" "}
                  {formatShortDate(nextReservation.date)}-{" "}
                  {nextReservation.startTime}- {nextReservation.guests}
                  Personen{" "}
                </span>{" "}
                <small>
                  {" "}
                  {getReservationItemLabel(
                    nextReservation,
                    items,
                    primaryWidget,
                  )}
                </small>{" "}
                <small>{nextReservation.phone ?? "Keine Telefonnummer"}</small>{" "}
                <div className={styles.buttonRow}>
                  {" "}
                  {nextReservation.phone ? (
                    <a
                      className={styles.secondaryButton}
                      href={`tel:${nextReservation.phone}`}
                    >
                      {" "}
                      Anrufen{" "}
                    </a>
                  ) : null}
                  <button
                    className={styles.secondaryButton}
                    onClick={() => setActiveSection("reservations")}
                    type="button"
                  >
                    {" "}
                    Bearbeiten{" "}
                  </button>{" "}
                  <button
                    className={styles.textButton}
                    disabled={isSaving}
                    onClick={() => cancelReservation(nextReservation)}
                    type="button"
                  >
                    {" "}
                    Stornieren{" "}
                  </button>{" "}
                </div>{" "}
              </div>
            ) : (
              <div className={styles.guidedEmpty}>
                {" "}
                <h2>Keine kommenden Reservierungen</h2>{" "}
                <p>
                  {" "}
                  Nutzen Sie den Widget-Link fuer eine Testbuchung oder pruefen
                  Sie die Website-Einbindung.{" "}
                </p>{" "}
                <button
                  className={styles.primaryButton}
                  disabled={!primaryWidget}
                  onClick={() => {
                    if (primaryWidget) {
                      window.open(`/widget/${primaryWidget.widgetSlug}`, "_blank");
                    }
                  }}
                  type="button"
                >
                  {" "}
                  Test im Widget starten{" "}
                </button>{" "}
              </div>
            )}
          </section>{" "}
          <section className={styles.card}>
            {" "}
            <span className={styles.kicker}>Widget-Status</span>{" "}
            <div className={styles.statusLine}>
              {" "}
              <i
                className={
                  isWidgetOnline ? styles.onlineDot : styles.warningDot
                }
              />{" "}
              <strong>
                {isWidgetOnline ? "Online" : "Setup pruefen"}
              </strong>{" "}
            </div>{" "}
            <p className={styles.muted}>
              {" "}
              {primaryWidget
                ? `Slug: ${primaryWidget.widgetSlug}`
                : "Kein Widget konfiguriert."}
            </p>{" "}
            <button
              className={styles.primaryButton}
              disabled={!primaryWidget}
              onClick={() => {
                if (primaryWidget) {
                  window.open(`/widget/${primaryWidget.widgetSlug}`, "_blank");
                }
              }}
              type="button"
            >
              {" "}
              Oeffentliches Widget{" "}
            </button>{" "}
          </section>{" "}
          <section className={styles.card}>
            {" "}
            <span className={styles.kicker}>Setup-Check</span>{" "}
            <h2>
              {completedSetupSteps} von {setupChecklist.length} Schritten
              erledigt
            </h2>{" "}
            <ul className={styles.setupList}>
              {" "}
              {setupChecklist.map((item) => (
                <li
                  className={item.done ? styles.setupDone : ""}
                  key={item.label}
                >
                  {" "}
                  <button
                    className={styles.setupStepButton}
                    onClick={() => setActiveSection(item.section)}
                    type="button"
                  >
                    <span>{item.done ? "OK" : "Offen"}</span> {item.label}
                  </button>
                </li>
              ))}
            </ul>{" "}
          </section>{" "}
          <section className={styles.card}>
            {" "}
            <span className={styles.kicker}>Empfohlene Aktionen</span>{" "}
            <h2>Naechster sinnvoller Schritt</h2>{" "}
            <ul className={styles.actionList}>
              {" "}
              {actionItems.map((action) => (
                <li key={action}>{action}</li>
              ))}
            </ul>{" "}
            <button
              className={styles.secondaryButton}
              onClick={() => setActiveSection("embed")}
              type="button"
            >
              {" "}
              Einbindung pruefen{" "}
            </button>{" "}
          </section>{" "}
        </aside>{" "}
      </div>
    );
  }

  function renderOverview() {
    return (
      <div className={styles.pageGrid}>
        {" "}
        <section className={styles.mainStack}>
          {" "}
          <div className={styles.heroPanel}>
            {" "}
            <div>
              {" "}
              <span className={styles.kicker}>Heute</span>{" "}
              <h1>{activeCustomer?.name ?? "Kundenportal"}</h1>{" "}
              <p>
                {" "}
                Live-Ueberblick fuer {formatDate(selectedDate)}. Manuelle
                Aenderungen erscheinen sofort im oeffentlichen Widget.{" "}
              </p>{" "}
            </div>{" "}
            <div className={styles.dateControl}>
              {" "}
              <span>Datum</span>{" "}
              <input
                onChange={(event) => setSelectedDate(event.target.value)}
                type="date"
                value={selectedDate}
              />{" "}
            </div>{" "}
          </div>{" "}
          <div className={styles.metricGrid}>
            {" "}
            <article>
              {" "}
              <span>Bestaetigt</span>{" "}
              <strong>{confirmedDayReservations.length}</strong>{" "}
              <small>Reservierungen am Tag</small>{" "}
            </article>{" "}
            <article>
              {" "}
              <span>Gaeste</span> <strong>{dayGuestCount}</strong>{" "}
              <small>Personen eingeplant</small>{" "}
            </article>{" "}
            <article>
              {" "}
              <span>Verfuegbar</span> <strong>{availableItemCount}</strong>{" "}
              <small>{copy.itemPlural} ohne Tagesbuchung</small>{" "}
            </article>{" "}
            <article>
              {" "}
              <span>Storniert</span>{" "}
              <strong>{cancelledDayReservations.length}</strong>{" "}
              <small>blockieren keine Verfuegbarkeit</small>{" "}
            </article>{" "}
          </div>{" "}
          <section className={styles.card}>
            {" "}
            <div className={styles.sectionHeader}>
              {" "}
              <div>
                {" "}
                <span className={styles.kicker}>
                  Naechste Reservierungen
                </span>{" "}
                <h2>Service-Timeline</h2>{" "}
              </div>{" "}
              <button
                className={styles.secondaryButton}
                onClick={() => setActiveSection("reservations")}
                type="button"
              >
                {" "}
                Alle anzeigen{" "}
              </button>{" "}
            </div>{" "}
            <div className={styles.timeline}>
              {" "}
              {confirmedDayReservations.slice(0, 6).map((reservation) => (
                <article key={reservation.id}>
                  {" "}
                  <time>{reservation.startTime}</time>{" "}
                  <div>
                    {" "}
                    <strong>{reservation.guestName ?? "Gast"}</strong>{" "}
                    <span>
                      {" "}
                      {reservation.guests}
                      Personen ·{" "}
                      {getReservationItemLabel(
                        reservation,
                        items,
                        primaryWidget,
                      )}
                    </span>{" "}
                  </div>{" "}
                  <small>
                    {reservation.phone ?? "Keine Telefonnummer"}
                  </small>{" "}
                </article>
              ))}
              {confirmedDayReservations.length === 0 ? (
                <p className={styles.emptyState}>
                  {" "}
                  Fuer diesen Tag gibt es noch keine bestaetigten
                  Reservierungen.{" "}
                </p>
              ) : null}
            </div>{" "}
          </section>{" "}
        </section>{" "}
        <aside className={styles.sideStack}>
          {" "}
          <section className={styles.card}>
            {" "}
            <span className={styles.kicker}>Naechster Termin</span>{" "}
            {nextReservation ? (
              <div className={styles.nextBooking}>
                {" "}
                <strong>{nextReservation.guestName ?? "Gast"}</strong>{" "}
                <span>
                  {" "}
                  {formatShortDate(nextReservation.date)}·{" "}
                  {nextReservation.startTime}· {nextReservation.guests}
                  Personen{" "}
                </span>{" "}
                <small>
                  {" "}
                  {getReservationItemLabel(
                    nextReservation,
                    items,
                    primaryWidget,
                  )}
                </small>{" "}
              </div>
            ) : (
              <p className={styles.emptyState}>
                Keine kommenden Reservierungen.
              </p>
            )}
          </section>{" "}
          <section className={styles.card}>
            {" "}
            <span className={styles.kicker}>Betriebs-Check</span>{" "}
            <h2>Empfohlene Aktionen</h2>{" "}
            <ul className={styles.actionList}>
              {" "}
              {actionItems.map((action) => (
                <li key={action}>{action}</li>
              ))}
            </ul>{" "}
          </section>{" "}
          <section className={styles.card}>
            {" "}
            <span className={styles.kicker}>Widget</span>{" "}
            <h2>{primaryWidget?.brandName || activeCustomer?.name}</h2>{" "}
            <p className={styles.muted}>
              {" "}
              Slug: {primaryWidget?.widgetSlug ?? "Kein Widget"}
            </p>{" "}
            <button
              className={styles.primaryButton}
              disabled={!primaryWidget}
              onClick={() => {
                if (primaryWidget) {
                  window.open(`/widget/${primaryWidget.widgetSlug}`, "_blank");
                }
              }}
              type="button"
            >
              {" "}
              Widget ansehen{" "}
            </button>{" "}
          </section>{" "}
        </aside>{" "}
      </div>
    );
  }

  function renderReservations() {
    return (
      <div className={styles.pageGrid}>
        {" "}
        <section className={styles.mainStack}>
          {" "}
          <div className={styles.sectionTitle}>
            {" "}
            <span className={styles.kicker}>Reservierungen</span>{" "}
            <h1>Tagesplan</h1>{" "}
            <p>
              Reservierungen suchen, filtern, manuell anlegen und stornieren.
            </p>{" "}
          </div>{" "}
          <div className={styles.metricGrid}>
            {" "}
            <article>
              {" "}
              <span>Bestaetigt</span>{" "}
              <strong>{confirmedDayReservations.length}</strong>{" "}
            </article>{" "}
            <article>
              {" "}
              <span>Gaeste</span> <strong>{dayGuestCount}</strong>{" "}
            </article>{" "}
            <article>
              {" "}
              <span>Verfuegbare Plaetze</span>{" "}
              <strong>{availableItemCount}</strong>{" "}
            </article>{" "}
            <article>
              {" "}
              <span>Storniert</span>{" "}
              <strong>{cancelledDayReservations.length}</strong>{" "}
            </article>{" "}
          </div>{" "}
          <section className={styles.card}>
            {" "}
            <div className={styles.sectionHeader}>
              {" "}
              <div>
                {" "}
                <span className={styles.kicker}>
                  {formatDate(selectedDate)}
                </span>{" "}
                <h2>Reservierungsliste</h2>{" "}
              </div>{" "}
              <input
                className={styles.dateInput}
                onChange={(event) => setSelectedDate(event.target.value)}
                type="date"
                value={selectedDate}
              />{" "}
            </div>{" "}
            <div className={styles.filterBar}>
              {" "}
              <input
                className={styles.searchInput}
                onChange={(event) => setReservationSearch(event.target.value)}
                placeholder="Name, Telefon, E-Mail, Tisch oder Bereich suchen"
                value={reservationSearch}
              />{" "}
              <select
                onChange={(event) =>
                  setReservationStatusFilter(
                    event.target.value as ReservationListStatusFilter,
                  )
                }
                value={reservationStatusFilter}
              >
                <option value="all">Alle Status</option>
                <option value="confirmed">Bestaetigt</option>
                <option value="cancelled">Storniert</option>
              </select>{" "}
              <select
                onChange={(event) => setCockpitZoneFilter(event.target.value)}
                value={cockpitZoneFilter}
              >
                {zoneFilterOptions.map((zone) => (
                  <option key={zone.value} value={zone.value}>
                    {zone.label}
                  </option>
                ))}
              </select>{" "}
            </div>{" "}
            <div className={styles.reservationTable}>
              {" "}
              {filteredDayReservations.map((reservation) => (
                <article
                  className={
                    `${reservation.status === "cancelled" ? styles.cancelledRow : ""} ${
                      selectedReservation?.id === reservation.id
                        ? styles.activeReservationRow
                        : ""
                    }`
                  }
                  key={reservation.id}
                  onClick={() => setSelectedReservationId(reservation.id)}
                  role="button"
                  tabIndex={0}
                >
                  {" "}
                  <time>{reservation.startTime}</time>{" "}
                  <div>
                    {" "}
                    <strong>{reservation.guestName ?? "Gast"}</strong>{" "}
                    <span>
                      {" "}
                      {getReservationItemLabel(
                        reservation,
                        items,
                        primaryWidget,
                      )}
                      · {reservation.guests}
                      Personen{" "}
                    </span>{" "}
                  </div>{" "}
                  <span>
                    {formatZoneLabel(
                      items.find(
                        (item) => item.id === reservation.bookableItemId,
                      )?.zoneId,
                    )}
                  </span>{" "}
                  <span>{reservation.phone ?? "-"}</span>{" "}
                  <span
                    className={`${styles.reservationStatus} ${
                      reservation.status === "cancelled"
                        ? styles.reservationStatusCancelled
                        : styles.reservationStatusConfirmed
                    }`}
                  >
                    {reservation.status === "cancelled"
                      ? "Storniert"
                      : "Bestaetigt"}
                  </span>{" "}
                  <span>{reservation.notes ?? "-"}</span>{" "}
                  <button
                    className={styles.textButton}
                    disabled={reservation.status === "cancelled" || isSaving}
                    onClick={(event) => {
                      event.stopPropagation();
                      cancelReservation(reservation);
                    }}
                    type="button"
                  >
                    {" "}
                    Stornieren{" "}
                  </button>{" "}
                </article>
              ))}
              {filteredDayReservations.length === 0 ? (
                <p className={styles.emptyState}>
                  Keine Reservierungen fuer diese Filter.
                </p>
              ) : null}
            </div>{" "}
          </section>{" "}
        </section>{" "}
        <aside className={styles.sideStack}>
          {" "}
          {renderReservationDetailPanel()}
          <form className={styles.card} onSubmit={submitManualReservation}>
            {" "}
            <span className={styles.kicker}>Manuell buchen</span>{" "}
            <h2>Reservierung eintragen</h2>{" "}
            <label>
              {" "}
              <span>Datum</span>{" "}
              <input
                onChange={(event) => setSelectedDate(event.target.value)}
                type="date"
                value={selectedDate}
              />{" "}
            </label>{" "}
            <label>
              {" "}
              <span>Platz</span>{" "}
              <select
                onChange={(event) =>
                  setManualForm((current) => ({
                    ...current,
                    itemId: event.target.value,
                  }))
                }
                value={manualForm.itemId}
              >
                {" "}
                {activeItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {" "}
                    {primaryWidget
                      ? getLabelForItem(item, primaryWidget.widgetType)
                      : (item.label ?? item.id)}
                  </option>
                ))}
              </select>{" "}
            </label>{" "}
            <div className={styles.formGridTwo}>
              {" "}
              <label>
                {" "}
                <span>Uhrzeit</span>{" "}
                <select
                  onChange={(event) =>
                    setManualForm((current) => ({
                      ...current,
                      startTime: event.target.value,
                    }))
                  }
                  value={manualForm.startTime}
                >
                  {" "}
                  {timeOptions.map((time) => (
                    <option key={time} value={time}>
                      {" "}
                      {time}
                    </option>
                  ))}
                </select>{" "}
              </label>{" "}
              <label>
                {" "}
                <span>Personen</span>{" "}
                <input
                  min="1"
                  onChange={(event) =>
                    setManualForm((current) => ({
                      ...current,
                      guests: event.target.value,
                    }))
                  }
                  type="number"
                  value={manualForm.guests}
                />{" "}
              </label>{" "}
            </div>{" "}
            <label>
              {" "}
              <span>Name</span>{" "}
              <input
                onChange={(event) =>
                  setManualForm((current) => ({
                    ...current,
                    guestName: event.target.value,
                  }))
                }
                value={manualForm.guestName}
              />{" "}
            </label>{" "}
            <label>
              {" "}
              <span>Telefon</span>{" "}
              <input
                onChange={(event) =>
                  setManualForm((current) => ({
                    ...current,
                    phone: event.target.value,
                  }))
                }
                value={manualForm.phone}
              />{" "}
            </label>{" "}
            <label>
              {" "}
              <span>E-Mail optional</span>{" "}
              <input
                onChange={(event) =>
                  setManualForm((current) => ({
                    ...current,
                    email: event.target.value,
                  }))
                }
                type="email"
                value={manualForm.email}
              />{" "}
            </label>{" "}
            <label>
              {" "}
              <span>Notizen</span>{" "}
              <textarea
                onChange={(event) =>
                  setManualForm((current) => ({
                    ...current,
                    notes: event.target.value,
                  }))
                }
                rows={3}
                value={manualForm.notes}
              />{" "}
            </label>{" "}
            <button
              className={styles.primaryButton}
              disabled={isSaving}
              type="submit"
            >
              {" "}
              Reservierung speichern{" "}
            </button>{" "}
          </form>{" "}
        </aside>{" "}
      </div>
    );
  }

  function renderFloorplan() {
    const ratio =
      activeFloorplan?.imageWidth && activeFloorplan.imageHeight
        ? `${activeFloorplan.imageWidth} / ${activeFloorplan.imageHeight}`
        : "1672 / 941";

    const selectedExtras = selectedItem ? getItemExtras(selectedItem.id) : null;

    const isLocked = selectedItem?.status !== "active";
    /* Rubber-band preview while drawing */
    const rubberBand =
      isDrawingZone && drawingState
        ? {
            x: Math.min(drawingState.startX, drawingState.currentX),
            y: Math.min(drawingState.startY, drawingState.currentY),
            w: Math.abs(drawingState.currentX - drawingState.startX),
            h: Math.abs(drawingState.currentY - drawingState.startY),
          }
        : null;

    return (
      <div className={styles.floorplanLayout}>
        {" "}
        {/* Zone Name Modal */}
        {showZoneModal && (
          <div className={styles.modalOverlay}>
            {" "}
            <div className={styles.modalBox}>
              {" "}
              <h3 className={styles.modalTitle}>Neuen Bereich benennen</h3>{" "}
              <label className={styles.editField}>
                {" "}
                <span>Bereichsname</span>{" "}
                <input
                  autoFocus
                  className={styles.editInput}
                  onChange={(e) => setPendingZoneName(e.target.value)}
                  placeholder="z.B. Fensterfront, Terrasse..."
                  value={pendingZoneName}
                />{" "}
              </label>{" "}
              <div className={styles.colorPickerRow}>
                {" "}
                {ZONE_COLORS.map((c, i) => (
                  <button
                    className={`${styles.colorSwatch} ${
                      i === pendingZoneColorIdx ? styles.colorSwatchActive : ""
                    }`}
                    key={c}
                    onClick={() => setPendingZoneColorIdx(i)}
                    style={{
                      background: ZONE_BORDER_COLORS[i],
                    }}
                    type="button"
                  />
                ))}
              </div>{" "}
              <div className={styles.modalActions}>
                {" "}
                <button
                  className={styles.primarySaveButton}
                  onClick={commitZone}
                  type="button"
                >
                  {" "}
                  Bereich fixieren{" "}
                </button>{" "}
                <button
                  className={styles.outlineActionBtn}
                  onClick={() => {
                    setShowZoneModal(false);
                    setPendingZoneRect(null);
                  }}
                  type="button"
                >
                  {" "}
                  Abbrechen{" "}
                </button>{" "}
              </div>{" "}
            </div>{" "}
          </div>
        )}
        <section className={styles.mainStack}>
          {" "}
          <div className={styles.sectionHeader}>
            {" "}
            <div>
              {" "}
              <span className={styles.kicker}>Grundriss bearbeiten</span>{" "}
              <h1 className={styles.floorplanHeading}>
                {activeFloorplan?.name ?? "Lindenhof Demo Floorplan"}
              </h1>{" "}
              <p className={styles.floorplanSubtitle}>
                {" "}
                Verwalte deine Tische, Kapazitäten und die temporäre
                Verfügbarkeit. Änderungen werden sofort übernommen.{" "}
              </p>{" "}
            </div>{" "}
            <div className={styles.floorplanHeaderActions}>
              <select
                className={styles.floorplanSelector}
                onChange={(event) => setSelectedFloorplanId(event.target.value)}
                value={selectedFloorplanId}
              >
                {" "}
                {floorplans.map((floorplan) => (
                  <option key={floorplan.id} value={floorplan.id}>
                    {" "}
                    {floorplan.name}
                  </option>
                ))}
              </select>{" "}
              {!isWidgetUsingSelectedFloorplan ? (
                <button
                  className={styles.primaryButton}
                  disabled={!primaryWidget || isSaving}
                  onClick={syncSelectedFloorplanToWidget}
                  type="button"
                >
                  Mit Widget synchronisieren
                </button>
              ) : (
                <span className={styles.syncBadge}>Widget synchron</span>
              )}
            </div>{" "}
          </div>{" "}
          <div className={styles.floorplanCard}>
            {" "}
            {/* Toolbar */}
            <div className={styles.floorplanToolbarCard}>
              {" "}
              <div className={styles.toolbarContent}>
                {" "}
                <div className={styles.toolbarTabs}>
                  {" "}
                  <button className={styles.activeTabButton} type="button">
                    Tische
                  </button>{" "}
                  <button className={styles.tabButton} type="button">
                    Bereiche
                  </button>{" "}
                  <button className={styles.tabButton} type="button">
                    Hinweise
                  </button>{" "}
                </div>{" "}
                <div className={styles.toolbarActionsRight}>
                  {" "}
                  <button
                    className={styles.primarySaveButton}
                    disabled={isSaving}
                    onClick={addBookableTable}
                    type="button"
                  >
                    + Tisch hinzufuegen
                  </button>{" "}
                  <button
                    className={
                      isDrawingZone
                        ? styles.activeDrawBtn
                        : styles.outlineActionBtn
                    }
                    onClick={() => {
                      setIsDrawingZone(!isDrawingZone);
                      setDrawingState(null);
                    }}
                    title={
                      isDrawingZone
                        ? "Zeichnen abbrechen"
                        : "Neuen Bereich zeichnen"
                    }
                    type="button"
                  >
                    {" "}
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{
                        marginRight: "5px",
                      }}
                    >
                      {" "}
                      <rect
                        width="18"
                        height="18"
                        x="3"
                        y="3"
                        rx="2"
                        strokeDasharray="4 4"
                      />{" "}
                    </svg>{" "}
                    {isDrawingZone ? "Abbrechen" : "Bereich hinzufügen"}
                  </button>{" "}
                  {customZones.length > 0 && !zonesActive && (
                    <button
                      className={styles.outlineActionBtn}
                      onClick={activateZones}
                      type="button"
                    >
                      {" "}
                      ? Bereiche einrichten{" "}
                    </button>
                  )}
                  <button
                    className={
                      zonesVisible
                        ? styles.outlineActionBtnActive
                        : styles.outlineActionBtnCompact
                    }
                    onClick={() => setZonesVisible(!zonesVisible)}
                    title="Bereiche anzeigen/verbergen"
                    type="button"
                  >
                    {" "}
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{
                        marginRight: "5px",
                      }}
                    >
                      {" "}
                      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />{" "}
                      <circle cx="12" cy="12" r="3" />{" "}
                    </svg>{" "}
                    Bereiche{" "}
                  </button>{" "}
                  <div className={styles.toolbarDivider} />{" "}
                  <button
                    className={styles.iconActionBtn}
                    title="Raster"
                    type="button"
                  >
                    {" "}
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      {" "}
                      <rect width="18" height="18" x="3" y="3" rx="2" />
                      <path d="M3 9h18M3 15h18M9 3v18M15 3v18" />{" "}
                    </svg>{" "}
                  </button>{" "}
                </div>{" "}
              </div>{" "}
            </div>{" "}
            {/* Canvas */}
            {activeFloorplan ? (
              <div
                className={styles.customerFloorplan}
                onMouseDown={handleCanvasMouseDown}
                onMouseLeave={() => {
                  if (isDraggingItem) {
                    setIsDraggingItem(false);
                    setDragItemId(null);
                    dragStartRef.current = null;
                    void persistDraggedItemPosition();
                  }
                }}
                onMouseMove={handleCanvasMouseMove}
                onMouseUp={handleCanvasMouseUp}
                ref={floorplanCanvasRef}
                style={{
                  aspectRatio: ratio,
                  cursor: isDrawingZone
                    ? "crosshair"
                    : isDraggingItem
                      ? "grabbing"
                      : "default",
                  userSelect: "none",
                }}
              >
                {" "}
                <img
                  alt={activeFloorplan.name}
                  draggable={false}
                  src={activeFloorplan.imageUrl}
                />{" "}
                {/* Custom zone overlays */}
                {zonesVisible &&
                  customZones.map((zone, zi) => {
                    const count = zonesActive
                      ? getZoneReservationCount(zone)
                      : null;

                    const borderColor =
                      ZONE_BORDER_COLORS[zi % ZONE_BORDER_COLORS.length];

                    return (
                      <div
                        className={styles.zoneOverlay}
                        key={zone.id}
                        style={{
                          left: `${zone.x}%`,
                          top: `${zone.y}%`,
                          width: `${zone.width}%`,
                          height: `${zone.height}%`,
                          background: zone.color,
                          borderColor,
                        }}
                      >
                        {" "}
                        <div
                          className={styles.zoneLabel}
                          style={{
                            color: borderColor,
                          }}
                        >
                          {" "}
                          {zone.name}
                          {count !== null && (
                            <span className={styles.zoneBadge}>
                              {count}
                              Res.
                            </span>
                          )}
                          <button
                            className={styles.zoneDeleteBtn}
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteZone(zone.id);
                            }}
                            title="Bereich löschen"
                            type="button"
                          >
                            ×
                          </button>{" "}
                        </div>{" "}
                      </div>
                    );
                  })}
                {/* Rubber-band preview */}
                {rubberBand && (
                  <div
                    className={styles.rubberBand}
                    style={{
                      left: `${rubberBand.x}%`,
                      top: `${rubberBand.y}%`,
                      width: `${rubberBand.w}%`,
                      height: `${rubberBand.h}%`,
                    }}
                  />
                )}
                {/* Table markers */}
                {items.map((item) => {
                  const pos = itemPositions[item.id] ?? {
                    x: item.x,
                    y: item.y,
                  };
                  const isRound =
                    item.id === "table-4" ||
                    item.id === "table-8" ||
                    item.id === "table-10";

                  const isSelected = selectedItemId === item.id;

                  const isInactive = item.status !== "active";

                  const extras = getItemExtras(item.id);

                  const hasPromo = extras.promo.type !== "none";

                  return (
                    <button
                      className={`${styles.customerMarker} ${
                        isSelected ? styles.customerMarkerSelected : ""
                      } ${isInactive ? styles.customerMarkerInactive : ""} ${
                        isRound ? styles.customerMarkerRound : ""
                      }`}
                      key={item.id}
                      onClick={() => {
                        if (!isDraggingItem) {
                          setSelectedItemId(item.id);
                          setEditPanelTab("details");
                        }
                      }}
                      onMouseDown={(e) =>
                        handleMarkerMouseDown(e, item.id, pos.x, pos.y)
                      }
                      style={{
                        left: `${pos.x}%`,
                        top: `${pos.y}%`,
                        cursor: "grab",
                      }}
                      type="button"
                    >
                      {" "}
                      {isInactive ? (
                        <svg
                          width="12"
                          height="12"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          {" "}
                          <rect
                            width="18"
                            height="11"
                            x="3"
                            y="11"
                            rx="2"
                            ry="2"
                          />
                          <path d="M7 11V7a5 5 0 0 1 10 0v4" />{" "}
                        </svg>
                      ) : (
                        getMarkerText(item)
                      )}
                      {hasPromo && (
                        <span className={styles.promoBadge}>??</span>
                      )}
                    </button>
                  );
                })}
                {/* Selection highlight */}
                {selectedItem &&
                  (() => {
                    const pos = itemPositions[selectedItem.id] ?? {
                      x: selectedItem.x,
                      y: selectedItem.y,
                    };
                    const isRound =
                      selectedItem.id === "table-4" ||
                      selectedItem.id === "table-8" ||
                      selectedItem.id === "table-10";

                    return (
                      <div
                        className={styles.selectionHighlightBox}
                        style={{
                          left: `${pos.x}%`,
                          top: `${pos.y}%`,
                          width: isRound ? "86px" : "76px",
                          height: isRound ? "86px" : "66px",
                          borderRadius: isRound ? "50%" : "6px",
                          transform: "translate(-50%, -50%)",
                        }}
                      >
                        {" "}
                        <span
                          className={styles.handleDot}
                          style={{
                            top: "-3px",
                            left: "-3px",
                          }}
                        />{" "}
                        <span
                          className={styles.handleDot}
                          style={{
                            top: "-3px",
                            right: "-3px",
                          }}
                        />{" "}
                        <span
                          className={styles.handleDot}
                          style={{
                            bottom: "-3px",
                            left: "-3px",
                          }}
                        />{" "}
                        <span
                          className={styles.handleDot}
                          style={{
                            bottom: "-3px",
                            right: "-3px",
                          }}
                        />{" "}
                      </div>
                    );
                  })()}
              </div>
            ) : (
              <p className={styles.emptyState}>Kein Grundriss eingerichtet.</p>
            )}
            {/* Bottom toolbar */}
            <div className={styles.canvasBottomToolbar}>
              {" "}
              <div className={styles.zoomControls}>
                {" "}
                <button
                  className={styles.zoomBtn}
                  title="Verkleinern"
                  type="button"
                >
                  {" "}
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    {" "}
                    <line x1="5" y1="12" x2="19" y2="12" />{" "}
                  </svg>{" "}
                </button>{" "}
                <span className={styles.zoomLabel}>100%</span>{" "}
                <button
                  className={styles.zoomBtn}
                  title="Vergrößern"
                  type="button"
                >
                  {" "}
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    {" "}
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />{" "}
                  </svg>{" "}
                </button>{" "}
              </div>{" "}
              <div className={styles.canvasInstruction}>
                {" "}
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{
                    marginRight: "6px",
                    opacity: 0.7,
                  }}
                >
                  {" "}
                  <path d="M5 9l4-4 4 4M5 15l4 4 4-4" />{" "}
                </svg>{" "}
                <span>
                  {isDrawingZone
                    ? "Bereich auf dem Grundriss aufziehen..."
                    : "Ziehe Tische zum Verschieben · Klick zum Bearbeiten"}
                </span>{" "}
              </div>{" "}
              <div className={styles.historyControls}>
                {" "}
                <button className={styles.historyBtn} type="button">
                  ? Rückgängig
                </button>{" "}
                <button className={styles.historyBtn} type="button">
                  ? Wiederholen
                </button>{" "}
              </div>{" "}
            </div>{" "}
          </div>{" "}
          {/* Zone list (if zones exist) */}
          {customZones.length > 0 && zonesActive && (
            <div className={styles.zoneStatsGrid}>
              {" "}
              {customZones.map((zone, zi) => {
                const count = getZoneReservationCount(zone);

                const borderColor =
                  ZONE_BORDER_COLORS[zi % ZONE_BORDER_COLORS.length];

                return (
                  <div
                    className={styles.zoneStatCard}
                    key={zone.id}
                    style={{
                      borderLeftColor: borderColor,
                    }}
                  >
                    {" "}
                    <strong>{zone.name}</strong>{" "}
                    <span>
                      {count}
                      Reservierungen
                    </span>{" "}
                  </div>
                );
              })}
            </div>
          )}
        </section>{" "}
        {/* Right panel */}
        <aside className={styles.sideStack}>
          {" "}
          <form className={styles.editTableCard} onSubmit={saveItem}>
            {" "}
            {/* Header with lock button */}
            <div className={styles.editTableCardHeader}>
              {" "}
              <div>
                {" "}
                <span className={styles.uppercaseLabel}>AUSGEWÄHLT</span>{" "}
                <h2 className={styles.selectedTableHeading}>
                  {" "}
                  {selectedItem ? selectedItem.label : "Platz"}
                </h2>{" "}
              </div>{" "}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                }}
              >
                {" "}
                {selectedItem && (
                  <button
                    className={isLocked ? styles.lockBtnActive : styles.lockBtn}
                    onClick={() =>
                      setItemDraft((d) => ({
                        ...d,
                        status: isLocked ? "active" : "inactive",
                      }))
                    }
                    title={isLocked ? "Entsperren" : "Sperren"}
                    type="button"
                  >
                    {" "}
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      {" "}
                      {isLocked ? (
                        <>
                          <rect
                            width="18"
                            height="11"
                            x="3"
                            y="11"
                            rx="2"
                            ry="2"
                          />
                          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                        </>
                      ) : (
                        <>
                          <rect
                            width="18"
                            height="11"
                            x="3"
                            y="11"
                            rx="2"
                            ry="2"
                          />
                          <path d="M7 11V7a5 5 0 0 1 9.9-1" />
                        </>
                      )}
                    </svg>{" "}
                    {isLocked ? "Gesperrt" : "Sperren"}
                  </button>
                )}
                <svg
                  className={styles.tableLayoutIcon}
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  {" "}
                  <rect width="18" height="18" x="3" y="3" rx="2" />
                  <circle cx="9" cy="9" r="2" />
                  <circle cx="15" cy="9" r="2" />
                  <circle cx="9" cy="15" r="2" />
                  <circle cx="15" cy="15" r="2" />{" "}
                </svg>{" "}
              </div>{" "}
            </div>{" "}
            {/* 3-tab system */}
            <div className={styles.editPanelTabs}>
              {" "}
              {(["details", "guestNote", "promo"] as EditPanelTab[]).map(
                (tab) => (
                  <button
                    className={
                      editPanelTab === tab
                        ? styles.editPanelTabActive
                        : styles.editPanelTabBtn
                    }
                    key={tab}
                    onClick={() => setEditPanelTab(tab)}
                    type="button"
                  >
                    {" "}
                    {tab === "details"
                      ? "Details"
                      : tab === "guestNote"
                        ? "Gasthinweis"
                        : "Werbung"}
                  </button>
                ),
              )}
            </div>{" "}
            {/* Tab: Details */}
            {editPanelTab === "details" && (
              <>
                {" "}
                <label className={styles.editField}>
                  {" "}
                  <span>Label</span>{" "}
                  <input
                    className={styles.editInput}
                    onChange={(e) =>
                      setItemDraft((d) => ({
                        ...d,
                        label: e.target.value,
                      }))
                    }
                    value={itemDraft.label}
                  />{" "}
                </label>{" "}
                <div className={styles.formGridTwo}>
                  {" "}
                  <label className={styles.editField}>
                    {" "}
                    <span>Nummer</span>{" "}
                    <input
                      className={styles.editInput}
                      onChange={(e) =>
                        setItemDraft((d) => ({
                          ...d,
                          itemNumber: e.target.value,
                        }))
                      }
                      type="number"
                      value={itemDraft.itemNumber}
                    />{" "}
                  </label>{" "}
                  <label className={styles.editField}>
                    {" "}
                    <span>Kapazität</span>{" "}
                    <div className={styles.counterWrapper}>
                      {" "}
                      <button
                        className={styles.counterBtn}
                        onClick={() =>
                          setItemDraft((d) => ({
                            ...d,
                            capacity: String(
                              Math.max(1, (Number(d.capacity) || 1) - 1),
                            ),
                          }))
                        }
                        type="button"
                      >
                        {" "}
                        <svg
                          width="10"
                          height="10"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <line x1="5" y1="12" x2="19" y2="12" />
                        </svg>{" "}
                      </button>{" "}
                      <input
                        className={styles.counterInput}
                        min="1"
                        onChange={(e) =>
                          setItemDraft((d) => ({
                            ...d,
                            capacity: e.target.value,
                          }))
                        }
                        type="number"
                        value={itemDraft.capacity}
                      />{" "}
                      <button
                        className={styles.counterBtn}
                        onClick={() =>
                          setItemDraft((d) => ({
                            ...d,
                            capacity: String((Number(d.capacity) || 1) + 1),
                          }))
                        }
                        type="button"
                      >
                        {" "}
                        <svg
                          width="10"
                          height="10"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <line x1="12" y1="5" x2="12" y2="19" />
                          <line x1="5" y1="12" x2="19" y2="12" />
                        </svg>{" "}
                      </button>{" "}
                    </div>{" "}
                  </label>{" "}
                </div>{" "}
                <label className={styles.editField}>
                  {" "}
                  <span>Bereich</span>{" "}
                  <div className={styles.dropdownWrapper}>
                    {" "}
                    <span className={styles.statusGreenDot} />{" "}
                    <select
                      className={styles.editSelect}
                      onChange={(e) =>
                        setItemDraft((d) => ({
                          ...d,
                          zoneId: e.target.value,
                        }))
                      }
                      value={itemDraft.zoneId}
                    >
                      {" "}
                      <option value="main-room">
                        Gaststube (main-room)
                      </option>{" "}
                      <option value="window">Fensterbereich (window)</option>{" "}
                      <option value="terrace">Terrasse (terrace)</option>{" "}
                      <option value="quiet">Ruhiger Bereich (quiet)</option>{" "}
                      {customZones.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.name}
                        </option>
                      ))}
                    </select>{" "}
                    <svg
                      className={styles.selectChevron}
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="m6 9 6 6 6-6" />
                    </svg>{" "}
                  </div>{" "}
                </label>{" "}
                <label
                  className={styles.editField}
                  style={{
                    position: "relative",
                  }}
                >
                  {" "}
                  <span>Beschreibung</span>{" "}
                  <textarea
                    className={styles.editTextarea}
                    maxLength={200}
                    onChange={(e) =>
                      setItemDraft((d) => ({
                        ...d,
                        description: e.target.value,
                      }))
                    }
                    rows={3}
                    value={itemDraft.description}
                  />{" "}
                  <span className={styles.charCounter}>
                    {itemDraft.description.length}
                    /200
                  </span>{" "}
                </label>{" "}
                <div className={styles.infoBanner}>
                  {" "}
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#1d523b"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{
                      flexShrink: 0,
                      marginRight: "8px",
                    }}
                  >
                    {" "}
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="16" x2="12" y2="12" />
                    <line x1="12" y1="8" x2="12.01" y2="8" />{" "}
                  </svg>{" "}
                  <span>
                    {isLocked
                      ? "Dieser Tisch ist gesperrt und nicht buchbar."
                      : "Dieser Tisch ist auf der Website sichtbar."}
                  </span>{" "}
                </div>{" "}
                <button
                  className={styles.primarySaveButton}
                  disabled={isSaving}
                  type="submit"
                >
                  {" "}
                  {isSaving ? "Wird gespeichert..." : "Platz speichern"}
                </button>{" "}
              </>
            )}
            {/* Tab: Gasthinweis */}
            {editPanelTab === "guestNote" && selectedItem && (
              <>
                {" "}
                <p
                  className={styles.muted}
                  style={{
                    margin: 0,
                  }}
                >
                  {" "}
                  Dieser Hinweis wird dem Gast beim Buchen dieses Tisches
                  angezeigt.{" "}
                </p>{" "}
                <label className={styles.editField}>
                  {" "}
                  <span>Gasthinweis</span>{" "}
                  <textarea
                    className={styles.editTextarea}
                    maxLength={300}
                    onChange={(e) =>
                      updateItemExtras(selectedItem.id, {
                        guestNote: e.target.value,
                      })
                    }
                    placeholder='z.B. "Ruhiger Fensterplatz mit Blick in den Garten"'
                    rows={4}
                    value={selectedExtras?.guestNote ?? ""}
                  />{" "}
                </label>{" "}
                <button
                  className={styles.primarySaveButton}
                  disabled={isSaving}
                  onClick={saveSelectedItemExtras}
                  type="button"
                >
                  {" "}
                  {isSaving ? "Wird gespeichert..." : "Hinweis speichern"}
                </button>{" "}
              </>
            )}
            {/* Tab: Werbung */}
            {editPanelTab === "promo" && selectedItem && (
              <>
                {" "}
                <p
                  className={styles.muted}
                  style={{
                    margin: 0,
                  }}
                >
                  {" "}
                  Werbemaßnahmen helfen, weniger gefragte Tische stärker zu
                  vermarkten.{" "}
                </p>{" "}
                <label className={styles.editField}>
                  {" "}
                  <span>Angebot-Typ</span>{" "}
                  <div className={styles.dropdownWrapper}>
                    {" "}
                    <select
                      className={styles.editSelect}
                      onChange={(e) =>
                        updateItemExtras(selectedItem.id, {
                          promo: {
                            ...getItemExtras(selectedItem.id).promo,
                            type: e.target.value as PromoType,
                          },
                        })
                      }
                      value={selectedExtras?.promo.type ?? "none"}
                    >
                      {" "}
                      <option value="none">Kein Angebot</option>{" "}
                      <option value="freetext">Freitext-Angebot</option>{" "}
                      <option value="discount">Rabatt</option>{" "}
                      <option value="priority">Priorität erhöhen</option>{" "}
                      <option value="highlight">Besonderer Hinweis</option>{" "}
                    </select>{" "}
                    <svg
                      className={styles.selectChevron}
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="m6 9 6 6 6-6" />
                    </svg>{" "}
                  </div>{" "}
                </label>{" "}
                {selectedExtras?.promo.type !== "none" && (
                  <label className={styles.editField}>
                    {" "}
                    <span>Beschreibung</span>{" "}
                    <textarea
                      className={styles.editTextarea}
                      maxLength={200}
                      onChange={(e) =>
                        updateItemExtras(selectedItem.id, {
                          promo: {
                            ...getItemExtras(selectedItem.id).promo,
                            text: e.target.value,
                          },
                        })
                      }
                      placeholder={
                        selectedExtras?.promo.type === "freetext"
                          ? "z.B. Gratis Nachtisch bei Buchung dieses Tisches"
                          : selectedExtras?.promo.type === "discount"
                            ? "z.B. 10% auf alle Getränke"
                            : selectedExtras?.promo.type === "priority"
                              ? "Dieser Tisch wird im Widget priorisiert angezeigt"
                              : "z.B. Ideal für romantische Abende"
                      }
                      rows={3}
                      value={selectedExtras?.promo.text ?? ""}
                    />{" "}
                  </label>
                )}
                {selectedExtras?.promo.type !== "none" && (
                  <div className={styles.promoBannerPreview}>
                    {" "}
                    <span>??</span>{" "}
                    <span>
                      {selectedExtras?.promo.text ||
                        "Angebot wird hier angezeigt"}
                    </span>{" "}
                  </div>
                )}
                <button
                  className={styles.primarySaveButton}
                  disabled={isSaving}
                  onClick={saveSelectedItemExtras}
                  type="button"
                >
                  {" "}
                  {isSaving ? "Wird gespeichert..." : "Werbung speichern"}
                </button>{" "}
              </>
            )}
          </form>{" "}
        </aside>{" "}
      </div>
    );
  }

  function renderWidget() {
    const widgetPreviewSrc = primaryWidget
      ? `/widget/${primaryWidget.widgetSlug}?preview=${refreshKey}`
      : "";

    return (
      <div className={styles.pageGrid}>
        {" "}
        <section className={styles.mainStack}>
          {" "}
          <div className={styles.sectionTitle}>
            {" "}
            <span className={styles.kicker}>Widget Status</span>{" "}
            <h1>Public Widget steuern</h1>{" "}
            <p>
              {" "}
              Status und Theme werden in Supabase gespeichert und wirken direkt
              auf die oeffentliche Buchungsansicht.{" "}
            </p>{" "}
          </div>{" "}
          <section className={styles.card}>
            {" "}
            <div className={styles.widgetStatusRow}>
              {" "}
              <div>
                {" "}
                <span className={styles.kicker}>Live Status</span>{" "}
                <h2>
                  {primaryWidget?.isActive
                    ? "Widget ist online"
                    : "Widget ist pausiert"}
                </h2>{" "}
                <p>
                  {" "}
                  Wenn das Widget pausiert ist, laedt die oeffentliche
                  Buchungsseite keine verfuegbaren Tische.{" "}
                </p>{" "}
              </div>{" "}
              <button
                className={
                  primaryWidget?.isActive
                    ? styles.secondaryButton
                    : styles.primaryButton
                }
                disabled={!primaryWidget || isSaving}
                onClick={() => updateWidgetStatus(!primaryWidget?.isActive)}
                type="button"
              >
                {primaryWidget?.isActive ? "Widget pausieren" : "Widget aktivieren"}
              </button>{" "}
            </div>{" "}
          </section>{" "}
          <form className={styles.card} onSubmit={saveWidgetSettings}>
            <span className={styles.kicker}>Theme</span>
            <h2>Widget-Vorschau anpassen</h2>
            <p className={styles.muted}>
              Nach dem Speichern laedt die Vorschau mit denselben Einstellungen,
              die auch das Public Widget nutzt.
            </p>
            <label>
              <span>Brand Name</span>
              <input
                onChange={(event) =>
                  setWidgetDraft((current) => ({
                    ...current,
                    brandName: event.target.value,
                  }))
                }
                value={widgetDraft.brandName}
              />
            </label>
            <div className={styles.widgetThemeGrid}>
              {[
                ["Primaer", "primaryColor"],
                ["Sekundaer", "secondaryColor"],
                ["Akzent", "accentColor"],
                ["Text", "textColor"],
                ["Hintergrund", "backgroundColor"],
              ].map(([label, key]) => (
                <label key={key}>
                  <span>{label}</span>
                  <input
                    onChange={(event) =>
                      setWidgetDraft((current) => ({
                        ...current,
                        [key]: event.target.value,
                      }))
                    }
                    type="color"
                    value={widgetDraft[key as keyof WidgetDraft]}
                  />
                  <strong>{widgetDraft[key as keyof WidgetDraft]}</strong>
                </label>
              ))}
            </div>
            <button
              className={styles.primaryButton}
              disabled={!primaryWidget || isSaving}
              type="submit"
            >
              {isSaving ? "Wird gespeichert..." : "Theme speichern"}
            </button>
          </form>{" "}
        </section>{" "}
        <aside className={styles.sideStack}>
          {" "}
          <section className={styles.card}>
            {" "}
            <span className={styles.kicker}>Live Vorschau</span>{" "}
            <h2>Oeffentliches Widget</h2>{" "}
            {adminPreviewBundle ? (
              <div className={styles.adminWidgetPreview} key={widgetPreviewSrc}>
                <BookingWidget bundle={adminPreviewBundle} previewOnly />
              </div>
            ) : (
              <p className={styles.emptyState}>Kein Widget eingerichtet.</p>
            )}
          </section>{" "}
        </aside>{" "}
      </div>
    );
  }

  function renderEmbed() {
    return (
      <div className={styles.pageGrid}>
        {" "}
        <section className={styles.mainStack}>
          {" "}
          <div className={styles.sectionTitle}>
            {" "}
            <span className={styles.kicker}>Website Einbindung</span>{" "}
            <h1>Widget auf der Website einbauen</h1>{" "}
            <p>
              Kopiere diesen kompletten Block in die Website. Er enthaelt den
              notwendigen Container und das responsive Placewise-Widget.
            </p>{" "}
          </div>{" "}
          <section className={styles.card}>
            {" "}
            <div className={styles.embedBox}>
              {" "}
              <pre>
                <code>{embedCode || "Kein aktives Widget vorhanden."}</code>
              </pre>{" "}
              <button
                className={styles.secondaryButton}
                disabled={!embedCode}
                onClick={copyEmbedCode}
                type="button"
              >
                {" "}
                {copiedEmbed ? "Kopiert" : "Code kopieren"}
              </button>{" "}
            </div>{" "}
          </section>{" "}
          <section className={styles.card}>
            {" "}
            <span className={styles.kicker}>Einbau-Checkliste</span>{" "}
            <ul className={styles.checkList}>
              {" "}
              <li>Code in die gewuenschte Website-Sektion einfuegen.</li>{" "}
              <li>Iframe-Hoehe auf mindestens 800px lassen.</li>{" "}
              <li>Mobile Ansicht auf iPhone und Android pruefen.</li>{" "}
              <li>
                Eine Testreservierung erstellen und danach stornieren.
              </li>{" "}
            </ul>{" "}
          </section>{" "}
        </section>{" "}
        <aside className={styles.sideStack}>
          {" "}
          <section className={styles.card}>
            {" "}
            <span className={styles.kicker}>Direkter Link</span>{" "}
            <h2>Widget testen</h2>{" "}
            <p className={styles.muted}>
              {" "}
              {widgetPublicUrl || "Kein Widget"}
            </p>{" "}
            <button
              className={styles.primaryButton}
              disabled={!primaryWidget}
              onClick={() => {
                if (primaryWidget) {
                  window.open(`/widget/${primaryWidget.widgetSlug}`, "_blank");
                }
              }}
              type="button"
            >
              {" "}
              Link oeffnen{" "}
            </button>{" "}
          </section>{" "}
          <section className={styles.card}>
            {" "}
            <span className={styles.kicker}>Embed Preview</span>{" "}
            <h2>So sieht der Einbau aus</h2>{" "}
            {adminPreviewBundle ? (
              <div
                className={styles.adminWidgetPreview}
                key={`${primaryWidget?.widgetSlug}-${refreshKey}`}
              >
                <BookingWidget bundle={adminPreviewBundle} previewOnly />
              </div>
            ) : (
              <p className={styles.emptyState}>Kein Widget eingerichtet.</p>
            )}
          </section>{" "}
        </aside>{" "}
      </div>
    );
  }

  function renderGuests() {
    return (
      <section className={styles.mainStack}>
        {" "}
        <div className={styles.sectionHeader}>
          {" "}
          <div>
            {" "}
            <span className={styles.kicker}>Gaesteliste</span>{" "}
            <h1>Wiederkehrende Gaeste</h1>{" "}
            <p>
              Automatisch aus Reservierungen der letzten 90 Tage erstellt.
            </p>{" "}
          </div>{" "}
          <input
            className={styles.searchInput}
            onChange={(event) => setGuestSearch(event.target.value)}
            placeholder="Name, Telefon oder E-Mail suchen"
            value={guestSearch}
          />{" "}
        </div>{" "}
        <section className={styles.card}>
          {" "}
          <div className={styles.guestTable}>
            {" "}
            {guestRows.map((guest) => (
              <article
                key={`${guest.phone}-${guest.email}-${guest.name}`}
              >
                {" "}
                <div>
                  {" "}
                  <strong>{guest.name}</strong>{" "}
                  <span>
                    {guest.phone || guest.email || "Keine Kontaktdaten"}
                  </span>{" "}
                </div>{" "}
                <span>{guest.reservations} Reservierungen</span>{" "}
                <span>{guest.totalGuests} Gaeste gesamt</span>{" "}
                <span>Zuletzt {formatShortDate(guest.lastVisit)}</span>{" "}
              </article>
            ))}
            {guestRows.length === 0 ? (
              <p className={styles.emptyState}>Keine Gaeste gefunden.</p>
            ) : null}
          </div>{" "}
        </section>{" "}
      </section>
    );
  }

  function renderReports() {
    return null;
  }

  /*
  function renderDeletedReports() {
    return (
      <div className={styles.pageGrid}>
        {" "}
        <section className={styles.mainStack}>
          {" "}
          <div className={styles.sectionTitle}>
            {" "}
            <span className={styles.kicker}>Einstellungen</span>{" "}
              <h1>Reservierungsleistung</h1>{" "}
              <p>
                Auswertung der letzten 90 Tage plus kommende Reservierungen.
              </p>{" "}
            </div>{" "}
            <button
              className={styles.secondaryButton}
              onClick={() =>
                downloadCsv(
                  `reservierungen-${activeCustomer?.id ?? "kunde"}.csv`,
                  rangeReservations,
                )
              }
              type="button"
            >
              {" "}
              CSV exportieren{" "}
            </button>{" "}
          </div>{" "}
          <div className={styles.metricGrid}>
            {" "}
            <article>
              {" "}
              <span>Bestaetigt</span>{" "}
              <strong>{reportData.confirmed}</strong>{" "}
            </article>{" "}
            <article>
              {" "}
              <span>Gaeste</span> <strong>{reportData.totalGuests}</strong>{" "}
            </article>{" "}
            <article>
              {" "}
              <span>Ø Gruppe</span>{" "}
              <strong>{reportData.averageGuests}</strong>{" "}
            </article>{" "}
            <article>
              {" "}
              <span>Storniert</span>{" "}
              <strong>{reportData.cancelled}</strong>{" "}
            </article>{" "}
          </div>{" "}
          <section className={styles.card}>
            {" "}
            <span className={styles.kicker}>Uhrzeiten</span>{" "}
            <h2>Beliebteste Zeiten</h2>{" "}
            <div className={styles.barList}>
              {" "}
              {reportData.byTime
                .filter((entry) => entry.value > 0)
                .map((entry) => (
                  <article key={entry.label}>
                    {" "}
                    <span>{entry.label}</span>{" "}
                    <div>
                      {" "}
                      <i
                        style={{
                          width: `${(entry.value / reportData.maxTime) * 100}%`,
                        }}
                      />{" "}
                    </div>{" "}
                    <strong>{entry.value}</strong>{" "}
                  </article>
                ))}
              {reportData.byTime.every((entry) => entry.value === 0) ? (
                <p className={styles.emptyState}>Noch keine Daten.</p>
              ) : null}
            </div>{" "}
          </section>{" "}
        </section>{" "}
        <aside className={styles.sideStack}>
          {" "}
          <section className={styles.card}>
            {" "}
            <span className={styles.kicker}>{copy.itemPlural}</span>{" "}
            <h2>Top Plaetze</h2>{" "}
            <div className={styles.barList}>
              {" "}
              {reportData.byItem
                .filter((entry) => entry.value > 0)
                .slice(0, 8)
                .map((entry) => (
                  <article key={entry.label}>
                    {" "}
                    <span>{entry.label}</span>{" "}
                    <div>
                      {" "}
                      <i
                        style={{
                          width: `${(entry.value / reportData.maxItem) * 100}%`,
                        }}
                      />{" "}
                    </div>{" "}
                    <strong>{entry.value}</strong>{" "}
                  </article>
                ))}
            </div>{" "}
          </section>{" "}
        </aside>{" "}
      </div>
    );
  }

  */
  function renderSettings() {
    return (
      <div className={styles.pageGrid}>
        {" "}
        <section className={styles.mainStack}>
          {" "}
          <div className={styles.sectionTitle}>
            {" "}
            <span className={styles.kicker}>Einstellungen</span>{" "}
            <h1>Betriebsprofil</h1>{" "}
            <p>
              Diese Informationen helfen bei Support, Einbindung und Betrieb.
            </p>{" "}
          </div>{" "}
          <form className={styles.card} onSubmit={saveCustomer}>
            {" "}
            <label>
              {" "}
              <span>Name</span>{" "}
              <input
                onChange={(event) =>
                  setCustomerDraft((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                value={customerDraft.name}
              />{" "}
            </label>{" "}
            <label>
              {" "}
              <span>Website URL</span>{" "}
              <input
                onChange={(event) =>
                  setCustomerDraft((current) => ({
                    ...current,
                    websiteUrl: event.target.value,
                  }))
                }
                value={customerDraft.websiteUrl}
              />{" "}
            </label>{" "}
            <div className={styles.formGridTwo}>
              {" "}
              <label>
                {" "}
                <span>Kontaktperson</span>{" "}
                <input
                  onChange={(event) =>
                    setCustomerDraft((current) => ({
                      ...current,
                      contactName: event.target.value,
                    }))
                  }
                  value={customerDraft.contactName}
                />{" "}
              </label>{" "}
              <label>
                {" "}
                <span>Telefon</span>{" "}
                <input
                  onChange={(event) =>
                    setCustomerDraft((current) => ({
                      ...current,
                      contactPhone: event.target.value,
                    }))
                  }
                  value={customerDraft.contactPhone}
                />{" "}
              </label>{" "}
            </div>{" "}
            <label>
              {" "}
              <span>E-Mail</span>{" "}
              <input
                onChange={(event) =>
                  setCustomerDraft((current) => ({
                    ...current,
                    contactEmail: event.target.value,
                  }))
                }
                type="email"
                value={customerDraft.contactEmail}
              />{" "}
            </label>{" "}
            <button
              className={styles.primaryButton}
              disabled={isSaving}
              type="submit"
            >
              {" "}
              Profil speichern{" "}
            </button>{" "}
          </form>{" "}
        </section>{" "}
        <aside className={styles.sideStack}>
          {" "}
          <section className={styles.card}>
            {" "}
            <span className={styles.kicker}>Support</span>{" "}
            <h2>Was Kunden nicht bearbeiten</h2>{" "}
            <ul className={styles.checkList}>
              {" "}
              <li>Widget-Farben und Schriften</li>{" "}
              <li>Individuelles Layout oder Sonderlogik</li>{" "}
              <li>Neue Branchen-Templates</li>{" "}
              <li>Integrationen mit externen Systemen</li>{" "}
            </ul>{" "}
          </section>{" "}
        </aside>{" "}
      </div>
    );
  }

  function renderContent() {
    if (!activeCustomer) {
      return (
        <section className={styles.card}>
          {" "}
          <h1>Kein Kunde gefunden</h1>{" "}
          <p>Bitte zuerst im internen Dashboard einen Kunden erstellen.</p>{" "}
        </section>
      );
    }

    if (activeSection === "reservations") {
      return renderReservations();
    }

    if (activeSection === "floorplan") {
      return renderFloorplan();
    }

    if (activeSection === "widget") {
      return renderWidget();
    }

    if (activeSection === "embed") {
      return renderEmbed();
    }

    if (activeSection === "guests") {
      return renderGuests();
    }

    if (activeSection === "settings") {
      return renderSettings();
    }

    return renderServiceCockpit();
  }

  return renderShell(
    <div className={styles.portalShell}>
      {" "}
      <aside className={styles.sidebar}>
        {" "}
        <div className={styles.logoBlock}>
          <img src="/Placewise.png" alt="Placewise" />
        </div>{" "}
        <nav className={styles.navigation}>
          {" "}
          {navigationItems.map((item) => (
            <button
              className={activeSection === item.id ? styles.navActive : ""}
              key={item.id}
              onClick={() => setActiveSection(item.id)}
              type="button"
            >
              {" "}
              {renderNavIcon(item.id)}
              <span>{item.label}</span>{" "}
            </button>
          ))}
        </nav>{" "}
        <div className={styles.tipCard}>
          {" "}
          <div className={styles.tipTitle}>
            {" "}
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{
                marginRight: "6px",
              }}
            >
              {" "}
              <circle cx="12" cy="12" r="10" />{" "}
              <path d="M12 16v-4M12 8h.01" />{" "}
            </svg>{" "}
            <strong>TIPP</strong>{" "}
          </div>{" "}
          <span>
            Nutze Bereiche, um unterschiedliche Zonen im Restaurant zu
            definieren und Buchungen gezielt zu steuern.
          </span>{" "}
          <button
            className={styles.tipLink}
            onClick={() => setActiveSection("settings")}
            type="button"
          >
            {" "}
            Mehr erfahren ?{" "}
          </button>{" "}
        </div>{" "}
        <button
          className={styles.supportButton}
          onClick={() => window.open("https://placewise.de/support", "_blank")}
          type="button"
        >
          {" "}
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              marginRight: "8px",
            }}
          >
            {" "}
            <circle cx="12" cy="12" r="10" />{" "}
            <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01" />{" "}
          </svg>{" "}
          Hilfe & Support{" "}
        </button>{" "}
      </aside>{" "}
      <main className={styles.portalMain}>
        {" "}
        <header className={styles.topbar}>
          {" "}
          <div className={styles.customerSelectorWrapper}>
            <select
              className={styles.customerSelect}
              onChange={(event) => setSelectedCustomerId(event.target.value)}
              value={selectedCustomerId}
            >
              {" "}
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {" "}
                  {customer.name}
                </option>
              ))}
            </select>{" "}
            <svg
              className={styles.chevronIcon}
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {" "}
              <path d="m6 9 6 6 6-6" />{" "}
            </svg>{" "}
          </div>{" "}
          <div className={styles.topbarActions}>
            {" "}
            <div className={styles.savedStatus}>
              {" "}
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#1d523b"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={styles.checkIcon}
              >
                {" "}
                <polyline points="20 6 9 17 4 12" />{" "}
              </svg>{" "}
              <span>Änderungen gespeichert</span>{" "}
            </div>{" "}
            <button
              className={styles.previewButton}
              disabled={!primaryWidget}
              onClick={() => {
                if (primaryWidget) {
                  window.open(`/widget/${primaryWidget.widgetSlug}`, "_blank");
                }
              }}
              type="button"
            >
              {" "}
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{
                  marginRight: "8px",
                }}
              >
                {" "}
                <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />{" "}
                <circle cx="12" cy="12" r="3" />{" "}
              </svg>{" "}
              Vorschau der Website{" "}
            </button>{" "}
            <div className={styles.userBadge}>
              {" "}
              <span className={styles.avatarCircle}>WL</span>{" "}
              <div className={styles.userTextInfo}>
                {" "}
                <strong>
                  {activeCustomer?.name ?? "Wirtshaus Lindenhof"}
                </strong>{" "}
                <small>wirtshaus@lindenhof.com</small>{" "}
              </div>{" "}
              <button
                className={styles.logoutIconButton}
                onClick={logout}
                title="Abmelden"
                type="button"
              >
                {" "}
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  {" "}
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />{" "}
                </svg>{" "}
              </button>{" "}
            </div>{" "}
          </div>{" "}
        </header>{" "}
        <div className={styles.contentArea}>
          {" "}
          {error ? <p className={styles.errorBanner}>{error}</p> : null}
          {notice ? <p className={styles.noticeBanner}>{notice}</p> : null}
          {isLoading ? (
            <p className={styles.loadingBar}>Daten werden geladen...</p>
          ) : null}
          {renderContent()}
        </div>{" "}
      </main>{" "}
    </div>,
  );
}

export default CustomerDashboard;
