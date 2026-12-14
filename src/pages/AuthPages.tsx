import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CloudRain, Droplets, Leaf, Sprout } from "lucide-react";
import { apiClient, extractApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import type { AuthTokenResponse } from "../types/api";

export const LoginPage: React.FC = () => {
  const { loginWithToken } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiClient.post<AuthTokenResponse>("/api/v1/auth/login", {
        email: email.trim(),
        password,
      });
      loginWithToken(res.data);
      navigate("/dashboard");
    } catch (err) {
      setError(extractApiError(err, "Login failed."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-surfacebg dark:bg-pine">
      {/* Left Brand Showcase */}
      <div className="gp-hero text-white p-5 sm:p-10 lg:p-12 flex flex-col justify-between">
        <div className="relative z-10 flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]">
            <Leaf className="h-6 w-6 text-limegp" />
          </div>
          <div>
            <div className="text-2xl font-extrabold tracking-tight">GeoPulse</div>
            <div className="text-xs text-mist/85">Smart Farm Assistant</div>
          </div>
        </div>

        <div className="relative z-10 my-5 sm:my-10 space-y-4 sm:space-y-5 max-w-lg gp-page-enter">
          <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight tracking-tight">
            Know what your fields need today.
          </h1>
          <p className="text-sm sm:text-base text-mist/90 leading-relaxed">
            Check soil moisture, daily rain forecasts, when to water or spray, crop health from satellite photos, fertilizer needs, and local mandi prices in English or Tamil.
          </p>
          <div className="grid sm:grid-cols-3 gap-3 pt-2 text-xs">
            <div className="rounded-xl bg-white/10 backdrop-blur-md border border-white/15 p-3.5 space-y-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] transition-transform duration-200 hover:-translate-y-0.5">
              <Droplets className="h-4 w-4 text-limegp" />
              <div className="font-bold">Watering Checks</div>
              <div className="text-mist/80">Right water amount for your crop</div>
            </div>
            <div className="rounded-xl bg-white/10 backdrop-blur-md border border-white/15 p-3.5 space-y-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] transition-transform duration-200 hover:-translate-y-0.5">
              <CloudRain className="h-4 w-4 text-limegp" />
              <div className="font-bold">Weather &amp; Spraying</div>
              <div className="text-mist/80">Rain alerts and safe spray times</div>
            </div>
            <div className="rounded-xl bg-white/10 backdrop-blur-md border border-white/15 p-3.5 space-y-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] transition-transform duration-200 hover:-translate-y-0.5">
              <Sprout className="h-4 w-4 text-limegp" />
              <div className="font-bold">Crop &amp; Market Guide</div>
              <div className="text-mist/80">Crop health, urea/DAP, mandi rates</div>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-mist/80">
          Free Kisan Call Center Help: 1800-180-1551
        </div>
      </div>

      {/* Right Sign In Form */}
      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md gp-card gp-modal-enter p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-pine dark:text-white">Sign in to Your Farm</h2>
            <p className="text-sm text-[#606860] dark:text-[#9EAFA0] mt-1">
              Open your fields, today&apos;s watering schedule, weather, and crop advice.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-200"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-semibold text-pine dark:text-white mb-1">
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="farmer@example.com"
                className="w-full rounded-xl border border-surfaceborder bg-surfacebg px-3.5 py-2.5 text-sm dark:border-[#2B3D2B] dark:bg-[#101510]"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-semibold text-pine dark:text-white mb-1">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full rounded-xl border border-surfaceborder bg-surfacebg px-3.5 py-2.5 text-sm dark:border-[#2B3D2B] dark:bg-[#101510]"
              />
            </div>

            <div className="flex justify-end">
              <Link to="/forgot-password" className="text-xs font-semibold text-emeraldgp hover:underline">
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full gp-btn-primary py-3 text-sm disabled:opacity-60"
            >
              {submitting ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <p className="text-center text-sm text-[#606860] dark:text-[#9EAFA0]">
            New farmer on GeoPulse?{" "}
            <Link to="/register" className="font-bold text-emeraldgp hover:underline">
              Create Farm Account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export const RegisterPage: React.FC = () => {
  const { loginWithToken } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    farm_name: "",
    preferred_language: "en",
    password: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (form.password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiClient.post<AuthTokenResponse>("/api/v1/auth/register", {
        ...form,
        email: form.email.trim(),
        farm_name: form.farm_name.trim() || "My Farm",
      });
      loginWithToken(res.data);
      navigate("/dashboard");
    } catch (err) {
      setError(extractApiError(err, "Registration failed."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-surfacebg dark:bg-pine p-4 sm:p-8">
      <div className="w-full max-w-lg gp-card gp-modal-enter p-6 sm:p-8 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-pine dark:text-white">Create Your Farm Account</h1>
            <p className="text-sm text-[#606860] dark:text-[#9EAFA0]">
              Step 1 of 2: Save your farm profile, then add your first field.
            </p>
          </div>
          <div className="h-11 w-11 rounded-xl bg-mist flex items-center justify-center dark:bg-[#223022] shrink-0">
            <Leaf className="h-6 w-6 text-emeraldgp dark:text-limegp" />
          </div>
        </div>

        {error && (
          <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Full Name</label>
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                placeholder="e.g. Murugan Palanisamy"
                className="w-full rounded-xl border border-surfaceborder bg-surfacebg px-3 py-2 text-sm dark:border-[#2B3D2B] dark:bg-[#101510]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Farm Name</label>
              <input
                type="text"
                value={form.farm_name}
                onChange={(e) => setForm({ ...form, farm_name: e.target.value })}
                placeholder="e.g. Cauvery Delta Farm"
                className="w-full rounded-xl border border-surfaceborder bg-surfacebg px-3 py-2 text-sm dark:border-[#2B3D2B] dark:bg-[#101510]"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-surfaceborder bg-surfacebg px-3 py-2 text-sm dark:border-[#2B3D2B] dark:bg-[#101510]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Phone (Optional)</label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border border-surfaceborder bg-surfacebg px-3 py-2 text-sm dark:border-[#2B3D2B] dark:bg-[#101510]"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Preferred Language</label>
              <select
                value={form.preferred_language}
                onChange={(e) => setForm({ ...form, preferred_language: e.target.value })}
                className="w-full rounded-xl border border-surfaceborder bg-surfacebg px-3 py-2 text-sm dark:border-[#2B3D2B] dark:bg-[#101510]"
              >
                <option value="en">English</option>
                <option value="ta">Tamil (தமிழ்)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full rounded-xl border border-surfaceborder bg-surfacebg px-3 py-2 text-sm dark:border-[#2B3D2B] dark:bg-[#101510]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full gp-btn-primary py-3 text-sm disabled:opacity-60"
          >
            {submitting ? "Creating account..." : "Register & Open Dashboard"}
          </button>
        </form>

        <p className="text-center text-sm text-[#606860]">
          Already registered?{" "}
          <Link to="/login" className="font-bold text-emeraldgp hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState("");
  const [response, setResponse] = useState<{ status: string; email_sent: boolean; message: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.post("/api/v1/auth/forgot-password", { email: email.trim() });
      setResponse(res.data);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-surfacebg dark:bg-pine p-4">
      <div className="w-full max-w-md gp-card gp-modal-enter p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-mist flex items-center justify-center dark:bg-[#223022] shrink-0">
            <Leaf className="h-5 w-5 text-emeraldgp dark:text-limegp" />
          </div>
          <h1 className="text-xl font-bold">Password Recovery</h1>
        </div>
        <p className="text-sm text-[#606860] dark:text-[#9EAFA0]">
          Enter your registered email address. GeoPulse discloses the exact server delivery status without fabricating confirmation.
        </p>

        {error && <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}
        {response && (
          <div
            role="status"
            className={`rounded-xl border p-4 text-sm ${
              response.email_sent
                ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                : "border-amber-300 bg-amber-50 text-amber-900"
            }`}
          >
            <div className="font-bold">{response.status}</div>
            <p className="mt-1">{response.message}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Registered email"
            className="w-full rounded-xl border border-surfaceborder bg-surfacebg px-3.5 py-2.5 text-sm dark:border-[#2B3D2B] dark:bg-[#101510]"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full gp-btn-primary py-2.5 text-sm disabled:opacity-60"
          >
            {loading ? "Checking recovery delivery..." : "Request Recovery Status"}
          </button>
        </form>

        <Link to="/login" className="block text-center text-xs font-semibold text-emeraldgp hover:underline">
          Back to Sign In
        </Link>
      </div>
    </div>
  );
};
