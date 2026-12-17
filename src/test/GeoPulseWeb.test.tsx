import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "../context/AuthContext";
import { InfoBadge, QueryErrorCard, StaleNotice } from "../components/InfoBadge";
import { LandValidationCard } from "../components/LandValidationCard";
import { FieldMapLibre } from "../components/FieldMapLibre";
import { RecommendationCard } from "../components/RecommendationCard";
import { Layout } from "../components/Layout";
import {
  AnimatedNumber,
  ContextualWeatherIcon,
  CropArtBanner,
} from "../components/MotionPrimitives";
import { ForgotPasswordPage, LoginPage } from "../pages/AuthPages";
import { DashboardPage } from "../pages/DashboardPage";
import { AdvisoryPage } from "../pages/AdvisoryPage";
import { FieldsPage } from "../pages/FieldsPage";
import { IrrigationSoilPage } from "../pages/IrrigationSoilPage";
import { NotificationsPage, SettingsPage } from "../pages/NotificationsSettingsPages";
import {
  apiClient,
  extractApiError,
  getStoredToken,
  setStoredToken,
} from "../api/client";

function renderWithProviders(ui: React.ReactElement, route = "/dashboard") {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

describe("GeoPulse Web Farmer-First Redesign Verification", () => {
  beforeEach(() => {
    localStorage.clear();
    onlineManager.setOnline(true);
    vi.restoreAllMocks();
  });

  it("renders plain farmer-friendly provenance labels instead of raw technical enums or % scores", () => {
    render(
      <div>
        <InfoBadge informationType="MEASURED" confidence="HIGH (70%)" timestamp="2026-12-04T08:00:00Z" />
        <InfoBadge informationType="MODEL_ESTIMATED" confidence="LOW" />
        <InfoBadge informationType="UNKNOWN" />
      </div>
    );
    expect(screen.getByText("Measured")).toBeInTheDocument();
    expect(screen.getByText("Calculated estimate")).toBeInTheDocument();
    expect(screen.getByText("Not available yet")).toBeInTheDocument();
    expect(screen.getByText(/Confirmed by your field reading/)).toBeInTheDocument();
    expect(screen.queryByText(/70%/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Reliability:/i)).not.toBeInTheDocument();
  });

  it("renders actionable farmer recommendations answering what, field, when, amount, why, and delay risk", () => {
    render(
      <RecommendationCard
        title="Does your field need water?"
        fieldLabel="Samba North (Paddy · 3.5 ac)"
        urgent
        rec={{
          domain: "irrigation",
          action: "Water field lightly tomorrow morning",
          reason: "Topsoil drying without rain forecast",
          timing: "Tomorrow 6:00 AM – 8:00 AM",
          estimated_quantity: null,
          expected_benefit: "Prevents leaf rolling during panicle initiation",
          risks_and_conditions: "Delaying past 48 hours stresses flowering tillers",
          confidence_level: "LOW",
          confidence_score: 0.35,
          information_type: "MODEL_ESTIMATED",
          sources_used: ["Regional Soil & Weather Balance"],
          assumptions: ["Field area missing"],
          minimum_info_needed: ["Field size (acres)"],
          farmer_message: "Needs field check before pumping.",
          provisional: true,
        }}
      />
    );
    expect(screen.getByText(/Field: Samba North/)).toBeInTheDocument();
    expect(screen.getByText(/Water field lightly tomorrow morning/)).toBeInTheDocument();
    expect(screen.getByText(/Needs field size or soil test first/)).toBeInTheDocument();
    expect(screen.getByText(/If delayed or risky conditions:/)).toBeInTheDocument();
    expect(screen.getByText(/Improve accuracy by adding:/)).toBeInTheDocument();
    expect(screen.getByText(/How was this advice calculated\?/)).toBeInTheDocument();
    expect(screen.queryByText(/35%/)).not.toBeInTheDocument();
  });

  it("shows farmer-focused login without software jargon and clears prior field selection", async () => {
    localStorage.setItem("geopulse_selected_field_id", "999");
    const postSpy = vi.spyOn(apiClient, "post").mockResolvedValueOnce({
      data: {
        access_token: "jwt-test-token",
        token_type: "bearer",
        user: {
          id: 10,
          email: "farmer@test.com",
          full_name: "Farmer Test",
          farm_name: "Delta Plot",
          total_area_ha: 2.0,
          preferred_language: "en",
          theme_preference: "LIGHT",
          created_at: "2026-12-04T08:00:00Z",
        },
      },
    } as never);

    renderWithProviders(<LoginPage />, "/login");
    expect(screen.getByText("Know what your fields need today.")).toBeInTheDocument();
    expect(screen.queryByText(/FastAPI|PostgreSQL|MapLibre|JWT/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Email Address"), {
      target: { value: "farmer@test.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "SecurePass123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign In" }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith("/api/v1/auth/login", {
        email: "farmer@test.com",
        password: "SecurePass123!",
      });
    });
    expect(getStoredToken()).toBe("jwt-test-token");
    expect(localStorage.getItem("geopulse_selected_field_id")).toBeNull();
  });

  it("shows honest DELIVERY_UNAVAILABLE response on forgot password without claiming email sent", async () => {
    vi.spyOn(apiClient, "post").mockResolvedValueOnce({
      data: {
        status: "DELIVERY_UNAVAILABLE",
        email_sent: false,
        message: "Password reset email is not configured on this server.",
      },
    } as never);

    renderWithProviders(<ForgotPasswordPage />, "/forgot-password");
    fireEvent.change(screen.getByPlaceholderText("Registered email"), {
      target: { value: "farmer@test.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Request Recovery Status" }));

    await waitFor(() => {
      expect(screen.getByText("DELIVERY_UNAVAILABLE")).toBeInTheDocument();
    });
  });

  it("guides first-time farmers through adding their first field when none are registered", async () => {
    setStoredToken("valid-jwt");
    vi.spyOn(apiClient, "get").mockImplementation(async (url: string) => {
      if (url === "/api/v1/auth/me") {
        return {
          data: {
            id: 2,
            email: "new@farm.test",
            full_name: "Lakshmi Devi",
            farm_name: "Kaveri Farm",
            total_area_ha: 0,
            preferred_language: "en",
            theme_preference: "LIGHT",
            created_at: "2026-12-04T08:00:00Z",
          },
        } as never;
      }
      return {
        data: {
          farmer_name: "Lakshmi Devi",
          farm_name: "Kaveri Farm",
          total_fields: 0,
          active_alerts_count: 0,
          average_soil_moisture: 0,
          average_crop_vigor: 0,
          spraying_safe_today: true,
          system_status: "Ready",
          data_disclaimer: "",
          fields: [],
          recent_alerts: [],
          todays_tasks: [],
          weather: null,
          mandi_highlights: [],
        },
      } as never;
    });

    renderWithProviders(<DashboardPage />, "/dashboard");
    await waitFor(() => {
      expect(screen.getByText(/Step 2 of 2: Add your first field/)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Save Field & Open Farm Home" })).toBeInTheDocument();
    });
  });

  it("shows urgent warnings, watering status, market prices, and hides developer provider diagnostics on returning dashboard", async () => {
    setStoredToken("valid-jwt");
    vi.spyOn(apiClient, "get").mockImplementation(async (url: string) => {
      if (url === "/api/v1/auth/me") {
        return {
          data: {
            id: 1,
            email: "a@geopulse.test",
            full_name: "Farmer Arumugam",
            farm_name: "Thanjavur Farm",
            total_area_ha: 1.5,
            preferred_language: "en",
            theme_preference: "LIGHT",
            created_at: "2026-12-04T08:00:00Z",
          },
        } as never;
      }
      if (url === "/api/v1/dashboard") {
        return {
          data: {
            farmer_name: "Farmer Arumugam",
            farm_name: "Thanjavur Farm",
            total_fields: 1,
            active_alerts_count: 1,
            average_soil_moisture: 64.0,
            average_crop_vigor: 0.0,
            spraying_safe_today: false,
            system_status: "Operational",
            data_disclaimer: "",
            fields: [
              {
                id: 7,
                name: "Samba Block A",
                crop_type: "Paddy",
                area_acres: 3.7,
                status: "Active",
                latitude: 10.78,
                longitude: 79.13,
              },
            ],
            recent_alerts: [],
            todays_tasks: [],
            weather: {
              id: 1,
              location: "Thanjavur",
              temperature_c: 29.5,
              humidity_percent: 78,
              precipitation_mm: 2.0,
              wind_speed_kmh: 19,
              spray_safe: false,
              spray_advice: "High wind risk",
              status_message: "Windy",
              data_source: "Regional Weather",
              is_live: true,
              is_cached: false,
              is_model_forecast: true,
              updated_at: "2026-12-04T08:00:00Z",
              information_type: "PROVIDER_FORECAST",
            },
            mandi_highlights: [
              { commodity: "Paddy", mandi_name: "Thanjavur", state: "TN", modal_price: 2350, trend_pct: 2.1, unit: "Rs/q" },
            ],
          },
        } as never;
      }
      return {
        data: {
          status: "SUCCESS",
          variables: {
            soil_moisture: { display_value: "64.0%", information_type: "MODEL_ESTIMATED", confidence_level: "MODERATE" },
            crop_health: { display_value: "Waiting for clear sky", information_type: "UNKNOWN", confidence_level: "LOW" },
          },
          recommendations: {
            irrigation: {
              domain: "irrigation",
              action: "No watering needed today",
              reason: "Soil holds adequate moisture",
              timing: "Check again in 2 days",
              estimated_quantity: "0 litres",
              expected_benefit: "Saves diesel and water",
              risks_and_conditions: "Over-watering can yellow lower leaves",
              confidence_level: "MODERATE",
              confidence_score: 0.72,
              information_type: "MODEL_ESTIMATED",
              sources_used: ["Soil Water Balance"],
              assumptions: [],
              minimum_info_needed: [],
              farmer_message: "Moisture is sufficient today.",
            },
          },
        },
      } as never;
    });

    renderWithProviders(<DashboardPage />, "/dashboard");

    await waitFor(() => {
      expect(screen.getAllByText(/Farmer Arumugam/).length).toBeGreaterThan(0);
      expect(screen.getByText("Attention Needed Today")).toBeInTheDocument();
      expect(screen.getByText("64.0%")).toBeInTheDocument();
      expect(screen.getByText("Rs 2350/q")).toBeInTheDocument();
    });
    expect(screen.queryByText(/Provider Transparency|Provider Health/i)).not.toBeInTheDocument();
  });

  it("renders simple farmer navigation labels across desktop and mobile and switches EN/TA cleanly", () => {
    renderWithProviders(
      <Layout fields={[{ id: 1, name: "South Plot", crop_type: "Cotton", area_acres: 2.0, status: "Active", latitude: 11.0, longitude: 77.0 }]}>
        <div>Child Content</div>
      </Layout>
    );
    expect(screen.getByLabelText("Main navigation")).toBeInTheDocument();
    expect(screen.getByLabelText("Mobile quick navigation")).toBeInTheDocument();
    expect(screen.getAllByText("Home").length).toBeGreaterThan(0);
    expect(screen.getAllByText("My Fields").length).toBeGreaterThan(0);
    expect(screen.getByText("Crop Advice")).toBeInTheDocument();
    expect(screen.getAllByText("Weather").length).toBeGreaterThan(0);
    expect(screen.getByText("Market")).toBeInTheDocument();
    expect(screen.getByText("Notifications")).toBeInTheDocument();
    expect(screen.getByText("Profile")).toBeInTheDocument();

    fireEvent.click(screen.getByTitle("Switch English / Tamil"));
    expect(screen.getAllByText("முகப்பு").length).toBeGreaterThan(0);
  });

  it("surfaces offline awareness banner when browser loses network connectivity", async () => {
    renderWithProviders(
      <Layout fields={[]}>
        <div>Child Content</div>
      </Layout>
    );
    fireEvent(window, new Event("offline"));
    await waitFor(() => {
      expect(screen.getByText(/No internet connection/)).toBeInTheDocument();
    });
  });

  it("formats offline error safely and triggers Try Again cleanly", () => {
    expect(extractApiError(new Error("boom"))).toBe("boom");
    const retrySpy = vi.fn();
    render(
      <div>
        <StaleNotice isCached timestamp="2025-01-01T00:00:00Z" maxAgeHours={24} label="Weather update" />
        <QueryErrorCard title="Update unavailable" error={new Error("Timeout")} onRetry={retrySpy} />
      </div>
    );
    expect(screen.getByText(/Older information:/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try Again" }));
    expect(retrySpy).toHaveBeenCalledTimes(1);
  });

  it("supports individual notification Mark Read, Details expand, and mobile alert disclosure", async () => {
    setStoredToken("jwt");
    vi.spyOn(apiClient, "get").mockImplementation(async (url: string) => {
      if (url === "/api/v1/fields") return { data: [] } as never;
      if (url === "/api/v1/notifications") {
        return {
          data: [
            {
              id: 42,
              field_id: 7,
              field_name: "Samba Block",
              category: "Irrigation",
              priority: "HIGH",
              title_en: "Irrigate 18 mm tomorrow",
              message_en: "Root zone moisture dropped below 45%.",
              action_needed: "Run drip 90 mins",
              input_quantity: "72,000 litres",
              reason: "Crop needs water",
              source: "Water Balance",
              confidence: "MODERATE",
              created_at: "2026-12-04T06:00:00Z",
              is_read: false,
            },
          ],
        } as never;
      }
      return {
        data: {
          quiet_hours_enabled: true,
          quiet_hours_start: "21:00",
          quiet_hours_end: "06:00",
          language: "en",
          irrigation_enabled: true,
          weather_enabled: true,
          spraying_enabled: true,
          agronomy_enabled: true,
          crop_health_enabled: true,
          inspection_enabled: true,
          min_priority: "LOW",
        },
      } as never;
    });
    const postSpy = vi.spyOn(apiClient, "post").mockResolvedValue({ data: { status: "success", is_read: true } } as never);

    renderWithProviders(<NotificationsPage />, "/notifications");
    await waitFor(() => expect(screen.getByText("Irrigate 18 mm tomorrow")).toBeInTheDocument());
    expect(screen.getByText(/Closed-screen push alerts currently require the GeoPulse mobile app/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    expect(screen.getByText(/72,000 litres/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Mark Read" }));
    await waitFor(() => expect(postSpy).toHaveBeenCalledWith("/api/v1/notifications/42/read"));
  });

  it("supports location verification and sowing_date field editing on My Fields", async () => {
    setStoredToken("jwt");
    vi.spyOn(apiClient, "get").mockImplementation(async (url: string) => {
      if (url === "/api/v1/fields") {
        return {
          data: [
            {
              id: 7,
              name: "Samba Block A",
              crop_type: "Paddy",
              soil_type: "Clay Loam",
              area_acres: 3.5,
              sowing_date: "2026-10-01",
              status: "Active",
              latitude: 10.787,
              longitude: 79.1378,
            },
          ],
        } as never;
      }
      return { data: { type: "FeatureCollection", features: [] } } as never;
    });
    const postSpy = vi.spyOn(apiClient, "post").mockResolvedValue({
      data: [{ id: 7, name: "Samba Block A" }],
    } as never);
    const putSpy = vi.spyOn(apiClient, "put").mockResolvedValue({
      data: { id: 7, name: "Samba Block A", crop_type: "Paddy", soil_type: "Clay Loam", area_acres: 3.5, sowing_date: "2026-10-15", status: "Active", latitude: 10.787, longitude: 79.1378 },
    } as never);

    renderWithProviders(<FieldsPage />, "/fields");
    await waitFor(() => expect(screen.getByText("Samba Block A")).toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: "Check Location" }));
    await waitFor(() => expect(postSpy).toHaveBeenCalledWith("/api/v1/fields/spatial-query", null, expect.anything()));
    expect(screen.getByText(/Point falls inside 1 parcel/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText("Sowing Date"), { target: { value: "2026-10-15" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    await waitFor(() =>
      expect(putSpy).toHaveBeenCalledWith(
        "/api/v1/fields/7",
        expect.objectContaining({ sowing_date: "2026-10-15" })
      )
    );
  });

  it("hydrates farmer profile and shows Kisan helpline cleanly without developer diagnostics", async () => {
    setStoredToken("jwt");
    vi.spyOn(apiClient, "get").mockImplementation(async (url: string) => {
      if (url === "/api/v1/auth/me") {
        return {
          data: {
            id: 1,
            email: "surya@farm.test",
            full_name: "Surya Kumar",
            farm_name: "Cauvery Basin Farm",
            total_area_ha: 2.0,
            preferred_language: "en",
            theme_preference: "LIGHT",
            created_at: "2026-12-04T08:00:00Z",
          },
        } as never;
      }
      return { data: [] } as never;
    });

    renderWithProviders(<SettingsPage />, "/settings");
    await waitFor(() => {
      expect(screen.getByDisplayValue("Surya Kumar")).toBeInTheDocument();
      expect(screen.getByText(/Download My Field Map/)).toBeInTheDocument();
      expect(screen.getByText(/Call 1800-180-1551/)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Connected Agricultural Providers/i)).not.toBeInTheDocument();
  });

  it("renders LandValidationCard clearly for AGRICULTURAL, BUILT_UP, MIXED, UNCERTAIN, and UNAVAILABLE", () => {
    const base = {
      confidence_level: "HIGH",
      suitability_score: 0.1,
      area_m2: 4000,
      area_acres: 1.0,
      centroid_lat: 13.04,
      centroid_lon: 80.23,
      building_count: 6,
      minor_farm_structures_count: 0,
      building_coverage_pct: 48,
      built_up_pct: 82,
      cropland_pct: 0,
      vegetation_pct: 4,
      water_pct: 0,
      mean_ndvi: 0.14,
      mean_ndbi: 0.12,
      cloud_cover_pct: 5,
      farmer_message_ta: "",
      recommended_action: "Select another farm parcel.",
      recommended_action_ta: "",
      reasons: ["Building footprints cover 48% of the parcel."],
      data_sources_used: ["ESA WorldCover 10m", "OpenStreetMap Overpass"],
      missing_or_unavailable_sources: [],
      limitations: [],
      validated_at: "2026-12-04T00:00:00Z",
      retry_recommended: false,
    };

    const { rerender } = renderWithProviders(
      <LandValidationCard
        validation={{
          ...base,
          status: "BUILT_UP",
          is_agricultural_valid: false,
          can_register: false,
          title: "⚠️ This doesn't appear to be agricultural land.",
          farmer_message:
            "⚠️ This doesn't appear to be agricultural land. The area you marked looks like buildings or a built-up property.",
        }}
      />
    );
    expect(screen.getAllByText(/This doesn't appear to be agricultural land\./).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("82%")).toBeInTheDocument();

    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider>
          <MemoryRouter>
            <LandValidationCard
              validation={{
                ...base,
                status: "AGRICULTURAL",
                is_agricultural_valid: true,
                can_register: true,
                cropland_pct: 96,
                built_up_pct: 0,
                building_count: 1,
                minor_farm_structures_count: 1,
                title: "Verified Agricultural Land",
                farmer_message: "This parcel matches agricultural farmland.",
              }}
            />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>
    );
    expect(screen.getByText("Verified Agricultural Land")).toBeInTheDocument();
    expect(screen.getByText(/1 small shed/)).toBeInTheDocument();

    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider>
          <MemoryRouter>
            <LandValidationCard
              validation={{
                ...base,
                status: "MIXED",
                is_agricultural_valid: false,
                can_register: false,
                title: "Parcel Contains Both Farmland and Built-Up Property",
                farmer_message: "Please mark only the cultivated crop area.",
              }}
            />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>
    );
    expect(screen.getByText(/Result: MIXED/)).toBeInTheDocument();

    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider>
          <MemoryRouter>
            <LandValidationCard
              validation={{
                ...base,
                status: "UNCERTAIN",
                is_agricultural_valid: false,
                can_register: false,
                confidence_level: "LOW",
                cloud_cover_pct: 85,
                retry_recommended: true,
                title: "Unable to Confirm Agricultural Land",
                farmer_message: "Recent satellite pass was cloud-covered; please retry.",
              }}
              onRetry={() => {}}
            />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>
    );
    expect(screen.getByText(/Result: UNCERTAIN/)).toBeInTheDocument();

    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider>
          <MemoryRouter>
            <LandValidationCard
              validation={{
                ...base,
                status: "UNAVAILABLE",
                is_agricultural_valid: false,
                can_register: false,
                retry_recommended: true,
                title: "Land Verification Temporarily Unavailable",
                farmer_message: "Services unreachable right now.",
              }}
              onRetry={() => {}}
            />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>
    );
    expect(screen.getByRole("button", { name: "Retry Land Check" })).toBeInTheDocument();
  });

  it("blocks built-up boundary creation in FieldsPage and shows warning before allowing save", async () => {
    setStoredToken("valid-jwt");
    vi.spyOn(apiClient, "get").mockImplementation(async (url: string) => {
      if (url === "/api/v1/auth/me") {
        return {
          data: {
            id: 1,
            email: "f@farm.test",
            full_name: "Kamaraj",
            farm_name: "Delta Plot",
            total_area_ha: 2,
            preferred_language: "en",
            theme_preference: "LIGHT",
            created_at: "2026-12-04T00:00:00Z",
          },
        } as never;
      }
      if (url === "/api/v1/fields/geojson") return { data: { type: "FeatureCollection", features: [] } } as never;
      return { data: [] } as never;
    });

    vi.spyOn(apiClient, "post").mockImplementation(async (url: string) => {
      if (url === "/api/v1/fields/validate-land") {
        return {
          data: {
            status: "BUILT_UP",
            is_agricultural_valid: false,
            can_register: false,
            confidence_level: "HIGH",
            suitability_score: 0.08,
            area_m2: 4000,
            area_acres: 1.0,
            centroid_lat: 13.04,
            centroid_lon: 80.23,
            building_count: 5,
            minor_farm_structures_count: 0,
            building_coverage_pct: 45,
            built_up_pct: 80,
            cropland_pct: 0,
            vegetation_pct: 2,
            water_pct: 0,
            mean_ndvi: 0.11,
            mean_ndbi: 0.14,
            cloud_cover_pct: 0,
            title: "⚠️ This doesn't appear to be agricultural land.",
            farmer_message: "⚠️ This doesn't appear to be agricultural land. Built-up property detected.",
            farmer_message_ta: "",
            recommended_action: "Mark a cultivated farm field instead.",
            recommended_action_ta: "",
            reasons: ["Dense urban buildings detected."],
            data_sources_used: ["ESA WorldCover 10m"],
            missing_or_unavailable_sources: [],
            limitations: [],
            validated_at: "2026-12-04T00:00:00Z",
            retry_recommended: false,
          },
        } as never;
      }
      return { data: {} } as never;
    });

    renderWithProviders(<FieldsPage />, "/fields");
    fireEvent.click(await screen.findByRole("button", { name: /Add New Field/i }));
    fireEvent.change(await screen.findByPlaceholderText("Parcel Name (e.g. East Samba)"), {
      target: { value: "Town House" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create Plot at Location" }));
    fireEvent.click(screen.getByRole("button", { name: "Check Land Type First" }));

    await waitFor(() => {
      expect(screen.getByText(/Built-up property detected/)).toBeInTheDocument();
    });
  });

  it("renders mobile bottom navigation links and touch pan/mark toggle cleanly", () => {
    setStoredToken("valid-jwt");
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: { id: 1, email: "x@y.com", full_name: "Farmer", farm_name: "Plot", total_area_ha: 1, preferred_language: "en", theme_preference: "LIGHT", created_at: "2026-12-04T00:00:00Z" } } as never);

    renderWithProviders(
      <Layout fields={[]} unreadAlertsCount={2}>
        <FieldMapLibre fields={[]} selectedFieldId={null} drawingMode={true} />
      </Layout>,
      "/fields"
    );

    const mobileNav = screen.getByRole("navigation", { name: "Mobile quick navigation" });
    expect(mobileNav).toBeInTheDocument();
    expect(screen.getByText("Alerts")).toBeInTheDocument();

    const modeBtn = screen.getByRole("button", { name: /Marking Corners/i });
    fireEvent.click(modeBtn);
    expect(screen.getByRole("button", { name: /Pan & Zoom Only/i })).toBeInTheDocument();

    const hybridBtn = screen.getByRole("button", { name: "Hybrid" });
    fireEvent.click(hybridBtn);
    expect(hybridBtn.className).toContain("bg-emeraldgp");
  });

  it("renders farmer-first 7-section Farm Advice for Paddy Rice without raw jargon or percentage scores", async () => {
    setStoredToken("valid-jwt");
    vi.spyOn(apiClient, "get").mockImplementation(async (url: string) => {
      if (url === "/api/v1/auth/me") {
        return {
          data: { id: 1, email: "x@y.com", full_name: "Farmer", farm_name: "Delta", total_area_ha: 1, preferred_language: "en", theme_preference: "LIGHT", created_at: "2026-12-04T00:00:00Z" },
        } as never;
      }
      if (url === "/api/v1/fields") {
        return {
          data: [
            {
              id: 5,
              name: "Cauvery Bund",
              crop_type: "Paddy (Rice)",
              soil_type: "Clay Loam",
              area_acres: 2.5,
              sowing_date: "2026-10-01",
              status: "Active",
              latitude: 10.78,
              longitude: 79.13,
            },
          ],
        } as never;
      }
      if (url.includes("/intelligence/unified/")) {
        return {
          data: {
            status: "SUCCESS",
            field_id: 5,
            field_name: "Cauvery Bund",
            crop_type: "Paddy (Rice)",
            soil_type: "Clay Loam",
            area_acres: 2.5,
            official_knowledge_source: "TNAU Agritech & ICAR-NRRI",
            variables: {
              weather: { display_value: "31°C · Clear", information_type: "PROVIDER_FORECAST", farmer_message: "Dry breeze today." },
              soil_moisture: { display_value: "62%", information_type: "MODEL_ESTIMATED", source: "FAO Soil Water Balance" },
              crop_health: { display_value: "Unavailable (Cloud Cover)", information_type: "UNKNOWN" },
              yield_outlook: { display_value: "4.2 - 5.1 t/ha", source: "ICAR Benchmark" },
              market: { display_value: "Rs 2300/q", farmer_message: "Saved seasonal mandi guide." },
            },
            irrigation_detail: {
              is_paddy_crop: true,
              water_needed_now: true,
              daily_crop_water_demand_mm: 4.8,
              next_check_in: "Check paddy water level again tomorrow morning",
              field_verification_steps: ["Walk bunds: check if 2–5 cm standing water is already present."],
              paddy_water_practice: {
                is_paddy: true,
                stage: "mid_flowering",
                target_standing_water: "2–5 cm shallow standing water",
                standing_water_observed: false,
                practice_note: "Paddy uses bund standing-water checks rather than upland soil % alone.",
              },
            },
            fertilizer_detail: {
              urea_total_kg: 137.5,
              dap_total_kg: 87.5,
              mop_total_kg: 50,
              urea_per_acre_kg: 55,
              dap_per_acre_kg: 35,
              mop_per_acre_kg: 20,
              schedule: [],
              safety_tips: [],
            },
            spraying_detail: {
              is_safe_now: true,
              verdict: "Calm morning air; low wind drift risk.",
            },
            recommendations: {
              irrigation: {
                domain: "irrigation",
                action: "Check bunds first: top up 2–5 cm standing water ONLY if soil shows hairline cracks.",
                reason: "Lowland paddy needs shallow standing water during flowering.",
                timing: "Early morning (06:00–08:30 AM)",
                estimated_quantity: "Up to 90,000 L ONLY if dried out",
                expected_benefit: "Prevents spikelet sterility.",
                risks_and_conditions: "Do not pump blindly if bund water is already standing.",
                confidence_level: "MODERATE",
                confidence_score: 0.65,
                information_type: "MODEL_ESTIMATED",
                sources_used: ["Open-Meteo", "FAO-56 Water Balance"],
                assumptions: ["Bund water depth not reported."],
                minimum_info_needed: ["Current paddy standing water check"],
                farmer_message: "Standing water depth was not recently reported.",
                provisional: true,
              },
              spraying: {
                domain: "spraying",
                action: "Safe Spray Window Open",
                reason: "Low wind today",
                timing: "06:00–09:00 AM",
                estimated_quantity: "Follow label dose",
                expected_benefit: "Avoids drift",
                risks_and_conditions: "Consult local KVK",
                confidence_level: "MODERATE",
                confidence_score: 0.7,
                information_type: "PROVIDER_FORECAST",
                sources_used: ["Open-Meteo"],
                assumptions: [],
                minimum_info_needed: [],
                farmer_message: "Safe wind window",
              },
              fertilizer: {
                domain: "fertilizer",
                action: "Apply split urea when bund water is shallow",
                reason: "Balanced nutrition",
                timing: "Tillering & Panicle Initiation",
                estimated_quantity: "Urea 137.5 kg, DAP 87.5 kg, MOP 50 kg",
                expected_benefit: "Stronger tillers",
                risks_and_conditions: "Do not broadcast on dry soil",
                confidence_level: "MODERATE",
                confidence_score: 0.65,
                information_type: "MODEL_ESTIMATED",
                sources_used: ["ICAR-TNAU"],
                assumptions: [],
                minimum_info_needed: [],
                farmer_message: "Split dosage guide",
              },
            },
            ai_advisory: {
              question: "Summary",
              answer: "Check bunds before pumping.",
              information_type: "AI_INFERRED",
              confidence_level: "MODERATE",
              confidence_score: 0.65,
              sources_used: ["TNAU"],
              minimum_info_needed: [],
              primary_recommendation: {
                domain: "irrigation",
                action: "Walk bunds before starting the pump.",
                reason: "Lowland paddy depends on standing water check.",
                timing: "Early morning",
                estimated_quantity: "Up to 90,000 L ONLY if dry",
                expected_benefit: "Saves pumping fuel",
                risks_and_conditions: "Check bunds first",
                confidence_level: "MODERATE",
                confidence_score: 0.65,
                information_type: "MODEL_ESTIMATED",
                sources_used: [],
                assumptions: [],
                minimum_info_needed: [],
                farmer_message: "Walk bunds first.",
              },
            },
          },
        } as never;
      }
      if (url.includes("/knowledge/crop-advisory")) {
        return {
          data: {
            crop: "Paddy / Rice",
            is_exact_crop_match: true,
            botanical_name: "Oryza sativa L.",
            growth_stage_inquired: "Flowering",
            recommended_varieties: ["CO 51", "CR 1009 Sub 1"],
            variety_profiles: [
              {
                name: "CO 51",
                season: "Kuruvai",
                duration: "105–110 days",
                soil_fit: "Clay loam",
                water_need: "Lower seasonal water use",
                why_choose: "Good for short canal season.",
              },
            ],
            seed_rate_kg_ha: 40,
            sowing_windows: { Kuruvai: "May – June" },
            fertilizer_schedule: {
              total_n: 120,
              total_p: 40,
              total_k: 40,
              split_schedule: "Split urea cleanly.",
              plain_farmer_schedule: [
                { stage: "Active Tillering", timing: "18–25 days", what_to_do: "Spread urea split on drained moist mud." },
              ],
            },
            critical_watering_stages: [],
            pest_and_disease_ipm: [
              {
                pest_name: "Yellow Stem Borer",
                local_name: "Kuruthu Poochi",
                damage_symptoms: "Dried central shoots ('dead hearts').",
                field_scouting: "Examine 20 hills weekly.",
                non_chemical_ipm: "Use pheromone traps and Trichogramma cards first.",
                chemical_precaution_only: "Verify KVK-approved product & wear PPE only if past threshold.",
                ipm_management: "Natural traps first.",
              },
            ],
            government_helpline: "1800-180-1551",
            official_source: "TNAU Agritech Portal",
          },
        } as never;
      }
      if (url === "/api/v1/advisory/tasks") return { data: [] } as never;
      return { data: {} } as never;
    });

    renderWithProviders(<AdvisoryPage />, "/advisory");

    await waitFor(() => {
      expect(screen.getByText("1. What Should I Do Today?")).toBeInTheDocument();
      expect(screen.getByText("2. Watering Advice")).toBeInTheDocument();
      expect(screen.getByText("3. Crop Health & Field Warnings")).toBeInTheDocument();
      expect(screen.getByText("4. Fertilizer & Crop Care")).toBeInTheDocument();
      expect(screen.getByText(/5\. Pest Protection/)).toBeInTheDocument();
      expect(screen.getByText(/6\. Weather, Suitable Varieties/)).toBeInTheDocument();
      expect(screen.getByText(/7\. How was this advice calculated\?/)).toBeInTheDocument();
      expect(screen.getByText(/Standing water depth in your bunds has not been reported/)).toBeInTheDocument();
      expect(screen.getByText(/Choosing the right seed variety/)).toBeInTheDocument();
      expect(screen.getByText(/Good for short canal season/)).toBeInTheDocument();
    });

    expect(screen.queryByText(/Ask Farm Question/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Reliability:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Carbofuran/)).not.toBeInTheDocument();
  });

  it("withholds fertilizer bulk amounts when field area is zero/missing", async () => {
    setStoredToken("valid-jwt");
    vi.spyOn(apiClient, "get").mockImplementation(async (url: string) => {
      if (url === "/api/v1/fields") {
        return {
          data: [{ id: 9, name: "New Plot", crop_type: "Cotton", soil_type: "Loam", area_acres: 0, status: "Active", latitude: 11, longitude: 77 }],
        } as never;
      }
      if (url.includes("/intelligence/unified/")) {
        return {
          data: {
            status: "SUCCESS",
            recommendations: {},
            variables: {},
          },
        } as never;
      }
      if (url.includes("/knowledge/crop-advisory")) {
        return {
          data: {
            crop: "Cotton",
            is_exact_crop_match: true,
            botanical_name: "Gossypium",
            growth_stage_inquired: "Flowering",
            recommended_varieties: ["CO 17"],
            variety_profiles: [],
            seed_rate_kg_ha: 15,
            sowing_windows: {},
            fertilizer_schedule: { total_n: 80, total_p: 40, total_k: 40, split_schedule: "", plain_farmer_schedule: [] },
            critical_watering_stages: [],
            pest_and_disease_ipm: [],
            government_helpline: "1800-180-1551",
            official_source: "CICR",
          },
        } as never;
      }
      return { data: [] } as never;
    });

    renderWithProviders(<AdvisoryPage />, "/advisory");
    await waitFor(() => {
      expect(screen.getByText(/Field size is missing — fertilizer quantities are withheld for safety/)).toBeInTheDocument();
    });
  });

  it("displays visible error feedback if Quick Field Check-In fails instead of failing silently", async () => {
    setStoredToken("valid-jwt");
    vi.spyOn(apiClient, "get").mockImplementation(async (url: string) => {
      if (url === "/api/v1/fields") {
        return {
          data: [{ id: 10, name: "Paddy West", crop_type: "Paddy (Rice)", soil_type: "Loam", area_acres: 2.0, status: "Active", latitude: 10.8, longitude: 79.1 }],
        } as never;
      }
      if (url.includes("/intelligence/unified/")) {
        return { data: { status: "SUCCESS", recommendations: {}, variables: {} } } as never;
      }
      if (url.includes("/knowledge/crop-advisory")) {
        return {
          data: {
            crop: "Paddy (Rice)",
            is_exact_crop_match: true,
            recommended_varieties: [],
            variety_profiles: [],
            seed_rate_kg_ha: 60,
            sowing_windows: {},
            fertilizer_schedule: { total_n: 120, total_p: 60, total_k: 60, split_schedule: "", plain_farmer_schedule: [] },
            critical_watering_stages: [],
            pest_and_disease_ipm: [],
            government_helpline: "1800-180-1551",
            official_source: "TNAU",
          },
        } as never;
      }
      return { data: [] } as never;
    });
    vi.spyOn(apiClient, "post").mockRejectedValueOnce({
      response: { data: { detail: "Backend check-in unavailable" } },
    });

    renderWithProviders(<AdvisoryPage />, "/advisory");
    const rainBtn = await screen.findByText(/Rain fell on plot/);
    fireEvent.click(rainBtn);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Backend check-in unavailable");
    });
  });

  it("renders glossy motion primitives immediately under prefers-reduced-motion and renders CropArtBanner", () => {
    const matchSpy = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes("prefers-reduced-motion"),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    vi.stubGlobal("matchMedia", matchSpy);

    render(
      <div>
        <AnimatedNumber value={31.4} decimals={1} suffix="°C" />
        <ContextualWeatherIcon rainMm={5} windKmh={10} tempC={26} />
        <CropArtBanner cropType="Paddy (Rice)" areaAcres={2.5} selected />
      </div>
    );

    expect(screen.getByText("31.4°C")).toBeInTheDocument();
    expect(screen.getByText("Wetland Paddy")).toBeInTheDocument();
    expect(screen.getByText("2.50 ac")).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it("renders canopy screening and disease risk screening cleanly without dead-end unavailable cards", async () => {
    localStorage.setItem("geopulse_token", "tok-test");
    vi.spyOn(apiClient, "get").mockImplementation(async (url: string) => {
      if (url === "/api/v1/auth/me") {
        return {
          data: {
            id: 1,
            email: "a@geopulse.test",
            full_name: "Farmer Zero",
            farm_name: "Cauvery Zero",
            total_area_ha: 1.5,
            preferred_language: "en",
            theme_preference: "LIGHT",
            created_at: "2026-12-04T08:00:00Z",
          },
        } as never;
      }
      if (url === "/api/v1/fields") {
        return {
          data: [{ id: 10, name: "Paddy West", crop_type: "Paddy (Rice)", soil_type: "Loam", area_acres: 2.0, status: "Active", latitude: 10.8, longitude: 79.1 }],
        } as never;
      }
      if (url.includes("/intelligence/unified/")) {
        return {
          data: {
            status: "SUCCESS",
            recommendations: {},
            variables: {
              crop_health: {
                display_value: "Favorable Canopy Conditions (Vegetative)",
                information_type: "MODEL_ESTIMATED",
                confidence_level: "LOW",
                farmer_message: "Clouds occluded satellite passes; growth-stage hydrology healthy.",
              },
              market: {
                display_value: "Rs 2350/q",
                information_type: "HISTORICAL",
                confidence_level: "MODERATE",
                farmer_message: "Comparable regional MSP / APMC guide active.",
              },
            },
            disease_risk_detail: {
              risk_level: "MODERATE",
              risk_score: 0.45,
              primary_threat: "Rice Blast & Sheath Blight",
              growth_stage: "vegetative",
              information_type: "RULE_BASED_SCREENING",
              confidence_level: "MODERATE",
              source: "ICAR/TNAU Pest-Weather Rules",
              limitations: "Weather & stage screening only — inspect leaves in person.",
              farmer_message: "MODERATE screening risk for Paddy: watch for Rice Blast.",
            },
          },
        } as never;
      }
      if (url.includes("/knowledge/crop-advisory")) {
        return {
          data: {
            crop: "Paddy (Rice)",
            is_exact_crop_match: true,
            recommended_varieties: [],
            variety_profiles: [],
            seed_rate_kg_ha: 60,
            sowing_windows: {},
            fertilizer_schedule: { total_n: 120, total_p: 60, total_k: 60, split_schedule: "", plain_farmer_schedule: [] },
            critical_watering_stages: [],
            pest_and_disease_ipm: [],
            government_helpline: "1800-180-1551",
            official_source: "TNAU",
          },
        } as never;
      }
      return { data: [] } as never;
    });

    renderWithProviders(<AdvisoryPage />, "/advisory");
    await waitFor(() => {
      expect(screen.getByText(/Favorable Canopy Outlook/)).toBeInTheDocument();
      expect(screen.getByText(/Rice Blast & Sheath Blight/)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Waiting for clear sky view|Unavailable/i)).not.toBeInTheDocument();
  });

  it("persists user-scoped polygon draft, supports Restore Draft + Undo Point, and clears draft on logout", async () => {
    setStoredToken("valid-jwt");
    sessionStorage.setItem(
      "geopulse_field_draft_1",
      JSON.stringify([
        [79.1635, 10.8145],
        [79.1665, 10.8145],
        [79.1665, 10.8165],
      ])
    );
    vi.spyOn(apiClient, "get").mockImplementation(async (url: string) => {
      if (url === "/api/v1/auth/me") {
        return {
          data: {
            id: 1,
            email: "f@farm.test",
            full_name: "Farmer One",
            farm_name: "Delta Plot",
            total_area_ha: 2.0,
            preferred_language: "en",
            theme_preference: "LIGHT",
            created_at: "2026-12-01T00:00:00Z",
          },
        } as never;
      }
      if (url === "/api/v1/fields/geojson") {
        return { data: { type: "FeatureCollection", features: [] } } as never;
      }
      return { data: [] } as never;
    });
    vi.spyOn(apiClient, "post").mockResolvedValue({ data: {} } as never);

    renderWithProviders(<FieldsPage />, "/fields");
    const restoreBtn = await screen.findByRole("button", { name: "Restore Draft" });
    fireEvent.click(restoreBtn);

    expect(await screen.findByText(/Save Field Border \(3 points placed\)/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Undo Point" }));
    expect(await screen.findByText(/Save Field Border \(2 points placed\)/)).toBeInTheDocument();
    expect(JSON.parse(sessionStorage.getItem("geopulse_field_draft_1") || "[]")).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: /Sign Out/i }));
    await waitFor(() => {
      expect(sessionStorage.getItem("geopulse_field_draft_1")).toBeNull();
    });
  });

  it("switches advice page sections cleanly to Tamil localization with accessible headings", async () => {
    setStoredToken("valid-jwt");
    localStorage.setItem("geopulse_lang", "ta");
    vi.spyOn(apiClient, "get").mockImplementation(async (url: string) => {
      if (url === "/api/v1/auth/me") {
        return {
          data: {
            id: 2,
            email: "ta@farm.test",
            full_name: "Tamil Farmer",
            farm_name: "Cauvery Plot",
            total_area_ha: 1.5,
            preferred_language: "ta",
            theme_preference: "LIGHT",
            created_at: "2026-12-01T00:00:00Z",
          },
        } as never;
      }
      if (url === "/api/v1/fields") {
        return {
          data: [{ id: 12, name: "Kaveri Plot", crop_type: "Paddy", area_acres: 2.0, status: "Active", latitude: 10.8, longitude: 79.1 }],
        } as never;
      }
      if (url.includes("/moisture")) {
        return { data: { moisture_percentage: 42, status: "Optimal", watering_advice: "Good", information_type: "MODEL_ESTIMATED" } } as never;
      }
      if (url.includes("/irrigation")) {
        return { data: { field_area_acres: 2.0, total_water_volume_litres: 0, total_water_volume_m3: 0, recommended_depth_mm: 0, daily_crop_water_demand_mm: 4.5, growth_stage: "vegetative" } } as never;
      }
      return { data: [] } as never;
    });

    renderWithProviders(<IrrigationSoilPage />, "/irrigation-soil");
    expect(await screen.findByRole("heading", { level: 1, name: "உங்கள் வயலுக்கு நீர் தேவையா?" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { level: 2, name: /மதிப்பிடப்பட்ட வேர் பகுதி ஈரப்பதம்/ })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { level: 2, name: /வயலில் நீங்கள் காண்பதைப் பதிவு செய்யுங்கள்/ })).toBeInTheDocument();
  });
});
