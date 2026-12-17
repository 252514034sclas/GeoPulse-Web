import React from "react";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "../context/AuthContext";
import { NutritionMarketPage } from "../pages/NutritionMarketPage";
import { apiClient, setStoredToken } from "../api/client";
import type {
  BudgetSummaryResponse,
  FertilizerResponse,
  FieldParcel,
  MarketGuidanceResponse,
  UserProfile,
} from "../types/api";

const USER: UserProfile = {
  id: 1,
  email: "farmer@test.dev",
  full_name: "Farmer Test",
  farm_name: "Test Farm",
  total_area_ha: 1.5,
  preferred_language: "en",
  theme_preference: "LIGHT",
  created_at: "2026-12-01T00:00:00Z",
};

const FIELD: FieldParcel = {
  id: 7,
  name: "Samba Block A",
  crop_type: "Paddy",
  area_acres: 3.5,
  status: "Active",
  soil_type: "loam",
  latitude: 10.78,
  longitude: 79.13,
};

const FERTILIZER: FertilizerResponse = {
  crop_type: "Paddy",
  area_acres: 3.5,
  urea_total_kg: 12,
  dap_total_kg: 8,
  mop_total_kg: 4,
  urea_per_acre_kg: 3.4,
  dap_per_acre_kg: 2.3,
  mop_per_acre_kg: 1.1,
  schedule: [],
  safety_tips: [],
  soil_texture: "Loam",
  elemental_nutrients_kg: {
    nitrogen_n: 8.6,
    phosphorus_p2o5: 3.7,
    potassium_k2o: 2.4,
  },
};

const MARKET: MarketGuidanceResponse = {
  commodity: "Paddy",
  modal_price_per_quintal: 2100,
  min_price: 2000,
  max_price: 2200,
  trend_summary: "steady",
  information_type: "MODEL_ESTIMATED",
  confidence_level: "MEDIUM",
  confidence_score: 0.6,
  fallback_level: 0,
  source: "test fixtures",
  farmer_message: "Prices are steady.",
  minimum_info_needed: [],
  records: [],
};

const BUDGET: BudgetSummaryResponse = {
  total_expenses: 0,
  expected_revenue: 0,
  net_profit: 0,
  profit_margin_pct: 0,
  expenses_by_category: {},
  recent_expenses: [],
};

function renderNutritionPage(
  field: FieldParcel = FIELD,
  options: { failFirstFertilizer?: boolean } = {}
) {
  setStoredToken("valid-jwt");
  localStorage.setItem("geopulse_selected_field_id", String(field.id));

  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  qc.setQueryData(["fields"], [field]);
  qc.setQueryData(["mandi-rates"], []);
  qc.setQueryData(["budget-summary"], BUDGET);
  qc.setQueryData(["market-guidance", field.crop_type, field.id], MARKET);

  const getSpy = vi.spyOn(apiClient, "get").mockImplementation(async (url: string) => {
    if (url === "/api/v1/auth/me") return { data: USER } as never;
    if (url === "/api/v1/fields") return { data: [field] } as never;
    if (url === "/api/v1/intelligence/market-guidance") return { data: MARKET } as never;
    throw new Error(`Unexpected GET ${url}`);
  });
  const postSpy = vi.spyOn(apiClient, "post");
  if (options.failFirstFertilizer) {
    postSpy
      .mockRejectedValueOnce(new Error("network unavailable"))
      .mockResolvedValueOnce({ data: FERTILIZER } as never);
  } else {
    postSpy.mockImplementation(async () => ({
      data: { ...FERTILIZER, area_acres: Number(field.area_acres || 0) },
    }) as never);
  }

  render(
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <MemoryRouter initialEntries={["/nutrition-market"]}>
          <NutritionMarketPage />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>
  );

  return { getSpy, postSpy };
}

describe("NutritionMarketPage soil inputs, missing-area safety, and retry recovery", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("prefers-reduced-motion"),
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }))
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("submits Soil Health Card N, P, and K values with the fertilizer request", async () => {
    const { postSpy } = renderNutritionPage();
    await screen.findByText("Farmer Test");
    await screen.findByText("12 kg");

    fireEvent.change(screen.getByPlaceholderText("Soil Health Card N (kg/ha, optional)"), {
      target: { value: "40" },
    });
    fireEvent.change(screen.getByPlaceholderText("Soil Health Card P (kg/ha, optional)"), {
      target: { value: "25" },
    });
    fireEvent.change(screen.getByPlaceholderText("Soil Health Card K (kg/ha, optional)"), {
      target: { value: "20" },
    });

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        "/api/v1/fertilizer/calculate",
        expect.objectContaining({
          field_id: FIELD.id,
          area_acres: FIELD.area_acres,
          soil_test_n_kg_ha: 40,
          soil_test_p_kg_ha: 25,
          soil_test_k_kg_ha: 20,
        })
      );
    });
  });

  it.each([
    ["missing", undefined],
    ["null", null],
    ["zero", 0],
  ] as const)("withholds bulk fertilizer quantities and renders safe header when field area is %s", async (_label, area) => {
    const fieldWithoutArea = { ...FIELD, area_acres: area as unknown as number };
    const { postSpy } = renderNutritionPage(fieldWithoutArea);

    expect(
      await screen.findByText(/Field area is missing — bulk Urea, DAP, and Potash quantities are withheld/)
    ).toBeInTheDocument();
    expect(screen.getAllByText(/area not set/).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText("12 kg")).not.toBeInTheDocument();
    expect(screen.queryByText("8 kg")).not.toBeInTheDocument();
    expect(screen.queryByText("4 kg")).not.toBeInTheDocument();
    expect(postSpy).toHaveBeenCalledWith(
      "/api/v1/fertilizer/calculate",
      expect.objectContaining({ area_acres: 0 })
    );
  });

  it("recovers the fertilizer advice cleanly without duplicates when Try Again is clicked", async () => {
    const { postSpy } = renderNutritionPage(FIELD, { failFirstFertilizer: true });

    expect(await screen.findByText("network unavailable")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try Again" }));

    expect(await screen.findByText("12 kg")).toBeInTheDocument();
    expect(screen.getAllByText("12 kg")).toHaveLength(1);
    await waitFor(() => {
      expect(screen.queryByText("network unavailable")).not.toBeInTheDocument();
      expect(screen.getAllByText("Recommended nutrient management")).toHaveLength(1);
      expect(postSpy).toHaveBeenCalledTimes(2);
    });
  });
});
