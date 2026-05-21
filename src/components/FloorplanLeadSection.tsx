import { FormEvent, useEffect, useMemo, useState } from "react";
import type {
  FloorplanArea,
  FloorplanHotspot,
  RestaurantConfig,
  Selection,
} from "../config/restaurant";
import { HOTSPOT_STORAGE_KEY } from "../config/restaurant";
import {
  BOOKING_DURATION_MINUTES,
  RESTAURANT_ID,
} from "../config/booking";
import {
  createReservation,
  fetchReservationsForRange,
  isReservationsApiConfigured,
} from "../services/reservationsApi";
import type {
  BookingRequest,
  Reservation,
  TableAvailability,
  TableHotspot,
} from "../types/booking";
import { determineTableAvailability, getReservationEndTime } from "../utils/bookingAvailability";
import FloorplanArtwork from "./FloorplanArtwork";
import FloorplanMap from "./FloorplanMap";
import styles from "./FloorplanLeadSection.module.css";

type FloorplanLeadSectionProps = {
  config: RestaurantConfig;
};

type BookingFormState = {
  date: string;
  time: string;
  guests: string;
};

type GuestFormState = {
  name: string;
  phone: string;
  email: string;
  notes: string;
};

type FieldErrors = Partial<
  Record<keyof BookingFormState | keyof GuestFormState | "table", string>
>;

type StepId = "table" | "datetime" | "contact" | "confirmation";

type ConfirmationDetails = {
  areaLabel: string;
  date: string;
  email: string;
  endTime: string;
  guests: number;
  name: string;
  notes: string;
  phone: string;
  seats: number;
  tableName: string;
  tableNumber?: number;
  time: string;
};

const initialBookingState: BookingFormState = {
  date: "2026-05-24",
  time: "18:00",
  guests: "2",
};

const initialGuestState: GuestFormState = {
  name: "",
  phone: "",
  email: "",
  notes: "",
};

const workflowSteps: Array<{ id: StepId; label: string }> = [
  { id: "table", label: "Tisch ausw\u00e4hlen" },
  { id: "datetime", label: "Datum & Uhrzeit" },
  { id: "contact", label: "Kontaktdaten" },
  { id: "confirmation", label: "Best\u00e4tigung" },
];

const timeOptions = ["17:00", "17:30", "18:00", "18:30", "19:00", "19:30", "20:00", "20:30"];
const weekDays = ["MO", "DI", "MI", "DO", "FR", "SA", "SO"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readString(value: unknown, fallback: string) {
  return typeof value === "string" ? value : fallback;
}

function readNumber(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function isZoneId(config: RestaurantConfig, value: unknown): value is FloorplanArea["id"] {
  return (
    typeof value === "string" &&
    config.floorplan.areas.some((area) => area.id === value)
  );
}

function normalizeStoredHotspot(
  raw: unknown,
  config: RestaurantConfig,
  index: number,
): FloorplanHotspot | null {
  if (!isRecord(raw)) {
    return null;
  }

  const zoneId = isZoneId(config, raw.zoneId)
    ? raw.zoneId
    : config.floorplan.areas[0]?.id ?? "window";
  const x = readNumber(raw.x, 50);
  const y = readNumber(raw.y, 50);

  if (raw.type === "zone") {
    return {
      id: readString(raw.id, `zone-${zoneId}-${index + 1}`),
      label: readString(raw.label, "Bereich"),
      type: "zone",
      seats: readNumber(raw.seats, 0),
      zoneId,
      x,
      y,
      width: readNumber(raw.width, 18),
      height: readNumber(raw.height, 18),
      shape: raw.shape === "circle" ? "circle" : "rect",
      description: readString(raw.description, ""),
    };
  }

  const tableNumber = readNumber(raw.tableNumber, Number.NaN);
  const hasTableNumber = Number.isFinite(tableNumber) && tableNumber > 0;

  return {
    id: readString(
      raw.id,
      hasTableNumber ? `table-${Math.round(tableNumber)}` : `table-new-${index + 1}`,
    ),
    type: "table",
    ...(hasTableNumber ? { tableNumber: Math.round(tableNumber) } : {}),
    label: readString(
      raw.label,
      hasTableNumber ? `Tisch ${Math.round(tableNumber)}` : "",
    ),
    seats: Math.max(1, Math.round(readNumber(raw.seats, 2))),
    zoneId,
    x,
    y,
    description: readString(raw.description, ""),
  };
}

function readWidgetHotspots(config: RestaurantConfig) {
  try {
    const stored = window.localStorage.getItem(HOTSPOT_STORAGE_KEY);

    if (!stored) {
      return config.floorplan.hotspots;
    }

    const parsed = JSON.parse(stored) as unknown;

    if (!Array.isArray(parsed)) {
      return config.floorplan.hotspots;
    }

    const normalized = parsed
      .map((hotspot, index) => normalizeStoredHotspot(hotspot, config, index))
      .filter((hotspot): hotspot is FloorplanHotspot => Boolean(hotspot));

    return normalized.length > 0 ? normalized : config.floorplan.hotspots;
  } catch {
    return config.floorplan.hotspots;
  }
}

function getTableName(table: TableHotspot) {
  return table.tableNumber ? `Tisch ${table.tableNumber}` : table.label;
}

function getAreaLabel(areas: FloorplanArea[], table?: TableHotspot | null) {
  if (!table) {
    return "";
  }

  return areas.find((area) => area.id === table.zoneId)?.label ?? table.zoneId;
}

function getGuestCount(booking: BookingFormState) {
  const guests = Number(booking.guests);
  return Number.isFinite(guests) ? Math.max(1, Math.round(guests)) : 1;
}

function parseLocalDate(value: string) {
  const [year = "2026", month = "1", day = "1"] = value.split("-");
  return new Date(Number(year), Number(month) - 1, Number(day));
}

function toDateInputValue(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function getCalendarCells(selectedDate: string) {
  const current = parseLocalDate(selectedDate);
  const firstOfMonth = new Date(current.getFullYear(), current.getMonth(), 1);
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const startDate = new Date(
    current.getFullYear(),
    current.getMonth(),
    1 - startOffset,
  );

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(startDate);
    date.setDate(startDate.getDate() + index);

    const iso = toDateInputValue(date);

    return {
      day: date.getDate(),
      isCurrentMonth: date.getMonth() === current.getMonth(),
      isSelected: iso === selectedDate,
      iso,
    };
  });
}

function getMonthLabel(date: string) {
  return new Intl.DateTimeFormat("de-DE", {
    month: "long",
    year: "numeric",
  }).format(parseLocalDate(date));
}

function shiftMonth(date: string, offset: number) {
  const current = parseLocalDate(date);
  const target = new Date(current.getFullYear(), current.getMonth() + offset, 1);
  const targetDay = Math.min(
    current.getDate(),
    getDaysInMonth(target.getFullYear(), target.getMonth()),
  );

  return toDateInputValue(
    new Date(target.getFullYear(), target.getMonth(), targetDay),
  );
}

function formatDateLabel(date: string) {
  return new Intl.DateTimeFormat("de-DE", {
    day: "2-digit",
    month: "2-digit",
    weekday: "short",
    year: "numeric",
  }).format(parseLocalDate(date));
}

function formatGuestLabel(count: number) {
  return `${count} ${count === 1 ? "Person" : "Personen"}`;
}

function validateGuestForm(
  booking: BookingFormState,
  values: GuestFormState,
  selectedTable: TableHotspot | null,
) {
  const errors: FieldErrors = {};

  if (!booking.date) {
    errors.date = "Bitte w\u00e4hle ein Datum.";
  }

  if (!booking.time) {
    errors.time = "Bitte w\u00e4hle eine Uhrzeit.";
  }

  if (getGuestCount(booking) < 1) {
    errors.guests = "Bitte gib die Personenzahl an.";
  }

  if (!selectedTable) {
    errors.table = "Bitte w\u00e4hle einen verf\u00fcgbaren Tisch.";
  }

  if (!values.name.trim()) {
    errors.name = "Bitte gib deinen Namen an.";
  }

  if (!values.phone.trim()) {
    errors.phone = "Bitte gib eine Telefonnummer an.";
  }

  return errors;
}

function buildCalendarHref(
  confirmation: ConfirmationDetails | null,
  restaurantName: string,
) {
  if (!confirmation) {
    return "#";
  }

  const date = confirmation.date.replace(/-/g, "");
  const start = `${date}T${confirmation.time.replace(":", "")}00`;
  const end = `${date}T${confirmation.endTime.replace(":", "")}00`;
  const summary = `Reservierung ${restaurantName}`;
  const description = `${confirmation.tableName}, ${formatGuestLabel(
    confirmation.guests,
  )}`;
  const body = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Visual Booking//Reservation//DE",
    "BEGIN:VEVENT",
    `UID:${Date.now()}@visual-booking.local`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  return `data:text/calendar;charset=utf-8,${encodeURIComponent(body)}`;
}

function FloorplanLeadSection({ config }: FloorplanLeadSectionProps) {
  const { areas } = config.floorplan;
  const [hotspots, setHotspots] = useState<FloorplanHotspot[]>(() =>
    readWidgetHotspots(config),
  );
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [booking, setBooking] =
    useState<BookingFormState>(initialBookingState);
  const [guest, setGuest] = useState<GuestFormState>(initialGuestState);
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [activeAreaId, setActiveAreaId] =
    useState<FloorplanArea["id"] | "all">("all");
  const [currentStep, setCurrentStep] = useState<StepId>("table");
  const [confirmedReservation, setConfirmedReservation] =
    useState<ConfirmationDetails | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isLoadingReservations, setIsLoadingReservations] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reservationError, setReservationError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const guestCount = getGuestCount(booking);
  const calendarCells = useMemo(
    () => getCalendarCells(booking.date),
    [booking.date],
  );
  const tableHotspots = useMemo(
    () =>
      hotspots.filter(
        (hotspot): hotspot is TableHotspot => hotspot.type === "table",
      ),
    [hotspots],
  );
  const selectedTable =
    tableHotspots.find((table) => table.id === selectedTableId) ?? null;
  const visibleTableHotspots = useMemo(
    () =>
      activeAreaId === "all"
        ? tableHotspots
        : tableHotspots.filter((table) => table.zoneId === activeAreaId),
    [activeAreaId, tableHotspots],
  );
  const selection: Selection = selectedTableId
    ? { type: "hotspot", id: selectedTableId }
    : { type: "area", id: areas[0]?.id ?? "window" };

  const availabilityByTableId = useMemo(() => {
    return tableHotspots.reduce<Record<string, TableAvailability>>(
      (result, table) => {
        result[table.id] = determineTableAvailability(
          table,
          booking.date,
          booking.time,
          guestCount,
          reservations,
          selectedTableId,
          BOOKING_DURATION_MINUTES,
        );
        return result;
      },
      {},
    );
  }, [booking.date, booking.time, guestCount, reservations, selectedTableId, tableHotspots]);

  const activeTableAvailability = selectedTable
    ? availabilityByTableId[selectedTable.id]
    : undefined;
  const availableCount = tableHotspots.filter(
    (table) => availabilityByTableId[table.id]?.status !== "unavailable",
  ).length;
  const activeStepIndex = workflowSteps.findIndex((step) => step.id === currentStep);

  useEffect(() => {
    function syncStoredHotspots() {
      setHotspots(readWidgetHotspots(config));
    }

    window.addEventListener("focus", syncStoredHotspots);
    window.addEventListener("storage", syncStoredHotspots);

    return () => {
      window.removeEventListener("focus", syncStoredHotspots);
      window.removeEventListener("storage", syncStoredHotspots);
    };
  }, [config]);

  useEffect(() => {
    let active = true;

    async function loadReservations() {
      if (!booking.date) {
        setReservations([]);
        return;
      }

      if (!isReservationsApiConfigured()) {
        setReservations([]);
        return;
      }

      setIsLoadingReservations(true);
      setReservationError("");

      try {
        const nextReservations = await fetchReservationsForRange({
          fromDate: booking.date,
          restaurantId: RESTAURANT_ID,
          toDate: booking.date,
        });

        if (active) {
          setReservations(nextReservations);
        }
      } catch (error) {
        if (active) {
          setReservationError(
            error instanceof Error
              ? error.message
              : "Reservierungen konnten nicht geladen werden.",
          );
          setReservations([]);
        }
      } finally {
        if (active) {
          setIsLoadingReservations(false);
        }
      }
    }

    loadReservations();

    return () => {
      active = false;
    };
  }, [booking.date, booking.time]);

  useEffect(() => {
    if (
      selectedTableId &&
      availabilityByTableId[selectedTableId]?.status === "unavailable"
    ) {
      setSelectedTableId(null);
      setCurrentStep((step) => (step === "confirmation" ? step : "table"));
      setErrors((current) => ({
        ...current,
        table: "Der gew\u00e4hlte Tisch passt nicht mehr zur Auswahl.",
      }));
    }
  }, [availabilityByTableId, selectedTableId]);

  function canOpenStep(step: StepId) {
    if (step === "table") {
      return true;
    }

    if (step === "datetime") {
      return Boolean(selectedTable);
    }

    if (step === "contact") {
      return Boolean(selectedTable && booking.date && booking.time);
    }

    return Boolean(confirmedReservation);
  }

  function goToStep(step: StepId) {
    if (canOpenStep(step)) {
      setCurrentStep(step);
    }
  }

  function updateBooking(field: keyof BookingFormState, value: string) {
    setBooking((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined, table: undefined }));
    setSuccessMessage("");
    setConfirmedReservation(null);
  }

  function updateGuest(field: keyof GuestFormState, value: string) {
    setGuest((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSuccessMessage("");
  }

  function changeGuestCount(delta: number) {
    const maxGuests = selectedTable?.seats ?? 12;
    const nextGuests = Math.min(maxGuests, Math.max(1, guestCount + delta));
    updateBooking("guests", String(nextGuests));
  }

  function handleDateTimeContinue() {
    const nextErrors: FieldErrors = {};

    if (!selectedTable) {
      nextErrors.table = "Bitte w\u00e4hle einen verf\u00fcgbaren Tisch.";
    }

    if (activeTableAvailability?.status === "unavailable") {
      nextErrors.table =
        activeTableAvailability.reason ?? "Dieser Tisch ist nicht verf\u00fcgbar.";
    }

    if (!booking.date) {
      nextErrors.date = "Bitte w\u00e4hle ein Datum.";
    }

    if (!booking.time) {
      nextErrors.time = "Bitte w\u00e4hle eine Uhrzeit.";
    }

    if (guestCount < 1) {
      nextErrors.guests = "Bitte gib die Personenzahl an.";
    }

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length === 0) {
      setCurrentStep("contact");
    }
  }

  function submitBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors = validateGuestForm(booking, guest, selectedTable);

    if (activeTableAvailability?.status === "unavailable") {
      nextErrors.table =
        activeTableAvailability.reason ?? "Dieser Tisch ist nicht verf\u00fcgbar.";
    }

    setErrors(nextErrors);

    if (!selectedTable || Object.keys(nextErrors).length > 0) {
      return;
    }

    if (!isReservationsApiConfigured()) {
      setReservationError(
        "Reservierungssystem nicht konfiguriert. Bitte Supabase-Umgebungsvariablen setzen.",
      );
      return;
    }

    const request: BookingRequest = {
      tableId: selectedTable.id,
      date: booking.date,
      time: booking.time,
      guests: guestCount,
      name: guest.name,
      phone: guest.phone,
      email: guest.email,
      notes: guest.notes,
    };
    const confirmation: ConfirmationDetails = {
      areaLabel: getAreaLabel(areas, selectedTable),
      date: booking.date,
      email: guest.email.trim(),
      endTime: getReservationEndTime(booking.time, BOOKING_DURATION_MINUTES),
      guests: guestCount,
      name: guest.name.trim(),
      notes: guest.notes.trim(),
      phone: guest.phone.trim(),
      seats: selectedTable.seats,
      tableName: getTableName(selectedTable),
      tableNumber: selectedTable.tableNumber,
      time: booking.time,
    };

    setIsSubmitting(true);
    setReservationError("");

    createReservation({
      durationMinutes: BOOKING_DURATION_MINUTES,
      request,
      restaurantId: RESTAURANT_ID,
      table: selectedTable,
    })
      .then(async () => {
        setConfirmedReservation(confirmation);
        setGuest(initialGuestState);
        setSelectedTableId(null);
        setSuccessMessage(
          `${confirmation.tableName} ist am ${confirmation.date} um ${confirmation.time} reserviert.`,
        );
        setCurrentStep("confirmation");

        try {
          const nextReservations = await fetchReservationsForRange({
            fromDate: booking.date,
            restaurantId: RESTAURANT_ID,
            toDate: booking.date,
          });

          setReservations(nextReservations);
        } catch {
          setReservations((current) => current);
        }
      })
      .catch((error) => {
        setReservationError(
          error instanceof Error
            ? error.message
            : "Reservierung konnte nicht gespeichert werden.",
        );
      })
      .finally(() => {
        setIsSubmitting(false);
      });
  }

  function resetFlow() {
    setBooking(initialBookingState);
    setGuest(initialGuestState);
    setSelectedTableId(null);
    setConfirmedReservation(null);
    setErrors({});
    setReservationError("");
    setSuccessMessage("");
    setCurrentStep("table");
  }

  return (
    <section className={styles.section} id="platz-finden">
      <div className={styles.shell}>
        <div className={styles.workflowSteps} aria-label="Reservierungsablauf">
          {workflowSteps.map((step, index) => {
            const isActive = currentStep === step.id;
            const isComplete = index < activeStepIndex || currentStep === "confirmation";
            const isEnabled = canOpenStep(step.id);

            return (
              <button
                aria-current={isActive ? "step" : undefined}
                className={`${styles.stepItem} ${isActive ? styles.stepItemActive : ""} ${
                  isComplete ? styles.stepItemComplete : ""
                }`}
                disabled={!isEnabled}
                key={step.id}
                onClick={() => goToStep(step.id)}
                type="button"
              >
                <span>{index + 1}</span>
                <strong>{step.label}</strong>
              </button>
            );
          })}
        </div>

        <div className={styles.reservationLayout}>
          <aside className={styles.introPanel}>
            <span className={styles.versionLabel}>Willkommen im goldenen Adler</span>
            <h2>Reservieren Sie Ihren Lieblingsplatz</h2>
            <p>
              W&auml;hlen Sie Ihren bevorzugten Tisch direkt auf unserem Plan und
              sichern Sie sich Ihr pers&ouml;nliches Genusserlebnis.
            </p>

            <div className={styles.quickControls}>
              <label>
                <span>Datum</span>
                <input
                  aria-invalid={Boolean(errors.date)}
                  type="date"
                  value={booking.date}
                  onChange={(event) => updateBooking("date", event.target.value)}
                />
              </label>

              <label>
                <span>Uhrzeit</span>
                <select
                  aria-invalid={Boolean(errors.time)}
                  value={booking.time}
                  onChange={(event) => updateBooking("time", event.target.value)}
                >
                  {timeOptions.map((time) => (
                    <option key={time} value={time}>
                      {time}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span>Personen</span>
                <select
                  aria-invalid={Boolean(errors.guests)}
                  value={booking.guests}
                  onChange={(event) => updateBooking("guests", event.target.value)}
                >
                  {Array.from({ length: 12 }, (_, index) => index + 1).map((count) => (
                    <option key={count} value={count}>
                      {formatGuestLabel(count)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {errors.table || errors.date || errors.time || errors.guests ? (
              <p className={styles.formError}>
                {errors.table ?? errors.date ?? errors.time ?? errors.guests}
              </p>
            ) : null}

            <button
              className={styles.reserveButton}
              onClick={handleDateTimeContinue}
              type="button"
            >
              Tisch reservieren
              <span aria-hidden="true">-&gt;</span>
            </button>

            <p className={styles.trustNote}>
              Kostenlose Reservierung <span aria-hidden="true">•</span> Sofortige
              Best&auml;tigung
            </p>
          </aside>

          <main className={styles.stagePanel}>
            <div className={styles.stageToolbar}>
              <div className={styles.areaTabs} aria-label="Bereiche">
                <button
                  className={activeAreaId === "all" ? styles.areaTabActive : ""}
                  onClick={() => setActiveAreaId("all")}
                  type="button"
                >
                  Alle Bereiche
                </button>
                {areas.map((area) => (
                  <button
                    className={activeAreaId === area.id ? styles.areaTabActive : ""}
                    key={area.id}
                    onClick={() => setActiveAreaId(area.id)}
                    type="button"
                  >
                    {area.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            {currentStep === "table" ? (
              <div className={styles.floorplanStage}>
                <FloorplanMap
                  availabilityByTableId={availabilityByTableId}
                  hotspots={visibleTableHotspots}
                  selection={selection}
                  onSelect={(nextSelection) => {
                    if (nextSelection.type === "hotspot") {
                      setSelectedTableId(nextSelection.id);
                      setErrors((current) => ({ ...current, table: undefined }));
                      setReservationError("");
                      setSuccessMessage("");
                      setConfirmedReservation(null);
                    }
                  }}
                />
                <div className={styles.statusLegend} aria-label="Tischstatus">
                  <span>
                    <i className={styles.availableDot} /> Verf&uuml;gbar
                  </span>
                  <span>
                    <i className={styles.selectedDot} /> Ausgew&auml;hlt
                  </span>
                  <span>
                    <i className={styles.unavailableDot} /> Belegt
                  </span>
                  <span>
                    <i className={styles.disabledDot} /> Nicht verf&uuml;gbar
                  </span>
                </div>
                {errors.table ? <p className={styles.formError}>{errors.table}</p> : null}
                {reservationError ? <p className={styles.softNotice}>{reservationError}</p> : null}
              </div>
            ) : null}

            {currentStep === "datetime" ? (
              <div className={styles.bookingCanvas}>
                <div className={styles.selectedWideCard}>
                  <div className={styles.tableThumb} aria-hidden="true">
                    <FloorplanArtwork />
                    <span>{selectedTable?.tableNumber ?? ""}</span>
                  </div>
                  <div>
                    <span>Ausgew&auml;hlter Tisch</span>
                    <strong>{selectedTable ? getTableName(selectedTable) : "Kein Tisch"}</strong>
                    <small>
                      {selectedTable
                        ? `${formatGuestLabel(guestCount)} - ${getAreaLabel(areas, selectedTable)}`
                        : ""}
                    </small>
                  </div>
                </div>

                <div className={styles.guestStepper}>
                  <span>Personen</span>
                  <div>
                    <button
                      aria-label="Eine Person weniger"
                      disabled={guestCount <= 1}
                      onClick={() => changeGuestCount(-1)}
                      type="button"
                    >
                      -
                    </button>
                    <strong>{formatGuestLabel(guestCount)}</strong>
                    <button
                      aria-label="Eine Person mehr"
                      disabled={Boolean(selectedTable && guestCount >= selectedTable.seats)}
                      onClick={() => changeGuestCount(1)}
                      type="button"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className={styles.calendarPanel}>
                  <div className={styles.calendarHeader}>
                    <button
                      aria-label="Vorheriger Monat"
                      onClick={() => updateBooking("date", shiftMonth(booking.date, -1))}
                      type="button"
                    />
                    <strong>{getMonthLabel(booking.date)}</strong>
                    <button
                      aria-label="N&auml;chster Monat"
                      onClick={() => updateBooking("date", shiftMonth(booking.date, 1))}
                      type="button"
                    />
                  </div>
                  <div className={styles.weekGrid}>
                    {weekDays.map((day) => (
                      <span key={day}>{day}</span>
                    ))}
                  </div>
                  <div className={styles.dayGrid}>
                    {calendarCells.map((cell) => (
                      <button
                        className={`${cell.isSelected ? styles.daySelected : ""} ${
                          !cell.isCurrentMonth ? styles.dayMuted : ""
                        }`}
                        key={cell.iso}
                        onClick={() => updateBooking("date", cell.iso)}
                        type="button"
                      >
                        {cell.day}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={styles.timePanel}>
                  <span>Uhrzeit w&auml;hlen</span>
                  <div className={styles.timeGrid}>
                    {timeOptions.map((time) => (
                      <button
                        className={booking.time === time ? styles.timeSelected : ""}
                        key={time}
                        onClick={() => updateBooking("time", time)}
                        type="button"
                      >
                        {time}
                      </button>
                    ))}
                  </div>
                </div>

                {errors.date || errors.time || errors.guests || errors.table ? (
                  <p className={styles.formError}>
                    {errors.date ?? errors.time ?? errors.guests ?? errors.table}
                  </p>
                ) : null}
              </div>
            ) : null}

            {currentStep === "contact" ? (
              <form
                className={styles.contactCanvas}
                id="reservation-contact-form"
                noValidate
                onSubmit={submitBooking}
              >
                <div className={styles.contactHeader}>
                  <span>Kontaktdaten</span>
                  <h3>Ihre Daten</h3>
                  <p>
                    {selectedTable ? getTableName(selectedTable) : "Tisch"} -{" "}
                    {formatGuestLabel(guestCount)} - {formatDateLabel(booking.date)} -{" "}
                    {booking.time}
                  </p>
                </div>

                {errors.table ? <p className={styles.formError}>{errors.table}</p> : null}
                {successMessage ? <p className={styles.successMessage}>{successMessage}</p> : null}
                {reservationError ? <p className={styles.formError}>{reservationError}</p> : null}

                <div className={styles.formGrid}>
                  <label className={styles.field}>
                    <span>Name</span>
                    <input
                      aria-invalid={Boolean(errors.name)}
                      autoComplete="name"
                      value={guest.name}
                      onChange={(event) => updateGuest("name", event.target.value)}
                      placeholder="Max Mustermann"
                    />
                    {errors.name ? <em>{errors.name}</em> : null}
                  </label>

                  <label className={styles.field}>
                    <span>Telefon</span>
                    <input
                      aria-invalid={Boolean(errors.phone)}
                      autoComplete="tel"
                      type="tel"
                      value={guest.phone}
                      onChange={(event) => updateGuest("phone", event.target.value)}
                      placeholder="+49 151 12345678"
                    />
                    {errors.phone ? <em>{errors.phone}</em> : null}
                  </label>

                  <label className={styles.field}>
                    <span>E-Mail optional</span>
                    <input
                      autoComplete="email"
                      type="email"
                      value={guest.email}
                      onChange={(event) => updateGuest("email", event.target.value)}
                      placeholder="max@email.de"
                    />
                  </label>

                  <label className={`${styles.field} ${styles.notesField}`}>
                    <span>Besondere W&uuml;nsche optional</span>
                    <textarea
                      rows={5}
                      value={guest.notes}
                      onChange={(event) => updateGuest("notes", event.target.value)}
                      placeholder="Allergien, Hochstuhl, Anlass ..."
                    />
                  </label>
                </div>

                <p className={styles.privacyNote}>
                  Deine Daten werden vertraulich behandelt und nur f&uuml;r diese
                  Reservierung verwendet.
                </p>

                <button
                  className={styles.primaryAction}
                  disabled={isSubmitting || isLoadingReservations}
                  type="submit"
                >
                  {isSubmitting ? "Reservierung wird gespeichert..." : "Reservierung best\u00e4tigen"}
                  <span aria-hidden="true">-&gt;</span>
                </button>
              </form>
            ) : null}

            {currentStep === "confirmation" ? (
              <div className={styles.confirmationCanvas}>
                <span className={styles.checkmark} aria-hidden="true" />
                <h3>Reservierung best&auml;tigt!</h3>
                <p>
                  Vielen Dank{confirmedReservation?.name ? `, ${confirmedReservation.name}` : ""}.
                  Wir freuen uns auf deinen Besuch.
                </p>

                <div className={styles.confirmationCard}>
                  <div className={styles.confirmationThumb} aria-hidden="true">
                    <FloorplanArtwork />
                  </div>
                  <dl>
                    <div>
                      <dt>Tisch</dt>
                      <dd>{confirmedReservation?.tableName ?? "-"}</dd>
                    </div>
                    <div>
                      <dt>Personen</dt>
                      <dd>
                        {confirmedReservation
                          ? formatGuestLabel(confirmedReservation.guests)
                          : "-"}
                      </dd>
                    </div>
                    <div>
                      <dt>Datum</dt>
                      <dd>
                        {confirmedReservation
                          ? formatDateLabel(confirmedReservation.date)
                          : "-"}
                      </dd>
                    </div>
                    <div>
                      <dt>Uhrzeit</dt>
                      <dd>{confirmedReservation?.time ?? "-"}</dd>
                    </div>
                  </dl>
                </div>
              </div>
            ) : null}
          </main>

          <aside className={styles.detailPanel}>
            <span className={styles.detailKicker}>
              {currentStep === "confirmation" ? "Best\u00e4tigt" : "Ausgew\u00e4hlt"}
            </span>
            <h3>
              {confirmedReservation?.tableName ??
                (selectedTable ? getTableName(selectedTable) : "Noch kein Tisch")}
            </h3>

            <ul className={styles.detailList}>
              <li>{formatGuestLabel(confirmedReservation?.guests ?? guestCount)}</li>
              <li>
                {confirmedReservation?.areaLabel ??
                  (selectedTable ? getAreaLabel(areas, selectedTable) : `${availableCount} Tische verf\u00fcgbar`)}
              </li>
              <li>
                {currentStep === "table"
                  ? "Ruhige Auswahl im Plan"
                  : `${formatDateLabel(confirmedReservation?.date ?? booking.date)} um ${
                      confirmedReservation?.time ?? booking.time
                    }`}
              </li>
            </ul>

            {currentStep === "datetime" ? (
              <button
                className={styles.primaryAction}
                onClick={handleDateTimeContinue}
                type="button"
              >
                Weiter zu Kontaktdaten
                <span aria-hidden="true">-&gt;</span>
              </button>
            ) : null}

            {currentStep === "contact" ? (
              <button
                className={styles.primaryAction}
                disabled={isSubmitting || isLoadingReservations}
                form="reservation-contact-form"
                type="submit"
              >
                Reservierung best&auml;tigen
                <span aria-hidden="true">-&gt;</span>
              </button>
            ) : null}

            {currentStep === "confirmation" ? (
              <div className={styles.confirmationActions}>
                <a
                  className={styles.primaryAction}
                  download="reservierung.ics"
                  href={buildCalendarHref(confirmedReservation, config.restaurant.name)}
                >
                  In Kalender speichern
                  <span className={styles.calendarIcon} aria-hidden="true" />
                </a>
                <button
                  className={styles.secondaryAction}
                  onClick={resetFlow}
                  type="button"
                >
                  Neue Reservierung
                </button>
              </div>
            ) : null}

            <div className={styles.tipCard}>
              <span>Tipp</span>
              <p>Fr&uuml;her Abend? Die beste Stimmung ist meist zwischen 18:00 und 20:00 Uhr.</p>
              <div aria-hidden="true">
                <FloorplanArtwork />
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}

export default FloorplanLeadSection;
