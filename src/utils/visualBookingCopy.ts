import type {
  BookableItem,
  CustomerIndustry,
  IndustryCopy,
  WidgetSettings,
  WidgetType,
} from "../types/visualBooking";

export const industryOptions: Array<{
  label: string;
  value: CustomerIndustry;
}> = [
  { label: "Restaurant", value: "restaurant" },
  { label: "Tennis", value: "tennis" },
  { label: "Padel", value: "padel" },
  { label: "Camping", value: "camping" },
  { label: "Marina", value: "marina" },
];

export const widgetTypeOptions: Array<{
  label: string;
  value: WidgetType;
}> = [
  { label: "Restaurant tables", value: "restaurant_tables" },
  { label: "Tennis courts", value: "tennis_courts" },
  { label: "Camping pitches", value: "camping_pitches" },
  { label: "Marina berths", value: "marina_berths" },
];

export function getCopyForWidgetType(widgetType: WidgetType): IndustryCopy {
  if (widgetType === "tennis_courts") {
    return {
      availabilityNoun: "Courts",
      capacityLabel: "Spieler",
      confirmationTitle: "Court ist reserviert",
      itemNoun: "Court",
      itemPlural: "Courts",
      itemType: "court",
      partyLabel: "Spieler",
      selectLabel: "Court waehlen",
    };
  }

  if (widgetType === "camping_pitches") {
    return {
      availabilityNoun: "Plaetze",
      capacityLabel: "Gaeste",
      confirmationTitle: "Platz ist reserviert",
      itemNoun: "Platz",
      itemPlural: "Plaetze",
      itemType: "pitch",
      partyLabel: "Gaeste",
      selectLabel: "Platz waehlen",
    };
  }

  if (widgetType === "marina_berths") {
    return {
      availabilityNoun: "Liegeplaetze",
      capacityLabel: "Personen",
      confirmationTitle: "Liegeplatz ist reserviert",
      itemNoun: "Liegeplatz",
      itemPlural: "Liegeplaetze",
      itemType: "berth",
      partyLabel: "Personen",
      selectLabel: "Liegeplatz waehlen",
    };
  }

  return {
    availabilityNoun: "Tische",
    capacityLabel: "Plaetze",
    confirmationTitle: "Tisch ist reserviert",
    itemNoun: "Tisch",
    itemPlural: "Tische",
    itemType: "table",
    partyLabel: "Personen",
    selectLabel: "Tisch waehlen",
  };
}

export function getLabelForItem(
  item: Pick<BookableItem, "itemNumber" | "label">,
  widgetType: WidgetType,
) {
  const copy = getCopyForWidgetType(widgetType);

  if (item.label?.trim()) {
    const label = item.label.trim();
    const genericLabelPattern = new RegExp(
      `^${copy.itemNoun}\\s+\\d+$`,
      "i",
    );

    if (!item.itemNumber || !genericLabelPattern.test(label)) {
      return label;
    }
  }

  return item.itemNumber ? `${copy.itemNoun} ${item.itemNumber}` : copy.itemNoun;
}

export function getMarkerText(item: Pick<BookableItem, "itemNumber" | "label">) {
  if (item.itemNumber) {
    return String(item.itemNumber);
  }

  return item.label?.trim().slice(0, 2).toUpperCase() || "+";
}

export function createDefaultWidgetSettings(
  customerId: string,
  widgetSlug: string,
  widgetType: WidgetType,
  floorplanId?: string | null,
): Omit<WidgetSettings, "createdAt" | "id" | "updatedAt"> {
  return {
    accentColor: "#d7b56d",
    backgroundColor: "#ffffff",
    borderRadius: "8px",
    brandName: "",
    buttonStyle: "solid",
    customCss: "",
    customerId,
    floorplanId: floorplanId ?? null,
    fontBody: "Inter",
    fontHeading: "Inter",
    isActive: true,
    logoUrl: "",
    markerStyle: "numbered_circle",
    primaryColor: "#0f5132",
    secondaryColor: "#17324d",
    showLogo: true,
    textColor: "#102033",
    widgetSlug,
    widgetType,
  };
}
