import type { FloorplanHotspot, Selection } from "../config/restaurant";
import type { TableAvailability } from "../types/booking";
import FloorplanArtwork from "./FloorplanArtwork";
import styles from "./FloorplanMap.module.css";

type FloorplanMapProps = {
  availabilityByTableId?: Record<string, TableAvailability>;
  hotspots: FloorplanHotspot[];
  onUnavailableSelect?: (hotspot: FloorplanHotspot, reason?: string) => void;
  selection: Selection;
  onSelect: (selection: Selection) => void;
};

function isHotspotSelected(selection: Selection, hotspot: FloorplanHotspot) {
  return selection.type === "hotspot" && selection.id === hotspot.id;
}

function getTableName(hotspot: FloorplanHotspot) {
  if (hotspot.type !== "table") {
    return hotspot.label;
  }

  return hotspot.tableNumber ? `Tisch ${hotspot.tableNumber}` : hotspot.label;
}

function getTableMarkerText(hotspot: FloorplanHotspot) {
  if (hotspot.type !== "table") {
    return "";
  }

  return hotspot.tableNumber ? String(hotspot.tableNumber) : "+";
}

function FloorplanMap({
  availabilityByTableId = {},
  hotspots,
  onUnavailableSelect,
  selection,
  onSelect,
}: FloorplanMapProps) {
  return (
    <div className={styles.mapFrame}>
      <div className={styles.mapCanvas}>
        <FloorplanArtwork />
        <div className={styles.hotspotLayer} aria-label="Interaktiver Restaurantplan">
          {hotspots.map((hotspot) => {
            const selected = isHotspotSelected(selection, hotspot);
            const isTable = hotspot.type === "table";
            const availability = isTable
              ? availabilityByTableId[hotspot.id]
              : undefined;
            const disabled = availability?.status === "unavailable";
            const ariaLabel = isTable
              ? `${getTableName(hotspot)}, ${hotspot.seats} Plätze${
                  availability?.reason ? `, ${availability.reason}` : ""
                }`
              : `${hotspot.label}, Bereich`;
            const title = isTable
              ? `${getTableName(hotspot)} - ${hotspot.seats} Plätze${
                  availability?.reason ? ` - ${availability.reason}` : ""
                }`
              : hotspot.label;
            const style = isTable
              ? {
                  left: `${hotspot.x}%`,
                  top: `${hotspot.y}%`,
                }
              : {
                  height: `${hotspot.height}%`,
                  left: `${hotspot.x}%`,
                  top: `${hotspot.y}%`,
                  width: `${hotspot.width}%`,
                };

            return (
              <button
                aria-label={ariaLabel}
                aria-pressed={selected}
                className={`${styles.hotspot} ${
                  isTable
                    ? styles.tableHotspot
                    : `${styles.zoneHotspot} ${styles[hotspot.shape]}`
                } ${
                  availability?.status === "available" ? styles.hotspotAvailable : ""
                } ${
                  availability?.status === "selected" ? styles.hotspotSelected : ""
                } ${disabled ? styles.hotspotUnavailable : ""}`}
                disabled={disabled}
                key={hotspot.id}
                onClick={() => {
                  if (disabled) {
                    onUnavailableSelect?.(hotspot, availability?.reason);
                    return;
                  }

                  onSelect({ type: "hotspot", id: hotspot.id });
                }}
                style={style}
                title={title}
                type="button"
              >
                {isTable ? (
                  <span className={styles.markerLabel}>
                    {getTableMarkerText(hotspot)}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default FloorplanMap;
