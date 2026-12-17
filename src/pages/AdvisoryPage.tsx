import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Bug,
  CheckCircle2,
  ClipboardCheck,
  CloudSun,
  Droplets,
  HelpCircle,
  Leaf,
  Phone,
  Plus,
  Sprout,
} from "lucide-react";
import { apiClient } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { CropAdviceSubNav, Layout } from "../components/Layout";
import { InfoBadge, QueryErrorCard } from "../components/InfoBadge";
import type {
  AdvisoryTask,
  CropAdvisoryResponse,
  FieldParcel,
  UnifiedIntelligenceResponse,
} from "../types/api";

function plainCropHealthHeadline(
  displayValue: unknown,
  informationType: unknown,
  t: (en: string, ta: string) => string
): { headline: string; note: string } {
  const raw = String(displayValue || "");
  const info = String(informationType || "MODEL_ESTIMATED");
  const lower = raw.toLowerCase();
  if (lower.includes("stress watch") || lower.includes("stress") || lower.includes("low") || lower.includes("poor")) {
    return {
      headline: t("Canopy Stress Watch — Walk the Plot", "பயிர் சோர்வாக இருக்கலாம் — வயலைச் சரிபார்க்கவும்"),
      note: t("Look for dry topsoil, pale yellow leaves, or pest damage in stressed patches.", "மண் வறட்சி, மஞ்சள் இலைகள் அல்லது பூச்சி சேதம் உள்ளதா என பார்க்கவும்."),
    };
  }
  if (lower.includes("favorable") || lower.includes("healthy") || lower.includes("optimal") || lower.includes("high") || lower.includes("good")) {
    return {
      headline: info === "MODEL_ESTIMATED"
        ? t("Favorable Canopy Outlook (Weather & Stage Screening)", "சீரான பயிர் வளர்ச்சி நிலை (வானிலை & வளர்ச்சி மதிப்பீடு)")
        : t("Healthy green leaf cover", "பயிர் பசுமையாகவும் நலமாகவும் உள்ளது"),
      note: info === "MODEL_ESTIMATED"
        ? t("Satellite passes were cloudy; weather and root moisture support steady leaf growth.", "மேகமூட்டம் காரணமாக நேரடி படம் இல்லாவிட்டாலும் வானிலையும் ஈரப்பதமும் வளர்ச்சிக்கு உகந்ததாக உள்ளன.")
        : t("Crop leaves look evenly green. Keep normal watering and weekly field scouting.", "பயிர் வளர்ச்சி சீராக உள்ளது. வழக்கமான நீர்ப்பாசனத்தைத் தொடரவும்."),
    };
  }
  if (info === "UNKNOWN" || lower.includes("unavailable") || lower.includes("waiting") || lower.includes("pending")) {
    return {
      headline: t("Agro-Climatic Canopy Check Active", "வயல் வளர்ச்சி நிலை கண்காணிப்பு"),
      note: t(
        "Clouds blocked recent satellite passes. Guiding crop care via growth stage and weather while awaiting next clear pass.",
        "மேகமூட்டம் காரணமாக சமீபத்திய செயற்கைக்கோள் படம் கிடைக்கவில்லை. வளர்ச்சி நிலை மற்றும் வானிலை அடிப்படையில் வழிகாட்டப்படுகிறது."
      ),
    };
  }
  return {
    headline: t("Moderate crop growth — check leaf color locally", "மிதமான பயிர் வளர்ச்சி — நேரில் சரிபார்க்கவும்"),
    note: t("Satellite or climatic overview cannot measure soil nutrients directly. Inspect a few rows in person.", "செயற்கைக்கோள் / வானிலை மதிப்பீடு பொதுவான நிலையை மட்டுமே காட்டும்; நேரடி ஆய்வும் அவசியம்."),
  };
}

export const AdvisoryPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { selectedFieldId, language, t } = useAuth();
  const [question, setQuestion] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDesc, setTaskDesc] = useState("");
  const [taskType, setTaskType] = useState("Irrigation");
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [quickStatusNote, setQuickStatusNote] = useState<string | null>(null);
  const [quickErrorNote, setQuickErrorNote] = useState<string | null>(null);

  const fieldsQuery = useQuery({
    queryKey: ["fields"],
    queryFn: async () => (await apiClient.get<FieldParcel[]>("/api/v1/fields")).data,
  });
  const fields = fieldsQuery.data || [];
  const activeField = fields.find((f) => f.id === selectedFieldId) || fields[0] || null;
  const isPaddyField = Boolean(
    activeField?.crop_type &&
      (activeField.crop_type.toLowerCase().includes("paddy") || activeField.crop_type.toLowerCase().includes("rice"))
  );

  const initialQuery = useQuery({
    queryKey: ["unified-adv", activeField?.id, language],
    enabled: Boolean(activeField?.id),
    queryFn: async () =>
      (await apiClient.get<UnifiedIntelligenceResponse>(`/api/v1/intelligence/unified/${activeField!.id}?lang=${language}`)).data,
  });

  const knowledgeQuery = useQuery({
    queryKey: ["knowledge", activeField?.crop_type],
    enabled: Boolean(activeField?.crop_type),
    queryFn: async () =>
      (
        await apiClient.get<CropAdvisoryResponse>(
          `/api/v1/knowledge/crop-advisory?crop=${encodeURIComponent(activeField!.crop_type)}`
        )
      ).data,
  });

  const tasksQuery = useQuery({
    queryKey: ["tasks"],
    queryFn: async () => (await apiClient.get<AdvisoryTask[]>("/api/v1/advisory/tasks")).data,
  });

  const askMutation = useMutation({
    mutationFn: async (q: string) =>
      (
        await apiClient.post<UnifiedIntelligenceResponse>("/api/v1/intelligence/agronomist-ask", {
          field_id: activeField!.id,
          question: q,
          language,
        })
      ).data,
  });

  const addTaskMutation = useMutation({
    mutationFn: async () =>
      (
        await apiClient.post("/api/v1/advisory/tasks", {
          field_id: activeField?.id ?? null,
          task_type: taskType,
          title: taskTitle,
          description: taskDesc,
          time_badge: "Today",
          priority: "NORMAL",
        })
      ).data,
    onSuccess: () => {
      setTaskTitle("");
      setTaskDesc("");
      setShowTaskForm(false);
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const completeTaskMutation = useMutation({
    mutationFn: async (id: number) => (await apiClient.post(`/api/v1/advisory/tasks/${id}/complete`)).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const quickFieldCheck = useMutation({
    mutationFn: async ({
      obsType,
      val,
      text,
    }: {
      obsType: string;
      val?: number | null;
      text: string;
    }) =>
      (
        await apiClient.post(`/api/v1/fields/${activeField!.id}/observations`, {
          field_id: activeField!.id,
          observation_type: obsType,
          observed_value: val ?? null,
          observed_text: text,
          unit: val !== undefined && val !== null ? "%" : null,
          source_label: "Farmer Field Check-In",
        })
      ).data,
    onSuccess: (_data, vars) => {
      setQuickErrorNote(null);
      setQuickStatusNote(
        t(
          `Saved your field check ("${vars.text}"). Advice updated below.`,
          `உங்கள் வயல் நிலை ("${vars.text}") பதிவு செய்யப்பட்டது.`
        )
      );
      void queryClient.invalidateQueries({ queryKey: ["unified-adv", activeField?.id] });
      void queryClient.invalidateQueries({ queryKey: ["irrigation", activeField?.id] });
      void queryClient.invalidateQueries({ queryKey: ["soil-moisture", activeField?.id] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: unknown) => {
      setQuickStatusNote(null);
      const msg =
        err && typeof err === "object" && "response" in err
          ? (err as { response?: { data?: { detail?: string } } }).response?.data?.detail
          : null;
      setQuickErrorNote(
        msg ||
          t(
            "Could not save your field check-in right now. Please retry.",
            "உங்கள் வயல் நிலையைப் பதிவு செய்ய முடியவில்லை. மீண்டும் முயற்சிக்கவும்."
          )
      );
    },
  });

  const activeAi = askMutation.data || initialQuery.data;
  const irrRec = activeAi?.recommendations?.irrigation;
  const sprayRec = activeAi?.recommendations?.spraying;
  const fertRec = activeAi?.recommendations?.fertilizer;
  const irrDetail = activeAi?.irrigation_detail;
  const fertDetail = activeAi?.fertilizer_detail;
  const sprayDetail = activeAi?.spraying_detail;
  const soilVar = activeAi?.variables?.soil_moisture as Record<string, unknown> | undefined;
  const weatherVar = activeAi?.variables?.weather as Record<string, unknown> | undefined;
  const cropVar = activeAi?.variables?.crop_health as Record<string, unknown> | undefined;
  const yieldVar = activeAi?.variables?.yield_outlook as Record<string, unknown> | undefined;
  const marketVar = activeAi?.variables?.market as Record<string, unknown> | undefined;

  const missingFieldArea = !activeField?.area_acres || activeField.area_acres <= 0;
  const cropHealthView = plainCropHealthHeadline(
    cropVar?.display_value,
    cropVar?.information_type,
    t
  );
  const topPriorityAction =
    activeAi?.ai_advisory?.primary_recommendation?.action ||
    irrRec?.action ||
    t("Walk your field today to check soil dampness and leaf health.", "இன்று உங்கள் வயலின் ஈரப்பதத்தையும் இலை நலத்தையும் சரிபார்க்கவும்.");
  const plainSchedules = knowledgeQuery.data?.fertilizer_schedule?.plain_farmer_schedule || [];
  const varietyProfiles = knowledgeQuery.data?.variety_profiles || [];
  const pendingTasks = (tasksQuery.data || []).filter((tsk) => !tsk.is_completed);

  return (
    <Layout fields={fields}>
      <div className="space-y-6">
        <CropAdviceSubNav />

        {/* Field Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-pine dark:text-white">
              {t("Farm Advice for Today", "இன்றைய பண்ணை ஆலோசனை")}
            </h1>
            <p className="text-sm text-[#606860] dark:text-[#9EAFA0]">
              {activeField
                ? `${activeField.name} · ${activeField.crop_type}${activeField.area_acres ? ` · ${activeField.area_acres.toFixed(1)} acres` : " · Field size missing"}${activeField.soil_type ? ` · ${activeField.soil_type}` : ""}`
                : t("Select or register a field parcel under My Fields first.", "முதலில் உங்கள் வயலைத் தேர்ந்தெடுக்கவும்.")}
            </p>
          </div>
        </div>

        {initialQuery.isError && (
          <QueryErrorCard
            title={t("Could not load today's advice", "இன்றைய ஆலோசனையைப் பெற முடியவில்லை")}
            error={initialQuery.error}
            onRetry={() => void initialQuery.refetch()}
          />
        )}

        {!activeField ? (
          <div className="gp-card p-6 text-sm text-[#606860] dark:text-[#9EAFA0]">
            Add a parcel on <Link to="/fields" className="font-bold text-emeraldgp underline">My Fields</Link> to get tailored daily farm guidance.
          </div>
        ) : activeAi?.suitability_blocked ? (
          <div className="gp-card p-6 border-2 border-amber-400 bg-amber-50/70 space-y-3 dark:border-amber-700 dark:bg-amber-950/40">
            <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-extrabold text-base">
              <AlertTriangle className="h-5 w-5" />
              <span>{t("Field Boundary Needs Attention Before Crop Advice", "பயிர் ஆலோசனைக்கு முன் வயல் எல்லையைச் சரிபார்க்கவும்")}</span>
            </div>
            <p className="text-sm text-amber-900 dark:text-amber-100">
              {activeAi.farmer_message || "GeoPulse paused agricultural advice because this boundary needs verification on farmland."}
            </p>
            <Link
              to="/fields"
              className="inline-flex rounded-xl bg-emeraldgp px-4 py-2 text-sm font-bold text-white"
            >
              {t("Update Field Boundary", "வயல் எல்லையைச் சரிசெய்")}
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {/* ============================================================== */}
            {/* 1. WHAT SHOULD I DO TODAY?                                     */}
            {/* ============================================================== */}
            <section aria-labelledby="section-today" className="gp-card gp-stagger p-5 space-y-4 border-l-4 border-l-emeraldgp" style={{ "--gp-idx": 0 } as React.CSSProperties}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="h-8 w-8 rounded-xl bg-emeraldgp/10 border border-emeraldgp/20 flex items-center justify-center">
                    <ClipboardCheck className="h-4 w-4 text-emeraldgp dark:text-limegp" />
                  </span>
                  <h2 id="section-today" className="text-lg font-extrabold text-pine dark:text-white">
                    {t("1. What Should I Do Today?", "1. இன்று என்ன செய்ய வேண்டும்?")}
                  </h2>
                </div>
                {activeAi?.ai_advisory && (
                  <InfoBadge
                    informationType={activeAi.ai_advisory.primary_recommendation?.information_type || activeAi.ai_advisory.information_type}
                    confidence={activeAi.ai_advisory.confidence_level}
                  />
                )}
              </div>

              <div className="rounded-xl border border-emerald-200/80 bg-gradient-to-r from-mist/85 to-emerald-50/55 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] dark:border-emerald-800/60 dark:from-[#1B301F] dark:to-[#152418] dark:shadow-none">
                <div className="text-xs font-bold uppercase tracking-wide text-emeraldgp dark:text-limegp">
                  {t("Top Priority Today", "இன்றைய முக்கிய செயல்")}
                </div>
                <p className="mt-1 text-base font-extrabold text-pine dark:text-white">
                  {topPriorityAction}
                </p>
                {activeAi?.ai_advisory?.primary_recommendation?.timing && (
                  <p className="mt-1 text-xs text-[#394239] dark:text-[#D5E0D6]">
                    <strong>{t("Best time:", "சிறந்த நேரம்:")}</strong> {activeAi.ai_advisory.primary_recommendation.timing}
                  </p>
                )}
              </div>

              {/* Quick Farmer Field Check-In Buttons */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#606860] dark:text-[#9EAFA0]">
                  {t("Tell GeoPulse what you see in the field right now:", "இப்போது உங்கள் வயலில் பார்ப்பதைத் தெரிவிக்கவும்:")}
                </div>
                {quickStatusNote && (
                  <div
                    role="status"
                    className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                  >
                    {quickStatusNote}
                  </div>
                )}
                {quickErrorNote && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200"
                  >
                    {quickErrorNote}
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {isPaddyField ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          quickFieldCheck.mutate({
                            obsType: "soil_moisture",
                            val: 88,
                            text: "2–5 cm standing water present in paddy bunds",
                          })
                        }
                        className="gp-btn-secondary px-3 py-2 text-xs min-h-[40px]"
                      >
                        💧 Standing water (2–5 cm)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          quickFieldCheck.mutate({
                            obsType: "soil_moisture",
                            val: 35,
                            text: "Paddy water drained / hairline soil cracks visible",
                          })
                        }
                        className="gp-btn-secondary px-3 py-2 text-xs min-h-[40px]"
                      >
                        ☀️ Bunds dry / hairline cracks
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          quickFieldCheck.mutate({
                            obsType: "soil_moisture",
                            val: 28,
                            text: "Topsoil feels dry 10 cm deep",
                          })
                        }
                        className="gp-btn-secondary px-3 py-2 text-xs min-h-[40px]"
                      >
                        🌵 Soil feels dry
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          quickFieldCheck.mutate({
                            obsType: "soil_moisture",
                            val: 72,
                            text: "Topsoil sticks damp when squeezed",
                          })
                        }
                        className="gp-btn-secondary px-3 py-2 text-xs min-h-[40px]"
                      >
                        💧 Soil feels damp
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      quickFieldCheck.mutate({
                        obsType: "rainfall",
                        val: 18,
                        text: "Recent rain fell on field",
                      })
                    }
                    className="gp-btn-secondary px-3 py-2 text-xs min-h-[40px]"
                  >
                    🌧️ Rain fell on plot
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      quickFieldCheck.mutate({
                        obsType: "pest_sighting",
                        val: null,
                        text: "Noticed leaf holes or pest activity while walking plot",
                      })
                    }
                    className="gp-btn-secondary px-3 py-2 text-xs min-h-[40px]"
                  >
                    🐛 Spotted leaf/pest issue
                  </button>
                </div>
              </div>

              {/* Today's Checklist + Add Reminder */}
              <div className="pt-2 border-t border-surfaceborder dark:border-[#2B3D2B] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-pine dark:text-[#ECF2EC]">
                    {t("Your Farm Reminders", "உங்கள் பண்ணை நினைவூட்டல்கள்")} ({pendingTasks.length})
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTaskForm((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg bg-surfacebg px-2.5 py-1.5 text-xs font-bold text-emeraldgp dark:bg-[#101510]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t("Add Reminder", "பணி சேர்")}
                  </button>
                </div>

                {showTaskForm && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (taskTitle.trim()) addTaskMutation.mutate();
                    }}
                    className="grid grid-cols-1 md:grid-cols-4 gap-2 pt-1"
                  >
                    <select
                      value={taskType}
                      onChange={(e) => setTaskType(e.target.value)}
                      className="rounded-xl border border-surfaceborder px-3 py-2 text-xs min-h-[40px] dark:border-[#2B3D2B] dark:bg-[#101510]"
                    >
                      <option>Irrigation</option>
                      <option>Fertilizer</option>
                      <option>Pest Check</option>
                      <option>Weeding</option>
                      <option>Harvest</option>
                    </select>
                    <input
                      type="text"
                      required
                      placeholder={t("What needs doing? (e.g. Check bunds)", "என்ன செய்ய வேண்டும்? (எ.கா. வரப்புகளைச் சரிபார்)")}
                      value={taskTitle}
                      onChange={(e) => setTaskTitle(e.target.value)}
                      className="rounded-xl border border-surfaceborder px-3 py-2 text-xs min-h-[40px] dark:border-[#2B3D2B] dark:bg-[#101510]"
                    />
                    <input
                      type="text"
                      placeholder={t("Short note (optional)", "சிறிய குறிப்பு (விருப்பம்)")}
                      value={taskDesc}
                      onChange={(e) => setTaskDesc(e.target.value)}
                      className="rounded-xl border border-surfaceborder px-3 py-2 text-xs min-h-[40px] dark:border-[#2B3D2B] dark:bg-[#101510]"
                    />
                    <button
                      type="submit"
                      disabled={addTaskMutation.isPending}
                      className="rounded-xl bg-emeraldgp px-3 py-2 text-xs font-bold text-white min-h-[40px]"
                    >
                      {t("Save Reminder", "நினைவூட்டலைச் சேமி")}
                    </button>
                  </form>
                )}

                {pendingTasks.length > 0 && (
                  <div className="space-y-2">
                    {pendingTasks.slice(0, 4).map((task) => (
                      <div
                        key={task.id}
                        className="flex items-center justify-between gap-3 rounded-xl bg-surfacebg px-3 py-2.5 text-xs dark:bg-[#101510]"
                      >
                        <div className="min-w-0">
                          <div className="font-bold truncate">{task.title}</div>
                          {task.description && <div className="text-[#606860] truncate">{task.description}</div>}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => completeTaskMutation.mutate(task.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 px-2.5 py-1 text-[11px] font-bold text-emerald-700"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Done
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Optional Quick Question Helper (not presented as AI Chatbot) */}
              <details className="rounded-xl border border-surfaceborder bg-surfacebg/60 px-3.5 py-2.5 text-xs dark:border-[#2B3D2B] dark:bg-[#101510]/60">
                <summary className="cursor-pointer font-semibold text-pine dark:text-[#D5E0D6] flex items-center gap-1.5">
                  <HelpCircle className="h-4 w-4 text-emeraldgp inline" />
                  {t("Check a specific topic for this field (watering, spraying, fertilizer, price)", "குறிப்பிட்ட தலைப்புக்கு விரைவுத் தகவல் பெற")}
                </summary>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (question.trim()) askMutation.mutate(question.trim());
                  }}
                  className="mt-3 flex flex-col sm:flex-row gap-2"
                >
                  <input
                    type="text"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder={t("e.g., Should I water paddy today? or Safe to spray tomorrow?", "எ.கா., இன்று நெல்லுக்கு நீர் பாய்ச்சலாமா? அல்லது நாளை தெளிக்கலாமா?")}
                    className="flex-1 rounded-xl border border-surfaceborder px-3 py-2 text-sm min-h-[42px] dark:border-[#2B3D2B] dark:bg-[#101510]"
                  />
                  <button
                    type="submit"
                    disabled={askMutation.isPending || !question.trim()}
                    className="rounded-xl bg-emeraldgp px-4 py-2 text-sm font-bold text-white min-h-[42px]"
                  >
                    {askMutation.isPending ? t("Checking...", "சரிபார்க்கிறது...") : t("Check Advice", "ஆலோசனை பெறு")}
                  </button>
                </form>
                {askMutation.data?.ai_advisory?.answer && (
                  <div className="mt-2 whitespace-pre-line rounded-xl bg-white p-3 text-xs leading-relaxed dark:bg-[#182019]">
                    {askMutation.data.ai_advisory.answer}
                  </div>
                )}
              </details>

              {activeAi?.ml_intelligence && (
                <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3.5 text-xs space-y-1.5 dark:border-emerald-800/50 dark:bg-emerald-950/30">
                  <div className="font-bold text-pine dark:text-limegp">
                    {t("Regional Climate Fit & 24h–48h Outlook (Estimated)", "பருவநிலை பொருத்தம் & வானிலை கணிப்பு (மதிப்பீடு)")}
                  </div>
                  <div className="flex flex-wrap gap-3 text-[#394239] dark:text-[#D5E0D6]">
                    {activeAi.ml_intelligence.crop_suitability?.top_recommendation && (
                      <span>
                        <strong>{t("Best Regional Climate Fit:", "பருவநிலை பயிர் பொருத்தம்:")}</strong>{" "}
                        {activeAi.ml_intelligence.crop_suitability.top_recommendation} (
                        {Math.round((activeAi.ml_intelligence.crop_suitability.confidence ?? 0) * 100)}%)
                      </span>
                    )}
                    {activeAi.ml_intelligence.soil_moisture_horizon?.ml_used && (
                      <span>
                        <strong>{t("Estimated Soil Moisture:", "மண் ஈரப்பதம் (மதிப்பீடு):")}</strong>{" "}
                        {activeAi.ml_intelligence.soil_moisture_horizon.predicted_t1d_awc_pct}%
                        {activeAi.ml_intelligence.soil_moisture_horizon.predicted_t3d_awc_pct != null &&
                          ` → ${activeAi.ml_intelligence.soil_moisture_horizon.predicted_t3d_awc_pct}%`}
                      </span>
                    )}
                    {activeAi.ml_intelligence.weather_risks?.predictions?.dry_spell_7d_risk && (
                      <span>
                        <strong>{t("7d Dry-Spell Risk:", "7-நாள் வறட்சி வாய்ப்பு:")}</strong>{" "}
                        {Math.round(activeAi.ml_intelligence.weather_risks.predictions.dry_spell_7d_risk.probability * 100)}%
                      </span>
                    )}
                    {activeAi.ml_intelligence.weather_risks?.predictions?.heat_stress_48h_risk && (
                      <span>
                        <strong>{t("Heat Stress Risk:", "வெப்ப அழுத்தம்:")}</strong>{" "}
                        {Math.round(activeAi.ml_intelligence.weather_risks.predictions.heat_stress_48h_risk.probability * 100)}%
                      </span>
                    )}
                  </div>
                </div>
              )}
            </section>

            {/* ============================================================== */}
            {/* 2. WATERING ADVICE                                             */}
            {/* ============================================================== */}
            <section aria-labelledby="section-water" className="gp-card gp-stagger p-5 space-y-4" style={{ "--gp-idx": 1 } as React.CSSProperties}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="h-8 w-8 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center">
                    <Droplets className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                  </span>
                  <h2 id="section-water" className="text-lg font-extrabold text-pine dark:text-white">
                    {t("2. Watering Advice", "2. நீர்ப்பாசன ஆலோசனை")}
                  </h2>
                </div>
                {irrRec && (
                  <InfoBadge
                    informationType={irrRec.information_type}
                    confidence={irrRec.confidence_level}
                  />
                )}
              </div>

              {irrRec && (
                <>
                  <div className={`rounded-xl border p-4 space-y-1.5 backdrop-blur-sm ${
                    irrDetail?.water_needed_now
                      ? "border-sky-300/90 bg-gradient-to-r from-sky-50/90 to-cyan-50/60 dark:border-sky-700/70 dark:from-sky-950/50 dark:to-sky-900/25"
                      : "border-emerald-200/90 bg-gradient-to-r from-emerald-50/85 to-mist/60 dark:border-emerald-800/60 dark:from-emerald-950/35 dark:to-[#152418]"
                  }`}>
                    <div className="text-xs font-bold uppercase tracking-wide text-sky-800 dark:text-sky-300">
                      {irrDetail?.water_needed_now
                        ? t("Watering may be needed after field check", "வயலைச் சரிபார்த்த பின் நீர் பாய்ச்சவும்")
                        : t("Hold pumping for now", "இப்போது பம்பு ஓட்ட வேண்டாம்")}
                    </div>
                    <p className="text-base font-extrabold text-pine dark:text-white">{irrRec.action}</p>
                    <p className="text-xs text-[#394239] dark:text-[#D5E0D6]">{irrRec.farmer_message}</p>
                  </div>

                  {/* Key Farmer Answers: When, How Much, Why, Provenance */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    <div className="gp-gloss-inset p-3.5">
                      <div className="font-semibold text-[#606860] dark:text-[#9EAFA0]">Estimated water</div>
                      <div className="mt-1 font-extrabold text-sm text-pine dark:text-white tabular-nums">
                        {irrRec.estimated_quantity || "Add field size in My Fields to estimate volume"}
                      </div>
                    </div>
                    <div className="gp-gloss-inset p-3.5">
                      <div className="font-semibold text-[#606860] dark:text-[#9EAFA0]">When to check again</div>
                      <div className="mt-1 font-bold text-pine dark:text-white">
                        {irrDetail?.next_check_in || irrRec.timing}
                      </div>
                    </div>
                    <div className="gp-gloss-inset p-3.5">
                      <div className="font-semibold text-[#606860] dark:text-[#9EAFA0]">Moisture info type</div>
                      <div className="mt-1 font-medium text-pine dark:text-white">
                        {soilVar?.information_type === "MEASURED"
                          ? "Measured on-field sensor"
                          : soilVar?.information_type === "USER_REPORTED"
                            ? "Your recent field check-in"
                            : "Weather & soil estimate (not a sensor)"}
                      </div>
                    </div>
                    <div className="gp-gloss-inset p-3.5">
                      <div className="font-semibold text-[#606860] dark:text-[#9EAFA0]">Why advised</div>
                      <div className="mt-1 text-pine dark:text-white">{irrRec.reason}</div>
                    </div>
                  </div>

                  {/* Paddy Rice Bund Practice */}
                  {irrDetail?.paddy_water_practice && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs space-y-1 dark:border-emerald-800 dark:bg-emerald-950/30">
                      <div className="font-bold text-emerald-900 dark:text-emerald-200">
                        Paddy Rice Water Target: {irrDetail.paddy_water_practice.target_standing_water}
                      </div>
                      <p className="text-emerald-900/90 dark:text-emerald-100">
                        {irrDetail.paddy_water_practice.practice_note}
                      </p>
                      {!irrDetail.paddy_water_practice.standing_water_observed && (
                        <p className="font-semibold text-amber-800 dark:text-amber-300">
                          ⚠️ Standing water depth in your bunds has not been reported — check before pumping or tap a Quick Check button above.
                        </p>
                      )}
                    </div>
                  )}

                  {/* Field Verification Steps */}
                  <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 text-xs space-y-1.5 dark:border-amber-800 dark:bg-amber-950/30">
                    <div className="font-bold text-amber-900 dark:text-amber-200">
                      What to verify physically in your field before watering:
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-amber-900 dark:text-amber-100">
                      {(irrDetail?.field_verification_steps?.length
                        ? irrDetail.field_verification_steps
                        : [irrRec.risks_and_conditions]
                      ).map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex justify-end">
                    <Link to="/irrigation" className="text-xs font-bold text-emeraldgp hover:underline">
                      Open detailed Soil &amp; Watering tool →
                    </Link>
                  </div>
                </>
              )}
            </section>

            {/* ============================================================== */}
            {/* 3. CROP HEALTH & FIELD WARNINGS                                */}
            {/* ============================================================== */}
            <section aria-labelledby="section-health" className="gp-card p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Leaf className="h-5 w-5 text-emeraldgp" />
                <h2 id="section-health" className="text-lg font-extrabold text-pine dark:text-white">
                  {t("3. Crop Health & Field Warnings", "3. பயிர் நலம் & எச்சரிக்கைகள்")}
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Crop Canopy Plain Health */}
                <div className="rounded-xl bg-surfacebg p-4 space-y-2 dark:bg-[#101510]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase text-[#606860]">Crop Leaf Condition</span>
                    <InfoBadge informationType={String(cropVar?.information_type || "UNKNOWN")} />
                  </div>
                  <div className="text-base font-extrabold text-pine dark:text-white">
                    {cropHealthView.headline}
                  </div>
                  <p className="text-xs text-[#394239] dark:text-[#D5E0D6]">{cropHealthView.note}</p>
                </div>

                {/* Spray Safety & Weather Warning */}
                <div
                  className={`rounded-xl p-4 space-y-2 border ${
                    sprayDetail?.is_safe_now
                      ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-800 dark:bg-emerald-950/30"
                      : "border-amber-300 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase text-[#606860]">Spraying Conditions</span>
                    {sprayRec && <InfoBadge informationType={sprayRec.information_type} />}
                  </div>
                  <div className="text-base font-extrabold text-pine dark:text-white">
                    {sprayDetail?.is_safe_now
                      ? t("Calm window open for spraying", "மருந்து தெளிக்க ஏற்ற நேரம்")
                      : t("Hold spraying for now", "இப்போது மருந்து தெளிக்க வேண்டாம்")}
                  </div>
                  <p className="text-xs text-[#394239] dark:text-[#D5E0D6]">
                    {sprayDetail?.verdict || sprayRec?.reason || "Check wind speed and rain before spraying."}
                  </p>
                  {sprayRec?.timing && (
                    <p className="text-xs font-semibold text-pine dark:text-limegp">Best window: {sprayRec.timing}</p>
                  )}
                </div>
              </div>
            </section>

            {/* ============================================================== */}
            {/* 4. FERTILIZER & CROP CARE                                      */}
            {/* ============================================================== */}
            <section aria-labelledby="section-fert" className="gp-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Sprout className="h-5 w-5 text-emeraldgp" />
                    <h2 id="section-fert" className="text-lg font-extrabold text-pine dark:text-white">
                      {t("4. Fertilizer & Crop Care", "4. உரம் & பயிர் பராமரிப்பு")}
                    </h2>
                  </div>
                  <div className="text-xs font-semibold text-emeraldgp dark:text-limegp mt-0.5">
                    {t("Recommended nutrient management", "பரிந்துரைக்கப்பட்ட ஊட்டச்சத்து மேலாண்மை")}
                  </div>
                </div>
                {fertRec && (
                  <InfoBadge
                    informationType={fertRec.information_type}
                    confidence={fertRec.confidence_level}
                  />
                )}
              </div>

              {missingFieldArea ? (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 space-y-2 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                  <div className="font-bold text-sm">
                    Field size is missing — fertilizer quantities are withheld for safety
                  </div>
                  <p>
                    Buying or spreading bulk Urea, DAP, or Potash without your exact acreage can scorch roots or waste money.{" "}
                    <Link to="/fields" className="font-bold underline">
                      Enter field size in My Fields
                    </Link>{" "}
                    and get a Soil Health Card test before purchasing fertilizer.
                  </p>
                </div>
              ) : (
                <>
                  {fertDetail && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="gp-gloss-inset p-3.5">
                        <div className="text-[#606860] dark:text-[#9EAFA0]">Urea (total for plot)</div>
                        <div className="text-xl font-extrabold text-emeraldgp dark:text-limegp tabular-nums">{fertDetail.urea_total_kg} kg</div>
                        <div className="text-[#606860] dark:text-[#9EAFA0]">{fertDetail.urea_per_acre_kg} kg per acre</div>
                      </div>
                      <div className="gp-gloss-inset p-3.5">
                        <div className="text-[#606860] dark:text-[#9EAFA0]">DAP (total for plot)</div>
                        <div className="text-xl font-extrabold text-pine dark:text-white tabular-nums">{fertDetail.dap_total_kg} kg</div>
                        <div className="text-[#606860] dark:text-[#9EAFA0]">{fertDetail.dap_per_acre_kg} kg per acre</div>
                      </div>
                      <div className="gp-gloss-inset p-3.5">
                        <div className="text-[#606860] dark:text-[#9EAFA0]">Potash / MOP (total)</div>
                        <div className="text-xl font-extrabold text-pine dark:text-white tabular-nums">{fertDetail.mop_total_kg} kg</div>
                        <div className="text-[#606860] dark:text-[#9EAFA0]">{fertDetail.mop_per_acre_kg} kg per acre</div>
                      </div>
                    </div>
                  )}

                  {/* Plain Stage-by-Stage Fertilizer Care */}
                  {(plainSchedules.length > 0 || (fertDetail?.schedule?.length ?? 0) > 0) && (
                    <div className="space-y-2">
                      <div className="text-xs font-bold text-pine dark:text-white">
                        When to apply fertilizer in splits:
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                        {plainSchedules.length > 0
                          ? plainSchedules.map((s, idx) => (
                              <div key={idx} className="rounded-xl border border-surfaceborder p-3 dark:border-[#2B3D2B]">
                                <div className="font-bold text-emeraldgp">{s.stage}</div>
                                <div className="text-[11px] font-semibold text-[#606860]">{s.timing}</div>
                                <p className="mt-1 text-[#394239] dark:text-[#D5E0D6]">{s.what_to_do}</p>
                              </div>
                            ))
                          : fertDetail!.schedule.map((s, idx) => (
                              <div key={idx} className="rounded-xl border border-surfaceborder p-3 dark:border-[#2B3D2B]">
                                <div className="font-bold text-emeraldgp">{s.stage}</div>
                                <div className="text-[11px] font-semibold text-[#606860]">{s.timing}</div>
                                <p className="mt-1 text-[#394239] dark:text-[#D5E0D6]">{s.recommendation}</p>
                              </div>
                            ))}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-amber-800 dark:text-amber-300">
                      Never spread Urea on bone-dry cracked soil; apply when soil is damp.
                    </span>
                    <Link to="/nutrition-market" className="font-bold text-emeraldgp hover:underline">
                      Adjust with Soil Health Card numbers →
                    </Link>
                  </div>
                </>
              )}
            </section>

            {/* ============================================================== */}
            {/* 5. PEST PROTECTION (IPM-FIRST)                                 */}
            {/* ============================================================== */}
            <section aria-labelledby="section-pest" className="gp-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bug className="h-5 w-5 text-amber-600" />
                  <h2 id="section-pest" className="text-lg font-extrabold text-pine dark:text-white">
                    {t("5. Pest Protection (Inspect & Natural Care First)", "5. பூச்சி பாதுகாப்பு (முதலில் இயற்கை முறை)")}
                  </h2>
                </div>
                <span className="text-[11px] font-semibold text-[#606860]">
                  Saved ICAR / TNAU seasonal guide — inspect your plants first
                </span>
              </div>

              {knowledgeQuery.data?.is_exact_crop_match === false && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                  Exact pest profile for <strong>{activeField.crop_type}</strong> is not stored locally yet. Follow weekly field scouting below and confirm locally with KVK / Kisan Helpline.
                </div>
              )}

              <div className="space-y-3">
                {(knowledgeQuery.data?.pest_and_disease_ipm || []).map((pest, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-surfaceborder bg-surfacebg/60 p-4 space-y-2.5 text-xs dark:border-[#2B3D2B] dark:bg-[#101510]/60"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-extrabold text-sm text-pine dark:text-white">{pest.pest_name}</div>
                      {pest.local_name && (
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#606860] border border-surfaceborder dark:bg-[#182019] dark:border-[#2B3D2B]">
                          Local name: {pest.local_name}
                        </span>
                      )}
                    </div>

                    <div>
                      <span className="font-bold text-pine dark:text-limegp">How to spot it: </span>
                      <span className="text-[#394239] dark:text-[#D5E0D6]">{pest.damage_symptoms}</span>
                    </div>

                    {pest.field_scouting && (
                      <div>
                        <span className="font-bold text-sky-800 dark:text-sky-300">What to check in your field: </span>
                        <span className="text-[#394239] dark:text-[#D5E0D6]">{pest.field_scouting}</span>
                      </div>
                    )}

                    <div className="rounded-lg bg-emerald-50/80 border border-emerald-200 p-2.5 dark:bg-emerald-950/30 dark:border-emerald-800">
                      <span className="font-bold text-emerald-900 dark:text-emerald-200">First steps (non-chemical &amp; prevention): </span>
                      <span className="text-emerald-950 dark:text-emerald-100">
                        {pest.non_chemical_ipm || pest.ipm_management}
                      </span>
                    </div>

                    {pest.chemical_precaution_only && (
                      <details className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 dark:border-amber-800 dark:bg-amber-950/30">
                        <summary className="cursor-pointer font-bold text-amber-900 dark:text-amber-200">
                          Only if natural steps fail &amp; damage spreads past threshold (safety note)
                        </summary>
                        <p className="mt-1.5 text-amber-950 dark:text-amber-100 leading-relaxed">
                          {pest.chemical_precaution_only}
                        </p>
                      </details>
                    )}
                  </div>
                ))}
              </div>

              {activeAi?.disease_risk_detail && (
                <div className="rounded-xl border border-purple-200/80 bg-purple-50/60 p-4 text-xs space-y-2 dark:border-purple-800/60 dark:bg-purple-950/25">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-sm text-purple-950 dark:text-purple-200">
                      {t("Crop disease risk (UNCONFIRMED):", "பயிர் நோய் அபாய மதிப்பீடு (உறுதிப்படுத்தப்படாதது):")}{" "}
                      {activeAi.disease_risk_detail.risk_level} — {activeAi.disease_risk_detail.primary_threat}
                    </span>
                    <InfoBadge
                      informationType={activeAi.disease_risk_detail.information_type}
                      confidence={activeAi.disease_risk_detail.confidence_level}
                    />
                  </div>
                  <div className="inline-flex items-center rounded-md bg-amber-100/80 px-2 py-0.5 text-[11px] font-bold text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
                    {activeAi.disease_risk_detail.diagnosis_confirmed ? "Confirmed Diagnosis" : "UNCONFIRMED — Weather & growth-stage risk screening (not visual leaf pathology)"}
                  </div>
                  <p className="text-[#394239] dark:text-[#D5E0D6] leading-relaxed">
                    {activeAi.disease_risk_detail.farmer_message}
                  </p>
                  {activeAi.disease_risk_detail.possible_symptoms && activeAi.disease_risk_detail.possible_symptoms.length > 0 && (
                    <div className="text-[11px] text-[#394239] dark:text-[#D5E0D6]">
                      <strong>Possible symptoms to scout:</strong> {activeAi.disease_risk_detail.possible_symptoms.join(" · ")}
                    </div>
                  )}
                  <div className="text-[11px] text-[#606860] dark:text-[#9EAFA0]">
                    <strong>Limitation:</strong> {activeAi.disease_risk_detail.limitations}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-surfacebg p-3 text-xs dark:bg-[#101510]">
                <Phone className="h-4 w-4 text-emeraldgp shrink-0" />
                <span>
                  Unsure what pest is on your leaves? Call the free Government Kisan Call Center:{" "}
                  <a href="tel:18001801551" className="font-extrabold text-emeraldgp hover:underline">
                    1800-180-1551
                  </a>
                </span>
              </div>
            </section>

            {/* ============================================================== */}
            {/* 6. WEATHER, SUITABLE VARIETIES & MARKET                        */}
            {/* ============================================================== */}
            <section aria-labelledby="section-more" className="gp-card p-5 space-y-5">
              <div className="flex items-center gap-2">
                <CloudSun className="h-5 w-5 text-amber-500" />
                <h2 id="section-more" className="text-lg font-extrabold text-pine dark:text-white">
                  {t("6. Weather, Suitable Varieties & Market", "6. வானிலை, ஏற்ற ரகங்கள் & சந்தை")}
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="rounded-xl bg-surfacebg p-4 space-y-1.5 dark:bg-[#101510]">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm">Weather Outlook</span>
                    <Link to="/weather" className="font-bold text-emeraldgp hover:underline">
                      7-Day Forecast →
                    </Link>
                  </div>
                  <div className="font-bold text-pine dark:text-white">{String(weatherVar?.display_value || "Loading...")}</div>
                  <p className="text-[#394239] dark:text-[#D5E0D6]">{String(weatherVar?.farmer_message || "")}</p>
                </div>

                <div className="rounded-xl bg-surfacebg p-4 space-y-1.5 dark:bg-[#101510]">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm">Market Price Guide</span>
                    <Link to="/nutrition-market" className="font-bold text-emeraldgp hover:underline">
                      Mandi Prices →
                    </Link>
                  </div>
                  <div className="font-bold text-emeraldgp text-sm">{String(marketVar?.display_value || "Regional Benchmark Guide")}</div>
                  <p className="text-[#394239] dark:text-[#D5E0D6]">{String(marketVar?.farmer_message || "")}</p>
                </div>
              </div>

              {/* Varieties with Selection Criteria */}
              {varietyProfiles.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-xs font-bold text-pine dark:text-white">
                    Choosing the right seed variety (by season, soil, and water supply):
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    {varietyProfiles.map((v, idx) => (
                      <div key={idx} className="rounded-xl border border-surfaceborder p-3.5 space-y-1.5 dark:border-[#2B3D2B]">
                        <div className="font-extrabold text-sm text-pine dark:text-white">{v.name}</div>
                        <div className="text-[#606860] dark:text-[#9EAFA0]">
                          <strong>Season:</strong> {v.season} · <strong>Duration:</strong> {v.duration}
                        </div>
                        <div className="text-[#394239] dark:text-[#D5E0D6]">
                          <strong>Soil fit:</strong> {v.soil_fit}
                        </div>
                        <div className="text-[#394239] dark:text-[#D5E0D6]">
                          <strong>Water need:</strong> {v.water_need}
                        </div>
                        <p className="text-emerald-800 dark:text-emerald-300 font-medium">{v.why_choose}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* ============================================================== */}
            {/* 7. OPTIONAL COLLAPSIBLE EVIDENCE & SCIENTIFIC CALCULATION     */}
            {/* ============================================================== */}
            <details className="gp-card p-5 text-xs text-[#606860] dark:text-[#9EAFA0]">
              <summary className="cursor-pointer font-bold text-sm text-pine dark:text-white">
                {t("7. How was this advice calculated? (Optional details)", "7. இந்த ஆலோசனை எப்படி கணக்கிடப்பட்டது?")}
              </summary>
              <div className="mt-4 space-y-3 leading-relaxed">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-xl bg-surfacebg p-3 dark:bg-[#101510]">
                    <div className="font-bold text-pine dark:text-white">Water &amp; Soil Method</div>
                    <p className="mt-1">
                      Uses daily crop water demand (
                      {irrDetail?.daily_crop_water_demand_mm ?? "-"} mm/day), expected rainfall, and soil moisture balance.
                    </p>
                  </div>
                  <div className="rounded-xl bg-surfacebg p-3 dark:bg-[#101510]">
                    <div className="font-bold text-pine dark:text-white">Crop &amp; Harvest Guide Sources</div>
                    <p className="mt-1">
                      Crop condition: {String(cropVar?.display_value || "Pending check")}.{" "}
                      Harvest range: {String(yieldVar?.display_value || "-")}.{" "}
                      Agronomy guide: {activeAi?.official_knowledge_source || knowledgeQuery.data?.official_source}.
                    </p>
                  </div>
                </div>
                {irrRec?.assumptions && irrRec.assumptions.length > 0 && (
                  <div>
                    <strong>Notes on this estimate:</strong> {irrRec.assumptions.join(" · ")}
                  </div>
                )}
                {activeAi?.ai_advisory?.minimum_info_needed && activeAi.ai_advisory.minimum_info_needed.length > 0 && (
                  <div>
                    <strong>Information still missing from your field:</strong>{" "}
                    {activeAi.ai_advisory.minimum_info_needed.join(", ")}
                  </div>
                )}
              </div>
            </details>
          </div>
        )}
      </div>
    </Layout>
  );
};
