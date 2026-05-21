import {
  getAuthenticatedApiHeaders,
  getPublicApiHeaders,
  getRestUrl,
  isSupabaseConfigured,
  readSupabaseError,
} from "./supabaseClient";
import type {
  BookableItem,
  Customer,
  Floorplan,
  PublicReservationRequest,
  VisualBookingReservation,
  WidgetBundle,
  WidgetSettings,
} from "../types/visualBooking";

type CustomerRow = {
  contact_email?: string | null;
  contact_name?: string | null;
  contact_phone?: string | null;
  created_at?: string;
  id: string;
  industry: Customer["industry"];
  name: string;
  status: Customer["status"];
  updated_at?: string;
  website_url?: string | null;
};

type WidgetRow = {
  accent_color: string;
  background_color: string;
  border_radius: string;
  brand_name?: string | null;
  button_style: string;
  created_at?: string;
  custom_css?: string | null;
  customer_id: string;
  floorplan_id?: string | null;
  font_body: string;
  font_heading: string;
  id: string;
  is_active: boolean;
  logo_url?: string | null;
  marker_style: string;
  primary_color: string;
  secondary_color: string;
  show_logo: boolean;
  text_color: string;
  updated_at?: string;
  widget_slug: string;
  widget_type: WidgetSettings["widgetType"];
};

type FloorplanRow = {
  created_at?: string;
  customer_id: string;
  id: string;
  image_height?: number | null;
  image_url: string;
  image_width?: number | null;
  is_active: boolean;
  name: string;
  style_name?: string | null;
  updated_at?: string;
  version: number;
};

type BookableItemRow = {
  capacity?: number | null;
  created_at?: string;
  customer_id: string;
  description?: string | null;
  floorplan_id: string;
  height?: number | null;
  id: string;
  item_number?: number | null;
  item_type: BookableItem["itemType"];
  label?: string | null;
  metadata?: Record<string, unknown> | null;
  rotation?: number | null;
  shape?: BookableItem["shape"] | null;
  status: BookableItem["status"];
  updated_at?: string;
  width?: number | null;
  x: number | string;
  y: number | string;
  zone_id?: string | null;
};

type ReservationRow = {
  bookable_item_id?: string | null;
  created_at: string;
  customer_id?: string | null;
  email?: string | null;
  end_time: string;
  guest_name?: string | null;
  id: string;
  item_number?: number | null;
  notes?: string | null;
  party_size: number;
  phone?: string | null;
  reservation_date: string;
  restaurant_id?: string | null;
  start_time: string;
  status?: "confirmed" | "cancelled";
  table_id?: string | null;
  table_number?: number | null;
  updated_at?: string | null;
  widget_slug?: string | null;
};

export type CustomerInput = Omit<Customer, "createdAt" | "updatedAt">;

export type WidgetInput = Omit<WidgetSettings, "createdAt" | "id" | "updatedAt">;

export type FloorplanInput = Omit<Floorplan, "createdAt" | "id" | "updatedAt">;

export type BookableItemInput = Omit<BookableItem, "createdAt" | "updatedAt">;

export type DashboardReservationInput = {
  accessToken: string;
  customerId: string;
  date: string;
  email?: string;
  endTime: string;
  guestName: string;
  guests: number;
  item: BookableItem;
  notes?: string;
  phone: string;
  startTime: string;
  widgetSlug?: string | null;
};

function normalizeTime(time: string) {
  return time.slice(0, 5);
}

function toNumber(value: number | string | null | undefined, fallback = 0) {
  const numberValue =
    typeof value === "string" ? Number(value) : value ?? fallback;
  return Number.isFinite(numberValue) ? Number(numberValue) : fallback;
}

function stripUndefined<T extends Record<string, unknown>>(value: T) {
  return Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry !== undefined),
  );
}

function hasOwn<T extends object, K extends PropertyKey>(
  value: T,
  key: K,
): value is T & Record<K, unknown> {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function mapCustomer(row: CustomerRow): Customer {
  return {
    contactEmail: row.contact_email ?? null,
    contactName: row.contact_name ?? null,
    contactPhone: row.contact_phone ?? null,
    createdAt: row.created_at,
    id: row.id,
    industry: row.industry,
    name: row.name,
    status: row.status,
    updatedAt: row.updated_at,
    websiteUrl: row.website_url ?? null,
  };
}

function mapWidget(row: WidgetRow): WidgetSettings {
  return {
    accentColor: row.accent_color,
    backgroundColor: row.background_color,
    borderRadius: row.border_radius,
    brandName: row.brand_name ?? null,
    buttonStyle: row.button_style,
    createdAt: row.created_at,
    customCss: row.custom_css ?? null,
    customerId: row.customer_id,
    floorplanId: row.floorplan_id ?? null,
    fontBody: row.font_body,
    fontHeading: row.font_heading,
    id: row.id,
    isActive: row.is_active,
    logoUrl: row.logo_url ?? null,
    markerStyle: row.marker_style,
    primaryColor: row.primary_color,
    secondaryColor: row.secondary_color,
    showLogo: row.show_logo,
    textColor: row.text_color,
    updatedAt: row.updated_at,
    widgetSlug: row.widget_slug,
    widgetType: row.widget_type,
  };
}

function mapFloorplan(row: FloorplanRow): Floorplan {
  return {
    createdAt: row.created_at,
    customerId: row.customer_id,
    id: row.id,
    imageHeight: row.image_height ?? null,
    imageUrl: row.image_url,
    imageWidth: row.image_width ?? null,
    isActive: row.is_active,
    name: row.name,
    styleName: row.style_name ?? null,
    updatedAt: row.updated_at,
    version: row.version,
  };
}

function mapBookableItem(row: BookableItemRow): BookableItem {
  return {
    capacity: row.capacity ?? null,
    createdAt: row.created_at,
    customerId: row.customer_id,
    description: row.description ?? null,
    floorplanId: row.floorplan_id,
    height: row.height ?? null,
    id: row.id,
    itemNumber: row.item_number ?? null,
    itemType: row.item_type,
    label: row.label ?? null,
    metadata: row.metadata ?? {},
    rotation: row.rotation ?? 0,
    shape: row.shape ?? "circle",
    status: row.status,
    updatedAt: row.updated_at,
    width: row.width ?? null,
    x: toNumber(row.x, 50),
    y: toNumber(row.y, 50),
    zoneId: row.zone_id ?? null,
  };
}

function mapReservation(row: ReservationRow): VisualBookingReservation {
  return {
    bookableItemId: row.bookable_item_id ?? row.table_id ?? "",
    createdAt: row.created_at,
    customerId: row.customer_id ?? row.restaurant_id ?? "",
    date: row.reservation_date,
    email: row.email ?? null,
    endTime: normalizeTime(row.end_time),
    guestName: row.guest_name ?? null,
    guests: row.party_size,
    id: row.id,
    itemNumber: row.item_number ?? row.table_number ?? null,
    notes: row.notes ?? null,
    phone: row.phone ?? null,
    restaurantId: row.restaurant_id ?? null,
    startTime: normalizeTime(row.start_time),
    status: row.status ?? "confirmed",
    tableId: row.table_id ?? null,
    updatedAt: row.updated_at ?? null,
    widgetSlug: row.widget_slug ?? null,
  };
}

function customerPayload(customer: Partial<CustomerInput>) {
  return stripUndefined({
    contact_email: hasOwn(customer, "contactEmail")
      ? customer.contactEmail ?? null
      : undefined,
    contact_name: hasOwn(customer, "contactName")
      ? customer.contactName ?? null
      : undefined,
    contact_phone: hasOwn(customer, "contactPhone")
      ? customer.contactPhone ?? null
      : undefined,
    id: customer.id,
    industry: customer.industry,
    name: customer.name,
    status: customer.status,
    website_url: hasOwn(customer, "websiteUrl")
      ? customer.websiteUrl ?? null
      : undefined,
  });
}

function widgetPayload(widget: Partial<WidgetInput>) {
  return stripUndefined({
    accent_color: widget.accentColor,
    background_color: widget.backgroundColor,
    border_radius: widget.borderRadius,
    brand_name: hasOwn(widget, "brandName")
      ? widget.brandName ?? null
      : undefined,
    button_style: widget.buttonStyle,
    custom_css: hasOwn(widget, "customCss")
      ? widget.customCss ?? null
      : undefined,
    customer_id: widget.customerId,
    floorplan_id: hasOwn(widget, "floorplanId")
      ? widget.floorplanId ?? null
      : undefined,
    font_body: widget.fontBody,
    font_heading: widget.fontHeading,
    is_active: widget.isActive,
    logo_url: hasOwn(widget, "logoUrl") ? widget.logoUrl ?? null : undefined,
    marker_style: widget.markerStyle,
    primary_color: widget.primaryColor,
    secondary_color: widget.secondaryColor,
    show_logo: widget.showLogo,
    text_color: widget.textColor,
    widget_slug: widget.widgetSlug,
    widget_type: widget.widgetType,
  });
}

function floorplanPayload(floorplan: Partial<FloorplanInput>) {
  return stripUndefined({
    customer_id: floorplan.customerId,
    image_height: hasOwn(floorplan, "imageHeight")
      ? floorplan.imageHeight ?? null
      : undefined,
    image_url: floorplan.imageUrl,
    image_width: hasOwn(floorplan, "imageWidth")
      ? floorplan.imageWidth ?? null
      : undefined,
    is_active: floorplan.isActive,
    name: floorplan.name,
    style_name: hasOwn(floorplan, "styleName")
      ? floorplan.styleName ?? null
      : undefined,
    version: floorplan.version,
  });
}

function bookableItemPayload(item: Partial<BookableItemInput>) {
  return stripUndefined({
    capacity: hasOwn(item, "capacity") ? item.capacity ?? null : undefined,
    customer_id: item.customerId,
    description: hasOwn(item, "description")
      ? item.description ?? null
      : undefined,
    floorplan_id: item.floorplanId,
    height: hasOwn(item, "height") ? item.height ?? null : undefined,
    id: item.id,
    item_number: hasOwn(item, "itemNumber")
      ? item.itemNumber ?? null
      : undefined,
    item_type: item.itemType,
    label: hasOwn(item, "label") ? item.label ?? null : undefined,
    metadata: hasOwn(item, "metadata") ? item.metadata ?? {} : undefined,
    rotation: hasOwn(item, "rotation") ? item.rotation ?? 0 : undefined,
    shape: hasOwn(item, "shape") ? item.shape ?? "circle" : undefined,
    status: item.status,
    width: hasOwn(item, "width") ? item.width ?? null : undefined,
    x: item.x,
    y: item.y,
    zone_id: hasOwn(item, "zoneId") ? item.zoneId ?? null : undefined,
  });
}

async function fetchRows<T>(
  path: string,
  headers: Record<string, string>,
  fallback: string,
) {
  const response = await fetch(getRestUrl(path), { headers });

  if (!response.ok) {
    throw new Error(await readSupabaseError(response, fallback));
  }

  return (await response.json()) as T[];
}

async function writeRows<T>(
  path: string,
  accessToken: string,
  method: "POST" | "PATCH" | "DELETE",
  body: Record<string, unknown> | null,
  fallback: string,
) {
  const response = await fetch(getRestUrl(path), {
    body: body ? JSON.stringify(body) : undefined,
    headers: {
      ...getAuthenticatedApiHeaders(accessToken),
      Prefer: "return=representation",
    },
    method,
  });

  if (!response.ok) {
    throw new Error(await readSupabaseError(response, fallback));
  }

  if (method === "DELETE" || response.status === 204) {
    return [] as T[];
  }

  return (await response.json().catch(() => [])) as T[];
}

export function isVisualBookingApiConfigured() {
  return isSupabaseConfigured();
}

export function slugifyId(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export async function getAdminCustomers(accessToken: string) {
  const query = new URLSearchParams();
  query.set("select", "*");
  query.set("order", "created_at.desc");

  const rows = await fetchRows<CustomerRow>(
    `customers?${query}`,
    getAuthenticatedApiHeaders(accessToken),
    "Kunden konnten nicht geladen werden.",
  );
  return rows.map(mapCustomer);
}

export async function createCustomer(
  accessToken: string,
  customer: CustomerInput,
) {
  const rows = await writeRows<CustomerRow>(
    "customers",
    accessToken,
    "POST",
    customerPayload(customer),
    "Kunde konnte nicht gespeichert werden.",
  );
  return rows[0] ? mapCustomer(rows[0]) : null;
}

export async function updateCustomer(
  accessToken: string,
  id: string,
  customer: Partial<CustomerInput>,
) {
  const query = new URLSearchParams();
  query.set("id", `eq.${id}`);

  const rows = await writeRows<CustomerRow>(
    `customers?${query}`,
    accessToken,
    "PATCH",
    customerPayload(customer),
    "Kunde konnte nicht aktualisiert werden.",
  );
  return rows[0] ? mapCustomer(rows[0]) : null;
}

export async function getWidgets(accessToken: string, customerId?: string) {
  const query = new URLSearchParams();
  query.set("select", "*");
  query.set("order", "created_at.desc");
  if (customerId) {
    query.set("customer_id", `eq.${customerId}`);
  }

  const rows = await fetchRows<WidgetRow>(
    `widget_settings?${query}`,
    getAuthenticatedApiHeaders(accessToken),
    "Widgets konnten nicht geladen werden.",
  );
  return rows.map(mapWidget);
}

export async function createWidget(
  accessToken: string,
  widget: WidgetInput,
) {
  const rows = await writeRows<WidgetRow>(
    "widget_settings",
    accessToken,
    "POST",
    widgetPayload(widget),
    "Widget konnte nicht gespeichert werden.",
  );
  return rows[0] ? mapWidget(rows[0]) : null;
}

export async function updateWidget(
  accessToken: string,
  id: string,
  widget: Partial<WidgetInput>,
) {
  const query = new URLSearchParams();
  query.set("id", `eq.${id}`);

  const rows = await writeRows<WidgetRow>(
    `widget_settings?${query}`,
    accessToken,
    "PATCH",
    widgetPayload(widget),
    "Widget konnte nicht aktualisiert werden.",
  );
  return rows[0] ? mapWidget(rows[0]) : null;
}

export async function getFloorplans(accessToken: string, customerId?: string) {
  const query = new URLSearchParams();
  query.set("select", "*");
  query.set("order", "created_at.desc");
  if (customerId) {
    query.set("customer_id", `eq.${customerId}`);
  }

  const rows = await fetchRows<FloorplanRow>(
    `floorplans?${query}`,
    getAuthenticatedApiHeaders(accessToken),
    "Floorplans konnten nicht geladen werden.",
  );
  return rows.map(mapFloorplan);
}

export async function createFloorplan(
  accessToken: string,
  floorplan: FloorplanInput,
) {
  const rows = await writeRows<FloorplanRow>(
    "floorplans",
    accessToken,
    "POST",
    floorplanPayload(floorplan),
    "Floorplan konnte nicht gespeichert werden.",
  );
  return rows[0] ? mapFloorplan(rows[0]) : null;
}

export async function updateFloorplan(
  accessToken: string,
  id: string,
  floorplan: Partial<FloorplanInput>,
) {
  const query = new URLSearchParams();
  query.set("id", `eq.${id}`);

  const rows = await writeRows<FloorplanRow>(
    `floorplans?${query}`,
    accessToken,
    "PATCH",
    floorplanPayload(floorplan),
    "Floorplan konnte nicht aktualisiert werden.",
  );
  return rows[0] ? mapFloorplan(rows[0]) : null;
}

export async function getBookableItems(
  accessToken: string,
  floorplanId?: string,
) {
  const query = new URLSearchParams();
  query.set("select", "*");
  query.set("order", "item_number.asc,label.asc");
  if (floorplanId) {
    query.set("floorplan_id", `eq.${floorplanId}`);
  }

  const rows = await fetchRows<BookableItemRow>(
    `bookable_items?${query}`,
    getAuthenticatedApiHeaders(accessToken),
    "Bookable Items konnten nicht geladen werden.",
  );
  return rows.map(mapBookableItem);
}

export async function createBookableItem(
  accessToken: string,
  item: BookableItemInput,
) {
  const rows = await writeRows<BookableItemRow>(
    "bookable_items",
    accessToken,
    "POST",
    bookableItemPayload(item),
    "Item konnte nicht gespeichert werden.",
  );
  return rows[0] ? mapBookableItem(rows[0]) : null;
}

export async function updateBookableItem(
  accessToken: string,
  id: string,
  item: Partial<BookableItemInput>,
) {
  const query = new URLSearchParams();
  query.set("id", `eq.${id}`);

  const rows = await writeRows<BookableItemRow>(
    `bookable_items?${query}`,
    accessToken,
    "PATCH",
    bookableItemPayload(item),
    "Item konnte nicht aktualisiert werden.",
  );
  return rows[0] ? mapBookableItem(rows[0]) : null;
}

export async function deleteBookableItem(accessToken: string, id: string) {
  const query = new URLSearchParams();
  query.set("id", `eq.${id}`);

  await writeRows<BookableItemRow>(
    `bookable_items?${query}`,
    accessToken,
    "DELETE",
    null,
    "Item konnte nicht geloescht werden.",
  );
}

export async function getDashboardReservationsForDate({
  accessToken,
  customerId,
  date,
}: {
  accessToken: string;
  customerId: string;
  date: string;
}) {
  const query = new URLSearchParams();
  query.set("customer_id", `eq.${customerId}`);
  query.set("reservation_date", `eq.${date}`);
  query.set(
    "select",
    "id,customer_id,restaurant_id,widget_slug,bookable_item_id,table_id,item_number,table_number,reservation_date,start_time,end_time,party_size,guest_name,phone,email,notes,status,created_at,updated_at",
  );
  query.set("order", "start_time.asc,created_at.asc");

  const rows = await fetchRows<ReservationRow>(
    `reservations?${query}`,
    getAuthenticatedApiHeaders(accessToken),
    "Reservierungen konnten nicht geladen werden.",
  );
  return rows.map(mapReservation);
}

export async function getDashboardReservationsRange({
  accessToken,
  customerId,
  fromDate,
  toDate,
}: {
  accessToken: string;
  customerId: string;
  fromDate: string;
  toDate: string;
}) {
  const query = new URLSearchParams();
  query.set("customer_id", `eq.${customerId}`);
  query.set("reservation_date", `gte.${fromDate}`);
  query.append("reservation_date", `lte.${toDate}`);
  query.set(
    "select",
    "id,customer_id,restaurant_id,widget_slug,bookable_item_id,table_id,item_number,table_number,reservation_date,start_time,end_time,party_size,guest_name,phone,email,notes,status,created_at,updated_at",
  );
  query.set("order", "reservation_date.desc,start_time.asc");

  const rows = await fetchRows<ReservationRow>(
    `reservations?${query}`,
    getAuthenticatedApiHeaders(accessToken),
    "Reservierungen konnten nicht geladen werden.",
  );
  return rows.map(mapReservation);
}

export async function createDashboardReservation({
  accessToken,
  customerId,
  date,
  email,
  endTime,
  guestName,
  guests,
  item,
  notes,
  phone,
  startTime,
  widgetSlug,
}: DashboardReservationInput) {
  const payload = {
    bookable_item_id: item.id,
    customer_id: customerId,
    email: email?.trim() || null,
    end_time: endTime,
    guest_name: guestName.trim(),
    item_number: item.itemNumber ?? null,
    notes: notes?.trim() || null,
    party_size: guests,
    phone: phone.trim(),
    reservation_date: date,
    restaurant_id: customerId,
    start_time: startTime,
    status: "confirmed",
    table_id: item.id,
    table_number: item.itemNumber ?? null,
    widget_slug: widgetSlug ?? null,
  };

  await writeRows<ReservationRow>(
    "reservations",
    accessToken,
    "POST",
    payload,
    "Reservierung konnte nicht gespeichert werden.",
  );
}

export async function cancelDashboardReservation({
  accessToken,
  customerId,
  id,
}: {
  accessToken: string;
  customerId: string;
  id: string;
}) {
  const query = new URLSearchParams();
  query.set("id", `eq.${id}`);
  query.set("customer_id", `eq.${customerId}`);

  await writeRows<ReservationRow>(
    `reservations?${query}`,
    accessToken,
    "PATCH",
    { status: "cancelled" },
    "Reservierung konnte nicht storniert werden.",
  );
}

export async function getPublicWidgetBundle(widgetSlug: string) {
  const widgetQuery = new URLSearchParams();
  widgetQuery.set("widget_slug", `eq.${widgetSlug}`);
  widgetQuery.set("is_active", "eq.true");
  widgetQuery.set("select", "*");
  widgetQuery.set("limit", "1");

  const widgetRows = await fetchRows<WidgetRow>(
    `widget_settings?${widgetQuery}`,
    getPublicApiHeaders(),
    "Widget konnte nicht geladen werden.",
  );
  const widget = widgetRows[0] ? mapWidget(widgetRows[0]) : null;

  if (!widget) {
    throw new Error("Widget wurde nicht gefunden.");
  }

  if (!widget.floorplanId) {
    throw new Error("Dieses Widget hat noch keinen Floorplan.");
  }

  const customerQuery = new URLSearchParams();
  customerQuery.set("id", `eq.${widget.customerId}`);
  customerQuery.set("select", "*");
  customerQuery.set("limit", "1");

  const floorplanQuery = new URLSearchParams();
  floorplanQuery.set("id", `eq.${widget.floorplanId}`);
  floorplanQuery.set("is_active", "eq.true");
  floorplanQuery.set("select", "*");
  floorplanQuery.set("limit", "1");

  const itemsQuery = new URLSearchParams();
  itemsQuery.set("floorplan_id", `eq.${widget.floorplanId}`);
  itemsQuery.set("status", "eq.active");
  itemsQuery.set("select", "*");
  itemsQuery.set("order", "item_number.asc,label.asc");

  const [customerRows, floorplanRows, itemRows] = await Promise.all([
    fetchRows<CustomerRow>(
      `public_widget_customers?${customerQuery}`,
      getPublicApiHeaders(),
      "Kunde konnte nicht geladen werden.",
    ),
    fetchRows<FloorplanRow>(
      `floorplans?${floorplanQuery}`,
      getPublicApiHeaders(),
      "Floorplan konnte nicht geladen werden.",
    ),
    fetchRows<BookableItemRow>(
      `bookable_items?${itemsQuery}`,
      getPublicApiHeaders(),
      "Items konnten nicht geladen werden.",
    ),
  ]);

  const customer = customerRows[0] ? mapCustomer(customerRows[0]) : null;
  const floorplan = floorplanRows[0] ? mapFloorplan(floorplanRows[0]) : null;

  if (!customer || !floorplan) {
    throw new Error("Widget-Konfiguration ist unvollstaendig.");
  }

  return {
    customer,
    floorplan,
    items: itemRows.map(mapBookableItem),
    widget,
  } satisfies WidgetBundle;
}

export async function getPublicReservationsForDate({
  customerId,
  date,
  widgetSlug: _widgetSlug,
}: {
  customerId: string;
  date: string;
  widgetSlug?: string;
}) {
  const query = new URLSearchParams();
  query.set("customer_id", `eq.${customerId}`);
  query.set("reservation_date", `eq.${date}`);
  query.set("select", "id,customer_id,restaurant_id,widget_slug,bookable_item_id,table_id,item_number,table_number,reservation_date,start_time,end_time,party_size,status,created_at");

  try {
    const rows = await fetchRows<ReservationRow>(
      `reservation_availability?${query}`,
      getPublicApiHeaders(),
      "Reservierungen konnten nicht geladen werden.",
    );
    return rows.map(mapReservation);
  } catch (error) {
    const legacyQuery = new URLSearchParams();
    legacyQuery.set("restaurant_id", `eq.${customerId}`);
    legacyQuery.set("reservation_date", `eq.${date}`);
    legacyQuery.set("select", "id,restaurant_id,table_id,table_number,reservation_date,start_time,end_time,party_size,status,created_at");

    const rows = await fetchRows<ReservationRow>(
      `reservation_availability?${legacyQuery}`,
      getPublicApiHeaders(),
      error instanceof Error
        ? error.message
        : "Reservierungen konnten nicht geladen werden.",
    );
    return rows.map(mapReservation);
  }
}

export async function createPublicReservation({
  date,
  email,
  endTime,
  guestName,
  guests,
  item,
  notes,
  phone,
  startTime,
  widget,
}: PublicReservationRequest) {
  const payload = {
    bookable_item_id: item.id,
    customer_id: widget.customerId,
    email: email?.trim() || null,
    end_time: endTime,
    guest_name: guestName.trim(),
    item_number: item.itemNumber ?? null,
    notes: notes?.trim() || null,
    party_size: guests,
    phone: phone.trim(),
    reservation_date: date,
    restaurant_id: widget.customerId,
    start_time: startTime,
    status: "confirmed",
    table_id: item.id,
    table_number: item.itemNumber ?? null,
    widget_slug: widget.widgetSlug,
  };

  const response = await fetch(getRestUrl("reservations"), {
    body: JSON.stringify(payload),
    headers: {
      ...getPublicApiHeaders(),
      Prefer: "return=minimal",
    },
    method: "POST",
  });

  if (response.status === 409) {
    throw new Error("Dieser Platz wurde gerade fuer diese Zeit gebucht.");
  }

  if (!response.ok) {
    throw new Error(
      await readSupabaseError(
        response,
        "Reservierung konnte nicht gespeichert werden.",
      ),
    );
  }
}
