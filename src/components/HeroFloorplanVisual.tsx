import type { CSSProperties } from "react";
import styles from "./HeroFloorplanVisual.module.css";

const streamPaths = [
  "M92 248 C178 248 238 248 318 244 C392 240 450 224 522 214",
  "M92 248 C172 226 224 184 302 132 C376 82 440 64 522 58",
  "M92 248 C174 272 236 304 316 336 C394 368 456 386 522 378",
  "M92 248 C174 252 248 254 330 252 C402 250 462 246 522 246",
  "M92 248 C164 210 224 110 306 60 C382 14 446 18 522 34",
  "M92 248 C166 300 224 412 310 452 C386 486 452 460 522 430",
  "M92 248 C180 238 246 220 320 198 C390 178 456 152 522 130",
];

const finePaths = [
  "M148 224 C242 230 330 224 522 184",
  "M150 274 C250 266 340 268 522 270",
  "M156 304 C252 300 346 316 522 342",
  "M160 190 C248 194 344 176 522 92",
  "M164 350 C246 354 350 388 522 402",
];

const wallPaths = [
  "M0 0 H330 V320 H282 V354 H184 V320 H112 V282 H0 Z",
  "M0 126 H108 V0",
  "M108 68 H198 V0",
  "M198 0 V194 H330",
  "M258 194 V320",
  "M0 250 H142 V320",
  "M258 62 H330",
  "M258 126 H330",
  "M258 194 H330",
  "M282 320 V254 H330",
  "M184 320 V354",
  "M112 282 H184",
  "M36 206 H154 Q184 206 184 238 V286 H36 Z",
  "M36 206 V286",
  "M72 206 V286",
  "M108 206 V286",
  "M144 206 V286",
];

const detailPaths = [
  "M24 26 H82",
  "M24 50 H82",
  "M24 74 H82",
  "M24 98 H82",
  "M126 24 H178",
  "M126 48 H178",
  "M126 104 H178",
  "M126 128 H178",
  "M218 28 H242",
  "M218 52 H242",
  "M218 76 H242",
  "M24 154 H82",
  "M24 178 H82",
  "M214 224 H246",
  "M214 248 H246",
  "M214 272 H246",
  "M286 222 H318",
  "M286 246 H318",
  "M204 336 H254",
  "M24 304 H92",
  "M204 166 H246",
  "M286 286 H318",
];

const brightSegments = [
  "M18 0 H90",
  "M188 0 H252",
  "M292 0 H330",
  "M330 74 V130",
  "M330 224 V286",
  "M210 354 H264",
  "M118 320 H174",
  "M0 236 V274",
  "M0 126 H44",
];

const doorPaths = [
  "M184 320 A34 34 0 0 1 218 354",
  "M330 254 A44 44 0 0 0 286 298",
  "M0 126 A36 36 0 0 0 36 90",
  "M282 320 A36 36 0 0 0 246 284",
];

const tables = [
  { x: 244, y: 34, delay: 1.12 },
  { x: 292, y: 34, delay: 1.2 },
  { x: 244, y: 112, delay: 1.28 },
  { x: 292, y: 112, delay: 1.36 },
  { x: 236, y: 252, delay: 1.44 },
  { x: 292, y: 252, delay: 1.52 },
  { x: 174, y: 126, delay: 1.6 },
];

const smallTables = [
  { x: 198, y: 214, delay: 1.66 },
  { x: 204, y: 292, delay: 1.72 },
  { x: 264, y: 292, delay: 1.78 },
  { x: 82, y: 158, delay: 1.84 },
];

const planNodes = [
  { cx: 0, cy: 126, delay: 0.86 },
  { cx: 0, cy: 250, delay: 0.98 },
  { cx: 108, cy: 68, delay: 1.1 },
  { cx: 198, cy: 194, delay: 1.24 },
  { cx: 258, cy: 126, delay: 1.38 },
  { cx: 330, cy: 194, delay: 1.52 },
  { cx: 282, cy: 320, delay: 1.66 },
  { cx: 184, cy: 320, delay: 1.8 },
  { cx: 330, cy: 320, delay: 1.94 },
  { cx: 258, cy: 0, delay: 2.08 },
];

const streamNodes = [
  { cx: 126, cy: 248, delay: 0.12 },
  { cx: 190, cy: 244, delay: 0.24 },
  { cx: 266, cy: 248, delay: 0.36 },
  { cx: 344, cy: 246, delay: 0.5 },
  { cx: 430, cy: 244, delay: 0.64 },
  { cx: 268, cy: 146, delay: 0.62 },
  { cx: 292, cy: 354, delay: 0.74 },
  { cx: 384, cy: 88, delay: 0.84 },
  { cx: 402, cy: 416, delay: 0.94 },
];

function cssDelay(seconds: number): CSSProperties {
  return { "--delay": `${seconds}s` } as CSSProperties;
}

function DiningTable({
  x,
  y,
  delay,
}: {
  x: number;
  y: number;
  delay: number;
}) {
  return (
    <g className={styles.tableGroup} style={cssDelay(delay)}>
      <rect className={styles.tableTop} height="24" pathLength={1} rx="4" width="30" x={x} y={y} />
      <rect className={styles.seat} height="6" pathLength={1} rx="2" width="7" x={x + 1} y={y - 10} />
      <rect className={styles.seat} height="6" pathLength={1} rx="2" width="7" x={x + 11.5} y={y - 10} />
      <rect className={styles.seat} height="6" pathLength={1} rx="2" width="7" x={x + 22} y={y - 10} />
      <rect className={styles.seat} height="6" pathLength={1} rx="2" width="7" x={x + 1} y={y + 28} />
      <rect className={styles.seat} height="6" pathLength={1} rx="2" width="7" x={x + 11.5} y={y + 28} />
      <rect className={styles.seat} height="6" pathLength={1} rx="2" width="7" x={x + 22} y={y + 28} />
      <rect className={styles.seat} height="7" pathLength={1} rx="2" width="6" x={x - 10} y={y + 8.5} />
      <rect className={styles.seat} height="7" pathLength={1} rx="2" width="6" x={x + 34} y={y + 8.5} />
    </g>
  );
}

function SmallTable({
  x,
  y,
  delay,
}: {
  x: number;
  y: number;
  delay: number;
}) {
  return (
    <g className={styles.smallTableGroup} style={cssDelay(delay)}>
      <rect className={styles.smallTableTop} height="19" pathLength={1} rx="3" width="22" x={x} y={y} />
      <rect className={styles.seat} height="6" pathLength={1} rx="2" width="6" x={x - 9} y={y + 6.5} />
      <rect className={styles.seat} height="6" pathLength={1} rx="2" width="6" x={x + 25} y={y + 6.5} />
      <rect className={styles.seat} height="6" pathLength={1} rx="2" width="6" x={x + 3} y={y - 9} />
      <rect className={styles.seat} height="6" pathLength={1} rx="2" width="6" x={x + 13} y={y - 9} />
      <rect className={styles.seat} height="6" pathLength={1} rx="2" width="6" x={x + 3} y={y + 22} />
      <rect className={styles.seat} height="6" pathLength={1} rx="2" width="6" x={x + 13} y={y + 22} />
    </g>
  );
}

function HeroFloorplanVisual() {
  return (
    <svg
      aria-hidden="true"
      className={styles.visual}
      focusable="false"
      preserveAspectRatio="xMidYMid meet"
      viewBox="0 0 900 500"
    >
      <defs>
        <linearGradient id="hero-stream" x1="0%" x2="100%" y1="0%" y2="0%">
          <stop offset="0%" stopColor="rgba(217, 177, 121, 0)" />
          <stop offset="45%" stopColor="rgba(217, 177, 121, 0.38)" />
          <stop offset="76%" stopColor="rgba(255, 248, 223, 1)" />
          <stop offset="100%" stopColor="rgba(217, 177, 121, 0.08)" />
        </linearGradient>
        <filter colorInterpolationFilters="sRGB" height="220%" id="hero-glow" width="220%" x="-60%" y="-60%">
          <feGaussianBlur stdDeviation="2.2" />
          <feColorMatrix values="1 0 0 0 1  0 1 0 0 0.74  0 0 1 0 0.36  0 0 0 0.72 0" />
          <feMerge>
            <feMergeNode />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter colorInterpolationFilters="sRGB" height="170%" id="plan-halo" width="170%" x="-35%" y="-35%">
          <feGaussianBlur stdDeviation="1.1" />
          <feColorMatrix values="1 0 0 0 1  0 1 0 0 0.76  0 0 1 0 0.38  0 0 0 0.32 0" />
          <feMerge>
            <feMergeNode />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <g className={styles.streamNetwork}>
        {finePaths.map((path, index) => (
          <path className={styles.fineStream} d={path} key={path} style={cssDelay(0.32 + index * 0.08)} />
        ))}

        {streamPaths.map((path, index) => (
          <g key={path} style={cssDelay(index * 0.09)}>
            <path className={styles.streamTrace} d={path} />
            <path className={styles.streamPulse} d={path} />
          </g>
        ))}

        {streamNodes.map((node) => (
          <circle className={styles.streamNode} key={`${node.cx}-${node.cy}`} r="2.25" style={cssDelay(node.delay)} {...node} />
        ))}
      </g>

      <g className={styles.floorplan} transform="translate(522 58)">
        <path className={styles.planPlate} d="M-10 -12 H346 V372 H176 V338 H104 V300 H-10 Z" />

        {wallPaths.map((path, index) => (
          <path
            className={styles.wallHalo}
            d={path}
            key={`halo-${path}`}
            pathLength={1}
            style={cssDelay(0.68 + index * 0.048)}
          />
        ))}
        {wallPaths.map((path, index) => (
          <path
            className={styles.wallLine}
            d={path}
            key={path}
            pathLength={1}
            style={cssDelay(0.68 + index * 0.048)}
          />
        ))}

        {detailPaths.map((path, index) => (
          <path className={styles.detailLine} d={path} key={path} pathLength={1} style={cssDelay(1.08 + index * 0.024)} />
        ))}

        {brightSegments.map((path, index) => (
          <path className={styles.brightSegment} d={path} key={path} pathLength={1} style={cssDelay(1.22 + index * 0.034)} />
        ))}

        {doorPaths.map((path, index) => (
          <path className={styles.doorSwing} d={path} key={path} pathLength={1} style={cssDelay(1.62 + index * 0.08)} />
        ))}

        {tables.map((table) => (
          <DiningTable key={`${table.x}-${table.y}`} {...table} />
        ))}

        {smallTables.map((table) => (
          <SmallTable key={`${table.x}-${table.y}`} {...table} />
        ))}

        <g className={styles.booths} style={cssDelay(1.64)}>
          <rect height="21" pathLength={1} rx="4" width="50" x="52" y="38" />
          <rect height="21" pathLength={1} rx="4" width="50" x="52" y="78" />
          <rect height="21" pathLength={1} rx="4" width="50" x="52" y="118" />
        </g>

        <g className={styles.barStools} style={cssDelay(1.86)}>
          {[62, 86, 110, 134, 158].map((cx) => (
            <circle cx={cx} cy="198" key={cx} pathLength={1} r="2.7" />
          ))}
          {[34, 56, 78, 100, 122].map((cx) => (
            <circle cx={cx} cy="308" key={cx} pathLength={1} r="2.7" />
          ))}
        </g>

        {planNodes.map((node) => (
          <circle className={styles.planNode} key={`${node.cx}-${node.cy}`} r="2.7" style={cssDelay(node.delay)} {...node} />
        ))}
      </g>
    </svg>
  );
}

export default HeroFloorplanVisual;
