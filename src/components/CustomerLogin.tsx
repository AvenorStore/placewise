import { FormEvent, useState } from "react";
import { signInAdmin } from "../services/adminAuth";
import styles from "./CustomerLogin.module.css";

function CustomerLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      await signInAdmin(email.trim(), password);
      window.location.assign("/customer");
    } catch (loginError) {
      setError(
        loginError instanceof Error
          ? loginError.message
          : "Login fehlgeschlagen.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className={styles.loginShell}>
      <a className={styles.brand} href="/" aria-label="Placewise Startseite">
        <img src="/Placewise.png" alt="Placewise" />
      </a>

      <section className={styles.loginLayout}>
        <div className={styles.storyPanel}>
          <p className={styles.eyebrow}>Aus Ihrem Gastraum. Für Ihren Erfolg.</p>
          <h1>
            Willkommen
            <span>zurück.</span>
          </h1>
          <p className={styles.lead}>
            Verwalten Sie Reservierungen, Grundrisse und Gästeerlebnisse -
            alles an einem Ort.
          </p>

          <div className={styles.benefits} aria-label="Portal Vorteile">
            <span>
              <i aria-hidden="true">↗</i>
              Mehr Orientierung für Gäste.
            </span>
            <span>
              <i aria-hidden="true">◇</i>
              Mehr Kontrolle für Ihr Team.
            </span>
            <span>
              <i aria-hidden="true">▥</i>
              Weniger Aufwand im Betrieb.
            </span>
          </div>

          <div className={styles.textGrid} aria-label="Was Sie im Portal steuern">
            <div>
              <strong>Reservierungen im Blick</strong>
              <span>
                Sehen Sie Auslastung, verfügbare Tische und Buchungsstatus ohne
                zwischen Tools zu springen.
              </span>
            </div>
            <div>
              <strong>Grundrisse aktuell halten</strong>
              <span>
                Passen Sie Zonen, Tische und buchbare Bereiche an, sobald sich
                Ihr Betrieb verändert.
              </span>
            </div>
            <div>
              <strong>Gäste besser führen</strong>
              <span>
                Nutzen Sie Präferenzen und Raumlogik, damit jede Buchung besser
                zum echten Erlebnis passt.
              </span>
            </div>
          </div>
        </div>

        <form className={styles.loginCard} onSubmit={submitLogin}>
          <div className={styles.formHeader}>
            <h2>Anmelden</h2>
            <p>Schön, dass Sie wieder da sind.</p>
          </div>

          {error ? (
            <p className={styles.error} role="alert">
              {error}
            </p>
          ) : null}

          <label className={styles.field}>
            <span>E-Mail-Adresse</span>
            <input
              autoComplete="email"
              disabled={isSubmitting}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="ihre@email.de"
              required
              type="email"
              value={email}
            />
          </label>

          <label className={styles.field}>
            <span>Passwort</span>
            <input
              autoComplete="current-password"
              disabled={isSubmitting}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••••••"
              required
              type="password"
              value={password}
            />
          </label>

          <div className={styles.formOptions}>
            <label>
              <input type="checkbox" defaultChecked />
              Angemeldet bleiben
            </label>
            <a href="mailto:demo@placewise.test">Passwort vergessen?</a>
          </div>

          <button
            className={styles.submitButton}
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting ? "Anmeldung läuft..." : "Einloggen"}
            <span aria-hidden="true">→</span>
          </button>

          <div className={styles.divider}>
            <span>oder</span>
          </div>

          <button className={styles.googleButton} type="button">
            <span aria-hidden="true">G</span>
            Mit Google anmelden
          </button>

          <p className={styles.demoText}>
            Noch kein Konto? <a href="mailto:demo@placewise.test">Demo anfordern</a>
          </p>
        </form>
      </section>
    </main>
  );
}

export default CustomerLogin;
