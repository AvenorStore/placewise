import styles from "./FloorplanArtwork.module.css";

const FLOORPLAN_IMAGE_SRC = "/floorplans/demo-1.png";

function FloorplanArtwork() {
  return (
    <img
      alt=""
      aria-hidden="true"
      className={styles.map}
      draggable={false}
      src={FLOORPLAN_IMAGE_SRC}
    />
  );
}

export default FloorplanArtwork;
