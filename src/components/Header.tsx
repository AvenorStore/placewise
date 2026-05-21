import type { RestaurantConfig } from "../config/restaurant";
import styles from "./Header.module.css";

type HeaderProps = {
  restaurant: RestaurantConfig["restaurant"];
};

function Header({ restaurant }: HeaderProps) {
  return (
    <header className={styles.header}>
      <a className={styles.brand} href="#top" aria-label={restaurant.name}>
        <span className={styles.mark}>LH</span>
        <span>
          <span className={styles.name}>{restaurant.name}</span>
          <span className={styles.type}>{restaurant.type}</span>
        </span>
      </a>
      <nav className={styles.nav} aria-label="Seitennavigation">
        <a href="#platz-finden">Platz finden</a>
        <a href={`tel:${restaurant.phone.replaceAll(" ", "")}`}>Anrufen</a>
      </nav>
    </header>
  );
}

export default Header;
