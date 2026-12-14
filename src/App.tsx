import React, { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ForgotPasswordPage, LoginPage, RegisterPage } from "./pages/AuthPages";

const DashboardPage = lazy(() =>
  import("./pages/DashboardPage").then((m) => ({ default: m.DashboardPage }))
);
const FieldsPage = lazy(() =>
  import("./pages/FieldsPage").then((m) => ({ default: m.FieldsPage }))
);
const SatelliteYieldPage = lazy(() =>
  import("./pages/SatelliteYieldPage").then((m) => ({ default: m.SatelliteYieldPage }))
);
const IrrigationSoilPage = lazy(() =>
  import("./pages/IrrigationSoilPage").then((m) => ({ default: m.IrrigationSoilPage }))
);
const WeatherPage = lazy(() =>
  import("./pages/WeatherPage").then((m) => ({ default: m.WeatherPage }))
);
const NutritionMarketPage = lazy(() =>
  import("./pages/NutritionMarketPage").then((m) => ({ default: m.NutritionMarketPage }))
);
const AdvisoryPage = lazy(() =>
  import("./pages/AdvisoryPage").then((m) => ({ default: m.AdvisoryPage }))
);
const NotificationsPage = lazy(() =>
  import("./pages/NotificationsSettingsPages").then((m) => ({ default: m.NotificationsPage }))
);
const SettingsPage = lazy(() =>
  import("./pages/NotificationsSettingsPages").then((m) => ({ default: m.SettingsPage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token, loadingAuth } = useAuth();
  if (loadingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surfacebg text-sm text-[#606860]">
        Restoring GeoPulse farmer session...
      </div>
    );
  }
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
};

const RouteFallback: React.FC = () => (
  <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-surfacebg text-sm text-[#606860] dark:bg-pine dark:text-[#9EAFA0]">
    <div className="h-10 w-10 rounded-xl gp-shimmer" />
    <span>Loading GeoPulse workspace...</span>
  </div>
);

export const AppRoutes: React.FC = () => {
  const { token } = useAuth();
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<Navigate to={token ? "/dashboard" : "/login"} replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
        <Route path="/fields" element={<ProtectedRoute><FieldsPage /></ProtectedRoute>} />
        <Route path="/satellite" element={<ProtectedRoute><SatelliteYieldPage /></ProtectedRoute>} />
        <Route path="/irrigation" element={<ProtectedRoute><IrrigationSoilPage /></ProtectedRoute>} />
        <Route path="/weather" element={<ProtectedRoute><WeatherPage /></ProtectedRoute>} />
        <Route path="/nutrition-market" element={<ProtectedRoute><NutritionMarketPage /></ProtectedRoute>} />
        <Route path="/advisory" element={<ProtectedRoute><AdvisoryPage /></ProtectedRoute>} />
        <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to={token ? "/dashboard" : "/login"} replace />} />
      </Routes>
    </Suspense>
  );
};

export const App: React.FC = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
