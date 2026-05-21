import { FormEvent, useState } from "react";
import type { RestaurantConfig, Selection } from "../config/restaurant";
import styles from "./ReservationForm.module.css";

type ReservationFormProps = {
  restaurant: RestaurantConfig["restaurant"];
  selection: Selection;
  selectedDetails: {
    title: string;
    area: {
      id: string;
      label: string;
    };
    hotspot?:
      | {
          id: string;
          label: string;
          type: "table";
          tableNumber?: number;
          seats: number;
        }
      | {
          id: string;
          label: string;
          type: "zone";
          seats?: number;
        };
  };
};

type FormState = {
  name: string;
  phone: string;
  email: string;
  date: string;
  time: string;
  guests: string;
  message: string;
};

type FieldErrors = Partial<Record<keyof FormState, string>>;

const initialState: FormState = {
  name: "",
  phone: "",
  email: "",
  date: "",
  time: "",
  guests: "2",
  message: "",
};

function validate(values: FormState) {
  const errors: FieldErrors = {};

  if (!values.name.trim()) {
    errors.name = "Bitte gib deinen Namen an.";
  }

  if (!values.phone.trim()) {
    errors.phone = "Bitte gib eine Telefonnummer an.";
  }

  if (!values.date) {
    errors.date = "Bitte wähle ein Datum.";
  }

  if (!values.time) {
    errors.time = "Bitte wähle eine Uhrzeit.";
  }

  const guests = Number(values.guests);
  if (!Number.isFinite(guests) || guests < 1) {
    errors.guests = "Bitte gib die Personenanzahl an.";
  }

  return errors;
}

function ReservationForm({
  restaurant,
  selection,
  selectedDetails,
}: ReservationFormProps) {
  const [values, setValues] = useState<FormState>(initialState);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successLeadId, setSuccessLeadId] = useState<string | null>(null);

  function updateField(field: keyof FormState, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSuccessLeadId(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors = validate(values);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);

    window.setTimeout(() => {
      const lead = {
        id: `lead-${Date.now()}`,
        restaurantId: restaurant.id,
        restaurantName: restaurant.name,
        selection: {
          type: selection.type,
          id: selection.id,
          label: selectedDetails.title,
          areaId: selectedDetails.area.id,
          areaLabel: selectedDetails.area.label,
          hotspotId: selectedDetails.hotspot?.id ?? null,
          hotspotLabel: selectedDetails.hotspot?.label ?? null,
          hotspotType: selectedDetails.hotspot?.type ?? null,
          tableId:
            selectedDetails.hotspot?.type === "table"
              ? selectedDetails.hotspot.id
              : null,
          tableLabel:
            selectedDetails.hotspot?.type === "table"
              ? selectedDetails.hotspot.label
              : null,
          tableNumber:
            selectedDetails.hotspot?.type === "table"
              ? selectedDetails.hotspot.tableNumber ?? null
              : null,
          seatsAtTable:
            selectedDetails.hotspot?.type === "table"
              ? selectedDetails.hotspot.seats
              : null,
        },
        guest: {
          name: values.name.trim(),
          phone: values.phone.trim(),
          email: values.email.trim() || null,
          guests: Number(values.guests),
        },
        reservation: {
          date: values.date,
          time: values.time,
          message: values.message.trim() || null,
        },
        createdAt: new Date().toISOString(),
      };

      console.log("Reservation lead", lead);
      setSuccessLeadId(lead.id);
      setIsSubmitting(false);
      setValues(initialState);
    }, 850);
  }

  return (
    <form className={styles.form} noValidate onSubmit={handleSubmit}>
      <div className={styles.formHeader}>
        <span>Anfrage senden</span>
        <strong>{selectedDetails.title}</strong>
      </div>

      <label className={styles.field}>
        <span>Name</span>
        <input
          aria-invalid={Boolean(errors.name)}
          autoComplete="name"
          onChange={(event) => updateField("name", event.target.value)}
          placeholder="Max Mustermann"
          type="text"
          value={values.name}
        />
        {errors.name ? <em>{errors.name}</em> : null}
      </label>

      <div className={styles.twoColumn}>
        <label className={styles.field}>
          <span>Telefon</span>
          <input
            aria-invalid={Boolean(errors.phone)}
            autoComplete="tel"
            onChange={(event) => updateField("phone", event.target.value)}
            placeholder="+49 ..."
            type="tel"
            value={values.phone}
          />
          {errors.phone ? <em>{errors.phone}</em> : null}
        </label>

        <label className={styles.field}>
          <span>E-Mail optional</span>
          <input
            autoComplete="email"
            onChange={(event) => updateField("email", event.target.value)}
            placeholder="name@mail.de"
            type="email"
            value={values.email}
          />
        </label>
      </div>

      <div className={styles.threeColumn}>
        <label className={styles.field}>
          <span>Datum</span>
          <input
            aria-invalid={Boolean(errors.date)}
            onChange={(event) => updateField("date", event.target.value)}
            type="date"
            value={values.date}
          />
          {errors.date ? <em>{errors.date}</em> : null}
        </label>

        <label className={styles.field}>
          <span>Uhrzeit</span>
          <input
            aria-invalid={Boolean(errors.time)}
            onChange={(event) => updateField("time", event.target.value)}
            type="time"
            value={values.time}
          />
          {errors.time ? <em>{errors.time}</em> : null}
        </label>

        <label className={styles.field}>
          <span>Personenanzahl</span>
          <input
            aria-invalid={Boolean(errors.guests)}
            max="12"
            min="1"
            onChange={(event) => updateField("guests", event.target.value)}
            type="number"
            value={values.guests}
          />
          {errors.guests ? <em>{errors.guests}</em> : null}
        </label>
      </div>

      <label className={styles.field}>
        <span>Nachricht optional</span>
        <textarea
          onChange={(event) => updateField("message", event.target.value)}
          placeholder="Kinderstuhl, Hund, Anlass oder andere Wünsche"
          rows={4}
          value={values.message}
        />
      </label>

      <button className={styles.submitButton} disabled={isSubmitting} type="submit">
        {isSubmitting ? "Anfrage wird gesendet..." : "Tisch anfragen"}
      </button>

      {successLeadId ? (
        <p className={styles.success} role="status">
          Danke, deine Anfrage ist vorbereitet. Lead-ID: {successLeadId}
        </p>
      ) : null}
    </form>
  );
}

export default ReservationForm;
