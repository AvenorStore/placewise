import HotspotEditor from "./components/HotspotEditor";
import AdminDashboard from "./components/AdminDashboard";
import AdminLogin from "./components/AdminLogin";
import CustomerDashboard from "./components/CustomerDashboard";
import CustomerLogin from "./components/CustomerLogin";
import DemoRestaurantPage from "./components/DemoRestaurantPage";
import PublicWidgetPage from "./components/PublicWidgetPage";
import UltraLuxuryLanding from "./components/UltraLuxuryLanding";
import PricingPage from "./components/PricingPage";
import { restaurantConfig } from "./config/restaurant";

function App() {
  if (window.location.pathname === "/pricing") {
    return <PricingPage />;
  }
  if (window.location.pathname === "/hotspot-editor") {
    return <HotspotEditor config={restaurantConfig} />;
  }

  if (window.location.pathname === "/admin/login") {
    return <AdminLogin restaurantName={restaurantConfig.restaurant.name} />;
  }

  if (window.location.pathname === "/admin") {
    return <AdminDashboard config={restaurantConfig} />;
  }

  if (window.location.pathname === "/customer/login") {
    return <CustomerLogin />;
  }

  if (window.location.pathname === "/customer") {
    return <CustomerDashboard />;
  }

  const widgetRoute = window.location.pathname.match(/^\/widget\/([^/]+)$/);
  if (widgetRoute?.[1]) {
    return <PublicWidgetPage widgetSlug={decodeURIComponent(widgetRoute[1])} />;
  }

  if (window.location.pathname === "/demo/ristorante-luna") {
    return <DemoRestaurantPage />;
  }

  return <UltraLuxuryLanding />;
}

export default App;
