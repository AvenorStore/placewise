import { type ReactNode, useEffect, useRef, useState } from "react";
import styles from "./UltraLuxuryLanding.module.css";

const trustLogos = [
  "Gladis Beisl",
  "Maison Verte",
  "Zum Dritten Mann",
  "The Garden Room",
  "Luna Cucina",
  "Atelier 18",
];

const industries = [
  {
    id: "restaurant",
    label: "Restaurant",
    icon: "restaurant",
    image: "/industry-restaurant.png",
  },
  { id: "tennis", label: "Tennis", icon: "tennis", image: "/industry-tennis.png" },
  { id: "camping", label: "Camping", icon: "camping", image: "/industry-camping.png" },
  { id: "marina", label: "Marina", icon: "marina", image: "/industry-marina.png" },
] as const;

const bentoFeatures = [
  {
    eyebrow: "01",
    title: "Soft Assignments & Zonen.",
    copy: "Gäste buchen Atmosphären, nicht fixe Stühle. Verschieben Sie Tische im Hintergrund frei umher.",
    size: "large",
    visual: "zones",
  },
  {
    eyebrow: "02",
    title: "Virtual Tables.",
    copy: "Ihre Tische verschmelzen digital. Zweiertische werden im System zu Großgruppen-Layouts kombiniert.",
    size: "medium",
    visual: "merge",
  },
  {
    eyebrow: "03",
    title: "Anti-Lücken-Algorithmus.",
    copy: "Verhindert blockierte Timeslots. Gäste werden sanft zu anschließenden Zeiten navigiert.",
    size: "medium",
    visual: "timeline",
  },
  {
    eyebrow: "04",
    title: "Premium-Plätze monetarisieren.",
    copy: "Nutzen Sie das Aviation-Modell: Garantieren Sie Fensterplätze nur gegen Mindestumsatz.",
    size: "wide",
    visual: "yield",
  },
];

type IconName =
  | "arrow"
  | "calendar"
  | "check"
  | "cloud"
  | "camping"
  | "grid"
  | "info"
  | "layers"
  | "lock"
  | "marina"
  | "play"
  | "restaurant"
  | "spark"
  | "tennis"
  | "upload"
  | "warning"
  | "zap";

function Icon({ name }: { name: IconName }) {
  const common = {
    className: styles.icon,
    "aria-hidden": true,
    focusable: false,
    viewBox: "0 0 24 24",
  };

  if (name === "arrow") {
    return (
      <svg {...common}>
        <path d="M5 12h14" />
        <path d="m13 6 6 6-6 6" />
      </svg>
    );
  }

  if (name === "calendar") {
    return (
      <svg {...common}>
        <path d="M8 2v4M16 2v4M3 9h18" />
        <rect x="3" y="4" width="18" height="18" rx="3" />
      </svg>
    );
  }

  if (name === "check") {
    return (
      <svg {...common}>
        <path d="M20 6 9 17l-5-5" />
      </svg>
    );
  }

  if (name === "cloud") {
    return (
      <svg {...common}>
        <path d="M17.5 19H7a5 5 0 1 1 1.3-9.83A6 6 0 0 1 19.8 12.2 3.5 3.5 0 0 1 17.5 19Z" />
      </svg>
    );
  }

  if (name === "grid") {
    return (
      <svg {...common}>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </svg>
    );
  }

  if (name === "info") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5" />
        <path d="M12 8h.01" />
      </svg>
    );
  }

  if (name === "layers") {
    return (
      <svg {...common}>
        <path d="m12 3 9 5-9 5-9-5 9-5Z" />
        <path d="m3 12 9 5 9-5" />
        <path d="m3 16 9 5 9-5" />
      </svg>
    );
  }

  if (name === "restaurant") {
    return (
      <svg {...common}>
        <path d="M6 3v8" />
        <path d="M4 3v4a2 2 0 0 0 4 0V3" />
        <path d="M6 11v10" />
        <path d="M17 3v18" />
        <path d="M14 3h3a3 3 0 0 1 3 3v5h-3" />
      </svg>
    );
  }

  if (name === "tennis") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="8" />
        <path d="M5.7 7.2c3.2.8 5.9 3.5 6.9 6.9" />
        <path d="M18.3 16.8c-3.2-.8-5.9-3.5-6.9-6.9" />
      </svg>
    );
  }

  if (name === "camping") {
    return (
      <svg {...common}>
        <path d="M3 20h18" />
        <path d="m12 4 8 16H4l8-16Z" />
        <path d="m12 4 1.8 16" />
        <path d="M10.2 20 12 14l1.8 6" />
      </svg>
    );
  }

  if (name === "marina") {
    return (
      <svg {...common}>
        <path d="M12 3v14" />
        <path d="M7 7h10" />
        <path d="M5 21c2 0 2-1 4-1s2 1 4 1 2-1 4-1 2 1 4 1" />
        <path d="M7 17h10" />
        <path d="M9 17a3 3 0 0 0 6 0" />
      </svg>
    );
  }

  if (name === "lock") {
    return (
      <svg {...common}>
        <rect x="5" y="10" width="14" height="10" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      </svg>
    );
  }

  if (name === "play") {
    return (
      <svg {...common}>
        <path d="m8 5 11 7-11 7V5Z" />
      </svg>
    );
  }

  if (name === "spark") {
    return (
      <svg {...common}>
        <path d="M12 2v6M12 16v6M4.9 4.9l4.2 4.2M14.9 14.9l4.2 4.2M2 12h6M16 12h6M4.9 19.1l4.2-4.2M14.9 9.1l4.2-4.2" />
      </svg>
    );
  }

  if (name === "upload") {
    return (
      <svg {...common}>
        <path d="M12 16V4" />
        <path d="m7 9 5-5 5 5" />
        <path d="M5 20h14" />
      </svg>
    );
  }

  if (name === "warning") {
    return (
      <svg {...common}>
        <path d="M12 8v5" />
        <path d="M12 17h.01" />
        <path d="M10.3 3.6 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.6a2 2 0 0 0-3.4 0Z" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <path d="m13 2-9 12h8l-1 8 9-12h-8l1-8Z" />
    </svg>
  );
}

function Reveal({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.18 },
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`${styles.reveal} ${visible ? styles.revealVisible : ""} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

function BrandMark() {
  return (
    <a className={styles.brand} href="/" aria-label="Placewise Startseite">
      <img src="/Placewise.png" alt="Placewise" />
    </a>
  );
}

function HeroFloorplan() {
  return (
    <div className={styles.floorplanHero} aria-label="Interaktiver Restaurantgrundriss">
      <img
        className={styles.floorplanImage}
        src="/B-9.png"
        alt="Visualisierter Restaurantgrundriss mit buchbaren Tischen"
      />
    </div>
  );
}

function BentoVisual({ type }: { type: string }) {
  if (type === "zones") {
    return (
      <div className={styles.zoneMockup} aria-hidden="true">
        <span>Terrasse</span>
        <span>Fenster</span>
        <span>Privat</span>
        <i />
        <i />
        <i />
      </div>
    );
  }

  if (type === "merge") {
    return (
      <div className={styles.mergeMockup} aria-hidden="true">
        <span />
        <span />
        <strong>8 Gäste</strong>
      </div>
    );
  }

  if (type === "timeline") {
    return (
      <div className={styles.timelineMockup} aria-hidden="true">
        <span />
        <span />
        <span />
        <strong>20:15</strong>
      </div>
    );
  }

  return (
    <div className={styles.yieldMockup} aria-hidden="true">
      <span>Fensterplatz</span>
      <strong>€85 Mindestumsatz</strong>
      <i />
    </div>
  );
}

function UltraLuxuryLanding() {
  const [activeIndustry, setActiveIndustry] =
    useState<(typeof industries)[number]["id"]>("restaurant");
  const activeIndustryConfig =
    industries.find((industry) => industry.id === activeIndustry) ?? industries[0];

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <BrandMark />
        <nav className={styles.nav} aria-label="Hauptnavigation">
          <a href="#product">Produkt</a>
          <a href="#features">Funktionen</a>
          <a href="/pricing">Preise</a>
          <a href="#resources">Ressourcen</a>
          <a href="#solution">Über uns</a>
        </nav>
        <div className={styles.headerActions}>
          <a className={styles.loginLink} href="/customer/login">
            Login
          </a>
          <a className={styles.headerTrial} href="mailto:demo@placewise.test">
            Kontakt
          </a>
        </div>
      </header>

      <main>
        <section className={styles.hero} id="top">
          <div className={styles.heroGlow} aria-hidden="true" />
          <div className={styles.heroCopy}>
            <span className={styles.eyebrow}>
              Aus Ihrem Gastraum wird ein buchbarer Grundriss.
            </span>
            <h1>
              <span>Ihr echter Raum.</span>
              <span>Digital buchbar.</span>
            </h1>
            <p>
              Placewise verwandelt Ihren Grundriss in einen interaktiven
              Buchungsplan - für mehr Auslastung und weniger Aufwand.
            </p>
            <ul className={styles.heroBenefits}>
              <li>
                <Icon name="check" />
                Mehr Orientierung für Gäste.
              </li>
              <li>
                <Icon name="check" />
                Mehr Kontrolle für den Betrieb.
              </li>
            </ul>
            <div className={styles.heroActions}>
              <a className={styles.primaryButton} href="/customer/login">
                Login
                <Icon name="arrow" />
              </a>
            </div>
            <div className={styles.heroFootnotes} aria-label="Produktvorteile">
              <span>
                <Icon name="lock" />
                Sicher & DSGVO-konform
              </span>
              <span>
                <Icon name="cloud" />
                In wenigen Minuten startklar
              </span>
            </div>
          </div>

          <div className={styles.heroVisual}>
            <HeroFloorplan />
          </div>

          <div className={styles.heroLogoStrip} aria-label="Vertraut von Restaurants">
            {trustLogos.map((logo) => (
              <span key={logo}>{logo}</span>
            ))}
          </div>
        </section>

        <section className={styles.features} id="features">
          <div className={styles.decisionPanel}>
            <Reveal className={styles.decisionCopy}>
              <h2>
                Ein Buchungssystem,
                <span>das für jede Branche</span>
                <span>mitdenkt.</span>
              </h2>
              <p>
                Je nach Branche ändern sich Plan, Logik und Prioritäten - damit
                Gäste intuitiv buchen und Betriebe effizient steuern können.
              </p>
              <div className={styles.industryTabs} aria-label="Branche auswählen">
                {industries.map((industry) => (
                  <button
                    className={
                      activeIndustry === industry.id ? styles.industryTabActive : ""
                    }
                    key={industry.id}
                    onClick={() => setActiveIndustry(industry.id)}
                    type="button"
                  >
                    <Icon name={industry.icon} />
                    {industry.label}
                  </button>
                ))}
              </div>
              <p className={styles.industryHint}>
                <Icon name="info" />
                Beim Klick wechselt die Illustration rechts zur passenden Branche.
              </p>
            </Reveal>
            <div
              className={styles.decisionVisualSlot}
              data-industry={activeIndustry}
            >
              <img
                src={activeIndustryConfig.image}
                alt={`${activeIndustryConfig.label} Buchungslogik Vorschau`}
              />
            </div>
          </div>
        </section>

        <section className={styles.dashboardControl} id="solution">
          <Reveal className={styles.dashboardShowcase}>
            <div className={styles.dashboardCopy}>
              <h2>
                Volle Kontrolle
                <span>über Ihren</span>
                <span>buchbaren Raum.</span>
              </h2>
              <p>
                Alle Reservierungen, Tischstatus, Grundrisse und Ihre
                Website-Einbindung - gebündelt in einem Dashboard. So behalten
                Sie Ihren Betrieb jederzeit im Griff und bieten Ihren Gästen das
                beste Erlebnis.
              </p>

              <div className={styles.dashboardFeatureGrid}>
                <article>
                  <Icon name="grid" />
                  <strong>Live-Grundriss</strong>
                  <span>Tische in Echtzeit einsehen & verwalten</span>
                </article>
                <article>
                  <Icon name="calendar" />
                  <strong>Reservierungen</strong>
                  <span>Buchungen im Blick und intelligent steuern</span>
                </article>
                <article>
                  <Icon name="cloud" />
                  <strong>Widget-Status</strong>
                  <span>Online, eingebunden und jederzeit prüfbar</span>
                </article>
                <article>
                  <Icon name="info" />
                  <strong>Website-Einbindung</strong>
                  <span>Buchungen direkt über Ihre Website ermöglichen</span>
                </article>
              </div>

              <p className={styles.dashboardNote}>
                <Icon name="info" />
                Im Dashboard behalten Sie Änderungen, Verfügbarkeiten und
                Buchungen jederzeit im Blick.
              </p>
            </div>

            <div className={styles.dashboardVisual}>
              <img src="/Dashboard.png" alt="Placewise Dashboard Vorschau" />
            </div>
          </Reveal>
          <Reveal className={styles.problemCard}>
            <span className={styles.problemIcon}>
              <Icon name="warning" />
            </span>
            <h2>Das alte Problem</h2>
            <p>
              Eine starre Tischwahl des Gastes hinterlässt leere
              30-Minuten-Slots und zerstört Gruppentische.
            </p>
          </Reveal>

          <Reveal className={styles.solutionCard} delay={120}>
            <span className={styles.solutionIcon}>
              <Icon name="check" />
            </span>
            <h2>Die Placewise-Lösung</h2>
            <p>
              Der Gast sieht die Raum-Atmosphäre, Ihr Service-Team behält 100%
              Kontrolle über die exakte physische Platzvergabe.
            </p>
          </Reveal>
        </section>

        <section className={styles.finalCta} id="yield">
          <Reveal>
            <span className={styles.eyebrow}>Ready for service</span>
            <h2>Bereit für intelligentes Seating, das Ihren Yield maximiert?</h2>
            <a className={styles.primaryButton} href="mailto:demo@placewise.test">
              Jetzt durchstarten
              <Icon name="arrow" />
            </a>
          </Reveal>
        </section>
      </main>

      <footer className={styles.footer}>
        <BrandMark />
      </footer>
    </div>
  );
}

export default UltraLuxuryLanding;
