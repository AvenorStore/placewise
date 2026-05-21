import type { RestaurantConfig } from "../config/restaurant";
import styles from "./Footer.module.css";

type FooterProps = {
  restaurant: RestaurantConfig["restaurant"];
};

function Footer({ restaurant }: FooterProps) {
  return (
    <footer className={styles.footer}>
      <div>
        <strong>{restaurant.name}</strong>
        <span>{restaurant.address}</span>
      </div>
      <a href={`mailto:${restaurant.email}`}>{restaurant.email}</a>
    </footer>
  );
}

export default Footer;
