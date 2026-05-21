import { useEffect, useMemo, useState } from "react";
import { restaurantConfig } from "../config/restaurant";
import {
  getPublicWidgetBundle,
  isVisualBookingApiConfigured,
} from "../services/visualBookingApi";
import type { WidgetBundle } from "../types/visualBooking";
import BookingWidget from "./BookingWidget";
import styles from "./PublicWidgetPage.module.css";

type PublicWidgetPageProps = {
  widgetSlug: string;
};

function createLindenhofFallbackBundle(): WidgetBundle {
  const items = restaurantConfig.floorplan.hotspots
    .filter((hotspot) => hotspot.type === "table")
    .map((hotspot) => ({
      capacity: hotspot.seats,
      customerId: restaurantConfig.restaurant.id,
      description: hotspot.description,
      floorplanId: "lindenhof-local-floorplan",
      height: null,
      id: hotspot.id,
      itemNumber: hotspot.tableNumber ?? null,
      itemType: "table" as const,
      label: hotspot.label,
      metadata: {},
      rotation: 0,
      shape: "circle" as const,
      status: "active" as const,
      width: null,
      x: hotspot.x,
      y: hotspot.y,
      zoneId: hotspot.zoneId,
    }));

  return {
    customer: {
      id: restaurantConfig.restaurant.id,
      industry: "restaurant",
      name: restaurantConfig.restaurant.name,
      status: "active",
      websiteUrl: null,
    },
    floorplan: {
      customerId: restaurantConfig.restaurant.id,
      id: "lindenhof-local-floorplan",
      imageHeight: 941,
      imageUrl: "/floorplans/lindenhof-floorplan.png",
      imageWidth: 1672,
      isActive: true,
      name: "Lindenhof Demo Floorplan",
      styleName: "local-fallback",
      version: 1,
    },
    items,
    widget: {
      accentColor: "#d7b56d",
      backgroundColor: "#ffffff",
      borderRadius: "8px",
      brandName: restaurantConfig.restaurant.name,
      buttonStyle: "solid",
      customCss: "",
      customerId: restaurantConfig.restaurant.id,
      floorplanId: "lindenhof-local-floorplan",
      fontBody: "Inter",
      fontHeading: "Inter",
      id: "lindenhof-local-widget",
      isActive: true,
      logoUrl: "",
      markerStyle: "numbered_circle",
      primaryColor: "#0f5132",
      secondaryColor: "#17324d",
      showLogo: true,
      textColor: "#102033",
      widgetSlug: "lindenhof",
      widgetType: "restaurant_tables",
    },
  };
}

function PublicWidgetPage({ widgetSlug }: PublicWidgetPageProps) {
  const fallbackBundle = useMemo(() => createLindenhofFallbackBundle(), []);
  const [bundle, setBundle] = useState<WidgetBundle | null>(
    widgetSlug === "lindenhof" && !isVisualBookingApiConfigured()
      ? fallbackBundle
      : null,
  );
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(
    isVisualBookingApiConfigured() || widgetSlug !== "lindenhof",
  );

  useEffect(() => {
    let active = true;
    let hasLoadedOnce = false;

    async function loadBundle() {
      if (!isVisualBookingApiConfigured()) {
        if (widgetSlug === "lindenhof") {
          setBundle(fallbackBundle);
          setIsLoading(false);
          return;
        }

        setError("Supabase ist nicht konfiguriert.");
        setIsLoading(false);
        return;
      }

      if (!hasLoadedOnce) {
        setIsLoading(true);
      }
      setError("");

      try {
        const nextBundle = await getPublicWidgetBundle(widgetSlug);

        if (active) {
          setBundle(nextBundle);
          hasLoadedOnce = true;
        }
      } catch (loadError) {
        if (active) {
          if (widgetSlug === "lindenhof") {
            setBundle(fallbackBundle);
            setError("");
            hasLoadedOnce = true;
            return;
          }

          setBundle(null);
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Widget konnte nicht geladen werden.",
          );
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    loadBundle();
    const refreshInterval = window.setInterval(loadBundle, 3000);
    window.addEventListener("focus", loadBundle);

    return () => {
      active = false;
      window.clearInterval(refreshInterval);
      window.removeEventListener("focus", loadBundle);
    };
  }, [fallbackBundle, widgetSlug]);

  if (isLoading) {
    return (
      <main className={styles.stateShell}>
        <p>Widget wird geladen...</p>
      </main>
    );
  }

  if (error || !bundle) {
    return (
      <main className={styles.stateShell}>
        <h1>Widget nicht verfuegbar</h1>
        <p>{error || "Dieses Widget wurde nicht gefunden."}</p>
      </main>
    );
  }

  return <BookingWidget bundle={bundle} />;
}

export default PublicWidgetPage;
