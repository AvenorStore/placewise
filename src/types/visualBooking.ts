export type CustomerIndustry =
  | "restaurant"
  | "tennis"
  | "padel"
  | "camping"
  | "marina";

export type CustomerStatus = "active" | "paused" | "draft" | "archived";

export type Customer = {
  contactEmail?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  createdAt?: string;
  id: string;
  industry: CustomerIndustry;
  name: string;
  status: CustomerStatus;
  updatedAt?: string;
  websiteUrl?: string | null;
};

export type WidgetType =
  | "restaurant_tables"
  | "tennis_courts"
  | "camping_pitches"
  | "marina_berths";

export type WidgetSettings = {
  accentColor: string;
  backgroundColor: string;
  borderRadius: string;
  brandName?: string | null;
  buttonStyle: string;
  createdAt?: string;
  customCss?: string | null;
  customerId: string;
  floorplanId?: string | null;
  fontBody: string;
  fontHeading: string;
  id: string;
  isActive: boolean;
  logoUrl?: string | null;
  markerStyle: string;
  primaryColor: string;
  secondaryColor: string;
  showLogo: boolean;
  textColor: string;
  updatedAt?: string;
  widgetSlug: string;
  widgetType: WidgetType;
};

export type Floorplan = {
  createdAt?: string;
  customerId: string;
  id: string;
  imageHeight?: number | null;
  imageUrl: string;
  imageWidth?: number | null;
  isActive: boolean;
  name: string;
  styleName?: string | null;
  updatedAt?: string;
  version: number;
};

export type BookableItemType = "table" | "court" | "pitch" | "berth";

export type BookableItemStatus = "active" | "inactive" | "maintenance";

export type BookableItem = {
  capacity?: number | null;
  createdAt?: string;
  customerId: string;
  description?: string | null;
  floorplanId: string;
  height?: number | null;
  id: string;
  itemNumber?: number | null;
  itemType: BookableItemType;
  label?: string | null;
  metadata: Record<string, unknown>;
  rotation: number;
  shape: "circle" | "rect" | "square";
  status: BookableItemStatus;
  updatedAt?: string;
  width?: number | null;
  x: number;
  y: number;
  zoneId?: string | null;
};

export type ReservationStatus = "confirmed" | "cancelled";

export type VisualBookingReservation = {
  bookableItemId: string;
  createdAt: string;
  customerId: string;
  date: string;
  email?: string | null;
  endTime: string;
  guestName?: string | null;
  guests: number;
  id: string;
  itemNumber?: number | null;
  notes?: string | null;
  phone?: string | null;
  restaurantId?: string | null;
  startTime: string;
  status: ReservationStatus;
  tableId?: string | null;
  updatedAt?: string | null;
  widgetSlug?: string | null;
};

export type WidgetBundle = {
  customer: Customer;
  floorplan: Floorplan;
  items: BookableItem[];
  widget: WidgetSettings;
};

export type PublicReservationRequest = {
  date: string;
  email?: string;
  endTime: string;
  guestName: string;
  guests: number;
  item: BookableItem;
  notes?: string;
  phone: string;
  startTime: string;
  widget: WidgetSettings;
};

export type IndustryCopy = {
  availabilityNoun: string;
  capacityLabel: string;
  confirmationTitle: string;
  itemNoun: string;
  itemPlural: string;
  itemType: BookableItemType;
  partyLabel: string;
  selectLabel: string;
};
