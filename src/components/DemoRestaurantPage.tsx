import { FormEvent, useMemo, useState } from "react";
import { BOOKING_DURATION_MINUTES } from "../config/booking";
import type { Reservation, TableHotspot } from "../types/booking";
import {
  determineTableAvailability,
  getReservationEndTime,
} from "../utils/bookingAvailability";
import FloorplanArtwork from "./FloorplanArtwork";
import styles from "./DemoRestaurantPage.module.css";

type DemoTable = TableHotspot & {
  mood: string;
};

type BookingState = {
  guests: string;
  date: string;
  time: string;
};

type GuestState = {
  name: string;
  phone: string;
  email: string;
};

const initialBooking: BookingState = {
  guests: "2",
  date: "2026-05-24",
  time: "19:30",
};

const initialGuest: GuestState = {
  name: "",
  phone: "",
  email: "",
};

const demoDates = ["2026-05-24", "2026-05-25", "2026-05-26", "2026-05-27"];

const demoTables: DemoTable[] = [
  {
    id: "luna-table-1",
    label: "Table 1",
    tableNumber: 1,
    type: "table",
    seats: 6,
    zoneId: "main-room",
    x: 29.2,
    y: 14.77,
    description: "A quiet two-seat table close to the wine wall.",
    mood: "Indoor - Intimate",
  },
  {
    id: "luna-table-2",
    label: "Table 2",
    tableNumber: 2,
    type: "table",
    seats: 6,
    zoneId: "main-room",
    x: 47.67,
    y: 14.77,
    description: "Central table with warm lighting and quick service.",
    mood: "Indoor - Classic",
  },
  {
    id: "luna-table-3",
    label: "Table 3",
    tableNumber: 3,
    type: "table",
    seats: 6,
    zoneId: "main-room",
    x: 63.88,
    y: 14.77,
    description: "Comfortable four-seat table near the olive tree.",
    mood: "Indoor - Ambient",
  },
  {
    id: "luna-table-4",
    label: "Table 4",
    tableNumber: 4,
    type: "table",
    seats: 6,
    zoneId: "main-room",
    x: 91.45,
    y: 16.58,
    description: "Compact table for a relaxed dinner for two.",
    mood: "Indoor - Cozy",
  },
  {
    id: "luna-table-5",
    label: "Table 5",
    tableNumber: 5,
    type: "table",
    seats: 6,
    zoneId: "main-room",
    x: 31.64,
    y: 40.6,
    description: "Balanced table in the middle of the dining room.",
    mood: "Indoor - Warm",
  },
  {
    id: "luna-table-6",
    label: "Table 6",
    tableNumber: 6,
    type: "table",
    seats: 6,
    zoneId: "main-room",
    x: 46.35,
    y: 40.6,
    description: "Four-seat table with a clear view across the room.",
    mood: "Indoor - Elegant",
  },
  {
    id: "luna-table-7",
    label: "Table 7",
    tableNumber: 7,
    type: "table",
    seats: 6,
    zoneId: "main-room",
    x: 60.17,
    y: 40.6,
    description: "A candlelit table for two, slightly tucked away.",
    mood: "Indoor - Intimate",
  },
  {
    id: "luna-table-8",
    label: "Table 8",
    tableNumber: 8,
    type: "table",
    seats: 8,
    zoneId: "quiet",
    x: 14.95,
    y: 68.65,
    description: "Round table for family dinners or small celebrations.",
    mood: "Garden Room - Social",
  },
  {
    id: "luna-table-9",
    label: "Table 9",
    tableNumber: 9,
    type: "table",
    seats: 4,
    zoneId: "main-room",
    x: 64.77,
    y: 69.82,
    description: "Private-room table with more distance and soft light.",
    mood: "Private Room - Calm",
  },
  {
    id: "luna-table-10",
    label: "Table 10",
    tableNumber: 10,
    type: "table",
    seats: 6,
    zoneId: "quiet",
    x: 90.31,
    y: 68.33,
    description: "Four-seat table close to the entrance and service path.",
    mood: "Indoor - Practical",
  },
];

const blockedReservations: Reservation[] = [
  {
    id: "demo-reservation-2",
    tableId: "luna-table-2",
    tableNumber: 2,
    date: "2026-05-24",
    startTime: "19:00",
    endTime: "21:00",
    guests: 2,
    restaurantId: "ristorante-luna-demo",
    status: "confirmed",
    createdAt: "2026-05-01T12:00:00.000Z",
  },
  {
    id: "demo-reservation-8",
    tableId: "luna-table-8",
    tableNumber: 8,
    date: "2026-05-24",
    startTime: "19:00",
    endTime: "21:00",
    guests: 6,
    restaurantId: "ristorante-luna-demo",
    status: "confirmed",
    createdAt: "2026-05-01T12:00:00.000Z",
  },
];

function getGuestCount(booking: BookingState) {
  const guests = Number(booking.guests);
  return Number.isFinite(guests) ? Math.max(1, Math.round(guests)) : 1;
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${date}T12:00:00`));
}

function formatTimeLabel(time: string) {
  const [hours = "0", minutes = "00"] = time.split(":");
  const parsedHours = Number(hours);
  const suffix = parsedHours >= 12 ? "PM" : "AM";
  const displayHours = parsedHours % 12 || 12;

  return `${displayHours}:${minutes} ${suffix}`;
}

function DemoRestaurantPage() {
  const [booking, setBooking] = useState(initialBooking);
  const [guest, setGuest] = useState(initialGuest);
  const [selectedTableId, setSelectedTableId] = useState("luna-table-5");
  const [demoReservations, setDemoReservations] = useState<Reservation[]>([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const guestCount = getGuestCount(booking);
  const reservations = useMemo(
    () => [...blockedReservations, ...demoReservations],
    [demoReservations],
  );
  const selectedTable =
    demoTables.find((table) => table.id === selectedTableId) ?? null;

  const availabilityById = useMemo(() => {
    return demoTables.reduce<Record<string, ReturnType<typeof determineTableAvailability>>>(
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
  }, [booking.date, booking.time, guestCount, reservations, selectedTableId]);

  function updateBooking(field: keyof BookingState, value: string) {
    setBooking((current) => ({ ...current, [field]: value }));
    setError("");
    setSuccess("");
  }

  function updateGuest(field: keyof GuestState, value: string) {
    setGuest((current) => ({ ...current, [field]: value }));
    setError("");
    setSuccess("");
  }

  function submitReservation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedTable) {
      setError("Please choose an available table first.");
      return;
    }

    const availability = availabilityById[selectedTable.id];
    if (availability?.status === "unavailable") {
      setError("This table is no longer available for the selected time.");
      return;
    }

    if (!guest.name.trim() || !guest.phone.trim()) {
      setError("Please add your name and phone number to confirm.");
      return;
    }

    setDemoReservations((current) => [
      ...current,
      {
        id: `demo-${Date.now()}`,
        tableId: selectedTable.id,
        tableNumber: selectedTable.tableNumber,
        date: booking.date,
        startTime: booking.time,
        endTime: getReservationEndTime(booking.time, BOOKING_DURATION_MINUTES),
        guests: guestCount,
        guestName: guest.name,
        phone: guest.phone,
        email: guest.email || undefined,
        restaurantId: "ristorante-luna-demo",
        status: "confirmed",
        createdAt: new Date().toISOString(),
      },
    ]);
    setSuccess(
      `Table ${selectedTable.tableNumber} is reserved for ${guestCount} people at ${booking.time}.`,
    );
    setGuest(initialGuest);
  }

  return (
    <main className={styles.page}>
      <div className={styles.topbar}>
        <span>12 Via della Luna, Firenze 50123, Italy</span>
        <strong>Authentic Italian cuisine. Timeless hospitality.</strong>
        <span>+39 055 123 4567</span>
      </div>

      <header className={styles.header}>
        <nav aria-label="Restaurant navigation">
          <a href="#home">Home</a>
          <a href="#about">About</a>
          <a href="#menu">Menu</a>
          <a href="#wine">Wine</a>
        </nav>
        <a className={styles.brand} href="#home" aria-label="Ristorante Luna">
          <span>Ristorante</span>
          <strong>Luna</strong>
          <em>Firenze</em>
        </a>
        <nav aria-label="Restaurant secondary navigation">
          <a href="#private">Private Dining</a>
          <a href="#events">Events</a>
          <a href="#journal">Journal</a>
          <a className={styles.navButton} href="#reserve">
            Reserve a Table
          </a>
        </nav>
      </header>

      <section className={styles.hero} id="home">
        <div className={styles.heroOverlay}>
          <p>La tua tavola</p>
          <h1>A Taste of Italy. A Night to Remember.</h1>
          <span className={styles.goldLine} />
          <p>
            Ristorante Luna brings the soul of Italy to the heart of Florence.
            Seasonal ingredients, time-honored recipes, and a passion for
            hospitality.
          </p>
          <div className={styles.heroActions}>
            <a href="#reserve">Reserve a Table</a>
            <a href="#menu">Explore Our Menu</a>
          </div>
        </div>
      </section>

      <section className={styles.reserveSection} id="reserve">
        <div className={styles.reserveHeader}>
          <div className={styles.reserveIntro}>
            <p>La tua tavola</p>
            <h2>Reserve Your Table</h2>
            <p>
              Choose your table and join us for an unforgettable dining
              experience in a warm and welcoming atmosphere.
            </p>
          </div>

          <div className={styles.controls}>
            <label>
              <span>Guests</span>
              <select
                value={booking.guests}
                onChange={(event) => updateBooking("guests", event.target.value)}
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((count) => (
                  <option key={count} value={count}>
                    {count} {count === 1 ? "Person" : "People"}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Date</span>
              <select
                value={booking.date}
                onChange={(event) => updateBooking("date", event.target.value)}
              >
                {demoDates.map((date) => (
                  <option key={date} value={date}>
                    {formatDate(date)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Time</span>
              <select
                value={booking.time}
                onChange={(event) => updateBooking("time", event.target.value)}
              >
                {["18:00", "18:30", "19:00", "19:30", "20:00", "20:30"].map(
                  (time) => (
                    <option key={time} value={time}>
                      {formatTimeLabel(time)}
                    </option>
                  ),
                )}
              </select>
            </label>
            <a className={styles.findButton} href="#floorplan">
              Find a Table
              <span aria-hidden="true">-&gt;</span>
            </a>
          </div>
        </div>

        <div className={styles.bookingPanel} id="floorplan">
          <div className={styles.floorplanShell}>
            <aside className={styles.selectedCard}>
              <span>Selected Table</span>
              <div className={styles.selectedOverview}>
                <strong>{selectedTable?.tableNumber ?? "-"}</strong>
                <div>
                  <h3>
                    {selectedTable
                      ? `Table ${selectedTable.tableNumber}`
                      : "No table selected"}
                  </h3>
                  <small>
                    {selectedTable
                      ? `${selectedTable.seats} People`
                      : `${guestCount} People`}
                  </small>
                </div>
              </div>
              <hr />
              <ul className={styles.detailList}>
                <li>
                  <i className={`${styles.detailIcon} ${styles.roomIcon}`} aria-hidden="true" />
                  <span>{selectedTable?.mood ?? "Indoor - Main Dining Room"}</span>
                </li>
                <li>
                  <i className={`${styles.detailIcon} ${styles.lightIcon}`} aria-hidden="true" />
                  <span>Warm & Cozy Atmosphere</span>
                </li>
                <li>
                  <i className={`${styles.detailIcon} ${styles.shieldIcon}`} aria-hidden="true" />
                  <span>Ideal for families or friends</span>
                </li>
              </ul>
              <hr />
              <div className={styles.legend}>
                <span>
                  <i className={styles.availableDot} aria-hidden="true" />
                  Available
                </span>
                <span>
                  <i className={styles.selectedDot} aria-hidden="true" />
                  Selected
                </span>
                <span>
                  <i className={styles.occupiedDot} aria-hidden="true" />
                  Occupied
                </span>
              </div>
              <a href="#guest-details">Confirm Selection</a>
              <p className={styles.holdNote}>Your table is held for 10 minutes</p>
            </aside>

            <div className={styles.floorplanPlaceholder}>
              <FloorplanArtwork />
              <span className={styles.barLabel}>Bar</span>
              <span className={styles.entranceLabel}>Entrance</span>
              <span className={styles.privateLabel}>Private Room</span>
              {demoTables.map((table) => {
                const availability = availabilityById[table.id];
                const unavailable = availability?.status === "unavailable";
                const selected = availability?.status === "selected";

                return (
                  <button
                    aria-pressed={selected}
                    className={`${styles.tableButton} ${
                      selected ? styles.tableSelected : ""
                    } ${unavailable ? styles.tableUnavailable : ""}`}
                    disabled={unavailable}
                    key={table.id}
                    onClick={() => {
                      setSelectedTableId(table.id);
                      setError("");
                      setSuccess("");
                    }}
                    style={{ left: `${table.x}%`, top: `${table.y}%` }}
                    title={
                      unavailable
                        ? `Table ${table.tableNumber} unavailable: ${availability?.reason}`
                        : `Select table ${table.tableNumber}`
                    }
                    type="button"
                  >
                    {table.tableNumber}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <form
          className={styles.guestForm}
          id="guest-details"
          onSubmit={submitReservation}
        >
          <div className={styles.selectionSummary}>
            <span className={styles.calendarBadge} aria-hidden="true" />
            <div>
              <span>Your Selection</span>
              <strong>
                {selectedTable
                  ? `Table ${selectedTable.tableNumber} - ${guestCount} People`
                  : "Choose a table"}
              </strong>
              <small>
                {formatDate(booking.date)} - {formatTimeLabel(booking.time)}
              </small>
            </div>
          </div>
          <label>
            <span>Full Name</span>
            <input
              value={guest.name}
              onChange={(event) => updateGuest("name", event.target.value)}
              placeholder="Your name"
            />
          </label>
          <label>
            <span>Phone</span>
            <input
              value={guest.phone}
              onChange={(event) => updateGuest("phone", event.target.value)}
              placeholder="Your phone number"
              type="tel"
            />
          </label>
          <label>
            <span>Email optional</span>
            <input
              value={guest.email}
              onChange={(event) => updateGuest("email", event.target.value)}
              placeholder="name@email.com"
              type="email"
            />
          </label>
          <div className={styles.submitBlock}>
            <button type="submit">Reserve Now</button>
            <p className={styles.cancelNote}>Free cancellation up to 2 hours before</p>
          </div>
          {error ? <p className={styles.error}>{error}</p> : null}
          {success ? <p className={styles.success}>{success}</p> : null}
        </form>
      </section>

      <section className={styles.cuisineSection} id="menu">
        <div>
          <p>La nostra cucina</p>
          <h2>Seasonal. Authentic. Italian.</h2>
          <span className={styles.goldLine} />
          <p>
            We honor Italy's culinary traditions by using the finest local
            ingredients, hand-selected for their quality and seasonality.
          </p>
        </div>
        <div className={styles.foodGrid}>
          <article />
          <article />
          <article />
        </div>
      </section>
    </main>
  );
}

export default DemoRestaurantPage;
