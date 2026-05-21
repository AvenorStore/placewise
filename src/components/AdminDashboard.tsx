import {
  FormEvent,
  PointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  clearAdminSession,
  getActiveAdminSession,
  signOutAdmin,
  type AdminSession,
} from "../services/adminAuth";
import {
  cancelDashboardReservation,
  createBookableItem,
  createCustomer,
  createDashboardReservation,
  createFloorplan,
  createWidget,
  deleteBookableItem,
  getAdminCustomers,
  getBookableItems,
  getDashboardReservationsForDate,
  getFloorplans,
  getWidgets,
  slugifyId,
  updateBookableItem,
  updateCustomer,
  updateFloorplan,
  updateWidget,
  type BookableItemInput,
  type CustomerInput,
  type FloorplanInput,
  type WidgetInput,
} from "../services/visualBookingApi";
import type { RestaurantConfig } from "../config/restaurant";
import { BOOKING_DURATION_MINUTES } from "../config/booking";
import type {
  BookableItem,
  Customer,
  CustomerIndustry,
  Floorplan,
  VisualBookingReservation,
  WidgetBundle,
  WidgetSettings,
  WidgetType,
} from "../types/visualBooking";
import {
  determineBookableItemAvailability,
  getReservationEndTime,
  hasBookableItemCapacity,
  isBookableItemBooked,
} from "../utils/bookingAvailability";
import {
  createDefaultWidgetSettings,
  getCopyForWidgetType,
  getLabelForItem,
  getMarkerText,
  industryOptions,
  widgetTypeOptions,
} from "../utils/visualBookingCopy";
import BookingWidget from "./BookingWidget";
import styles from "./AdminDashboard.module.css";

type AdminDashboardProps = {
  config: RestaurantConfig;
};

type SectionId =
  | "overview"
  | "customers"
  | "widgets"
  | "floorplans"
  | "reservations"
  | "settings";

type CustomerFormState = CustomerInput;

type WidgetFormState = WidgetInput & {
  id?: string;
};

type FloorplanFormState = FloorplanInput & {
  id?: string;
};

type ItemDraft = BookableItem & {
  isDirty?: boolean;
  isNew?: boolean;
};

type ManualReservationState = {
  date: string;
  email: string;
  guestName: string;
  itemId: string;
  notes: string;
  partySize: string;
  phone: string;
  startTime: string;
};

const ACTIVE_CUSTOMER_STORAGE_KEY = "visual-booking-active-customer-v1";

const navItems: Array<{ id: SectionId; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "customers", label: "Customers" },
  { id: "widgets", label: "Widgets" },
  { id: "floorplans", label: "Floorplans" },
  { id: "reservations", label: "Reservations" },
  { id: "settings", label: "Settings" },
];

function formatDateInput(date: Date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
}

function getToday() {
  return formatDateInput(new Date());
}

function addDays(date: string, days: number) {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  return formatDateInput(new Date(year, month - 1, day + days));
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function createBlankCustomer(): CustomerFormState {
  return {
    contactEmail: "",
    contactName: "",
    contactPhone: "",
    id: "",
    industry: "restaurant",
    name: "",
    status: "active",
    websiteUrl: "",
  };
}

function customerToForm(customer: Customer): CustomerFormState {
  return {
    contactEmail: customer.contactEmail ?? "",
    contactName: customer.contactName ?? "",
    contactPhone: customer.contactPhone ?? "",
    id: customer.id,
    industry: customer.industry,
    name: customer.name,
    status: customer.status,
    websiteUrl: customer.websiteUrl ?? "",
  };
}

function widgetToForm(widget: WidgetSettings): WidgetFormState {
  return {
    accentColor: widget.accentColor,
    backgroundColor: widget.backgroundColor,
    borderRadius: widget.borderRadius,
    brandName: widget.brandName ?? "",
    buttonStyle: widget.buttonStyle,
    customCss: widget.customCss ?? "",
    customerId: widget.customerId,
    floorplanId: widget.floorplanId ?? null,
    fontBody: widget.fontBody,
    fontHeading: widget.fontHeading,
    id: widget.id,
    isActive: widget.isActive,
    logoUrl: widget.logoUrl ?? "",
    markerStyle: widget.markerStyle,
    primaryColor: widget.primaryColor,
    secondaryColor: widget.secondaryColor,
    showLogo: widget.showLogo,
    textColor: widget.textColor,
    widgetSlug: widget.widgetSlug,
    widgetType: widget.widgetType,
  };
}

function widgetFormToSettings(form: WidgetFormState): WidgetSettings {
  return {
    ...form,
    brandName: form.brandName ?? "",
    customCss: form.customCss ?? "",
    floorplanId: form.floorplanId ?? null,
    id: form.id ?? "preview-widget",
    logoUrl: form.logoUrl ?? "",
  };
}

function floorplanToForm(floorplan: Floorplan): FloorplanFormState {
  return {
    customerId: floorplan.customerId,
    id: floorplan.id,
    imageHeight: floorplan.imageHeight ?? null,
    imageUrl: floorplan.imageUrl,
    imageWidth: floorplan.imageWidth ?? null,
    isActive: floorplan.isActive,
    name: floorplan.name,
    styleName: floorplan.styleName ?? "",
    version: floorplan.version,
  };
}

function createBlankFloorplan(customerId: string): FloorplanFormState {
  return {
    customerId,
    imageHeight: null,
    imageUrl: "/floorplans/demo-1.png",
    imageWidth: 1672,
    isActive: true,
    name: "",
    styleName: "visual-booking-default",
    version: 1,
  };
}

function createManualState(date: string): ManualReservationState {
  return {
    date,
    email: "",
    guestName: "",
    itemId: "",
    notes: "",
    partySize: "2",
    phone: "",
    startTime: "18:00",
  };
}

function getIndustryDefaultWidgetType(industry: CustomerIndustry): WidgetType {
  if (industry === "tennis" || industry === "padel") {
    return "tennis_courts";
  }

  if (industry === "camping") {
    return "camping_pitches";
  }

  if (industry === "marina") {
    return "marina_berths";
  }

  return "restaurant_tables";
}

function isItemLocked(item: BookableItem) {
  return item.metadata.locked === true;
}

function toBookableInput(item: ItemDraft): BookableItemInput {
  return {
    capacity: item.capacity ?? null,
    customerId: item.customerId,
    description: item.description ?? null,
    floorplanId: item.floorplanId,
    height: item.height ?? null,
    id: item.id,
    itemNumber: item.itemNumber ?? null,
    itemType: item.itemType,
    label: item.label ?? null,
    metadata: item.metadata,
    rotation: item.rotation,
    shape: item.shape,
    status: item.status,
    width: item.width ?? null,
    x: item.x,
    y: item.y,
    zoneId: item.zoneId ?? null,
  };
}

function reservationItemLabel(
  reservation: VisualBookingReservation,
  items: BookableItem[],
  widgetType: WidgetType,
) {
  const item = items.find((candidate) => candidate.id === reservation.bookableItemId);

  if (item) {
    return getLabelForItem(item, widgetType);
  }

  const copy = getCopyForWidgetType(widgetType);
  return reservation.itemNumber
    ? `${copy.itemNoun} ${reservation.itemNumber}`
    : reservation.bookableItemId;
}

function getPartySize(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(1, Math.round(parsed)) : 1;
}

function getEmbedCode(widgetSlug: string) {
  return `<iframe src="/widget/${widgetSlug}" width="100%" height="800" style="border:0;"></iframe>`;
}

function AdminDashboard({ config }: AdminDashboardProps) {
  const today = useMemo(() => getToday(), []);
  const editorCanvasRef = useRef<HTMLDivElement | null>(null);

  const [activeSection, setActiveSection] = useState<SectionId>("overview");
  const [session, setSession] = useState<AdminSession | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [widgets, setWidgets] = useState<WidgetSettings[]>([]);
  const [floorplans, setFloorplans] = useState<Floorplan[]>([]);
  const [items, setItems] = useState<BookableItem[]>([]);
  const [itemDrafts, setItemDrafts] = useState<ItemDraft[]>([]);
  const [selectedWidgetId, setSelectedWidgetId] = useState("");
  const [selectedFloorplanId, setSelectedFloorplanId] = useState("");
  const [selectedItemId, setSelectedItemId] = useState("");
  const [customerForm, setCustomerForm] = useState<CustomerFormState>(() =>
    createBlankCustomer(),
  );
  const [widgetForm, setWidgetForm] = useState<WidgetFormState | null>(null);
  const [floorplanForm, setFloorplanForm] = useState<FloorplanFormState | null>(
    null,
  );
  const [reservations, setReservations] = useState<VisualBookingReservation[]>(
    [],
  );
  const [selectedDate, setSelectedDate] = useState(today);
  const [manualReservation, setManualReservation] =
    useState<ManualReservationState>(() => createManualState(today));
  const [isBooting, setIsBooting] = useState(true);
  const [isLoadingCustomerData, setIsLoadingCustomerData] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingReservations, setIsLoadingReservations] = useState(false);
  const [cancellingId, setCancellingId] = useState("");
  const [draggingItemId, setDraggingItemId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const activeCustomer = customers.find(
    (customer) => customer.id === selectedCustomerId,
  );
  const activeWidget =
    widgets.find((widget) => widget.id === selectedWidgetId) ?? null;
  const activeFloorplan =
    floorplans.find((floorplan) => floorplan.id === selectedFloorplanId) ??
    null;
  const currentWidgetType =
    widgetForm?.widgetType ??
    activeWidget?.widgetType ??
    getIndustryDefaultWidgetType(activeCustomer?.industry ?? "restaurant");
  const currentCopy = getCopyForWidgetType(currentWidgetType);
  const activeItems = itemDrafts.filter((item) => item.status === "active");
  const selectedItem =
    itemDrafts.find((item) => item.id === selectedItemId) ?? null;
  const confirmedReservations = reservations.filter(
    (reservation) => reservation.status === "confirmed",
  );
  const cancelledReservations = reservations.filter(
    (reservation) => reservation.status === "cancelled",
  );
  const totalGuests = confirmedReservations.reduce(
    (sum, reservation) => sum + reservation.guests,
    0,
  );
  const manualSelectedItem =
    activeItems.find((item) => item.id === manualReservation.itemId) ?? null;
  const availableItemsForManualTime = activeItems.filter(
    (item) =>
      determineBookableItemAvailability(
        item,
        selectedDate,
        manualReservation.startTime,
        getPartySize(manualReservation.partySize),
        confirmedReservations,
        null,
        BOOKING_DURATION_MINUTES,
      ).status !== "unavailable",
  ).length;

  const previewBundle = useMemo<WidgetBundle | null>(() => {
    if (!activeCustomer || !activeFloorplan || !widgetForm) {
      return null;
    }

    return {
      customer: activeCustomer,
      floorplan: activeFloorplan,
      items: itemDrafts,
      widget: widgetFormToSettings(widgetForm),
    };
  }, [activeCustomer, activeFloorplan, itemDrafts, widgetForm]);

  useEffect(() => {
    let active = true;

    async function boot() {
      const activeSession = await getActiveAdminSession();

      if (!active) {
        return;
      }

      if (!activeSession) {
        window.location.replace("/admin/login");
        return;
      }

      setSession(activeSession);

      try {
        const nextCustomers = await getAdminCustomers(activeSession.accessToken);

        if (!active) {
          return;
        }

        setCustomers(nextCustomers);
        const storedCustomerId = window.localStorage.getItem(
          ACTIVE_CUSTOMER_STORAGE_KEY,
        );
        const firstCustomerId =
          nextCustomers.find((customer) => customer.id === storedCustomerId)?.id ??
          nextCustomers[0]?.id ??
          "";
        setSelectedCustomerId(firstCustomerId);
        setCustomerForm(
          nextCustomers.find((customer) => customer.id === firstCustomerId)
            ? customerToForm(
                nextCustomers.find((customer) => customer.id === firstCustomerId)!,
              )
            : createBlankCustomer(),
        );
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Dashboard konnte nicht geladen werden.",
        );
      } finally {
        if (active) {
          setIsBooting(false);
        }
      }
    }

    boot();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!session || !selectedCustomerId) {
      setWidgets([]);
      setFloorplans([]);
      setItems([]);
      setItemDrafts([]);
      return;
    }

    const activeSession = session;
    let active = true;

    async function loadCustomerData() {
      setIsLoadingCustomerData(true);
      setError("");

      try {
        const [nextWidgets, nextFloorplans] = await Promise.all([
          getWidgets(activeSession.accessToken, selectedCustomerId),
          getFloorplans(activeSession.accessToken, selectedCustomerId),
        ]);

        if (!active) {
          return;
        }

        setWidgets(nextWidgets);
        setFloorplans(nextFloorplans);
        const nextWidget =
          nextWidgets.find((widget) => widget.id === selectedWidgetId) ??
          nextWidgets[0] ??
          null;
        const nextFloorplan =
          nextFloorplans.find((floorplan) => floorplan.id === selectedFloorplanId) ??
          nextFloorplans.find((floorplan) => floorplan.isActive) ??
          nextFloorplans[0] ??
          null;

        setSelectedWidgetId(nextWidget?.id ?? "");
        setWidgetForm(
          nextWidget
            ? widgetToForm(nextWidget)
            : activeCustomer
              ? {
                  ...createDefaultWidgetSettings(
                    activeCustomer.id,
                    slugifyId(activeCustomer.name || activeCustomer.id) || activeCustomer.id,
                    getIndustryDefaultWidgetType(activeCustomer.industry),
                    nextFloorplan?.id ?? null,
                  ),
                }
              : null,
        );
        setSelectedFloorplanId(nextFloorplan?.id ?? "");
        setFloorplanForm(
          nextFloorplan
            ? floorplanToForm(nextFloorplan)
            : createBlankFloorplan(selectedCustomerId),
        );
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Kundendaten konnten nicht geladen werden.",
          );
        }
      } finally {
        if (active) {
          setIsLoadingCustomerData(false);
        }
      }
    }

    window.localStorage.setItem(
      ACTIVE_CUSTOMER_STORAGE_KEY,
      selectedCustomerId,
    );
    loadCustomerData();

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.accessToken, selectedCustomerId]);

  useEffect(() => {
    if (!session || !selectedFloorplanId) {
      setItems([]);
      setItemDrafts([]);
      return;
    }

    const activeSession = session;
    let active = true;

    async function loadItems() {
      try {
        const nextItems = await getBookableItems(
          activeSession.accessToken,
          selectedFloorplanId,
        );

        if (active) {
          setItems(nextItems);
          setItemDrafts(nextItems);
          setSelectedItemId(nextItems[0]?.id ?? "");
          setManualReservation((current) => ({
            ...current,
            itemId: nextItems[0]?.id ?? "",
          }));
        }
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Items konnten nicht geladen werden.",
          );
        }
      }
    }

    loadItems();

    return () => {
      active = false;
    };
  }, [session, selectedFloorplanId]);

  useEffect(() => {
    if (!session || !selectedCustomerId) {
      setReservations([]);
      return;
    }

    refreshReservations(selectedDate, session);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.accessToken, selectedCustomerId, selectedDate]);

  async function getFreshSession() {
    const activeSession = await getActiveAdminSession();

    if (!activeSession) {
      clearAdminSession();
      window.location.replace("/admin/login");
      return null;
    }

    setSession(activeSession);
    return activeSession;
  }

  async function refreshCustomers(activeSession = session) {
    if (!activeSession) {
      return;
    }

    const nextCustomers = await getAdminCustomers(activeSession.accessToken);
    setCustomers(nextCustomers);
  }

  async function refreshCustomerData(activeSession = session) {
    if (!activeSession || !selectedCustomerId) {
      return;
    }

    const [nextWidgets, nextFloorplans] = await Promise.all([
      getWidgets(activeSession.accessToken, selectedCustomerId),
      getFloorplans(activeSession.accessToken, selectedCustomerId),
    ]);
    setWidgets(nextWidgets);
    setFloorplans(nextFloorplans);
  }

  async function refreshItems(activeSession = session) {
    if (!activeSession || !selectedFloorplanId) {
      return;
    }

    const nextItems = await getBookableItems(
      activeSession.accessToken,
      selectedFloorplanId,
    );
    setItems(nextItems);
    setItemDrafts(nextItems);
    setSelectedItemId(nextItems[0]?.id ?? "");
  }

  async function refreshReservations(
    date = selectedDate,
    activeSession = session,
  ) {
    if (!activeSession || !selectedCustomerId) {
      return;
    }

    setIsLoadingReservations(true);

    try {
      const nextReservations = await getDashboardReservationsForDate({
        accessToken: activeSession.accessToken,
        customerId: selectedCustomerId,
        date,
      });
      setReservations(nextReservations);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Reservierungen konnten nicht geladen werden.",
      );
      setReservations([]);
    } finally {
      setIsLoadingReservations(false);
    }
  }

  function selectCustomer(customerId: string) {
    const customer = customers.find((candidate) => candidate.id === customerId);
    setSelectedCustomerId(customerId);
    setCustomerForm(customer ? customerToForm(customer) : createBlankCustomer());
    setSelectedWidgetId("");
    setSelectedFloorplanId("");
    setMessage("");
    setError("");
  }

  function startNewCustomer() {
    setCustomerForm(createBlankCustomer());
    setActiveSection("customers");
    setMessage("");
  }

  function updateCustomerForm<K extends keyof CustomerFormState>(
    field: K,
    value: CustomerFormState[K],
  ) {
    setCustomerForm((current) => {
      if (field === "name" && !current.id) {
        return {
          ...current,
          id: slugifyId(String(value)),
          [field]: value,
        };
      }

      return { ...current, [field]: value };
    });
  }

  async function saveCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const activeSession = await getFreshSession();

    if (!activeSession) {
      return;
    }

    if (!customerForm.id.trim() || !customerForm.name.trim()) {
      setError("Kunden-ID und Name sind erforderlich.");
      return;
    }

    setIsSaving(true);
    setError("");
    setMessage("");

    try {
      const exists = customers.some((customer) => customer.id === customerForm.id);
      const savedCustomer = exists
        ? await updateCustomer(activeSession.accessToken, customerForm.id, customerForm)
        : await createCustomer(activeSession.accessToken, customerForm);

      await refreshCustomers(activeSession);
      if (savedCustomer) {
        setSelectedCustomerId(savedCustomer.id);
        setCustomerForm(customerToForm(savedCustomer));
      }
      setMessage(exists ? "Kunde wurde aktualisiert." : "Kunde wurde erstellt.");
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Kunde konnte nicht gespeichert werden.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  function startNewWidget() {
    if (!activeCustomer) {
      return;
    }

    setWidgetForm({
      ...createDefaultWidgetSettings(
        activeCustomer.id,
        slugifyId(`${activeCustomer.name} widget`) || `${activeCustomer.id}-widget`,
        getIndustryDefaultWidgetType(activeCustomer.industry),
        activeFloorplan?.id ?? null,
      ),
    });
    setSelectedWidgetId("");
    setActiveSection("widgets");
  }

  function updateWidgetForm<K extends keyof WidgetFormState>(
    field: K,
    value: WidgetFormState[K],
  ) {
    setWidgetForm((current) => (current ? { ...current, [field]: value } : current));
  }

  async function saveWidget(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const activeSession = await getFreshSession();

    if (!activeSession || !widgetForm) {
      return;
    }

    if (!widgetForm.widgetSlug.trim()) {
      setError("Widget-Slug ist erforderlich.");
      return;
    }

    setIsSaving(true);
    setError("");
    setMessage("");

    try {
      const payload: WidgetInput = {
        ...widgetForm,
        widgetSlug: slugifyId(widgetForm.widgetSlug),
      };
      const savedWidget = widgetForm.id
        ? await updateWidget(activeSession.accessToken, widgetForm.id, payload)
        : await createWidget(activeSession.accessToken, payload);

      const nextWidgets = await getWidgets(
        activeSession.accessToken,
        selectedCustomerId,
      );
      setWidgets(nextWidgets);

      if (savedWidget) {
        setSelectedWidgetId(savedWidget.id);
        setWidgetForm(widgetToForm(savedWidget));
      }

      setMessage("Widget wurde gespeichert.");
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Widget konnte nicht gespeichert werden.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  function selectWidget(widgetId: string) {
    const widget = widgets.find((candidate) => candidate.id === widgetId);
    setSelectedWidgetId(widgetId);
    setWidgetForm(widget ? widgetToForm(widget) : widgetForm);
    if (widget?.floorplanId) {
      setSelectedFloorplanId(widget.floorplanId);
    }
    setMessage("");
    setError("");
  }

  function startNewFloorplan() {
    if (!activeCustomer) {
      return;
    }

    setFloorplanForm(createBlankFloorplan(activeCustomer.id));
    setSelectedFloorplanId("");
    setActiveSection("floorplans");
  }

  function selectFloorplan(floorplanId: string) {
    const floorplan = floorplans.find((candidate) => candidate.id === floorplanId);
    setSelectedFloorplanId(floorplanId);
    setFloorplanForm(
      floorplan ? floorplanToForm(floorplan) : createBlankFloorplan(selectedCustomerId),
    );
    if (widgetForm) {
      updateWidgetForm("floorplanId", floorplanId || null);
    }
    setMessage("");
    setError("");
  }

  function updateFloorplanForm<K extends keyof FloorplanFormState>(
    field: K,
    value: FloorplanFormState[K],
  ) {
    setFloorplanForm((current) =>
      current ? { ...current, [field]: value } : current,
    );
  }

  async function saveFloorplan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const activeSession = await getFreshSession();

    if (!activeSession || !floorplanForm) {
      return;
    }

    if (!floorplanForm.name.trim() || !floorplanForm.imageUrl.trim()) {
      setError("Floorplan-Name und Bild-URL sind erforderlich.");
      return;
    }

    setIsSaving(true);
    setError("");
    setMessage("");

    try {
      const payload: FloorplanInput = {
        ...floorplanForm,
        imageHeight: floorplanForm.imageHeight
          ? Number(floorplanForm.imageHeight)
          : null,
        imageWidth: floorplanForm.imageWidth
          ? Number(floorplanForm.imageWidth)
          : null,
      };
      const savedFloorplan = floorplanForm.id
        ? await updateFloorplan(activeSession.accessToken, floorplanForm.id, payload)
        : await createFloorplan(activeSession.accessToken, payload);

      const nextFloorplans = await getFloorplans(
        activeSession.accessToken,
        selectedCustomerId,
      );
      setFloorplans(nextFloorplans);

      if (savedFloorplan) {
        setSelectedFloorplanId(savedFloorplan.id);
        setFloorplanForm(floorplanToForm(savedFloorplan));
      }

      setMessage("Floorplan wurde gespeichert.");
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Floorplan konnte nicht gespeichert werden.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function markFloorplanActive(floorplan: Floorplan) {
    const activeSession = await getFreshSession();

    if (!activeSession) {
      return;
    }

    setIsSaving(true);
    setError("");
    setMessage("");

    try {
      await Promise.all(
        floorplans.map((candidate) =>
          updateFloorplan(activeSession.accessToken, candidate.id, {
            isActive: candidate.id === floorplan.id,
          }),
        ),
      );
      await refreshCustomerData(activeSession);
      setMessage("Aktiver Floorplan wurde gesetzt.");
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Aktiver Floorplan konnte nicht gesetzt werden.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  function updateDraft(id: string, patch: Partial<ItemDraft>) {
    setItemDrafts((current) =>
      current.map((item) =>
        item.id === id ? { ...item, ...patch, isDirty: true } : item,
      ),
    );
  }

  function addItemDraft() {
    if (!activeCustomer || !activeFloorplan) {
      setError("Bitte zuerst einen Floorplan auswaehlen.");
      return;
    }

    const nextNumber =
      Math.max(0, ...itemDrafts.map((item) => item.itemNumber ?? 0)) + 1;
    const itemType = currentCopy.itemType;
    const id = `${activeCustomer.id}-${itemType}-${Date.now()}`;
    const nextItem: ItemDraft = {
      capacity: currentWidgetType === "restaurant_tables" ? 4 : 2,
      customerId: activeCustomer.id,
      description: "",
      floorplanId: activeFloorplan.id,
      height: null,
      id,
      isDirty: true,
      isNew: true,
      itemNumber: nextNumber,
      itemType,
      label: `${currentCopy.itemNoun} ${nextNumber}`,
      metadata: { locked: false },
      rotation: 0,
      shape: "circle",
      status: "active",
      width: null,
      x: 50,
      y: 50,
      zoneId: "",
    };

    setItemDrafts((current) => [...current, nextItem]);
    setSelectedItemId(nextItem.id);
    setMessage("Neuer Marker wurde hinzugefuegt. Speichern nicht vergessen.");
  }

  function moveItemFromPointer(event: PointerEvent<HTMLElement>, itemId: string) {
    const rect = editorCanvasRef.current?.getBoundingClientRect();

    if (!rect) {
      return;
    }

    updateDraft(itemId, {
      x: Number(clamp(((event.clientX - rect.left) / rect.width) * 100, 1, 99).toFixed(2)),
      y: Number(clamp(((event.clientY - rect.top) / rect.height) * 100, 1, 99).toFixed(2)),
    });
  }

  function handleMarkerPointerDown(
    event: PointerEvent<HTMLButtonElement>,
    item: ItemDraft,
  ) {
    event.preventDefault();
    event.stopPropagation();
    setSelectedItemId(item.id);

    if (isItemLocked(item)) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    setDraggingItemId(item.id);
    moveItemFromPointer(event, item.id);
  }

  function handleCanvasPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!draggingItemId) {
      return;
    }

    moveItemFromPointer(event, draggingItemId);
  }

  function stopDragging() {
    setDraggingItemId("");
  }

  function updateSelectedItem<K extends keyof BookableItem>(
    field: K,
    value: BookableItem[K],
  ) {
    if (!selectedItem) {
      return;
    }

    updateDraft(selectedItem.id, { [field]: value } as Partial<ItemDraft>);
  }

  function toggleSelectedItemLock() {
    if (!selectedItem) {
      return;
    }

    updateDraft(selectedItem.id, {
      metadata: {
        ...selectedItem.metadata,
        locked: !isItemLocked(selectedItem),
      },
    });
  }

  async function saveItemDrafts() {
    const activeSession = await getFreshSession();

    if (!activeSession) {
      return;
    }

    const changedItems = itemDrafts.filter((item) => item.isDirty || item.isNew);

    if (changedItems.length === 0) {
      setMessage("Keine Marker-Aenderungen zu speichern.");
      return;
    }

    setIsSaving(true);
    setError("");
    setMessage("");

    try {
      for (const item of changedItems) {
        if (item.isNew) {
          await createBookableItem(activeSession.accessToken, toBookableInput(item));
        } else {
          await updateBookableItem(
            activeSession.accessToken,
            item.id,
            toBookableInput(item),
          );
        }
      }

      await refreshItems(activeSession);
      setMessage("Marker wurden gespeichert.");
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Marker konnten nicht gespeichert werden.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteSelectedItem() {
    if (!selectedItem) {
      return;
    }

    if (selectedItem.isNew) {
      setItemDrafts((current) =>
        current.filter((item) => item.id !== selectedItem.id),
      );
      setSelectedItemId("");
      return;
    }

    const activeSession = await getFreshSession();

    if (!activeSession) {
      return;
    }

    setIsSaving(true);
    setError("");
    setMessage("");

    try {
      await deleteBookableItem(activeSession.accessToken, selectedItem.id);
      await refreshItems(activeSession);
      setMessage("Marker wurde geloescht.");
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Marker konnte nicht geloescht werden.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  function updateSelectedDate(nextDate: string) {
    setSelectedDate(nextDate);
    setManualReservation((current) => ({ ...current, date: nextDate }));
    setMessage("");
    setError("");
  }

  function updateManualReservation<K extends keyof ManualReservationState>(
    field: K,
    value: ManualReservationState[K],
  ) {
    if (field === "date") {
      updateSelectedDate(String(value));
      return;
    }

    setManualReservation((current) => ({ ...current, [field]: value }));
    setMessage("");
    setError("");
  }

  function validateManualReservation() {
    if (!manualSelectedItem) {
      return `Bitte ${currentCopy.itemNoun.toLowerCase()} auswaehlen.`;
    }

    if (!manualReservation.guestName.trim()) {
      return "Bitte Gastnamen eintragen.";
    }

    if (!manualReservation.phone.trim()) {
      return "Bitte Telefonnummer eintragen.";
    }

    const partySize = getPartySize(manualReservation.partySize);

    if (!hasBookableItemCapacity(manualSelectedItem, partySize)) {
      return `${getLabelForItem(
        manualSelectedItem,
        currentWidgetType,
      )} hat nur ${manualSelectedItem.capacity ?? 1} Plaetze.`;
    }

    if (
      isBookableItemBooked(
        manualSelectedItem,
        manualReservation.date,
        manualReservation.startTime,
        confirmedReservations,
        BOOKING_DURATION_MINUTES,
      )
    ) {
      return `${getLabelForItem(
        manualSelectedItem,
        currentWidgetType,
      )} ist in diesem Zeitraum bereits reserviert.`;
    }

    return "";
  }

  async function submitManualReservation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationError = validateManualReservation();

    if (validationError || !manualSelectedItem) {
      setError(validationError);
      return;
    }

    const activeSession = await getFreshSession();

    if (!activeSession) {
      return;
    }

    setIsSaving(true);
    setError("");
    setMessage("");

    try {
      await createDashboardReservation({
        accessToken: activeSession.accessToken,
        customerId: selectedCustomerId,
        date: manualReservation.date,
        email: manualReservation.email,
        endTime: getReservationEndTime(
          manualReservation.startTime,
          BOOKING_DURATION_MINUTES,
        ),
        guestName: manualReservation.guestName,
        guests: getPartySize(manualReservation.partySize),
        item: manualSelectedItem,
        notes: manualReservation.notes,
        phone: manualReservation.phone,
        startTime: manualReservation.startTime,
        widgetSlug: widgetForm?.widgetSlug ?? activeWidget?.widgetSlug ?? null,
      });
      setMessage("Reservierung wurde gespeichert.");
      setManualReservation((current) => ({
        ...current,
        email: "",
        guestName: "",
        notes: "",
        phone: "",
      }));
      await refreshReservations(manualReservation.date, activeSession);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Reservierung konnte nicht gespeichert werden.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCancelReservation(reservation: VisualBookingReservation) {
    const activeSession = await getFreshSession();

    if (!activeSession) {
      return;
    }

    setCancellingId(reservation.id);
    setError("");
    setMessage("");

    try {
      await cancelDashboardReservation({
        accessToken: activeSession.accessToken,
        customerId: selectedCustomerId,
        id: reservation.id,
      });
      setMessage("Reservierung wurde storniert.");
      await refreshReservations(selectedDate, activeSession);
    } catch (cancelError) {
      setError(
        cancelError instanceof Error
          ? cancelError.message
          : "Reservierung konnte nicht storniert werden.",
      );
    } finally {
      setCancellingId("");
    }
  }

  async function copyEmbedCode() {
    if (!widgetForm) {
      return;
    }

    const code = getEmbedCode(slugifyId(widgetForm.widgetSlug));

    try {
      await navigator.clipboard?.writeText(code);
      setMessage("Embed-Code wurde kopiert.");
    } catch {
      setMessage(code);
    }
  }

  async function handleLogout() {
    await signOutAdmin(session);
    window.location.assign("/admin/login");
  }

  function renderOverview() {
    return (
      <div className={styles.sectionStack}>
        <section className={styles.heroPanel}>
          <div>
            <span>Internal dashboard</span>
            <h1>Visual Booking Control Center</h1>
            <p>
              Manage customers, widgets, floorplans, bookable items and live
              reservations from one workspace.
            </p>
          </div>
          <button onClick={startNewCustomer} type="button">
            New customer
          </button>
        </section>

        <section className={styles.summaryGrid}>
          <article>
            <span>Customers</span>
            <strong>{customers.length}</strong>
          </article>
          <article>
            <span>Widgets</span>
            <strong>{widgets.length}</strong>
          </article>
          <article>
            <span>Floorplans</span>
            <strong>{floorplans.length}</strong>
          </article>
          <article>
            <span>Active items</span>
            <strong>{activeItems.length}</strong>
          </article>
        </section>

        <div className={styles.twoColumn}>
          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <div>
                <span>Selected customer</span>
                <h2>{activeCustomer?.name ?? "No customer selected"}</h2>
              </div>
            </div>
            <dl className={styles.detailGrid}>
              <div>
                <dt>Industry</dt>
                <dd>{activeCustomer?.industry ?? "-"}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{activeCustomer?.status ?? "-"}</dd>
              </div>
              <div>
                <dt>Widget</dt>
                <dd>{widgetForm?.widgetSlug ?? "-"}</dd>
              </div>
              <div>
                <dt>Floorplan</dt>
                <dd>{activeFloorplan?.name ?? "-"}</dd>
              </div>
            </dl>
          </section>

          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <div>
                <span>Embed</span>
                <h2>Current widget</h2>
              </div>
              <button onClick={copyEmbedCode} type="button">
                Copy
              </button>
            </div>
            <pre className={styles.codeBlock}>
              {widgetForm ? getEmbedCode(widgetForm.widgetSlug) : "Create a widget first."}
            </pre>
          </section>
        </div>
      </div>
    );
  }

  function renderCustomers() {
    const editingExistingCustomer = customers.some(
      (customer) => customer.id === customerForm.id,
    );

    return (
      <div className={styles.twoColumnWide}>
        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <span>Customers</span>
              <h2>Customer list</h2>
            </div>
            <button onClick={startNewCustomer} type="button">
              New
            </button>
          </div>

          <div className={styles.customerList}>
            {customers.map((customer) => (
              <button
                className={
                  customer.id === selectedCustomerId ? styles.listItemActive : ""
                }
                key={customer.id}
                onClick={() => {
                  selectCustomer(customer.id);
                  setCustomerForm(customerToForm(customer));
                }}
                type="button"
              >
                <strong>{customer.name}</strong>
                <span>{customer.industry}</span>
                <em className={styles.statusPill}>{customer.status}</em>
              </button>
            ))}
            {customers.length === 0 ? (
              <p className={styles.emptyState}>No customers yet.</p>
            ) : null}
          </div>
        </section>

        <form className={styles.panel} onSubmit={saveCustomer}>
          <div className={styles.panelHeader}>
            <div>
              <span>{editingExistingCustomer ? "Edit" : "Create"}</span>
              <h2>Customer details</h2>
            </div>
          </div>

          <label className={styles.field}>
            <span>Name</span>
            <input
              onChange={(event) => updateCustomerForm("name", event.target.value)}
              value={customerForm.name}
            />
          </label>

          <label className={styles.field}>
            <span>Customer ID</span>
            <input
              disabled={editingExistingCustomer}
              onChange={(event) => updateCustomerForm("id", slugifyId(event.target.value))}
              value={customerForm.id}
            />
          </label>

          <div className={styles.formGrid}>
            <label className={styles.field}>
              <span>Industry</span>
              <select
                onChange={(event) =>
                  updateCustomerForm(
                    "industry",
                    event.target.value as CustomerIndustry,
                  )
                }
                value={customerForm.industry}
              >
                {industryOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className={styles.field}>
              <span>Status</span>
              <select
                onChange={(event) =>
                  updateCustomerForm(
                    "status",
                    event.target.value as Customer["status"],
                  )
                }
                value={customerForm.status}
              >
                <option value="active">active</option>
                <option value="paused">paused</option>
                <option value="draft">draft</option>
                <option value="archived">archived</option>
              </select>
            </label>
          </div>

          <label className={styles.field}>
            <span>Website URL</span>
            <input
              onChange={(event) =>
                updateCustomerForm("websiteUrl", event.target.value)
              }
              value={customerForm.websiteUrl ?? ""}
            />
          </label>

          <div className={styles.formGrid}>
            <label className={styles.field}>
              <span>Contact name</span>
              <input
                onChange={(event) =>
                  updateCustomerForm("contactName", event.target.value)
                }
                value={customerForm.contactName ?? ""}
              />
            </label>
            <label className={styles.field}>
              <span>Contact email</span>
              <input
                onChange={(event) =>
                  updateCustomerForm("contactEmail", event.target.value)
                }
                type="email"
                value={customerForm.contactEmail ?? ""}
              />
            </label>
            <label className={styles.field}>
              <span>Contact phone</span>
              <input
                onChange={(event) =>
                  updateCustomerForm("contactPhone", event.target.value)
                }
                value={customerForm.contactPhone ?? ""}
              />
            </label>
          </div>

          <button className={styles.primaryButton} disabled={isSaving} type="submit">
            {isSaving ? "Saving..." : "Save customer"}
          </button>
        </form>
      </div>
    );
  }

  function renderWidgetEditor(showPreview = true) {
    if (!widgetForm) {
      return (
        <section className={styles.panel}>
          <p className={styles.emptyState}>Create a customer before editing widgets.</p>
        </section>
      );
    }

    return (
      <div className={showPreview ? styles.twoColumnWide : styles.sectionStack}>
        <form className={styles.panel} onSubmit={saveWidget}>
          <div className={styles.panelHeader}>
            <div>
              <span>Widget configuration</span>
              <h2>{widgetForm.id ? "Edit widget" : "Create widget"}</h2>
            </div>
            <button onClick={startNewWidget} type="button">
              New
            </button>
          </div>

          <div className={styles.inlineList}>
            {widgets.map((widget) => (
              <button
                className={
                  widget.id === selectedWidgetId ? styles.listItemActive : ""
                }
                key={widget.id}
                onClick={() => selectWidget(widget.id)}
                type="button"
              >
                <strong>{widget.widgetSlug}</strong>
                <span>{widget.widgetType}</span>
              </button>
            ))}
          </div>

          <div className={styles.formGrid}>
            <label className={styles.field}>
              <span>Widget slug</span>
              <input
                onChange={(event) =>
                  updateWidgetForm("widgetSlug", slugifyId(event.target.value))
                }
                value={widgetForm.widgetSlug}
              />
            </label>

            <label className={styles.field}>
              <span>Widget type</span>
              <select
                onChange={(event) =>
                  updateWidgetForm("widgetType", event.target.value as WidgetType)
                }
                value={widgetForm.widgetType}
              >
                {widgetTypeOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className={styles.field}>
            <span>Assigned floorplan</span>
            <select
              onChange={(event) =>
                updateWidgetForm("floorplanId", event.target.value || null)
              }
              value={widgetForm.floorplanId ?? ""}
            >
              <option value="">No floorplan assigned</option>
              {floorplans.map((floorplan) => (
                <option key={floorplan.id} value={floorplan.id}>
                  {floorplan.name}
                </option>
              ))}
            </select>
          </label>

          <div className={styles.formGrid}>
            <label className={styles.field}>
              <span>Brand name</span>
              <input
                onChange={(event) =>
                  updateWidgetForm("brandName", event.target.value)
                }
                value={widgetForm.brandName ?? ""}
              />
            </label>
            <label className={styles.field}>
              <span>Logo URL</span>
              <input
                onChange={(event) => updateWidgetForm("logoUrl", event.target.value)}
                value={widgetForm.logoUrl ?? ""}
              />
            </label>
          </div>

          <label className={styles.toggleField}>
            <input
              checked={widgetForm.showLogo}
              onChange={(event) =>
                updateWidgetForm("showLogo", event.target.checked)
              }
              type="checkbox"
            />
            <span>Show logo/brand mark</span>
          </label>

          <div className={styles.colorGrid}>
            {(
              [
                ["primaryColor", "Primary"],
                ["secondaryColor", "Secondary"],
                ["backgroundColor", "Background"],
                ["textColor", "Text"],
                ["accentColor", "Accent"],
              ] as Array<[keyof WidgetFormState, string]>
            ).map(([field, label]) => (
              <label className={styles.colorField} key={field}>
                <span>{label}</span>
                <input
                  onChange={(event) =>
                    updateWidgetForm(field, event.target.value as never)
                  }
                  type="color"
                  value={String(widgetForm[field] || "#000000")}
                />
                <input
                  onChange={(event) =>
                    updateWidgetForm(field, event.target.value as never)
                  }
                  value={String(widgetForm[field] || "")}
                />
              </label>
            ))}
          </div>

          <div className={styles.formGrid}>
            <label className={styles.field}>
              <span>Border radius</span>
              <input
                onChange={(event) =>
                  updateWidgetForm("borderRadius", event.target.value)
                }
                value={widgetForm.borderRadius}
              />
            </label>
            <label className={styles.field}>
              <span>Button style</span>
              <select
                onChange={(event) =>
                  updateWidgetForm("buttonStyle", event.target.value)
                }
                value={widgetForm.buttonStyle}
              >
                <option value="solid">Solid</option>
                <option value="soft">Soft</option>
                <option value="outline">Outline</option>
              </select>
            </label>
            <label className={styles.field}>
              <span>Marker style</span>
              <select
                onChange={(event) =>
                  updateWidgetForm("markerStyle", event.target.value)
                }
                value={widgetForm.markerStyle}
              >
                <option value="numbered_circle">Numbered circles</option>
                <option value="compact_circle">Compact circles</option>
                <option value="soft_pin">Soft pins</option>
              </select>
            </label>
          </div>

          <div className={styles.formGrid}>
            <label className={styles.field}>
              <span>Heading font</span>
              <input
                onChange={(event) =>
                  updateWidgetForm("fontHeading", event.target.value)
                }
                value={widgetForm.fontHeading}
              />
            </label>
            <label className={styles.field}>
              <span>Body font</span>
              <input
                onChange={(event) =>
                  updateWidgetForm("fontBody", event.target.value)
                }
                value={widgetForm.fontBody}
              />
            </label>
          </div>

          <label className={styles.field}>
            <span>Custom CSS</span>
            <textarea
              onChange={(event) => updateWidgetForm("customCss", event.target.value)}
              rows={5}
              value={widgetForm.customCss ?? ""}
            />
          </label>

          <div className={styles.buttonRow}>
            <button className={styles.primaryButton} disabled={isSaving} type="submit">
              {isSaving ? "Saving..." : "Save widget"}
            </button>
            <button
              onClick={() =>
                setWidgetForm({
                  ...createDefaultWidgetSettings(
                    selectedCustomerId,
                    widgetForm.widgetSlug,
                    widgetForm.widgetType,
                    widgetForm.floorplanId,
                  ),
                  id: widgetForm.id,
                })
              }
              type="button"
            >
              Reset style
            </button>
            <button onClick={copyEmbedCode} type="button">
              Copy embed
            </button>
          </div>

          <pre className={styles.codeBlock}>{getEmbedCode(widgetForm.widgetSlug)}</pre>
        </form>

        {showPreview ? (
          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <div>
                <span>Live preview</span>
                <h2>Desktop and mobile</h2>
              </div>
            </div>
            {previewBundle ? (
              <div className={styles.previewStack}>
                <div className={styles.desktopPreview}>
                  <BookingWidget
                    bundle={previewBundle}
                    previewOnly
                    settingsOverride={widgetFormToSettings(widgetForm)}
                  />
                </div>
                <div className={styles.mobilePreview}>
                  <BookingWidget
                    bundle={previewBundle}
                    previewOnly
                    settingsOverride={widgetFormToSettings(widgetForm)}
                  />
                </div>
              </div>
            ) : (
              <p className={styles.emptyState}>
                Assign a floorplan to preview this widget.
              </p>
            )}
          </section>
        ) : null}
      </div>
    );
  }

  function renderFloorplans() {
    return (
      <div className={styles.twoColumnWide}>
        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <span>Floorplans</span>
              <h2>Plans and markers</h2>
            </div>
            <button onClick={startNewFloorplan} type="button">
              New floorplan
            </button>
          </div>

          <div className={styles.inlineList}>
            {floorplans.map((floorplan) => (
              <button
                className={
                  floorplan.id === selectedFloorplanId ? styles.listItemActive : ""
                }
                key={floorplan.id}
                onClick={() => selectFloorplan(floorplan.id)}
                type="button"
              >
                <strong>{floorplan.name}</strong>
                <span>{floorplan.isActive ? "active" : "inactive"}</span>
              </button>
            ))}
          </div>

          {floorplanForm ? (
            <form className={styles.nestedForm} onSubmit={saveFloorplan}>
              <label className={styles.field}>
                <span>Name</span>
                <input
                  onChange={(event) =>
                    updateFloorplanForm("name", event.target.value)
                  }
                  value={floorplanForm.name}
                />
              </label>

              <label className={styles.field}>
                <span>Image URL</span>
                <input
                  onChange={(event) =>
                    updateFloorplanForm("imageUrl", event.target.value)
                  }
                  value={floorplanForm.imageUrl}
                />
              </label>

              <div className={styles.formGrid}>
                <label className={styles.field}>
                  <span>Image width</span>
                  <input
                    onChange={(event) =>
                      updateFloorplanForm(
                        "imageWidth",
                        Number(event.target.value) || null,
                      )
                    }
                    type="number"
                    value={floorplanForm.imageWidth ?? ""}
                  />
                </label>
                <label className={styles.field}>
                  <span>Image height</span>
                  <input
                    onChange={(event) =>
                      updateFloorplanForm(
                        "imageHeight",
                        Number(event.target.value) || null,
                      )
                    }
                    type="number"
                    value={floorplanForm.imageHeight ?? ""}
                  />
                </label>
                <label className={styles.field}>
                  <span>Style name</span>
                  <input
                    onChange={(event) =>
                      updateFloorplanForm("styleName", event.target.value)
                    }
                    value={floorplanForm.styleName ?? ""}
                  />
                </label>
              </div>

              <div className={styles.buttonRow}>
                <button
                  className={styles.primaryButton}
                  disabled={isSaving}
                  type="submit"
                >
                  Save floorplan
                </button>
                {activeFloorplan ? (
                  <button
                    onClick={() => markFloorplanActive(activeFloorplan)}
                    type="button"
                  >
                    Mark active
                  </button>
                ) : null}
              </div>
            </form>
          ) : null}

          {activeFloorplan ? (
            <div
              className={styles.editorCanvas}
              onPointerLeave={stopDragging}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={stopDragging}
              ref={editorCanvasRef}
              style={{
                aspectRatio:
                  activeFloorplan.imageWidth && activeFloorplan.imageHeight
                    ? `${activeFloorplan.imageWidth} / ${activeFloorplan.imageHeight}`
                    : "1672 / 941",
              }}
            >
              <img alt="" draggable={false} src={activeFloorplan.imageUrl} />
              {itemDrafts.map((item) => (
                <button
                  className={`${styles.editorMarker} ${
                    item.id === selectedItemId ? styles.editorMarkerActive : ""
                  } ${isItemLocked(item) ? styles.editorMarkerLocked : ""}`}
                  key={item.id}
                  onClick={() => setSelectedItemId(item.id)}
                  onPointerDown={(event) => handleMarkerPointerDown(event, item)}
                  style={{
                    left: `${item.x}%`,
                    top: `${item.y}%`,
                    transform: `translate(-50%, -50%) rotate(${item.rotation}deg)`,
                  }}
                  type="button"
                >
                  {getMarkerText(item)}
                </button>
              ))}
            </div>
          ) : (
            <p className={styles.emptyState}>Select or create a floorplan.</p>
          )}
        </section>

        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <span>Bookable items</span>
              <h2>{selectedItem ? getLabelForItem(selectedItem, currentWidgetType) : "Item editor"}</h2>
            </div>
            <button onClick={addItemDraft} type="button">
              Add marker
            </button>
          </div>

          {selectedItem ? (
            <div className={styles.nestedForm}>
              <div className={styles.formGrid}>
                <label className={styles.field}>
                  <span>Number</span>
                  <input
                    onChange={(event) =>
                      updateSelectedItem(
                        "itemNumber",
                        Number(event.target.value) || null,
                      )
                    }
                    type="number"
                    value={selectedItem.itemNumber ?? ""}
                  />
                </label>
                <label className={styles.field}>
                  <span>Label</span>
                  <input
                    onChange={(event) =>
                      updateSelectedItem("label", event.target.value)
                    }
                    value={selectedItem.label ?? ""}
                  />
                </label>
              </div>

              <div className={styles.formGrid}>
                <label className={styles.field}>
                  <span>Capacity</span>
                  <input
                    min="1"
                    onChange={(event) =>
                      updateSelectedItem(
                        "capacity",
                        Number(event.target.value) || null,
                      )
                    }
                    type="number"
                    value={selectedItem.capacity ?? ""}
                  />
                </label>
                <label className={styles.field}>
                  <span>Zone</span>
                  <input
                    onChange={(event) =>
                      updateSelectedItem("zoneId", event.target.value)
                    }
                    value={selectedItem.zoneId ?? ""}
                  />
                </label>
                <label className={styles.field}>
                  <span>Status</span>
                  <select
                    onChange={(event) =>
                      updateSelectedItem(
                        "status",
                        event.target.value as BookableItem["status"],
                      )
                    }
                    value={selectedItem.status}
                  >
                    <option value="active">active</option>
                    <option value="inactive">inactive</option>
                    <option value="maintenance">maintenance</option>
                  </select>
                </label>
              </div>

              <div className={styles.formGrid}>
                <label className={styles.field}>
                  <span>X</span>
                  <input
                    onChange={(event) =>
                      updateSelectedItem("x", Number(event.target.value) || 0)
                    }
                    type="number"
                    value={selectedItem.x}
                  />
                </label>
                <label className={styles.field}>
                  <span>Y</span>
                  <input
                    onChange={(event) =>
                      updateSelectedItem("y", Number(event.target.value) || 0)
                    }
                    type="number"
                    value={selectedItem.y}
                  />
                </label>
                <label className={styles.field}>
                  <span>Rotation</span>
                  <input
                    onChange={(event) =>
                      updateSelectedItem(
                        "rotation",
                        Number(event.target.value) || 0,
                      )
                    }
                    type="number"
                    value={selectedItem.rotation}
                  />
                </label>
              </div>

              <label className={styles.field}>
                <span>Description</span>
                <textarea
                  onChange={(event) =>
                    updateSelectedItem("description", event.target.value)
                  }
                  rows={4}
                  value={selectedItem.description ?? ""}
                />
              </label>

              <div className={styles.buttonRow}>
                <button onClick={toggleSelectedItemLock} type="button">
                  {isItemLocked(selectedItem) ? "Unlock position" : "Lock position"}
                </button>
                <button onClick={deleteSelectedItem} type="button">
                  Delete item
                </button>
              </div>
            </div>
          ) : (
            <p className={styles.emptyState}>Select a marker to edit it.</p>
          )}

          <button
            className={styles.primaryButton}
            disabled={isSaving}
            onClick={saveItemDrafts}
            type="button"
          >
            {isSaving ? "Saving..." : "Save marker changes"}
          </button>
        </section>
      </div>
    );
  }

  function renderReservations() {
    return (
      <div className={styles.sectionStack}>
        <section className={styles.controlsRow}>
          <label className={styles.field}>
            <span>Date</span>
            <input
              onChange={(event) => updateSelectedDate(event.target.value)}
              type="date"
              value={selectedDate}
            />
          </label>
          <div className={styles.buttonRow}>
            <button onClick={() => updateSelectedDate(today)} type="button">
              Today
            </button>
            <button onClick={() => updateSelectedDate(addDays(today, 1))} type="button">
              Tomorrow
            </button>
          </div>
        </section>

        <section className={styles.summaryGrid}>
          <article>
            <span>Confirmed</span>
            <strong>{confirmedReservations.length}</strong>
          </article>
          <article>
            <span>Total guests</span>
            <strong>{totalGuests}</strong>
          </article>
          <article>
            <span>Cancelled</span>
            <strong>{cancelledReservations.length}</strong>
          </article>
          <article>
            <span>Available items</span>
            <strong>{availableItemsForManualTime}</strong>
          </article>
        </section>

        <div className={styles.twoColumnWide}>
          <section className={styles.panel}>
            <div className={styles.panelHeader}>
              <div>
                <span>Reservations</span>
                <h2>{selectedDate}</h2>
              </div>
              {isLoadingReservations ? <em>Loading...</em> : null}
            </div>

            <div className={styles.tableWrap}>
              <table className={styles.reservationTable}>
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Item</th>
                    <th>Name</th>
                    <th>Phone</th>
                    <th>Email</th>
                    <th>Guests</th>
                    <th>Notes</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {reservations.length === 0 ? (
                    <tr>
                      <td colSpan={9}>No reservations for this date.</td>
                    </tr>
                  ) : (
                    reservations.map((reservation) => (
                      <tr
                        className={
                          reservation.status === "cancelled"
                            ? styles.cancelledRow
                            : undefined
                        }
                        key={reservation.id}
                      >
                        <td>
                          {reservation.startTime} - {reservation.endTime}
                        </td>
                        <td>
                          {reservationItemLabel(
                            reservation,
                            activeItems,
                            currentWidgetType,
                          )}
                        </td>
                        <td>{reservation.guestName ?? "-"}</td>
                        <td>{reservation.phone ?? "-"}</td>
                        <td>{reservation.email ?? "-"}</td>
                        <td>{reservation.guests}</td>
                        <td>{reservation.notes ?? "-"}</td>
                        <td>
                          <span className={styles.statusPill}>
                            {reservation.status}
                          </span>
                        </td>
                        <td>
                          <button
                            disabled={
                              reservation.status === "cancelled" ||
                              cancellingId === reservation.id
                            }
                            onClick={() => handleCancelReservation(reservation)}
                            type="button"
                          >
                            {cancellingId === reservation.id ? "..." : "Cancel"}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <form className={styles.panel} onSubmit={submitManualReservation}>
            <div className={styles.panelHeader}>
              <div>
                <span>Manual reservation</span>
                <h2>Add booking</h2>
              </div>
            </div>

            <label className={styles.field}>
              <span>{currentCopy.itemNoun}</span>
              <select
                onChange={(event) =>
                  updateManualReservation("itemId", event.target.value)
                }
                value={manualReservation.itemId}
              >
                {activeItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {getLabelForItem(item, currentWidgetType)} -{" "}
                    {item.capacity ?? 1} {currentCopy.capacityLabel}
                  </option>
                ))}
              </select>
            </label>

            <div className={styles.formGrid}>
              <label className={styles.field}>
                <span>Date</span>
                <input
                  onChange={(event) =>
                    updateManualReservation("date", event.target.value)
                  }
                  type="date"
                  value={manualReservation.date}
                />
              </label>
              <label className={styles.field}>
                <span>Start time</span>
                <input
                  onChange={(event) =>
                    updateManualReservation("startTime", event.target.value)
                  }
                  type="time"
                  value={manualReservation.startTime}
                />
              </label>
              <label className={styles.field}>
                <span>{currentCopy.partyLabel}</span>
                <input
                  min="1"
                  onChange={(event) =>
                    updateManualReservation("partySize", event.target.value)
                  }
                  type="number"
                  value={manualReservation.partySize}
                />
              </label>
            </div>

            <p className={styles.timeHint}>
              Reservation time: {manualReservation.startTime} -{" "}
              {getReservationEndTime(
                manualReservation.startTime,
                BOOKING_DURATION_MINUTES,
              )}
            </p>

            <label className={styles.field}>
              <span>Name</span>
              <input
                onChange={(event) =>
                  updateManualReservation("guestName", event.target.value)
                }
                value={manualReservation.guestName}
              />
            </label>

            <label className={styles.field}>
              <span>Phone</span>
              <input
                onChange={(event) =>
                  updateManualReservation("phone", event.target.value)
                }
                type="tel"
                value={manualReservation.phone}
              />
            </label>

            <label className={styles.field}>
              <span>Email optional</span>
              <input
                onChange={(event) =>
                  updateManualReservation("email", event.target.value)
                }
                type="email"
                value={manualReservation.email}
              />
            </label>

            <label className={styles.field}>
              <span>Notes optional</span>
              <textarea
                onChange={(event) =>
                  updateManualReservation("notes", event.target.value)
                }
                rows={4}
                value={manualReservation.notes}
              />
            </label>

            <button className={styles.primaryButton} disabled={isSaving} type="submit">
              {isSaving ? "Saving..." : "Save reservation"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  function renderActiveSection() {
    if (activeSection === "customers") {
      return renderCustomers();
    }

    if (activeSection === "widgets") {
      return renderWidgetEditor(true);
    }

    if (activeSection === "floorplans") {
      return renderFloorplans();
    }

    if (activeSection === "reservations") {
      return renderReservations();
    }

    if (activeSection === "settings") {
      return renderWidgetEditor(true);
    }

    return renderOverview();
  }

  return (
    <main className={styles.adminShell}>
      <aside className={styles.sidebar}>
        <div className={styles.logoBlock}>
          <img src="/Placewise.png" alt="Placewise" />
        </div>
        <nav className={styles.navList} aria-label="Dashboard navigation">
          {navItems.map((item) => (
            <button
              aria-current={activeSection === item.id ? "page" : undefined}
              className={activeSection === item.id ? styles.navActive : ""}
              key={item.id}
              onClick={() => setActiveSection(item.id)}
              type="button"
            >
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

      <section className={styles.mainArea}>
        <header className={styles.topbar}>
          <div>
            <span>Internal admin</span>
            <h1>
              {activeSection.charAt(0).toUpperCase() + activeSection.slice(1)}
            </h1>
          </div>

          <div className={styles.headerControls}>
            <label>
              <span>Customer</span>
              <select
                disabled={customers.length === 0}
                onChange={(event) => selectCustomer(event.target.value)}
                value={selectedCustomerId}
              >
                {customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.name}
                  </option>
                ))}
              </select>
            </label>
            <span className={styles.emailPill}>{session?.user.email}</span>
            <button onClick={handleLogout} type="button">
              Logout
            </button>
          </div>
        </header>

        {isBooting || isLoadingCustomerData ? (
          <p className={styles.notice}>Dashboard is loading...</p>
        ) : null}

        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}

        {message ? (
          <p className={styles.success} role="status">
            {message}
          </p>
        ) : null}

        {!isBooting ? renderActiveSection() : null}
      </section>
    </main>
  );
}

export default AdminDashboard;
