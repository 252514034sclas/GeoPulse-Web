import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Bell,
  CloudSun,
  Home,
  Languages,
  Leaf,
  LogOut,
  Map as MapIcon,
  Menu,
  Moon,
  ShoppingBag,
  Sprout,
  Sun,
  User,
  WifiOff,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import type { FieldParcel } from "../types/api";

interface LayoutProps {
  children: React.ReactNode;
  fields?: FieldParcel[];
  unreadAlertsCount?: number;
}

const fieldAreaLabel = (field: FieldParcel) => {
  const area = Number(field.area_acres);
  return Number.isFinite(area) && area > 0 ? `${area.toFixed(1)} ac` : "area not set";
};

export const CropAdviceSubNav: React.FC = () => {
  const { t } = useAuth();
  const location = useLocation();
  const tabs = [
    { path: "/advisory", label: t("Farm Advice & Tasks", "ஆலோசனை & பணிகள்") },
    { path: "/irrigation", label: t("Water & Soil", "நீர் & மண்") },
    { path: "/satellite", label: t("Crop Health & Harvest", "பயிர் நலம் & மகசூல்") },
  ];
  return (
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Crop advice sections">
      {tabs.map((tab) => {
        const active = location.pathname === tab.path;
        return (
          <Link
            key={tab.path}
            to={tab.path}
            role="tab"
            aria-selected={active}
            className={`inline-flex items-center rounded-xl px-4 py-2 text-xs font-bold min-h-[40px] transition ${
              active
                ? "bg-emeraldgp text-white shadow-sm"
                : "border border-surfaceborder bg-white text-pine hover:bg-mist dark:border-[#2B3D2B] dark:bg-[#182218] dark:text-white"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
};

export const Layout: React.FC<LayoutProps> = ({
  children,
  fields = [],
  unreadAlertsCount = 0,
}) => {
  const {
    user,
    selectedFieldId,
    setSelectedFieldId,
    language,
    setLanguage,
    darkMode,
    toggleDarkMode,
    isOnline,
    t,
    logout,
  } = useAuth();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isAdviceGroup = ["/advisory", "/irrigation", "/satellite"].includes(location.pathname);

  const navItems = [
    { path: "/dashboard", label: t("Home", "முகப்பு"), icon: Home, active: location.pathname === "/dashboard" },
    { path: "/fields", label: t("My Fields", "என் வயல்கள்"), icon: MapIcon, active: location.pathname === "/fields" },
    { path: "/advisory", label: t("Crop Advice", "பயிர் ஆலோசனை"), icon: Sprout, active: isAdviceGroup },
    { path: "/weather", label: t("Weather", "வானிலை"), icon: CloudSun, active: location.pathname === "/weather" },
    { path: "/nutrition-market", label: t("Market", "சந்தை & உரம்"), icon: ShoppingBag, active: location.pathname === "/nutrition-market" },
    { path: "/notifications", label: t("Notifications", "அறிவிப்புகள்"), icon: Bell, badge: unreadAlertsCount, active: location.pathname === "/notifications" },
    { path: "/settings", label: t("Profile", "சுயவிவரம்"), icon: User, active: location.pathname === "/settings" },
  ];

  const activeField =
    fields.find((f) => f.id === selectedFieldId) || fields[0] || null;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-surfacebg dark:bg-pine text-pine dark:text-white">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-pine text-white border-r border-[#2B3D2B]">
        <div className="flex items-center gap-3 px-5 py-5 border-b border-[#223022]">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emeraldgp text-white font-bold shadow">
            <Leaf className="h-5 w-5" />
          </div>
          <div>
            <div className="text-lg font-extrabold tracking-tight">GeoPulse</div>
            <div className="text-[11px] text-[#9EAFA0]">{t("Farm Assistant", "விவசாய உதவியாளர்")}</div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center justify-between rounded-xl px-3.5 py-3 text-sm font-medium transition ${
                  item.active
                    ? "bg-emeraldgp text-white shadow-sm font-bold"
                    : "text-[#D5E0D6] hover:bg-[#182218] hover:text-white"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge && item.badge > 0 ? (
                  <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-pine">
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[#223022] p-4 space-y-2 text-xs text-[#9EAFA0]">
          <div className="truncate font-semibold text-white">{user?.full_name || "Farmer"}</div>
          <div className="truncate">{user?.farm_name || "My Farm"}</div>
          <button
            type="button"
            onClick={() => void logout()}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-[#2B3D2B] px-3 py-2.5 text-xs font-semibold text-rose-300 hover:bg-[#182218]"
          >
            <LogOut className="h-3.5 w-3.5" />
            {t("Sign Out", "வெளியேறு")}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative flex w-72 max-w-full flex-col bg-pine text-white p-4">
            <div className="flex items-center justify-between pb-4 border-b border-[#223022]">
              <span className="font-bold text-lg flex items-center gap-2">
                <Leaf className="h-5 w-5 text-limegp" /> GeoPulse
              </span>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg hover:bg-[#182218]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="mt-4 flex-1 space-y-1.5 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center justify-between rounded-xl px-3.5 py-3 text-sm ${
                      item.active ? "bg-emeraldgp text-white font-semibold" : "text-[#D5E0D6]"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                    {item.badge && item.badge > 0 ? (
                      <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-pine">
                        {item.badge}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={() => void logout()}
              className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-[#2B3D2B] py-2.5 text-xs text-rose-300"
            >
              <LogOut className="h-4 w-4" /> {t("Sign Out", "வெளியேறு")}
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        {!isOnline && (
          <div className="bg-amber-600 px-4 py-2 text-center text-xs font-semibold text-white flex items-center justify-center gap-2">
            <WifiOff className="h-4 w-4" />
            {t(
              "No internet connection. Saved farm details stay visible until your connection returns.",
              "இணைய இணைப்பு இல்லை. சேமித்த விவரங்கள் காண்பிக்கப்படுகின்றன."
            )}
          </div>
        )}

        <header className="sticky top-0 z-30 border-b border-surfaceborder bg-white/95 backdrop-blur px-3 sm:px-6 py-2.5 sm:py-3 dark:border-[#2B3D2B] dark:bg-[#182218]/95">
          <div className="flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
              <button
                type="button"
                aria-label="Open menu"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden shrink-0 rounded-xl border border-surfaceborder p-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center dark:border-[#2B3D2B]"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] sm:text-xs text-[#606860] dark:text-[#9EAFA0] truncate">
                  {user?.farm_name || t("My Farm", "என் பண்ணை")}
                </div>
                <div className="text-xs sm:text-sm font-bold text-pine dark:text-white truncate">
                  {activeField
                    ? `${activeField.name} · ${activeField.crop_type} (${fieldAreaLabel(activeField)})`
                    : t("Add your first field to start", "தொடங்க உங்கள் முதல் வயலை சேர்க்கவும்")}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {fields.length > 0 && (
                <select
                  aria-label="Active field"
                  value={activeField?.id ?? ""}
                  onChange={(e) => setSelectedFieldId(Number(e.target.value))}
                  className="hidden sm:block max-w-[220px] truncate rounded-xl border border-surfaceborder bg-surfacebg px-3 py-2 text-xs font-semibold text-pine min-h-[42px] dark:border-[#2B3D2B] dark:bg-[#101510] dark:text-white"
                >
                  {fields.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({f.crop_type})
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={() => setLanguage(language === "en" ? "ta" : "en")}
                className="inline-flex items-center gap-1 rounded-xl border border-surfaceborder px-2.5 sm:px-3 py-2 text-xs font-semibold min-h-[42px] hover:bg-mist dark:border-[#2B3D2B] dark:hover:bg-[#223022]"
                title="Switch English / Tamil"
              >
                <Languages className="h-3.5 w-3.5 text-emeraldgp dark:text-limegp" />
                <span>{language === "en" ? "தமிழ்" : "EN"}</span>
              </button>

              <button
                type="button"
                aria-label="Toggle dark theme"
                onClick={toggleDarkMode}
                className="rounded-xl border border-surfaceborder p-2.5 min-h-[42px] min-w-[42px] flex items-center justify-center hover:bg-mist dark:border-[#2B3D2B] dark:hover:bg-[#223022]"
              >
                {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>
          </div>
          {fields.length > 0 && (
            <div className="mt-2 sm:hidden">
              <select
                aria-label="Active field mobile"
                value={activeField?.id ?? ""}
                onChange={(e) => setSelectedFieldId(Number(e.target.value))}
                className="w-full truncate rounded-xl border border-surfaceborder bg-surfacebg px-3 py-2 text-xs font-semibold text-pine min-h-[42px] dark:border-[#2B3D2B] dark:bg-[#101510] dark:text-white"
              >
                {fields.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({f.crop_type} · {fieldAreaLabel(f)})
                  </option>
                ))}
              </select>
            </div>
          )}
        </header>

        <main className="flex-1 px-3 py-4 sm:p-6 pb-28 lg:pb-10 max-w-7xl w-full mx-auto min-w-0">
          {children}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="Mobile quick navigation"
          className="fixed bottom-0 inset-x-0 z-30 flex lg:hidden border-t border-surfaceborder bg-white/95 backdrop-blur pb-safe dark:border-[#2B3D2B] dark:bg-[#182218]/95"
        >
          {[
            { path: "/dashboard", label: t("Home", "முகப்பு"), icon: Home, active: location.pathname === "/dashboard", badge: 0 },
            { path: "/fields", label: t("My Fields", "வயல்கள்"), icon: MapIcon, active: location.pathname === "/fields", badge: 0 },
            { path: "/advisory", label: t("Advice", "ஆலோசனை"), icon: Sprout, active: isAdviceGroup, badge: 0 },
            { path: "/weather", label: t("Weather", "வானிலை"), icon: CloudSun, active: location.pathname === "/weather", badge: 0 },
            { path: "/notifications", label: t("Alerts", "எச்சரிக்கை"), icon: Bell, active: location.pathname === "/notifications", badge: unreadAlertsCount },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`relative flex-1 flex flex-col items-center justify-center py-2 min-h-[58px] text-[11px] font-medium ${
                  item.active ? "text-emeraldgp dark:text-limegp font-bold" : "text-[#606860] dark:text-[#9EAFA0]"
                }`}
              >
                <span className="relative">
                  <Icon className="h-5 w-5 mb-0.5" />
                  {item.badge > 0 && (
                    <span className="absolute -top-1 -right-2 rounded-full bg-amber-500 px-1.5 text-[9px] font-bold text-pine">
                      {item.badge > 9 ? "9+" : item.badge}
                    </span>
                  )}
                </span>
                <span className="truncate max-w-[60px]">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
