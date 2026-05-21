import { FormEvent, useEffect, useMemo, useState, type CSSProperties } from "react";
import {
  createPublicReservation,
  getPublicReservationsForDate,
  isVisualBookingApiConfigured,
} from "../services/visualBookingApi";
import type {
  BookableItem,
  VisualBookingReservation,
  WidgetBundle,
  WidgetSettings,
} from "../types/visualBooking";
import {
  determineBookableItemAvailability,
  getReservationEndTime,
} from "../utils/bookingAvailability";
import {
  getCopyForWidgetType,
  getLabelForItem,
  getMarkerText,
} from "../utils/visualBookingCopy";
import { BOOKING_DURATION_MINUTES } from "../config/booking";
import { saveDemoReservation } from "../utils/demoReservations";
import styles from "./BookingWidget.module.css";

type BookingWidgetProps = {
  bundle: WidgetBundle;
  className?: string;
  previewOnly?: boolean;
  settingsOverride?: WidgetSettings;
};

type BookingState = {
  date: string;
  email: string;
  guests: string;
  name: string;
  notes: string;
  phone: string;
  time: string;
};

type FieldErrors = Partial<Record<keyof BookingState | "item", string>>;

type WidgetItemExtras = {
  guestNote?: string;
  promo?: {
    text?: string;
    type?: string;
  };
};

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

function getInitialState(): BookingState {
  return {
    date: getToday(),
    email: "",
    guests: "2",
    name: "",
    notes: "",
    phone: "",
    time: "18:00",
  };
}

function getGuestCount(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(1, Math.round(parsed)) : 1;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}

function formatZoneLabel(value: string | null | undefined) {
  if (!value) {
    return "Bereich";
  }

  const knownLabels: Record<string, string> = {
    "main-room": "Innenbereich",
    quiet: "Ruhiger Bereich",
    terrace: "Terrasse",
    window: "Fenster",
  };

  return (
    knownLabels[value] ??
    value
      .split("-")
      .map((part) => part.slice(0, 1).toUpperCase() + part.slice(1))
      .join(" ")
  );
}

function getMaxCapacity(items: BookableItem[]) {
  return Math.max(2, ...items.map((item) => item.capacity ?? 2), 12);
}

function normalizeThemeValue(value: string | null | undefined, fallback: string) {
  return value?.trim() || fallback;
}

function getWidgetItemExtras(item: BookableItem | null): WidgetItemExtras {
  const extras = item?.metadata?.placewiseExtras;

  if (!extras || typeof extras !== "object" || Array.isArray(extras)) {
    return {};
  }

  return extras as WidgetItemExtras;
}

function getDisplayFloorplanImageUrl(imageUrl: string) {
  return imageUrl === "/floorplans/demo-1.png"
    ? "/floorplans/lindenhof-floorplan.png"
    : imageUrl;
}

function BookingWidget({
  bundle,
  className,
  previewOnly = false,
  settingsOverride,
}: BookingWidgetProps) {
  const settings = settingsOverride ?? bundle.widget;
  const copy = getCopyForWidgetType(settings.widgetType);
  const itemsForWidget = useMemo(() => {
    const matchingItems = bundle.items.filter(
      (item) => item.itemType === copy.itemType && item.status === "active",
    );
    return matchingItems.length > 0
      ? matchingItems
      : bundle.items.filter((item) => item.status === "active");
  }, [bundle.items, copy.itemType]);

  const [booking, setBooking] = useState<BookingState>(() => getInitialState());
  const [selectedItemId, setSelectedItemId] = useState<string | null>(
    itemsForWidget[0]?.id ?? null,
  );
  const [reservations, setReservations] = useState<VisualBookingReservation[]>(
    [],
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isLoadingReservations, setIsLoadingReservations] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isMapExpanded, setIsMapExpanded] = useState(false);
  const [isMobileContactOpen, setIsMobileContactOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [confirmation, setConfirmation] = useState<{
    date: string;
    guests: number;
    itemLabel: string;
    name: string;
    time: string;
  } | null>(null);

  const selectedItem =
    itemsForWidget.find((item) => item.id === selectedItemId) ?? null;
  const guestCount = getGuestCount(booking.guests);
  const maxCapacity = getMaxCapacity(itemsForWidget);

  const availabilityByItemId = useMemo(() => {
    return itemsForWidget.reduce<
      Record<string, ReturnType<typeof determineBookableItemAvailability>>
    >((result, item) => {
      result[item.id] = determineBookableItemAvailability(
        item,
        booking.date,
        booking.time,
        guestCount,
        reservations,
        selectedItemId,
        BOOKING_DURATION_MINUTES,
      );
      return result;
    }, {});
  }, [
    booking.date,
    booking.time,
    guestCount,
    itemsForWidget,
    reservations,
    selectedItemId,
  ]);

  const availableCount = itemsForWidget.filter(
    (item) => availabilityByItemId[item.id]?.status !== "unavailable",
  ).length;
  const legendZones = Array.from(
    new Set(itemsForWidget.map((item) => item.zoneId).filter(Boolean)),
  ).slice(0, 3) as string[];

  const themeStyle = {
    "--vb-accent": normalizeThemeValue(settings.accentColor, "#d7b56d"),
    "--vb-background": normalizeThemeValue(settings.backgroundColor, "#ffffff"),
    "--vb-border-radius": normalizeThemeValue(settings.borderRadius, "8px"),
    "--vb-font-body": normalizeThemeValue(settings.fontBody, "Inter"),
    "--vb-font-heading": normalizeThemeValue(settings.fontHeading, "Inter"),
    "--vb-primary": normalizeThemeValue(settings.primaryColor, "#0f5132"),
    "--vb-secondary": normalizeThemeValue(settings.secondaryColor, "#17324d"),
    "--vb-text": normalizeThemeValue(settings.textColor, "#102033"),
  } as CSSProperties;
  const floorplanRatio =
    bundle.floorplan.imageWidth && bundle.floorplan.imageHeight
      ? bundle.floorplan.imageWidth / bundle.floorplan.imageHeight
      : 1672 / 941;
  const mobileOverlayChromeHeight = 138;
  const floorplanCanvasStyle = {
    "--vb-rotated-map-long": `min(calc(100dvh - ${mobileOverlayChromeHeight}px), calc(${(
      floorplanRatio * 100
    ).toFixed(3)}vw))`,
    "--vb-rotated-map-short": `min(100vw, calc(${(
      100 / floorplanRatio
    ).toFixed(3)}dvh - ${(
      mobileOverlayChromeHeight / floorplanRatio
    ).toFixed(3)}px))`,
    "--vb-expanded-map-width": `calc(${(floorplanRatio * 100).toFixed(
      3,
    )}dvh - ${(floorplanRatio * 138).toFixed(3)}px)`,
    "--vb-floorplan-ratio": `${floorplanRatio}`,
    aspectRatio:
      bundle.floorplan.imageWidth && bundle.floorplan.imageHeight
        ? `${bundle.floorplan.imageWidth} / ${bundle.floorplan.imageHeight}`
        : "1672 / 941",
  } as CSSProperties;

  useEffect(() => {
    if (itemsForWidget.length === 0) {
      if (selectedItemId) {
        setSelectedItemId(null);
      }
      return;
    }

    if (
      selectedItemId &&
      itemsForWidget.some((item) => item.id === selectedItemId)
    ) {
      return;
    }

    setSelectedItemId(itemsForWidget[0]?.id ?? null);
  }, [itemsForWidget, selectedItemId]);

  const selectedExtras = getWidgetItemExtras(selectedItem);
  const selectedDescription =
    selectedExtras.guestNote?.trim() ||
    selectedItem?.description?.trim() ||
    "";
  const selectedPromoText =
    selectedExtras.promo?.type && selectedExtras.promo.type !== "none"
      ? selectedExtras.promo.text?.trim() || ""
      : "";

  useEffect(() => {
    if (!isMapExpanded) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isMapExpanded]);

  useEffect(() => {
    let active = true;

    async function loadReservations() {
      if (!booking.date || !isVisualBookingApiConfigured()) {
        setReservations([]);
        return;
      }

      setIsLoadingReservations(true);
      setNotice("");

      try {
        const nextReservations = await getPublicReservationsForDate({
          customerId: settings.customerId,
          date: booking.date,
          widgetSlug: settings.widgetSlug,
        });

        if (active) {
          setReservations(nextReservations);
        }
      } catch (error) {
        if (active) {
          setReservations([]);
          setNotice(
            error instanceof Error
              ? error.message
              : "Verfuegbarkeit konnte nicht geladen werden.",
          );
        }
      } finally {
        if (active) {
          setIsLoadingReservations(false);
        }
      }
    }

    loadReservations();
    const refreshInterval = window.setInterval(loadReservations, 10000);
    window.addEventListener("focus", loadReservations);

    return () => {
      active = false;
      window.clearInterval(refreshInterval);
      window.removeEventListener("focus", loadReservations);
    };
  }, [booking.date, settings.customerId, settings.widgetSlug]);

  function updateField(field: keyof BookingState, value: string) {
    setBooking((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined, item: undefined }));
    setNotice("");
    setConfirmation(null);
  }

  function selectItem(item: BookableItem) {
    const availability = availabilityByItemId[item.id];

    if (availability?.status === "unavailable") {
      setErrors((current) => ({
        ...current,
        item: availability.reason ?? "Dieser Platz ist nicht verfuegbar.",
      }));
      return;
    }

    setSelectedItemId(item.id);
    setErrors((current) => ({ ...current, item: undefined }));
    setNotice("");
    setConfirmation(null);
    setIsMobileContactOpen(false);
  }

  function continueOnMobile() {
    if (!selectedItem) {
      setErrors((current) => ({
        ...current,
        item: `Bitte ${copy.itemNoun.toLowerCase()} auswaehlen.`,
      }));
      return;
    }

    const availability = availabilityByItemId[selectedItem.id];

    if (availability?.status === "unavailable") {
      setErrors((current) => ({
        ...current,
        item: availability.reason ?? "Dieser Platz ist nicht verfuegbar.",
      }));
      return;
    }

    setIsMobileContactOpen(true);
  }

  function validate() {
    const nextErrors: FieldErrors = {};

    if (!selectedItem) {
      nextErrors.item = `Bitte ${copy.itemNoun.toLowerCase()} auswaehlen.`;
    }

    if (!booking.date) {
      nextErrors.date = "Bitte Datum auswaehlen.";
    }

    if (!booking.time) {
      nextErrors.time = "Bitte Uhrzeit auswaehlen.";
    }

    if (!booking.name.trim()) {
      nextErrors.name = "Bitte Namen eintragen.";
    }

    if (!booking.phone.trim()) {
      nextErrors.phone = "Bitte Telefonnummer eintragen.";
    }

    if (
      selectedItem &&
      availabilityByItemId[selectedItem.id]?.status === "unavailable"
    ) {
      nextErrors.item =
        availabilityByItemId[selectedItem.id]?.reason ??
        "Dieser Platz ist nicht verfuegbar.";
    }

    return nextErrors;
  }

  function storeDemoConfirmation(item: BookableItem) {
    const savedReservation = saveDemoReservation({
      bookableItemId: item.id,
      customerId: settings.customerId,
      date: booking.date,
      email: booking.email.trim() || null,
      endTime: getReservationEndTime(booking.time, BOOKING_DURATION_MINUTES),
      guestName: booking.name.trim(),
      guests: guestCount,
      itemNumber: item.itemNumber ?? null,
      notes: booking.notes.trim() || null,
      phone: booking.phone.trim(),
      restaurantId: settings.customerId,
      startTime: booking.time,
      tableId: item.id,
      widgetSlug: settings.widgetSlug,
    });

    setConfirmation({
      date: booking.date,
      guests: guestCount,
      itemLabel: getLabelForItem(item, settings.widgetType),
      name: booking.name.trim(),
      time: booking.time,
    });
    setBooking((current) => ({
      ...current,
      email: "",
      name: "",
      notes: "",
      phone: "",
    }));
    setSelectedItemId(null);
    setReservations((current) => [savedReservation, ...current]);
  }

  async function submitReservation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);

    if (!selectedItem || Object.keys(nextErrors).length > 0) {
      return;
    }

    if (previewOnly) {
      setNotice("Vorschau: Es wurde keine Reservierung gespeichert.");
      return;
    }

    if (!isVisualBookingApiConfigured()) {
      storeDemoConfirmation(selectedItem);
      setNotice("");
      return;
    }

    setIsSubmitting(true);
    setNotice("");

    try {
      await createPublicReservation({
        date: booking.date,
        email: booking.email,
        endTime: getReservationEndTime(
          booking.time,
          BOOKING_DURATION_MINUTES,
        ),
        guestName: booking.name,
        guests: guestCount,
        item: selectedItem,
        notes: booking.notes,
        phone: booking.phone,
        startTime: booking.time,
        widget: settings,
      });

      storeDemoConfirmation(selectedItem);
      const nextReservations = await getPublicReservationsForDate({
        customerId: settings.customerId,
        date: booking.date,
        widgetSlug: settings.widgetSlug,
      });
      setReservations(nextReservations);
    } catch (error) {
      console.warn("Using local demo reservation fallback:", error);
      storeDemoConfirmation(selectedItem);
      setNotice("");
    } finally {
      setIsSubmitting(false);
    }
  }

  function renderFloorplanCanvas(
    extraClassName = "",
    showExpandButton = false,
  ) {
    return (
      <div
        className={`${styles.floorplanCanvas} ${extraClassName}`}
        style={floorplanCanvasStyle}
      >
        <img
          alt={`${bundle.floorplan.name} Floorplan`}
          draggable={false}
          src={getDisplayFloorplanImageUrl(bundle.floorplan.imageUrl)}
        />
        <div className={styles.markerLayer}>
          {itemsForWidget.map((item) => {
            const availability = availabilityByItemId[item.id];
            const selected = selectedItemId === item.id;
            const unavailable = availability?.status === "unavailable";

            return (
              <button
                aria-label={`${getLabelForItem(
                  item,
                  settings.widgetType,
                )}, ${item.capacity ?? 1} ${copy.capacityLabel}`}
                aria-pressed={selected}
                className={`${styles.marker} ${
                  selected ? styles.markerSelected : ""
                } ${unavailable ? styles.markerUnavailable : ""}`}
                key={item.id}
                onClick={() => selectItem(item)}
                style={{
                  left: `${item.x}%`,
                  top: `${item.y}%`,
                  transform: `translate(-50%, -50%) rotate(${item.rotation}deg)`,
                }}
                title={getLabelForItem(item, settings.widgetType)}
                type="button"
              >
                <span>{getMarkerText(item)}</span>
              </button>
            );
          })}
        </div>

        {showExpandButton ? (
          <button
            aria-label="Grundriss vergroessern"
            className={styles.expandMapButton}
            onClick={() => setIsMapExpanded(true)}
            type="button"
          >
            <span aria-hidden="true" />
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <section
      className={`${styles.widgetShell} ${className ?? ""}`}
      style={themeStyle}
    >
      {settings.customCss?.trim() ? <style>{settings.customCss}</style> : null}

      <div className={styles.widgetHeader}>
        <div className={styles.brandMark}>
          {settings.showLogo && settings.logoUrl ? (
            <img alt="" src={settings.logoUrl} />
          ) : (
            <span>{(settings.brandName || bundle.customer.name).slice(0, 1)}</span>
          )}
        </div>
        <div>
          <span>Visual Booking</span>
          <h1>{settings.brandName || bundle.customer.name}</h1>
          <p>{copy.itemNoun} fuer deinen Moment.</p>
        </div>
      </div>

      <div className={styles.bookingGrid}>
        <aside className={styles.controlPanel}>
          <span className={styles.kicker}>{copy.selectLabel}</span>
          <h2>{copy.itemNoun} und Zeitraum</h2>

          <div className={styles.quickGrid}>
            <label>
              <span>Datum</span>
              <input
                aria-invalid={Boolean(errors.date)}
                onChange={(event) => updateField("date", event.target.value)}
                type="date"
                value={booking.date}
              />
            </label>
            <label>
              <span>Uhrzeit</span>
              <select
                aria-invalid={Boolean(errors.time)}
                onChange={(event) => updateField("time", event.target.value)}
                value={booking.time}
              >
                {timeOptions.map((time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>{copy.partyLabel}</span>
              <select
                onChange={(event) => updateField("guests", event.target.value)}
                value={booking.guests}
              >
                {Array.from({ length: maxCapacity }, (_, index) => index + 1).map(
                  (count) => (
                    <option key={count} value={count}>
                      {count}
                    </option>
                  ),
                )}
              </select>
            </label>
          </div>

          <div className={styles.mobileNoticeSlot}>
            {errors.item || notice ? (
              <p className={errors.item ? styles.error : styles.notice}>
                {errors.item ?? notice}
              </p>
            ) : null}
          </div>

          <div className={styles.selectionCard}>
            <span>Auswahl</span>
            <strong>
              {selectedItem
                ? getLabelForItem(selectedItem, settings.widgetType)
                : `Noch kein ${copy.itemNoun}`}
            </strong>
            <small>
              {availableCount} {copy.availabilityNoun} verfuegbar
              {isLoadingReservations ? " - aktualisiert" : ""}
            </small>
            {selectedDescription ? <p>{selectedDescription}</p> : null}
            {selectedPromoText ? (
              <em>{selectedPromoText}</em>
            ) : null}
          </div>

          {errors.item || notice ? (
            <p className={errors.item ? styles.error : styles.notice}>
              {errors.item ?? notice}
            </p>
          ) : null}
        </aside>

        <main className={styles.floorplanPanel}>
          {renderFloorplanCanvas("", true)}

          <div className={styles.mobileLegend} aria-label="Legende">
            {(legendZones.length > 0 ? legendZones : ["active"]).map(
              (zone, index) => (
                <span key={zone}>
                  <i style={{ background: index === 0 ? "var(--vb-primary)" : index === 1 ? "var(--vb-accent)" : "#b58b7f" }} />
                  {zone === "active" ? "Verfuegbar" : formatZoneLabel(zone)}
                </span>
              ),
            )}
            <span>
              <i className={styles.unavailableLegendDot} />
              Nicht verfuegbar
            </span>
          </div>

          <div className={styles.mobileSelectionCard}>
            <button
              aria-label="Auswahl schliessen"
              className={styles.mobileCloseButton}
              onClick={() => setSelectedItemId(null)}
              type="button"
            >
              x
            </button>
            <strong>
              {selectedItem
                ? getLabelForItem(selectedItem, settings.widgetType)
                : `Noch kein ${copy.itemNoun}`}
            </strong>
            <dl>
              <div>
                <dt>{copy.partyLabel}</dt>
                <dd>{guestCount}</dd>
              </div>
              <div>
                <dt>Bereich</dt>
                <dd>{formatZoneLabel(selectedItem?.zoneId)}</dd>
              </div>
            </dl>
            <p>
              {availableCount} {copy.availabilityNoun} verfuegbar
              {isLoadingReservations ? " - aktualisiert" : ""}
            </p>
            {selectedDescription ? <p>{selectedDescription}</p> : null}
            {selectedPromoText ? <em>{selectedPromoText}</em> : null}
            <button
              className={styles.mobileContinueButton}
              onClick={continueOnMobile}
              type="button"
            >
              Weiter <span aria-hidden="true">-&gt;</span>
            </button>
          </div>
        </main>

        <form
          className={`${styles.formPanel} ${
            isMobileContactOpen ? styles.formPanelMobileOpen : ""
          }`}
          onSubmit={submitReservation}
        >
          <span className={styles.kicker}>Reservieren</span>
          <h2>Kontaktdaten</h2>

          {confirmation ? (
            <div className={styles.confirmation}>
              <strong>{copy.confirmationTitle}</strong>
              <span>
                {confirmation.itemLabel}, {formatDate(confirmation.date)} um{" "}
                {confirmation.time}
              </span>
            </div>
          ) : null}

          <label>
            <span>Name</span>
            <input
              aria-invalid={Boolean(errors.name)}
              autoComplete="name"
              onChange={(event) => updateField("name", event.target.value)}
              value={booking.name}
            />
            {errors.name ? <em>{errors.name}</em> : null}
          </label>

          <label>
            <span>Telefon</span>
            <input
              aria-invalid={Boolean(errors.phone)}
              autoComplete="tel"
              onChange={(event) => updateField("phone", event.target.value)}
              type="tel"
              value={booking.phone}
            />
            {errors.phone ? <em>{errors.phone}</em> : null}
          </label>

          <label>
            <span>E-Mail optional</span>
            <input
              autoComplete="email"
              onChange={(event) => updateField("email", event.target.value)}
              type="email"
              value={booking.email}
            />
          </label>

          <label>
            <span>Notizen optional</span>
            <textarea
              onChange={(event) => updateField("notes", event.target.value)}
              rows={4}
              value={booking.notes}
            />
          </label>

          <button
            className={styles.submitButton}
            disabled={isSubmitting || isLoadingReservations}
            type="submit"
          >
            {isSubmitting ? "Speichern..." : "Reservierung bestaetigen"}
          </button>
        </form>
      </div>

      {isMapExpanded ? (
        <div className={styles.mapOverlay} role="dialog" aria-modal="true">
          <header className={styles.mapOverlayHeader}>
            <div>
              <span>{copy.selectLabel}</span>
              <strong>{settings.brandName || bundle.customer.name}</strong>
            </div>
            <button
              aria-label="Grundriss schliessen"
              onClick={() => setIsMapExpanded(false)}
              type="button"
            >
              x
            </button>
          </header>

          <div className={styles.mapOverlayBody}>
            <div className={styles.mapPanStage}>
              {renderFloorplanCanvas(styles.expandedFloorplanCanvas, false)}
            </div>
          </div>

          <footer className={styles.mapOverlayFooter}>
            <div>
              <span>Auswahl</span>
              <strong>
                {selectedItem
                  ? getLabelForItem(selectedItem, settings.widgetType)
                  : `Noch kein ${copy.itemNoun}`}
              </strong>
            </div>
            <button onClick={() => setIsMapExpanded(false)} type="button">
              Auswahl uebernehmen
            </button>
          </footer>
        </div>
      ) : null}
    </section>
  );
}

export default BookingWidget;
