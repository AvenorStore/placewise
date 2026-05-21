import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type {
  FloorplanAreaId,
  FloorplanHotspot,
  RestaurantConfig,
  Selection,
} from "../config/restaurant";
import { HOTSPOT_STORAGE_KEY } from "../config/restaurant";
import FloorplanArtwork from "./FloorplanArtwork";
import styles from "./HotspotEditor.module.css";

type HotspotEditorProps = {
  config: RestaurantConfig;
};

type TableHotspot = Extract<FloorplanHotspot, { type: "table" }>;

type TableHotspotPatch = Partial<{
  id: string;
  tableNumber: number;
  label: string;
  seats: number;
  zoneId: FloorplanAreaId;
  x: number;
  y: number;
  description: string;
}>;

const MARKER_BOUNDARY_PADDING = 1.8;
const FIXED_STORAGE_KEY = `${HOTSPOT_STORAGE_KEY}-fixed`;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function clamp(value: number, min = 0, max = 100) {
  return Math.min(max, Math.max(min, value));
}

function clampMarkerCoordinate(value: number) {
  return clamp(value, MARKER_BOUNDARY_PADDING, 100 - MARKER_BOUNDARY_PADDING);
}

function roundPercent(value: number) {
  return Math.round(value * 100) / 100;
}

function hasPatchKey<Key extends keyof TableHotspotPatch>(
  patch: TableHotspotPatch,
  key: Key,
) {
  return Object.prototype.hasOwnProperty.call(patch, key);
}

function readString(value: unknown, fallback: string) {
  return typeof value === "string" ? value : fallback;
}

function readNumber(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function extractTableNumber(raw: Record<string, unknown>) {
  const direct = readNumber(raw.tableNumber, Number.NaN);

  if (Number.isFinite(direct) && direct > 0) {
    return Math.round(direct);
  }

  const source = `${readString(raw.label, "")} ${readString(raw.id, "")}`;
  const match = source.match(/(?:tisch|table|t)\D*(\d+)/i);

  return match ? Number(match[1]) : undefined;
}

function getDefaultZoneId(config: RestaurantConfig): FloorplanAreaId {
  return config.floorplan.areas[0]?.id ?? "window";
}

function isZoneId(config: RestaurantConfig, value: unknown): value is FloorplanAreaId {
  return (
    typeof value === "string" &&
    config.floorplan.areas.some((area) => area.id === value)
  );
}

function normalizeHotspot(
  raw: unknown,
  config: RestaurantConfig,
  index: number,
): FloorplanHotspot | null {
  if (!isRecord(raw)) {
    return null;
  }

  const type = raw.type === "zone" ? "zone" : "table";
  const zoneId = isZoneId(config, raw.zoneId)
    ? raw.zoneId
    : getDefaultZoneId(config);
  const x = roundPercent(clampMarkerCoordinate(readNumber(raw.x, 50)));
  const y = roundPercent(clampMarkerCoordinate(readNumber(raw.y, 50)));
  const description = readString(raw.description, "");

  if (type === "zone") {
    return {
      id: readString(raw.id, `zone-${zoneId}-${index + 1}`),
      label: readString(raw.label, "Bereich"),
      type: "zone",
      seats: readNumber(raw.seats, 0),
      zoneId,
      x,
      y,
      width: roundPercent(clamp(readNumber(raw.width, 18), 1, 100)),
      height: roundPercent(clamp(readNumber(raw.height, 18), 1, 100)),
      shape: raw.shape === "circle" ? "circle" : "rect",
      description,
    };
  }

  const tableNumber = extractTableNumber(raw);
  const fallbackId = tableNumber
    ? `table-${tableNumber}`
    : `table-new-${index + 1}`;
  const rawId = readString(raw.id, fallbackId);
  const id =
    tableNumber && (/^t\d+$/i.test(rawId) || /^hotspot-/.test(rawId))
      ? `table-${tableNumber}`
      : rawId;
  const label = readString(
    raw.label,
    tableNumber ? `Tisch ${tableNumber}` : "",
  );

  return {
    id,
    type: "table",
    ...(tableNumber ? { tableNumber } : {}),
    label,
    seats: Math.max(1, Math.round(readNumber(raw.seats, 2))),
    zoneId,
    x,
    y,
    description,
  };
}

function normalizeHotspots(rawHotspots: unknown[], config: RestaurantConfig) {
  return rawHotspots
    .map((hotspot, index) => normalizeHotspot(hotspot, config, index))
    .filter((hotspot): hotspot is FloorplanHotspot => Boolean(hotspot));
}

function sanitizeHotspot(hotspot: FloorplanHotspot): FloorplanHotspot {
  if (hotspot.type === "table") {
    return {
      id: hotspot.id,
      type: "table",
      ...(hotspot.tableNumber ? { tableNumber: hotspot.tableNumber } : {}),
      label: hotspot.label,
      seats: hotspot.seats,
      zoneId: hotspot.zoneId,
      x: roundPercent(clampMarkerCoordinate(hotspot.x)),
      y: roundPercent(clampMarkerCoordinate(hotspot.y)),
      description: hotspot.description,
    };
  }

  return {
    id: hotspot.id,
    label: hotspot.label,
    type: "zone",
    seats: hotspot.seats ?? 0,
    zoneId: hotspot.zoneId,
    x: hotspot.x,
    y: hotspot.y,
    width: hotspot.width,
    height: hotspot.height,
    shape: hotspot.shape,
    description: hotspot.description,
  };
}

function cloneTableHotspots(hotspots: FloorplanHotspot[]) {
  return hotspots
    .filter((hotspot): hotspot is TableHotspot => hotspot.type === "table")
    .map((hotspot) => sanitizeHotspot(hotspot));
}

function readStoredHotspots(config: RestaurantConfig) {
  try {
    const stored = window.localStorage.getItem(HOTSPOT_STORAGE_KEY);

    if (!stored) {
      return [];
    }

    const parsed = JSON.parse(stored) as unknown;

    if (!Array.isArray(parsed)) {
      return [];
    }

    const normalized = normalizeHotspots(parsed, config);

    return normalized.filter((hotspot) => hotspot.type === "table");
  } catch {
    return [];
  }
}

function readStoredFixedIds() {
  try {
    const stored = window.localStorage.getItem(FIXED_STORAGE_KEY);

    if (!stored) {
      return new Set<string>();
    }

    const parsed = JSON.parse(stored) as unknown;

    if (!Array.isArray(parsed)) {
      return new Set<string>();
    }

    return new Set(parsed.filter((id): id is string => typeof id === "string"));
  } catch {
    return new Set<string>();
  }
}

function getPointFromEvent(container: HTMLElement, clientX: number, clientY: number) {
  const rect = container.getBoundingClientRect();
  const x = ((clientX - rect.left) / rect.width) * 100;
  const y = ((clientY - rect.top) / rect.height) * 100;

  return {
    x: roundPercent(clampMarkerCoordinate(x)),
    y: roundPercent(clampMarkerCoordinate(y)),
  };
}

function getNextId(hotspots: FloorplanHotspot[]) {
  let index = hotspots.filter((hotspot) => hotspot.type === "table").length + 1;
  let id = `table-new-${index}`;

  while (hotspots.some((hotspot) => hotspot.id === id)) {
    index += 1;
    id = `table-new-${index}`;
  }

  return id;
}

function getFirstTableId(hotspots: FloorplanHotspot[]) {
  return hotspots.find((hotspot) => hotspot.type === "table")?.id ?? null;
}

function getDisplayName(hotspot: TableHotspot) {
  return hotspot.tableNumber
    ? `Tisch ${hotspot.tableNumber}`
    : hotspot.label || "Neuer Tisch";
}

function getMarkerText(hotspot: TableHotspot) {
  return hotspot.tableNumber ? String(hotspot.tableNumber) : "+";
}

function shouldAutoReplaceLabel(label: string) {
  return !label.trim() || label === "Neuer Hotspot" || /^Tisch\s+\d+$/i.test(label);
}

function shouldAutoReplaceId(id: string) {
  return /^(t\d+|table-\d+|table-new-\d+|hotspot-\d+-\d+)$/i.test(id);
}

function applyTablePatch(
  hotspot: FloorplanHotspot,
  patch: TableHotspotPatch,
): FloorplanHotspot {
  if (hotspot.type !== "table") {
    return hotspot;
  }

  const tableNumber = hasPatchKey(patch, "tableNumber")
    ? patch.tableNumber
    : hotspot.tableNumber;

  return {
    id: patch.id ?? hotspot.id,
    type: "table",
    ...(tableNumber ? { tableNumber } : {}),
    label: patch.label ?? hotspot.label,
    seats: Math.max(1, Math.round(patch.seats ?? hotspot.seats)),
    zoneId: patch.zoneId ?? hotspot.zoneId,
    x: roundPercent(clampMarkerCoordinate(patch.x ?? hotspot.x)),
    y: roundPercent(clampMarkerCoordinate(patch.y ?? hotspot.y)),
    description: patch.description ?? hotspot.description,
  };
}

function getOutputJson(hotspots: FloorplanHotspot[]) {
  const cleanHotspots = hotspots.map((hotspot) => sanitizeHotspot(hotspot));
  const defaultSelection: Selection =
    cleanHotspots.length > 0
      ? { type: "hotspot", id: cleanHotspots[0].id }
      : { type: "area", id: "window" };

  return JSON.stringify(
    {
      defaultSelection,
      hotspots: cleanHotspots,
    },
    null,
    2,
  );
}

function getDuplicateTableNumbers(tables: TableHotspot[]) {
  const counts = new Map<number, number>();

  tables.forEach((table) => {
    if (!table.tableNumber) {
      return;
    }

    counts.set(table.tableNumber, (counts.get(table.tableNumber) ?? 0) + 1);
  });

  return new Set(
    [...counts.entries()]
      .filter(([, count]) => count > 1)
      .map(([tableNumber]) => tableNumber),
  );
}

function HotspotEditor({ config }: HotspotEditorProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const initialHotspots = useMemo(() => {
    const storedHotspots = readStoredHotspots(config);

    return storedHotspots.length > 0
      ? storedHotspots
      : cloneTableHotspots(config.floorplan.hotspots);
  }, [config]);
  const [hotspots, setHotspots] = useState<FloorplanHotspot[]>(() =>
    initialHotspots,
  );
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    getFirstTableId(initialHotspots),
  );
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [fixedIds, setFixedIds] = useState<Set<string>>(() => readStoredFixedIds());
  const [copyState, setCopyState] = useState("Copy JSON");

  const tableHotspots = useMemo(
    () =>
      hotspots.filter(
        (hotspot): hotspot is TableHotspot => hotspot.type === "table",
      ),
    [hotspots],
  );
  const duplicateTableNumbers = useMemo(
    () => getDuplicateTableNumbers(tableHotspots),
    [tableHotspots],
  );
  const selectedHotspot = useMemo(
    () => tableHotspots.find((hotspot) => hotspot.id === selectedId) ?? null,
    [tableHotspots, selectedId],
  );
  const outputJson = useMemo(() => getOutputJson(hotspots), [hotspots]);
  const selectedLocked = selectedHotspot
    ? fixedIds.has(selectedHotspot.id)
    : false;

  useEffect(() => {
    window.localStorage.setItem(
      HOTSPOT_STORAGE_KEY,
      JSON.stringify(hotspots.map((hotspot) => sanitizeHotspot(hotspot))),
    );
  }, [hotspots]);

  useEffect(() => {
    window.localStorage.setItem(FIXED_STORAGE_KEY, JSON.stringify([...fixedIds]));
  }, [fixedIds]);

  function addTableMarker() {
    const nextHotspot: TableHotspot = {
      id: getNextId(hotspots),
      type: "table",
      label: "",
      seats: 2,
      zoneId: getDefaultZoneId(config),
      x: 50,
      y: 50,
      description: "",
    };

    setHotspots((current) => [...current, nextHotspot]);
    setSelectedId(nextHotspot.id);
  }

  function updateTableHotspot(id: string, patch: TableHotspotPatch) {
    setHotspots((current) =>
      current.map((hotspot) =>
        hotspot.id === id ? applyTablePatch(hotspot, patch) : hotspot,
      ),
    );

    if (patch.id) {
      setFixedIds((current) => {
        if (!current.has(id)) {
          return current;
        }

        const next = new Set(current);
        next.delete(id);
        next.add(patch.id!);
        return next;
      });
      setSelectedId(patch.id);
    }
  }

  function updateSelected(patch: TableHotspotPatch) {
    if (!selectedHotspot) {
      return;
    }

    updateTableHotspot(selectedHotspot.id, patch);
  }

  function updateSelectedTableNumber(value: string) {
    if (!selectedHotspot) {
      return;
    }

    const trimmed = value.trim();
    const tableNumber =
      trimmed === "" ? undefined : Math.max(1, Math.round(Number(trimmed)));

    if (trimmed !== "" && !Number.isFinite(tableNumber)) {
      return;
    }

    const patch: TableHotspotPatch = { tableNumber };

    if (tableNumber) {
      const nextLabel = `Tisch ${tableNumber}`;
      const nextId = `table-${tableNumber}`;

      if (shouldAutoReplaceLabel(selectedHotspot.label)) {
        patch.label = nextLabel;
      }

      if (
        shouldAutoReplaceId(selectedHotspot.id) &&
        !hotspots.some(
          (hotspot) => hotspot.id === nextId && hotspot.id !== selectedHotspot.id,
        )
      ) {
        patch.id = nextId;
      }
    }

    updateSelected(patch);
  }

  function deleteSelected() {
    if (!selectedHotspot) {
      return;
    }

    const confirmed = window.confirm(
      `${getDisplayName(selectedHotspot)} wirklich löschen?`,
    );

    if (!confirmed) {
      return;
    }

    setHotspots((current) =>
      current.filter((hotspot) => hotspot.id !== selectedHotspot.id),
    );
    setFixedIds((current) => {
      const next = new Set(current);
      next.delete(selectedHotspot.id);
      return next;
    });
    setSelectedId(null);
  }

  function resetToConfig() {
    const nextHotspots = cloneTableHotspots(config.floorplan.hotspots);
    setHotspots(nextHotspots);
    setSelectedId(getFirstTableId(nextHotspots));
    setFixedIds(new Set());
  }

  function clearLocalChanges() {
    const confirmed = window.confirm(
      "Alle gesetzten Tischpunkte entfernen?",
    );

    if (!confirmed) {
      return;
    }

    setHotspots([]);
    setSelectedId(null);
    setFixedIds(new Set());
  }

  function toggleFixedSelected() {
    if (!selectedHotspot) {
      return;
    }

    setDraggingId(null);
    setFixedIds((current) => {
      const next = new Set(current);

      if (next.has(selectedHotspot.id)) {
        next.delete(selectedHotspot.id);
      } else {
        next.add(selectedHotspot.id);
      }

      return next;
    });
  }

  async function copyJson() {
    try {
      await navigator.clipboard.writeText(outputJson);
      setCopyState("Copied");
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = outputJson;
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopyState("Copied");
    }

    window.setTimeout(() => setCopyState("Copy JSON"), 1300);
  }

  return (
    <div className={styles.editorShell}>
      <header className={styles.editorHeader}>
        <div>
          <a className={styles.backLink} href="/widget/lindenhof">
            Public widget
          </a>
          <h1>Hotspot Editor</h1>
          <p>{config.restaurant.name}</p>
        </div>
        <div className={styles.headerActions}>
          <button type="button" onClick={addTableMarker}>
            Hinzufügen
          </button>
          <button type="button" onClick={resetToConfig}>
            Reset to config
          </button>
          <button type="button" onClick={clearLocalChanges}>
            Clear local changes
          </button>
          <button type="button" onClick={copyJson}>
            {copyState}
          </button>
        </div>
      </header>

      <main className={styles.workspace}>
        <section className={styles.editorPanel}>
          <div className={styles.canvasCard}>
            <div className={styles.stage} ref={stageRef}>
              <FloorplanArtwork />
              <div className={styles.markerLayer}>
                {tableHotspots.map((hotspot) => {
                  const selected = hotspot.id === selectedHotspot?.id;
                  const dragging = draggingId === hotspot.id;
                  const fixed = fixedIds.has(hotspot.id);
                  const duplicate =
                    hotspot.tableNumber !== undefined &&
                    duplicateTableNumbers.has(hotspot.tableNumber);
                  const markerStyle: CSSProperties = {
                    left: `${hotspot.x}%`,
                    top: `${hotspot.y}%`,
                  };

                  return (
                    <div
                      className={`${styles.markerGroup} ${styles.tableMarkerGroup} ${
                        selected ? styles.markerGroupSelected : ""
                      } ${dragging ? styles.markerGroupDragging : ""} ${
                        duplicate ? styles.markerGroupWarning : ""
                      } ${fixed ? styles.markerGroupFixed : ""
                      }`}
                      key={hotspot.id}
                      style={markerStyle}
                    >
                      <button
                        aria-label={getDisplayName(hotspot)}
                        className={`${styles.markerPin} ${styles.tablePin}`}
                        onPointerCancel={(event) => {
                          event.stopPropagation();
                          setDraggingId(null);
                        }}
                        onPointerDown={(event) => {
                          event.stopPropagation();
                          event.currentTarget.setPointerCapture(event.pointerId);
                          setSelectedId(hotspot.id);
                          if (fixed) {
                            setDraggingId(null);
                            return;
                          }
                          setDraggingId(hotspot.id);
                        }}
                        onPointerMove={(event) => {
                          if (
                            fixed ||
                            draggingId !== hotspot.id ||
                            !stageRef.current
                          ) {
                            return;
                          }

                          const point = getPointFromEvent(
                            stageRef.current,
                            event.clientX,
                            event.clientY,
                          );
                          updateTableHotspot(hotspot.id, point);
                        }}
                        onPointerUp={(event) => {
                          event.stopPropagation();
                          setDraggingId(null);
                        }}
                        title={`${getDisplayName(hotspot)} - ${hotspot.seats} Plätze`}
                        type="button"
                      >
                        {getMarkerText(hotspot)}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <form
            className={styles.hotspotForm}
            onSubmit={(event) => event.preventDefault()}
          >
            <div className={styles.formHeader}>
              <span>Ausgewählter Tisch</span>
              <strong>
                {selectedHotspot ? getDisplayName(selectedHotspot) : "Kein Tisch ausgewählt"}
              </strong>
            </div>

            {selectedHotspot ? (
              <>
                {selectedHotspot.tableNumber &&
                duplicateTableNumbers.has(selectedHotspot.tableNumber) ? (
                  <p className={styles.warning} role="alert">
                    Tisch {selectedHotspot.tableNumber} ist mehrfach vergeben.
                  </p>
                ) : null}

                <div className={styles.lockRow}>
                  <span>{selectedLocked ? "Fixiert" : "Verschiebbar"}</span>
                  <button type="button" onClick={toggleFixedSelected}>
                    {selectedLocked ? "Entfixieren" : "Fixieren"}
                  </button>
                </div>

                <div className={styles.formGrid}>
                  <label>
                    <span>tableNumber</span>
                    <input
                      min="1"
                      type="number"
                      value={selectedHotspot.tableNumber ?? ""}
                      onChange={(event) =>
                        updateSelectedTableNumber(event.target.value)
                      }
                    />
                  </label>

                  <label>
                    <span>seats</span>
                    <input
                      min="1"
                      type="number"
                      value={selectedHotspot.seats}
                      onChange={(event) =>
                        updateSelected({ seats: Number(event.target.value) })
                      }
                    />
                  </label>

                  <label>
                    <span>zoneId</span>
                    <select
                      value={selectedHotspot.zoneId}
                      onChange={(event) =>
                        updateSelected({
                          zoneId: event.target.value as FloorplanAreaId,
                        })
                      }
                    >
                      {config.floorplan.areas.map((area) => (
                        <option key={area.id} value={area.id}>
                          {area.id}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label>
                  <span>label</span>
                  <input
                    value={selectedHotspot.label}
                    onChange={(event) =>
                      updateSelected({ label: event.target.value })
                    }
                  />
                </label>

                <label>
                  <span>description</span>
                  <textarea
                    rows={4}
                    value={selectedHotspot.description}
                    onChange={(event) =>
                      updateSelected({ description: event.target.value })
                    }
                  />
                </label>

                <details className={styles.advancedSection} open>
                  <summary>Koordinaten</summary>
                  <div className={styles.formGrid}>
                    <label>
                      <span>x</span>
                      <input
                        disabled={selectedLocked}
                        max="100"
                        min="0"
                        step="0.01"
                        type="number"
                        value={selectedHotspot.x}
                        onChange={(event) =>
                          updateSelected({
                            x: roundPercent(
                              clampMarkerCoordinate(Number(event.target.value)),
                            ),
                          })
                        }
                      />
                    </label>

                    <label>
                      <span>y</span>
                      <input
                        disabled={selectedLocked}
                        max="100"
                        min="0"
                        step="0.01"
                        type="number"
                        value={selectedHotspot.y}
                        onChange={(event) =>
                          updateSelected({
                            y: roundPercent(
                              clampMarkerCoordinate(Number(event.target.value)),
                            ),
                          })
                        }
                      />
                    </label>

                    <label>
                      <span>id</span>
                      <input
                        value={selectedHotspot.id}
                        onChange={(event) =>
                          updateSelected({ id: event.target.value.trim() })
                        }
                      />
                    </label>
                  </div>
                </details>

                <button
                  className={styles.deleteButton}
                  onClick={deleteSelected}
                  type="button"
                >
                  Tisch löschen
                </button>
              </>
            ) : (
              <p className={styles.emptyState}>
                Wähle einen Tischmarker aus oder füge einen neuen Tisch hinzu.
              </p>
            )}
          </form>
        </section>

        <aside className={styles.jsonPanel}>
          <div className={styles.jsonHeader}>
            <span>Live config JSON</span>
            <button type="button" onClick={copyJson}>
              {copyState}
            </button>
          </div>
          <pre>{outputJson}</pre>
        </aside>
      </main>
    </div>
  );
}

export default HotspotEditor;
