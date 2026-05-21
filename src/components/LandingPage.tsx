import styles from "./LandingPage.module.css";

const navItems = [
  { label: "Produkt", href: "#produkt" },
  { label: "Vorteile", href: "#vorteile" },
  { label: "Ablauf", href: "#ablauf" },
  { label: "Preise", href: "#preise" },
];

const trustMarks = ["Ligneholm", "Le Jardin", "COCO Palm", "Lindenhof"];

const bookingSteps = [
  {
    title: "Tisch wählen",
    copy: "Interaktiver Blick auf den Raum.",
    icon: "iconPin",
  },
  {
    title: "Datum & Uhrzeit",
    copy: "Termin ganz einfach festlegen.",
    icon: "iconCalendar",
  },
  {
    title: "Kontaktdaten",
    copy: "Ihre Daten eintragen.",
    icon: "iconProfile",
  },
  {
    title: "Bestätigung",
    copy: "Reservierung erhalten.",
    icon: "iconCheck",
  },
];

const guestBenefits = [
  "Verfügbarkeit auf einen Blick",
  "Lieblingsplatz direkt auswählen",
  "Schnell, intuitiv, verständlich",
  "Mehr von dem Bauchgefühl, das Ihren Raum besonders macht",
];

const businessBenefits = [
  "Weniger Rückfragen zur Platzwahl",
  "Mehr Überblick darüber, wo Gäste sitzen",
  "Ihr Markenauftritt bis zum Buchungsabschluss",
  "Reservierungen übersichtlich verwalten",
  "Gäste gezielt auf passende Plätze lenken",
];

const floorplanFeatures = [
  {
    title: "Realität",
    copy: "Wir schauen Ihre Räume an und verstehen sie.",
    icon: "iconImage",
  },
  {
    title: "Skizze",
    copy: "Wir ordnen Ihre Plätze und Bereiche.",
    icon: "iconSketch",
  },
  {
    title: "Digitaler Plan",
    copy: "Wir gestalten Ihren Grundriss buchbar und bedienbar.",
    icon: "iconPlan",
  },
  {
    title: "Feinschliff",
    copy: "Wir stimmen alles an Ihre Abläufe an.",
    icon: "iconSpark",
  },
];

const footerGroups = [
  ["Produkt", "Funktionen", "Preise", "Ablauf"],
  ["Unternehmen", "Über uns", "Kontakt"],
  ["Rechtliches", "Datenschutz", "Impressum"],
];

function MiniFloorplan() {
  return (
    <div className={styles.floorplanGrid} aria-hidden="true">
      {Array.from({ length: 12 }, (_, index) => (
        <span key={index}>{index + 1}</span>
      ))}
    </div>
  );
}

function LandingPage() {
  return (
    <div className={styles.page}>
      <div className={styles.variantStrip}>VARIANTE B - MODERN CLEAN</div>
      <div className={styles.siteFrame}>
        <header className={styles.header}>
          <a className={styles.brand} href="/" aria-label="Placewise Startseite">
            <span className={styles.brandMark} aria-hidden="true" />
            <span>Placewise</span>
          </a>

          <nav className={styles.nav} aria-label="Hauptnavigation">
            {navItems.map((item) => (
              <a href={item.href} key={item.label}>
                {item.label}
              </a>
            ))}
          </nav>

          <a className={styles.headerCta} href="mailto:demo@placewise.test">
            Demo anfragen
          </a>
        </header>

        <main>
          <section className={styles.hero} id="produkt">
            <div className={styles.heroCopy}>
              <h1>
                Tisch wählen.
                <br />
                Erlebnis schaffen.
              </h1>
              <p>
                Das visuelle Reservierungssystem für Restaurants mit Charakter.
              </p>
              <div className={styles.heroActions}>
                <a className={styles.primaryButton} href="mailto:demo@placewise.test">
                  Demo anfragen
                </a>
                <a className={styles.secondaryButton} href="#ablauf">
                  Mehr erfahren
                </a>
              </div>
            </div>

            <div className={styles.heroVisual} aria-label="Reservierungs Vorschau">
              <div className={styles.phoneMockup}>
                <div className={styles.phoneChrome}>
                  <span />
                  <span />
                  <span />
                </div>
                <div className={styles.reservationPanel}>
                  <div className={styles.panelTitle}>
                    <strong>Reservierung</strong>
                    <span>×</span>
                  </div>
                  <label>
                    <span>Gäste</span>
                    <select aria-label="Gäste" defaultValue="2 Personen">
                      <option>2 Personen</option>
                    </select>
                  </label>
                  <div className={styles.formRow}>
                    <label>
                      <span>Datum</span>
                      <select aria-label="Datum" defaultValue="21. Mai 2026">
                        <option>21. Mai 2026</option>
                      </select>
                    </label>
                    <label>
                      <span>Zeit</span>
                      <select aria-label="Zeit" defaultValue="19:00">
                        <option>19:00</option>
                      </select>
                    </label>
                  </div>
                  <MiniFloorplan />
                </div>
              </div>
            </div>
          </section>

          <section className={styles.trustBar} aria-label="Referenzen">
            <p>Vertraut von Restaurants, die mehr bieten.</p>
            <div>
              {trustMarks.map((mark) => (
                <span key={mark}>{mark}</span>
              ))}
            </div>
          </section>

          <section className={styles.howItWorks} id="ablauf">
            <div className={styles.sectionHeading}>
              <h2>So funktioniert Placewise</h2>
            </div>
            <div className={styles.stepsGrid}>
              {bookingSteps.map((step) => (
                <article className={styles.stepCard} key={step.title}>
                  <span
                    className={`${styles.iconBox} ${styles[step.icon]}`}
                    aria-hidden="true"
                  />
                  <h3>{step.title}</h3>
                  <p>{step.copy}</p>
                </article>
              ))}
            </div>
          </section>

          <section className={styles.benefits} id="vorteile">
            <article>
              <h2>Ein Erlebnis für Ihre Gäste</h2>
              <ul>
                {guestBenefits.map((benefit) => (
                  <li key={benefit}>{benefit}</li>
                ))}
              </ul>
            </article>
            <article>
              <h2>Ein Gewinn für Ihren Betrieb</h2>
              <ul>
                {businessBenefits.map((benefit) => (
                  <li key={benefit}>{benefit}</li>
                ))}
              </ul>
            </article>
          </section>

          <section className={styles.visualStory}>
            <div className={styles.visualImagePlaceholder} aria-hidden="true" />
            <div className={styles.visualShade} aria-hidden="true" />
            <div className={styles.visualBrand}>
              <span className={styles.brandMark} aria-hidden="true" />
              <span>Placewise</span>
            </div>
            <div className={styles.storyCopy}>
              <h2>
                Visuell.
                <br />
                Intuitiv.
                <br />
                Einzigartig.
              </h2>
              <p>
                Statt eines austauschbaren Formulars entsteht ein
                Buchungserlebnis, das Ihre Räume sichtbar macht und Vorfreude
                auf den Besuch schafft.
              </p>
              <a className={styles.visualButton} href="#vorteile">
                Mehr erfahren <span aria-hidden="true">-&gt;</span>
              </a>
            </div>

            <div className={styles.visualDevice} aria-hidden="true">
              <div className={styles.deviceTopbar}>
                <strong>Placewise</strong>
                <nav>
                  <span>Home</span>
                  <span>Buchen</span>
                  <span>Reservierungen</span>
                  <span>Reports</span>
                </nav>
                <span>21. Mai 2026</span>
              </div>
              <div className={styles.deviceBody}>
                <aside className={styles.deviceRail}>
                  <span />
                  <span />
                  <span />
                  <span />
                  <span />
                </aside>
                <div className={styles.deviceMap}>
                  <MiniFloorplan />
                </div>
                <aside className={styles.devicePanel}>
                  <strong>Tisch 15</strong>
                  <dl>
                    <div>
                      <dt>Gaeste</dt>
                      <dd>2 Personen</dd>
                    </div>
                    <div>
                      <dt>Bereich</dt>
                      <dd>Fenster</dd>
                    </div>
                    <div>
                      <dt>Status</dt>
                      <dd>Verfuegbar</dd>
                    </div>
                  </dl>
                </aside>
              </div>
            </div>

            <div className={styles.visualMeta}>
              <strong>Bearbeiten</strong>
              <span>Passt zu Ihrem Stil individuell in Markenfarben</span>
              <span>Weniger Aufwand direkt smartere Ablaeufe</span>
            </div>
            <span className={styles.uploadMark} aria-hidden="true" />
          </section>

          <section className={styles.floorplanSection}>
            <div className={styles.sectionHeading}>
              <h2>Wir machen Ihren Grundriss buchbar.</h2>
            </div>
            <div className={styles.featureGrid}>
              {floorplanFeatures.map((feature) => (
                <article className={styles.featureCard} key={feature.title}>
                  <span
                    className={`${styles.featureIcon} ${styles[feature.icon]}`}
                    aria-hidden="true"
                  />
                  <h3>{feature.title}</h3>
                  <p>{feature.copy}</p>
                </article>
              ))}
            </div>
          </section>

          <section className={styles.integrationSection}>
            <div className={styles.sectionHeading}>
              <h2>Nahtlos integriert. Natürlich für Ihre Gäste.</h2>
            </div>
            <div className={styles.browserMockup}>
              <div className={styles.browserTopbar}>
                <span />
                <span />
                <span />
                <p>RESTAURANT</p>
              </div>
              <div className={styles.browserBody}>
                <aside className={styles.restaurantPreview}>
                  <div className={styles.photoPlaceholder} />
                  <h3>Genießen Sie besondere Momente in einzigartigem Ambiente.</h3>
                  <a href="mailto:demo@placewise.test">Tisch reservieren</a>
                </aside>
                <div className={styles.embeddedWidget}>
                  <div className={styles.widgetControls}>
                    <strong>Restaurant See View Tisch</strong>
                    <div>
                      <span>2 Personen</span>
                      <span>21. Mai 2026</span>
                      <span>19:00</span>
                    </div>
                  </div>
                  <MiniFloorplan />
                </div>
              </div>
            </div>
          </section>

          <section className={styles.ctaSection} id="preise">
            <h2>Bereit für das nächste Level der Reservierung?</h2>
            <p>
              Lassen Sie uns gemeinsam Ihr Reservierungserlebnis neu gestalten.
            </p>
            <a className={styles.primaryButton} href="mailto:demo@placewise.test">
              Demo anfragen
            </a>
          </section>
        </main>

        <footer className={styles.footer}>
          <a className={styles.brand} href="/" aria-label="Placewise Startseite">
            <span className={styles.brandMark} aria-hidden="true" />
            <span>Placewise</span>
          </a>
          <div className={styles.socialLinks} aria-label="Social Media">
            <a href="mailto:demo@placewise.test">IG</a>
            <a href="mailto:demo@placewise.test">in</a>
            <a href="mailto:demo@placewise.test">X</a>
          </div>
          <div className={styles.footerLinks}>
            {footerGroups.map((group) => (
              <div key={group[0]}>
                {group.map((item) => (
                  <a href="#produkt" key={item}>
                    {item}
                  </a>
                ))}
              </div>
            ))}
          </div>
        </footer>
      </div>
    </div>
  );
}

export default LandingPage;
