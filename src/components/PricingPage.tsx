import { useState } from "react";
import styles from "./PricingPage.module.css";

const includedFeatures = [
  "Interaktive Grundrisse",
  "Live-Verfuegbarkeiten",
  "Unbegrenzte Reservierungen",
  "Gaesteprofile",
  "Dashboard & Website-Widget",
];

function PricingPage() {
  const [isYearly, setIsYearly] = useState(false);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <a className={styles.brand} href="/" aria-label="Placewise Startseite">
          <img src="/Placewise.png" alt="Placewise" />
        </a>

        <nav className={styles.nav} aria-label="Hauptnavigation">
          <a href="/#product">Produkt</a>
          <a href="/#features">Funktionen</a>
          <a aria-current="page" href="/pricing">
            Preise
          </a>
          <a href="/#resources">Ressourcen</a>
        </nav>

        <div className={styles.headerActions}>
          <a className={styles.loginLink} href="/customer/login">
            Login
          </a>
          <a className={styles.headerCta} href="mailto:demo@placewise.test">
            Kontakt
          </a>
        </div>
      </header>

      <main className={styles.main}>
        <section className={styles.hero}>
          <span className={styles.badge}>Transparente Preise</span>
          <h1>
            Einfache,
            <span>planbare Preise.</span>
          </h1>
          <p>
            Alles, was Sie fuer visuelle Reservierungen und professionelles
            Booking-Management brauchen - in einer Plattform.
          </p>

          <div className={styles.billingToggle} aria-label="Abrechnungszeitraum">
            <span className={!isYearly ? styles.activeLabel : ""}>Monatlich</span>
            <button
              aria-pressed={isYearly}
              className={styles.toggleButton}
              onClick={() => setIsYearly((current) => !current)}
              type="button"
            >
              <span className={isYearly ? styles.knobYearly : ""} />
            </button>
            <span className={isYearly ? styles.activeLabel : ""}>
              Jaehrlich <strong>Spare 16 %</strong>
            </span>
          </div>
        </section>

        <section className={styles.pricingLayout}>
          <article className={styles.pricingCard}>
            <div className={styles.cardHeader}>
              <span>Professional</span>
              <h2>Fuer Restaurants, die ihr Reservierungserlebnis aufwerten.</h2>
            </div>

            <div className={styles.priceLine}>
              <span>€</span>
              <strong>{isYearly ? "800" : "80"}</strong>
              <small>{isYearly ? "/ Jahr" : "/ Monat"}</small>
            </div>

            <a className={styles.ctaButton} href="/customer/login">
              Jetzt starten
            </a>

            <ul className={styles.featuresList}>
              {includedFeatures.map((feature) => (
                <li key={feature}>
                  <svg
                    aria-hidden="true"
                    fill="none"
                    height="20"
                    viewBox="0 0 24 24"
                    width="20"
                  >
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                  {feature}
                </li>
              ))}
            </ul>
          </article>

          <aside className={styles.setupCard}>
            <span>Einmalige Einrichtung</span>
            <strong>€300</strong>
            <p>
              Wir uebernehmen Setup, Widget-Einbindung und die saubere
              Uebergabe an Ihr Team.
            </p>
          </aside>
        </section>
      </main>
    </div>
  );
}

export default PricingPage;
