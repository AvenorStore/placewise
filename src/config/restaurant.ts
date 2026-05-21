export type FloorplanAreaId =
  | "window"
  | "main-room"
  | "terrace"
  | "quiet";

export type Selection =
  | {
      type: "area";
      id: FloorplanAreaId;
    }
  | {
      type: "hotspot";
      id: string;
    };

export type FloorplanArea = {
  id: FloorplanAreaId;
  label: string;
  shortLabel: string;
  description: string;
  atmosphere: string;
  bestFor: string;
  fill: string;
  accent: string;
  polygon: string;
};

export type FloorplanHotspot = {
  id: string;
  label: string;
  zoneId: FloorplanAreaId;
  x: number;
  y: number;
  description: string;
} & (
  | {
      type: "table";
      tableNumber?: number;
      seats: number;
    }
  | {
      type: "zone";
      seats?: number;
      width: number;
      height: number;
      shape: "circle" | "rect";
    }
);

export type RestaurantConfig = {
  restaurant: {
    id: string;
    name: string;
    type: string;
    address: string;
    phone: string;
    email: string;
    intro: string;
    heroTitle: string;
    heroText: string;
  };
  floorplan: {
    defaultSelection: Selection;
    areas: FloorplanArea[];
    hotspots: FloorplanHotspot[];
  };
};

export const HOTSPOT_STORAGE_KEY = "lindenhof-table-marker-editor-v2";

export const restaurantConfig: RestaurantConfig = {
  restaurant: {
    id: "wirtshaus-lindenhof",
    name: "Wirtshaus Lindenhof",
    type: "Restaurant & Gasthof",
    address: "Dorfstraße 12, 83229 Aschau",
    phone: "+49 8052 1234",
    email: "servus@lindenhof-aschau.de",
    intro:
      "Ein warmer Gastraum, ehrliche Küche und Plätze, die zum Anlass passen.",
    heroTitle: "Reserviere deinen Lieblingsplatz im Lindenhof.",
    heroText:
      "Wähle einen Bereich oder direkt einen Tisch auf dem illustrierten Plan und sende eine unverbindliche Anfrage an unser Team.",
  },
  floorplan: {
    defaultSelection: {
      type: "hotspot",
      id: "table-1",
    },
    areas: [
      {
        id: "window",
        label: "Fensterplätze",
        shortLabel: "Fenster",
        description:
          "Helle Plätze entlang der großen Fensterfront mit Blick zur Dorfstraße.",
        atmosphere: "Licht, Holz, ruhige Bewegung",
        bestFor: "Mittagessen, Kaffee, kleine Runden",
        fill: "#f4dfb9",
        accent: "#a85437",
        polygon: "90,92 396,92 396,306 90,306",
      },
      {
        id: "main-room",
        label: "Gaststube",
        shortLabel: "Stube",
        description:
          "Der lebendige Mittelpunkt des Hauses mit klassischem Wirtshausgefühl.",
        atmosphere: "Gesellig, warm, nah am Service",
        bestFor: "Abendessen, Familien, Stammtisch",
        fill: "#ead2a7",
        accent: "#294f3d",
        polygon: "412,104 718,104 718,522 412,522",
      },
      {
        id: "terrace",
        label: "Terrasse",
        shortLabel: "Terrasse",
        description:
          "Überdachte Außenplätze mit Kräuterkübeln, Holzdeck und Abendsonne.",
        atmosphere: "Frisch, offen, unkompliziert",
        bestFor: "Sommerabende, Aperitif, Gruppen",
        fill: "#d9dec1",
        accent: "#586b45",
        polygon: "748,88 930,88 930,588 748,588",
      },
      {
        id: "quiet",
        label: "Ruhiger Bereich",
        shortLabel: "Ruhig",
        description:
          "Etwas abgesetzt, mit weicherem Licht und mehr Abstand zwischen den Tischen.",
        atmosphere: "Diskret, entspannt, gelassen",
        bestFor: "Gespräche, Date Night, Geschäftessen",
        fill: "#f1d2bd",
        accent: "#9d5039",
        polygon: "92,352 396,352 396,586 92,586",
      },
    ],
    hotspots: [
      {
        id: "zone-window",
        label: "Fensterplätze",
        type: "zone",
        seats: 0,
        zoneId: "window",
        x: 24.3,
        y: 28.43,
        width: 30.6,
        height: 30.57,
        shape: "rect",
        description:
          "Helle Plätze entlang der großen Fensterfront mit Blick zur Dorfstraße.",
      },
      {
        id: "zone-main-room",
        label: "Gaststube",
        type: "zone",
        seats: 0,
        zoneId: "main-room",
        x: 56.5,
        y: 44.71,
        width: 30.6,
        height: 59.71,
        shape: "rect",
        description:
          "Der lebendige Mittelpunkt des Hauses mit klassischem Wirtshausgefühl.",
      },
      {
        id: "zone-terrace",
        label: "Terrasse",
        type: "zone",
        seats: 0,
        zoneId: "terrace",
        x: 83.9,
        y: 48.29,
        width: 18.2,
        height: 71.43,
        shape: "rect",
        description:
          "Überdachte Außenplätze mit Kräuterkübeln, Holzdeck und Abendsonne.",
      },
      {
        id: "zone-quiet",
        label: "Ruhiger Bereich",
        type: "zone",
        seats: 0,
        zoneId: "quiet",
        x: 24.4,
        y: 67,
        width: 30.4,
        height: 33.43,
        shape: "rect",
        description:
          "Etwas abgesetzt, mit weicherem Licht und mehr Abstand zwischen den Tischen.",
      },
      {
        id: "table-1",
        type: "table",
        tableNumber: 1,
        label: "Tisch 1",
        seats: 6,
        zoneId: "main-room",
        x: 29.2,
        y: 14.77,
        description: "Grosser Tisch im oberen Gastraum.",
      },
      {
        id: "table-2",
        type: "table",
        tableNumber: 2,
        label: "Tisch 2",
        seats: 6,
        zoneId: "main-room",
        x: 47.67,
        y: 14.77,
        description: "Grosser Tisch mittig im oberen Gastraum.",
      },
      {
        id: "table-3",
        type: "table",
        tableNumber: 3,
        label: "Tisch 3",
        seats: 6,
        zoneId: "main-room",
        x: 63.88,
        y: 14.77,
        description: "Grosser Tisch im rechten oberen Gastraum.",
      },
      {
        id: "table-4",
        type: "table",
        tableNumber: 4,
        label: "Tisch 4",
        seats: 6,
        zoneId: "main-room",
        x: 91.45,
        y: 16.58,
        description: "Runder Tisch im hellen rechten Bereich.",
      },
      {
        id: "table-5",
        type: "table",
        tableNumber: 5,
        label: "Tisch 5",
        seats: 6,
        zoneId: "main-room",
        x: 31.64,
        y: 40.6,
        description: "Tisch im linken mittleren Gastraum.",
      },
      {
        id: "table-6",
        type: "table",
        tableNumber: 6,
        label: "Tisch 6",
        seats: 6,
        zoneId: "main-room",
        x: 46.35,
        y: 40.6,
        description: "Tisch im Zentrum des Gastraums.",
      },
      {
        id: "table-7",
        type: "table",
        tableNumber: 7,
        label: "Tisch 7",
        seats: 6,
        zoneId: "main-room",
        x: 60.17,
        y: 40.6,
        description: "Tisch im rechten mittleren Gastraum.",
      },
      {
        id: "table-8",
        type: "table",
        tableNumber: 8,
        label: "Tisch 8",
        seats: 8,
        zoneId: "quiet",
        x: 14.95,
        y: 68.65,
        description: "Grosser runder Tisch im linken ruhigen Bereich.",
      },
      {
        id: "table-9",
        type: "table",
        tableNumber: 9,
        label: "Tisch 9",
        seats: 4,
        zoneId: "main-room",
        x: 64.77,
        y: 69.82,
        description: "Kompakter Tisch im unteren Gastraum.",
      },
      {
        id: "table-10",
        type: "table",
        tableNumber: 10,
        label: "Tisch 10",
        seats: 6,
        zoneId: "quiet",
        x: 90.31,
        y: 68.33,
        description: "Runder Tisch im separaten rechten Bereich.",
      },
    ],
  },
};
