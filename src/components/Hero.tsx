import type { RestaurantConfig } from "../config/restaurant";
import styles from "./Hero.module.css";

type HeroProps = {
  restaurant: RestaurantConfig["restaurant"];
};

function Hero({ restaurant }: HeroProps) {
  return (
    <section className={styles.hero} id="top">
      <div className={styles.content}>
        <p className={styles.eyebrow}>{restaurant.type}</p>
        <h1>{restaurant.name}</h1>
        <p className={styles.lead}>{restaurant.heroTitle}</p>
        <p className={styles.copy}>{restaurant.heroText}</p>
        <div className={styles.metaRow} aria-label="Restaurantdaten">
          <span>{restaurant.address}</span>
          <span>{restaurant.intro}</span>
        </div>
      </div>
      <div className={styles.illustration} aria-hidden="true">
        <span className={styles.windowLine} />
        <span className={styles.woodPanel} />
        <span className={styles.tableOne} />
        <span className={styles.tableTwo} />
        <span className={styles.tableThree} />
        <span className={styles.plantOne} />
        <span className={styles.plantTwo} />
      </div>
    </section>
  );
}

export default Hero;
