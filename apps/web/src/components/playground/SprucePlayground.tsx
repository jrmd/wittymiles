import { useEffect, useId, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Check, ChevronDown, Copy, RotateCcw, Send, Shuffle } from "lucide-react";
import {
  DEFAULT_FREE_PROFILE,
  DEFAULT_GOALS,
  DEFAULT_PRO_PROFILE,
  SAMPLE_ACTIVITIES,
  SPRUCE_CATALOG,
  TONE_PRESETS,
  spruceActivity,
  type ActivityInput,
  type DescriptionMode,
  type PlanTier,
  type SpruceGoals,
  type SpruceModuleId,
  type SpruceProfile,
  type SpruceResult,
  type SpruceTone,
  type TitleMode,
  type UnitSystem,
} from "@wittymiles/shared";
import { AccessibleSwitch, AccessibleTabs } from "@/components/ui";
import { previewSpruce } from "@/lib/api";
import { cn } from "@/lib/utils";
import { StravaActivityCard } from "./StravaActivityCard";

const M_PER_MILE = 1609.344;
const M_PER_KM = 1000;
const MPS_PER_MPH = 0.44704;
const MPS_PER_KPH = 1 / 3.6;
const M_PER_FT = 0.3048;

export type PlaygroundTheme = "emerald" | "cobalt" | "midnight";

const SPORT_OPTIONS = [
  "Ride",
  "Run",
  "GravelRide",
  "TrailRun",
  "Hike",
  "Walk",
  "VirtualRide",
] as const;

const SHORT_PRESET_LABELS: Record<string, string> = {
  "slow-coffee-spin": "Coffee spin",
  "hilly-tempo-run": "Tempo run",
  "rainy-commute": "Rainy commute",
  "century-grind": "Century grind",
};

const DEFAULT_SAMPLE_TITLES: Record<string, string> = {
  "slow-coffee-spin": "Morning Ride",
  "hilly-tempo-run": "Lunch Run",
  "rainy-commute": "Evening Ride",
  "century-grind": "Morning Ride",
};

function buildPresetActivity(presetId: string): ActivityInput {
  const found =
    SAMPLE_ACTIVITIES.find((item) => item.id === presetId) ??
    SAMPLE_ACTIVITIES[0];
  if (!found) {
    return {
      name: "Morning Ride",
      sportType: "Ride",
      distanceMeters: 5310,
      movingTimeSeconds: 1980,
      elapsedTimeSeconds: 2820,
      totalElevationGainMeters: 42,
      maxSpeedMps: 3.6,
      averageSpeedMps: 2.68,
      calories: 185,
      averageHeartrate: 108,
      startDateIso: "2026-04-12T08:15:00Z",
    };
  }
  return {
    ...found.activity,
    name: DEFAULT_SAMPLE_TITLES[found.id] ?? found.activity.name,
  };
}

const PRESET_META: Record<
  string,
  {
    athleteName: string;
    athleteInitials: string;
    timestampLabel: string;
    locationLabel: string;
    kudosCount: number;
  }
> = {
  "slow-coffee-spin": {
    athleteName: "Alex Mercer",
    athleteInitials: "AM",
    timestampLabel: "Today at 8:15 AM",
    locationLabel: "Portland, OR",
    kudosCount: 24,
  },
  "hilly-tempo-run": {
    athleteName: "Alex Mercer",
    athleteInitials: "AM",
    timestampLabel: "Wed at 12:10 PM",
    locationLabel: "Boulder, CO",
    kudosCount: 41,
  },
  "rainy-commute": {
    athleteName: "Alex Mercer",
    athleteInitials: "AM",
    timestampLabel: "Thu at 5:45 PM",
    locationLabel: "Seattle, WA",
    kudosCount: 19,
  },
  "century-grind": {
    athleteName: "Alex Mercer",
    athleteInitials: "AM",
    timestampLabel: "Sat at 6:30 AM",
    locationLabel: "Marin County, CA",
    kudosCount: 86,
  },
};

interface PlaygroundStyles {
  section: string;
  heading: string;
  subheading: string;
  toolbar: string;
  sectionLabel: string;
  mutedText: string;
  cardLocked: string;
  cardActive: string;
  cardIdle: string;
  panel: string;
  panelBorder: string;
  summaryHover: string;
  input: string;
  sliderTrack: string;
  primaryButton: string;
  secondaryButton: string;
  copiedIcon: string;
  copiedText: string;
}

const LIGHT_COBALT_STYLES: PlaygroundStyles = {
  section: "bg-white",
  heading: "text-[#0F172A]",
  subheading: "text-slate-600",
  toolbar: "border border-blue-100/90 bg-[#F6F8FC]",
  sectionLabel: "text-[#0F172A]",
  mutedText: "text-slate-600",
  cardLocked: "border-slate-200/70 bg-slate-50/70",
  cardActive: "border-blue-300/80 bg-blue-50/75",
  cardIdle: "border-slate-200 bg-white hover:border-blue-200",
  panel: "border border-slate-200 bg-[#F6F8FC]",
  panelBorder: "border-slate-200/80",
  summaryHover: "hover:text-[#2563EB]",
  input:
    "border-slate-200 bg-white text-[#0F172A] placeholder:text-slate-400 hover:border-slate-300 focus:border-[#2563EB] focus:ring-[#2563EB]/20",
  sliderTrack: "bg-slate-200 accent-[#2563EB]",
  primaryButton:
    "bg-[#2563EB] text-white shadow-sm hover:bg-[#1D4ED8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]",
  secondaryButton:
    "border border-slate-200 bg-white text-[#0F172A] hover:border-blue-300 hover:bg-blue-50/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]",
  copiedIcon: "text-[#2563EB]",
  copiedText: "text-blue-700",
};

const DARK_COBALT_STYLES: PlaygroundStyles = {
  section: "bg-[#070A0F]",
  heading: "text-white",
  subheading: "text-slate-400",
  toolbar: "border border-white/10 bg-[#0F172A]",
  sectionLabel: "text-white",
  mutedText: "text-slate-400",
  cardLocked: "border-white/[0.06] bg-white/[0.02]",
  cardActive: "border-blue-400/45 bg-blue-500/10",
  cardIdle: "border-white/10 bg-[#0F172A] hover:border-blue-400/30",
  panel: "border border-white/10 bg-[#0F172A]",
  panelBorder: "border-white/10",
  summaryHover: "hover:text-blue-300",
  input:
    "border-white/15 bg-[#070A0F] text-white placeholder:text-slate-500 hover:border-white/25 focus:border-[#2563EB] focus:ring-[#2563EB]/25",
  sliderTrack: "bg-slate-700 accent-[#2563EB]",
  primaryButton:
    "bg-[#2563EB] text-white shadow-sm hover:bg-[#3B82F6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400",
  secondaryButton:
    "border border-white/15 bg-[#0F172A] text-white hover:border-blue-400/50 hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400",
  copiedIcon: "text-blue-400",
  copiedText: "text-blue-300",
};

export interface SprucePlaygroundProps {
  plan?: PlanTier;
  theme?: PlaygroundTheme;
  onPlanChange?: (plan: PlanTier) => void;
  className?: string;
}

type SpeedRoastMode = "roast" | "animal";

function getSpeedRoastMode(modules: SpruceProfile["modules"]): SpeedRoastMode {
  const mod = modules.find((item) => item.id === "speed_roast");
  return mod?.options?.mode === "animal" ? "animal" : "roast";
}

const MODULE_DISPLAY_LABELS: Partial<Record<SpruceModuleId, string>> = {
  speed_roast: "Speed Style",
  elevation_reality_check: "Elevation Check",
  streak_and_ytd: "Streak & YTD",
  daily_wisdom_packs: "Wisdom Packs",
  daily_active_goal: "Daily Active Goal",
  yearly_goal: "Yearly Goal",
  ytd_counter: "YTD Counter",
};

function getDefaultProfileForPlan(plan: PlanTier): SpruceProfile {
  const base = plan === "pro" ? DEFAULT_PRO_PROFILE : DEFAULT_FREE_PROFILE;
  return {
    ...base,
    protectCustomTitles: base.protectCustomTitles ?? true,
    goals: base.goals ? { ...base.goals } : { ...DEFAULT_GOALS },
    modules: base.modules.map((mod) => ({
      ...mod,
      ...(mod.options ? { options: { ...mod.options } } : {}),
    })),
    sportFilters: [...base.sportFilters],
  };
}

export function SprucePlayground({
  plan: controlledPlan,
  theme = "cobalt",
  onPlanChange,
  className,
}: SprucePlaygroundProps) {
  const isDark = theme === "midnight";
  const styles = isDark ? DARK_COBALT_STYLES : LIGHT_COBALT_STYLES;

  const [internalPlan, setInternalPlan] = useState<PlanTier>("free");
  const plan = controlledPlan ?? internalPlan;

  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    SAMPLE_ACTIVITIES[0]?.id ?? "slow-coffee-spin",
  );
  const [activity, setActivity] = useState<ActivityInput>(() =>
    buildPresetActivity(SAMPLE_ACTIVITIES[0]?.id ?? "slow-coffee-spin"),
  );
  const [profile, setProfile] = useState<SpruceProfile>(() =>
    getDefaultProfileForPlan(plan),
  );
  const [apiResult, setApiResult] = useState<SpruceResult | null>(null);
  const [apiStatus, setApiStatus] = useState<string | null>(null);
  const [isTestingApi, setIsTestingApi] = useState(false);
  const [copied, setCopied] = useState(false);

  const distanceId = useId();
  const maxSpeedId = useId();
  const elevationId = useId();
  const sportTypeId = useId();
  const customFooterId = useId();
  const dailyGoalTargetId = useId();
  const yearlyGoalTargetId = useId();

  useEffect(() => {
    setApiResult(null);
    setApiStatus(null);
  }, [activity, profile, plan]);

  const setPlanValue = (nextPlan: PlanTier) => {
    if (onPlanChange) {
      onPlanChange(nextPlan);
    } else {
      setInternalPlan(nextPlan);
    }
    setProfile((current) => {
      const nextBase = getDefaultProfileForPlan(nextPlan);
      if (nextPlan === "pro") {
        return {
          ...current,
          titleMode: current.titleMode === "keep" ? "prefix" : current.titleMode,
          customFooter: current.customFooter ?? nextBase.customFooter,
          showWatermark: current.showWatermark ?? true,
          modules: SPRUCE_CATALOG.map((def) => {
            const existing = current.modules.find((mod) => mod.id === def.id);
            const existingOptions = existing?.options
              ? { options: { ...existing.options } }
              : {};
            if (def.tier === "pro") {
              return {
                id: def.id,
                enabled: existing?.enabled ? true : def.defaultEnabled,
                ...existingOptions,
              };
            }
            return {
              id: def.id,
              enabled: existing?.enabled ?? def.defaultEnabled,
              ...existingOptions,
            };
          }),
        };
      }
      return {
        ...current,
        titleMode: "keep",
        showWatermark: current.showWatermark ?? true,
        modules: current.modules.map((mod) => ({
          ...mod,
          ...(mod.options ? { options: { ...mod.options } } : {}),
        })),
      };
    });
  };

  const handlePresetChange = (presetId: string) => {
    const found = SAMPLE_ACTIVITIES.find((item) => item.id === presetId);
    if (!found) return;
    setSelectedPresetId(found.id);
    setActivity(buildPresetActivity(found.id));
  };

  const handleResetPreset = () => {
    handlePresetChange(selectedPresetId);
  };

  const handleRollAnimalRoast = () => {
    setActivity((current) => ({
      ...current,
      roastVariantSeed: (current.roastVariantSeed ?? 0) + 1,
    }));
  };

  const activeGoals: SpruceGoals = profile.goals ?? DEFAULT_GOALS;

  const updateGoals = (patch: Partial<SpruceGoals>) => {
    setProfile((current) => ({
      ...current,
      goals: {
        ...(current.goals ?? DEFAULT_GOALS),
        ...patch,
      },
    }));
  };

  const handleToneChange = (nextTone: string) => {
    setProfile((current) => ({
      ...current,
      tone: nextTone as SpruceTone,
    }));
  };

  const handleUnitChange = (nextUnit: string) => {
    setProfile((current) => ({
      ...current,
      unitSystem: nextUnit as UnitSystem,
    }));
  };

  const speedMode = getSpeedRoastMode(profile.modules);

  const handleSpeedModeChange = (mode: SpeedRoastMode) => {
    setProfile((current) => {
      const exists = current.modules.some((mod) => mod.id === "speed_roast");
      const nextModules = exists
        ? current.modules.map((mod) =>
            mod.id === "speed_roast"
              ? { ...mod, options: { ...mod.options, mode } }
              : mod,
          )
        : [
            ...current.modules,
            { id: "speed_roast" as const, enabled: true, options: { mode } },
          ];
      return {
        ...current,
        modules: nextModules,
      };
    });
  };

  const handleModuleToggle = (moduleId: SpruceModuleId, enabled: boolean) => {
    setProfile((current) => ({
      ...current,
      modules: current.modules.map((mod) =>
        mod.id === moduleId ? { ...mod, enabled } : mod,
      ),
    }));
  };

  const handleMoveModule = (
    moduleId: SpruceModuleId,
    direction: "up" | "down",
  ) => {
    setProfile((current) => {
      const index = current.modules.findIndex((mod) => mod.id === moduleId);
      if (index === -1) return current;
      const targetIndex = direction === "up" ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= current.modules.length) return current;
      const nextModules = [...current.modules];
      const moved = nextModules[index];
      const swapped = nextModules[targetIndex];
      if (!moved || !swapped) return current;
      nextModules[index] = swapped;
      nextModules[targetIndex] = moved;
      return {
        ...current,
        modules: nextModules,
      };
    });
  };

  const localResult = useMemo(
    () =>
      spruceActivity({
        activity,
        profile,
        plan,
      }),
    [activity, profile, plan],
  );

  const displayedResult = apiResult ?? localResult;

  const distanceDisplay =
    profile.unitSystem === "imperial"
      ? Number((activity.distanceMeters / M_PER_MILE).toFixed(1))
      : Number((activity.distanceMeters / M_PER_KM).toFixed(1));

  const maxSpeedDisplay =
    profile.unitSystem === "imperial"
      ? Number((activity.maxSpeedMps / MPS_PER_MPH).toFixed(1))
      : Number((activity.maxSpeedMps / MPS_PER_KPH).toFixed(1));

  const elevationDisplay =
    profile.unitSystem === "imperial"
      ? Math.round(activity.totalElevationGainMeters / M_PER_FT)
      : Math.round(activity.totalElevationGainMeters);

  const unitLabel = profile.unitSystem === "imperial" ? "mi" : "km";
  const metersPerUnit = profile.unitSystem === "imperial" ? M_PER_MILE : M_PER_KM;

  const dailyDistanceDisplay = Number(
    (activeGoals.dailyDistanceTargetMeters / metersPerUnit).toFixed(1),
  );
  const yearlyDistanceDisplay = Math.round(
    activeGoals.yearlyDistanceTargetMeters / metersPerUnit,
  );

  const handleTestLiveApi = async () => {
    setIsTestingApi(true);
    setApiStatus(null);
    try {
      const response = await previewSpruce({ activity, profile, plan });
      setApiResult(response.result);
      setApiStatus(
        response.source === "live-api"
          ? `Live API · ${response.latencyMs}ms`
          : `Local preview · ${response.latencyMs}ms (API offline)`,
      );
    } catch {
      setApiResult(null);
      setApiStatus("Local preview active (API offline)");
    } finally {
      setIsTestingApi(false);
    }
  };

  const handleCopyDescription = async () => {
    const textToCopy = `${displayedResult.title}\n\n${displayedResult.description}`;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const customSignoffText =
    plan === "pro" &&
    profile.modules.some((mod) => mod.id === "custom_signoff" && mod.enabled) &&
    profile.customFooter?.trim()
      ? profile.customFooter.trim()
      : null;

  const presetMeta =
    PRESET_META[selectedPresetId] ?? PRESET_META["slow-coffee-spin"];

  return (
    <section
      id="playground"
      aria-labelledby="playground-heading"
      className={cn("w-full py-20 sm:py-28", styles.section, className)}
    >
      <div className="mx-auto w-full max-w-7xl px-6 sm:px-8 lg:px-12">
        {/* Centered section heading */}
        <div className="mx-auto max-w-2xl text-center">
          <h2
            id="playground-heading"
            className={cn(
              "font-jakarta text-3xl font-bold tracking-tight sm:text-5xl",
              styles.heading,
            )}
          >
            Build your spruce stack.
          </h2>
          <p
            className={cn(
              "mt-4 text-base leading-relaxed sm:text-lg",
              styles.subheading,
            )}
          >
            Pick a sample ride, toggle your modules, and watch the Strava feed
            card update live.
          </p>
        </div>

        {/* Sleek horizontal control toolbar */}
        <div
          className={cn(
            "mt-12 flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4 sm:p-5",
            styles.toolbar,
          )}
        >
          <AccessibleTabs
            label="Choose a sample Strava activity"
            variant="pills"
            accent="cobalt"
            dark={isDark}
            activeId={selectedPresetId}
            onChange={handlePresetChange}
            tabs={SAMPLE_ACTIVITIES.map((preset) => ({
              id: preset.id,
              label: SHORT_PRESET_LABELS[preset.id] ?? preset.label,
            }))}
          />

          <div className="flex items-center gap-3">
            <AccessibleSwitch
              id="playground-plan-switch"
              label="Preview Pro mode"
              compact
              accent="cobalt"
              dark={isDark}
              checked={plan === "pro"}
              onChange={(checked) => setPlanValue(checked ? "pro" : "free")}
            />
          </div>
        </div>

        {/* Wide 12-column studio grid */}
        <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Left 7 columns: Controls */}
          <div className="space-y-6 lg:col-span-7">
            {/* Tone + compact Unit toggle row */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <AccessibleTabs
                label="Choose spruce tone"
                variant="pills"
                accent="cobalt"
                dark={isDark}
                activeId={profile.tone}
                onChange={handleToneChange}
                tabs={TONE_PRESETS.map((tone) => ({
                  id: tone.id,
                  label: tone.label,
                }))}
              />

              <AccessibleTabs
                label="Choose measurement units"
                variant="pills"
                accent="cobalt"
                dark={isDark}
                activeId={profile.unitSystem}
                onChange={handleUnitChange}
                tabs={[
                  { id: "imperial", label: "mi" },
                  { id: "metric", label: "km" },
                ]}
              />
            </div>

            {/* Title mode & custom title protection */}
            <div
              className={cn(
                "flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between",
                plan === "free" ? styles.cardLocked : styles.panel,
              )}
            >
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className={cn(
                    "inline-flex items-center gap-2 text-xs font-semibold",
                    styles.sectionLabel,
                  )}
                >
                  <span>Title mode</span>
                  {plan === "free" && (
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold",
                        isDark
                          ? "bg-blue-500/15 text-blue-300 ring-1 ring-blue-500/30"
                          : "bg-blue-50 text-blue-700 ring-1 ring-blue-200/80",
                      )}
                    >
                      Pro
                    </span>
                  )}
                </span>
                <div
                  role="group"
                  aria-label="Choose title update mode"
                  className={cn(
                    "inline-flex max-w-full flex-nowrap items-center gap-1 rounded-full p-1",
                    isDark ? "border border-white/10 bg-[#111621]" : "bg-slate-100",
                    plan === "free" && "opacity-70",
                  )}
                >
                  {(
                    [
                      { id: "keep", label: "Keep" },
                      { id: "prefix", label: "Prefix" },
                      { id: "replace", label: "Replace" },
                    ] as const
                  ).map((option) => {
                    const effectiveTitleMode: TitleMode =
                      plan === "free" ? "keep" : profile.titleMode;
                    const isSelected = effectiveTitleMode === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        aria-pressed={isSelected}
                        disabled={plan === "free"}
                        onClick={() =>
                          setProfile((current) => ({
                            ...current,
                            titleMode: option.id,
                          }))
                        }
                        className={cn(
                          "cursor-pointer whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:cursor-not-allowed",
                          isDark
                            ? "focus-visible:ring-blue-400 focus-visible:ring-offset-[#070A0F]"
                            : "focus-visible:ring-[#0F172A] focus-visible:ring-offset-slate-100",
                          isSelected
                            ? isDark
                              ? "bg-blue-500/20 text-blue-200 shadow-sm ring-1 ring-blue-400/40"
                              : "bg-white text-[#0F172A] shadow-sm ring-1 ring-blue-600/20"
                            : isDark
                              ? "text-[#94A3B8] hover:text-white disabled:hover:text-[#94A3B8]"
                              : "text-slate-600 hover:text-[#0F172A] disabled:hover:text-slate-600",
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <AccessibleSwitch
                id="playground-protect-custom-titles"
                label="Protect custom titles"
                compact
                accent="cobalt"
                dark={isDark}
                checked={profile.protectCustomTitles ?? true}
                disabled={plan === "free"}
                lockedLabel={plan === "free" ? "Pro" : undefined}
                onChange={(checked) =>
                  setProfile((current) => ({
                    ...current,
                    protectCustomTitles: checked,
                  }))
                }
              />
            </div>

            {/* Description mode (Append vs Replace all) */}
            <div
              className={cn(
                "flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between",
                styles.panel,
              )}
            >
              <div className="space-y-0.5">
                <p className={cn("text-xs font-semibold", styles.sectionLabel)}>
                  Description mode
                </p>
                <p className={cn("text-xs", styles.mutedText)}>
                  {(profile.descriptionMode ?? "append") === "replace"
                    ? "Replaces the entire Strava description with your spruces."
                    : "Keeps your existing text above a divider and adds spruces below."}
                </p>
              </div>
              <div
                role="group"
                aria-label="Choose description update mode"
                className={cn(
                  "inline-flex shrink-0 flex-nowrap items-center gap-1 rounded-full p-1",
                  isDark ? "border border-white/10 bg-[#111621]" : "bg-slate-100",
                )}
              >
                {(
                  [
                    { id: "append", label: "Append" },
                    { id: "replace", label: "Replace all" },
                  ] as const
                ).map((option) => {
                  const activeMode: DescriptionMode =
                    profile.descriptionMode ?? "append";
                  const isSelected = activeMode === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() =>
                        setProfile((current) => ({
                          ...current,
                          descriptionMode: option.id,
                        }))
                      }
                      className={cn(
                        "cursor-pointer whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1",
                        isDark
                          ? "focus-visible:ring-blue-400 focus-visible:ring-offset-[#070A0F]"
                          : "focus-visible:ring-[#0F172A] focus-visible:ring-offset-slate-100",
                        isSelected
                          ? isDark
                            ? "bg-blue-500/20 text-blue-200 shadow-sm ring-1 ring-blue-400/40"
                            : "bg-white text-[#0F172A] shadow-sm ring-1 ring-blue-600/20"
                          : isDark
                            ? "text-[#94A3B8] hover:text-white"
                            : "text-slate-600 hover:text-[#0F172A]",
                      )}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Clean 2-column grid of spruce module cards */}
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <p className={cn("text-sm font-semibold", styles.sectionLabel)}>
                    Spruce modules
                  </p>
                  <div
                    role="group"
                    aria-label="Speed style mode"
                    className={cn(
                      "inline-flex items-center rounded-full border p-0.5 text-xs font-semibold",
                      isDark
                        ? "border-white/15 bg-[#0F172A]"
                        : "border-slate-200 bg-[#F6F8FC]",
                    )}
                  >
                    <button
                      type="button"
                      aria-pressed={speedMode === "roast"}
                      onClick={() => handleSpeedModeChange("roast")}
                      className={cn(
                        "cursor-pointer whitespace-nowrap rounded-full px-3 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]",
                        speedMode === "roast"
                          ? "bg-[#2563EB] text-white shadow-xs"
                          : isDark
                            ? "text-slate-300 hover:text-white"
                            : "text-slate-600 hover:text-[#0F172A]",
                      )}
                    >
                      Speed roast
                    </button>
                    <button
                      type="button"
                      aria-pressed={speedMode === "animal"}
                      onClick={() => handleSpeedModeChange("animal")}
                      className={cn(
                        "cursor-pointer whitespace-nowrap rounded-full px-3 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]",
                        speedMode === "animal"
                          ? "bg-[#2563EB] text-white shadow-xs"
                          : isDark
                            ? "text-slate-300 hover:text-white"
                            : "text-slate-600 hover:text-[#0F172A]",
                      )}
                    >
                      Animal comparison
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleRollAnimalRoast}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                      styles.secondaryButton,
                    )}
                  >
                    <Shuffle className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                    {speedMode === "animal" ? "Roll animal" : "Roll roast"}
                  </button>
                </div>
                <span
                  className={cn(
                    "text-xs font-medium tabular-nums",
                    styles.mutedText,
                  )}
                >
                  {displayedResult.modulesApplied.length} of{" "}
                  {SPRUCE_CATALOG.length} active
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {profile.modules.map((config, index) => {
                  const mod = SPRUCE_CATALOG.find((item) => item.id === config.id);
                  if (!mod) return null;
                  const isLocked = plan === "free" && mod.tier === "pro";
                  const isChecked = config.enabled && !isLocked;
                  const displayLabel = MODULE_DISPLAY_LABELS[mod.id] ?? mod.name;
                  const isFirst = index === 0;
                  const isLast = index === profile.modules.length - 1;

                  return (
                    <div
                      key={mod.id}
                      className={cn(
                        "flex items-center gap-2.5 rounded-2xl border px-3.5 py-3 transition-colors",
                        isLocked
                          ? styles.cardLocked
                          : isChecked
                            ? styles.cardActive
                            : styles.cardIdle,
                      )}
                    >
                      <div className="flex shrink-0 items-center gap-1">
                        <span
                          className={cn(
                            "w-5 text-center text-xs font-semibold tabular-nums",
                            styles.mutedText,
                          )}
                          aria-hidden="true"
                        >
                          {index + 1}
                        </span>
                        <div className="flex flex-col gap-0.5">
                          <button
                            type="button"
                            onClick={() => handleMoveModule(mod.id, "up")}
                            disabled={isFirst}
                            aria-label={`Move ${displayLabel} up`}
                            className={cn(
                              "inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded border transition-colors disabled:cursor-not-allowed disabled:opacity-30",
                              isDark
                                ? "border-white/15 bg-white/[0.04] text-slate-300 hover:bg-white/10"
                                : "border-slate-200 bg-white text-slate-500 hover:border-blue-300 hover:text-[#2563EB]",
                            )}
                          >
                            <ArrowUp className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveModule(mod.id, "down")}
                            disabled={isLast}
                            aria-label={`Move ${displayLabel} down`}
                            className={cn(
                              "inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded border transition-colors disabled:cursor-not-allowed disabled:opacity-30",
                              isDark
                                ? "border-white/15 bg-white/[0.04] text-slate-300 hover:bg-white/10"
                                : "border-slate-200 bg-white text-slate-500 hover:border-blue-300 hover:text-[#2563EB]",
                            )}
                          >
                            <ArrowDown className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="min-w-0 flex-1">
                        <AccessibleSwitch
                          id={`module-${mod.id}`}
                          label={displayLabel}
                          description={mod.tagline}
                          compact
                          accent="cobalt"
                          dark={isDark}
                          checked={isChecked}
                          disabled={isLocked}
                          lockedLabel={isLocked ? "Pro" : undefined}
                          onChange={(checked) =>
                            handleModuleToggle(mod.id, checked)
                          }
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Watermark preference (opt-out on Pro) */}
            <div className={cn("rounded-2xl p-4 sm:p-5", styles.panel)}>
              <AccessibleSwitch
                id="playground-show-watermark"
                label="WittyMiles watermark"
                description={
                  plan === "free"
                    ? "Appends the WittyMiles footer to descriptions. Upgrade to Pro to turn it off."
                    : (profile.showWatermark ?? true)
                      ? "Shown at the bottom of spruced descriptions. Toggle off to hide it."
                      : "Hidden on your Strava descriptions."
                }
                compact
                accent="cobalt"
                dark={isDark}
                checked={plan === "free" ? true : (profile.showWatermark ?? true)}
                disabled={plan === "free"}
                lockedLabel={plan === "free" ? "Pro" : undefined}
                onChange={(checked) =>
                  setProfile((current) => ({
                    ...current,
                    showWatermark: checked,
                  }))
                }
              />
            </div>

            {/* Pro custom sign-off line */}
            {plan === "pro" && (
              <div className={cn("rounded-2xl p-4 sm:p-5", styles.panel)}>
                <label
                  htmlFor={customFooterId}
                  className={cn(
                    "mb-2 block text-sm font-semibold",
                    styles.sectionLabel,
                  )}
                >
                  Custom sign-off line
                </label>
                <input
                  id={customFooterId}
                  type="text"
                  value={profile.customFooter ?? ""}
                  onChange={(event) =>
                    setProfile((current) => ({
                      ...current,
                      customFooter: event.target.value,
                    }))
                  }
                  placeholder="Miles before emails."
                  className={cn(
                    "h-11 w-full rounded-xl border px-3.5 text-sm transition-colors focus:outline-none focus:ring-2",
                    styles.input,
                  )}
                />
              </div>
            )}

            {/* Collapsible fine-tune ride stats */}
            <details className={cn("group rounded-2xl", styles.panel)}>
              <summary
                className={cn(
                  "flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-semibold transition-colors",
                  styles.sectionLabel,
                  styles.summaryHover,
                )}
              >
                <span>Fine-tune ride stats &amp; goals</span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 transition-transform group-open:rotate-180",
                    styles.mutedText,
                  )}
                  aria-hidden="true"
                />
              </summary>

              <div
                className={cn("border-t px-5 pt-4 pb-5", styles.panelBorder)}
              >
                <div className="mb-4 flex justify-end">
                  <button
                    type="button"
                    onClick={handleResetPreset}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold transition-colors",
                      styles.mutedText,
                      isDark ? "hover:text-white" : "hover:text-[#0F172A]",
                    )}
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reset preset values
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <label
                        htmlFor={distanceId}
                        className={cn("text-sm font-medium", styles.mutedText)}
                      >
                        Distance
                      </label>
                      <span
                        className={cn(
                          "text-sm font-semibold tabular-nums",
                          styles.sectionLabel,
                        )}
                      >
                        {distanceDisplay}{" "}
                        {profile.unitSystem === "imperial" ? "mi" : "km"}
                      </span>
                    </div>
                    <input
                      id={distanceId}
                      type="range"
                      min={profile.unitSystem === "imperial" ? 0.5 : 1}
                      max={profile.unitSystem === "imperial" ? 120 : 200}
                      step={0.5}
                      value={distanceDisplay}
                      onChange={(event) => {
                        const raw = Number(event.target.value);
                        const meters =
                          profile.unitSystem === "imperial"
                            ? raw * M_PER_MILE
                            : raw * M_PER_KM;
                        setActivity((current) => ({
                          ...current,
                          distanceMeters: meters,
                        }));
                      }}
                      className={cn(
                        "h-2 w-full cursor-pointer appearance-none rounded-full",
                        styles.sliderTrack,
                      )}
                    />
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <label
                        htmlFor={maxSpeedId}
                        className={cn("text-sm font-medium", styles.mutedText)}
                      >
                        Max speed
                      </label>
                      <span
                        className={cn(
                          "text-sm font-semibold tabular-nums",
                          styles.sectionLabel,
                        )}
                      >
                        {maxSpeedDisplay}{" "}
                        {profile.unitSystem === "imperial" ? "mph" : "km/h"}
                      </span>
                    </div>
                    <input
                      id={maxSpeedId}
                      type="range"
                      min={profile.unitSystem === "imperial" ? 3 : 5}
                      max={profile.unitSystem === "imperial" ? 48 : 78}
                      step={0.5}
                      value={maxSpeedDisplay}
                      onChange={(event) => {
                        const raw = Number(event.target.value);
                        const mps =
                          profile.unitSystem === "imperial"
                            ? raw * MPS_PER_MPH
                            : raw * MPS_PER_KPH;
                        setActivity((current) => ({
                          ...current,
                          maxSpeedMps: mps,
                        }));
                      }}
                      className={cn(
                        "h-2 w-full cursor-pointer appearance-none rounded-full",
                        styles.sliderTrack,
                      )}
                    />
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <label
                        htmlFor={elevationId}
                        className={cn("text-sm font-medium", styles.mutedText)}
                      >
                        Elevation gain
                      </label>
                      <span
                        className={cn(
                          "text-sm font-semibold tabular-nums",
                          styles.sectionLabel,
                        )}
                      >
                        {elevationDisplay.toLocaleString()}{" "}
                        {profile.unitSystem === "imperial" ? "ft" : "m"}
                      </span>
                    </div>
                    <input
                      id={elevationId}
                      type="range"
                      min={0}
                      max={profile.unitSystem === "imperial" ? 8000 : 2500}
                      step={profile.unitSystem === "imperial" ? 50 : 20}
                      value={elevationDisplay}
                      onChange={(event) => {
                        const raw = Number(event.target.value);
                        const meters =
                          profile.unitSystem === "imperial"
                            ? raw * M_PER_FT
                            : raw;
                        setActivity((current) => ({
                          ...current,
                          totalElevationGainMeters: meters,
                        }));
                      }}
                      className={cn(
                        "h-2 w-full cursor-pointer appearance-none rounded-full",
                        styles.sliderTrack,
                      )}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={sportTypeId}
                      className={cn(
                        "mb-2 block text-sm font-medium",
                        styles.mutedText,
                      )}
                    >
                      Sport type
                    </label>
                    <select
                      id={sportTypeId}
                      value={activity.sportType}
                      onChange={(event) =>
                        setActivity((current) => ({
                          ...current,
                          sportType: event.target.value,
                        }))
                      }
                      className={cn(
                        "h-10 w-full cursor-pointer rounded-xl border px-3 text-sm font-medium transition-colors focus:outline-none focus:ring-2",
                        styles.input,
                      )}
                    >
                      {SPORT_OPTIONS.map((sport) => (
                        <option key={sport} value={sport}>
                          {sport}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div
                  className={cn(
                    "mt-5 border-t pt-5",
                    styles.panelBorder,
                  )}
                >
                  <p className={cn("mb-3 text-sm font-semibold", styles.sectionLabel)}>
                    Goals &amp; targets
                  </p>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <label
                          htmlFor={dailyGoalTargetId}
                          className={cn("text-sm font-medium", styles.mutedText)}
                        >
                          Daily goal
                        </label>
                        <div className="inline-flex rounded-full border border-slate-200/80 bg-white/80 p-0.5 text-[11px] font-semibold">
                          <button
                            type="button"
                            onClick={() => updateGoals({ dailyActiveMode: "distance" })}
                            className={cn(
                              "cursor-pointer rounded-full px-2.5 py-0.5 transition-colors",
                              activeGoals.dailyActiveMode === "distance"
                                ? "bg-[#2563EB] text-white"
                                : "text-slate-600 hover:text-[#0F172A]",
                            )}
                          >
                            Distance
                          </button>
                          <button
                            type="button"
                            onClick={() => updateGoals({ dailyActiveMode: "minutes" })}
                            className={cn(
                              "cursor-pointer rounded-full px-2.5 py-0.5 transition-colors",
                              activeGoals.dailyActiveMode === "minutes"
                                ? "bg-[#2563EB] text-white"
                                : "text-slate-600 hover:text-[#0F172A]",
                            )}
                          >
                            Minutes
                          </button>
                        </div>
                      </div>

                      {activeGoals.dailyActiveMode === "distance" ? (
                        <div className="relative">
                          <input
                            id={dailyGoalTargetId}
                            type="number"
                            min={0.5}
                            max={200}
                            step={0.5}
                            value={dailyDistanceDisplay}
                            onChange={(event) => {
                              const parsed = Number(event.target.value);
                              if (!Number.isFinite(parsed) || parsed <= 0) return;
                              updateGoals({
                                dailyDistanceTargetMeters: Math.round(parsed * metersPerUnit),
                              });
                            }}
                            className={cn(
                              "h-10 w-full rounded-xl border px-3 pr-10 text-sm font-medium tabular-nums transition-colors focus:outline-none focus:ring-2",
                              styles.input,
                            )}
                          />
                          <span
                            className={cn(
                              "pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold",
                              styles.mutedText,
                            )}
                          >
                            {unitLabel}
                          </span>
                        </div>
                      ) : (
                        <div className="relative">
                          <input
                            id={dailyGoalTargetId}
                            type="number"
                            min={5}
                            max={600}
                            step={5}
                            value={activeGoals.dailyMinutesTarget}
                            onChange={(event) => {
                              const parsed = Number(event.target.value);
                              if (!Number.isFinite(parsed) || parsed <= 0) return;
                              updateGoals({
                                dailyMinutesTarget: Math.round(parsed),
                              });
                            }}
                            className={cn(
                              "h-10 w-full rounded-xl border px-3 pr-12 text-sm font-medium tabular-nums transition-colors focus:outline-none focus:ring-2",
                              styles.input,
                            )}
                          />
                          <span
                            className={cn(
                              "pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold",
                              styles.mutedText,
                            )}
                          >
                            min
                          </span>
                        </div>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={yearlyGoalTargetId}
                        className={cn(
                          "mb-2 block text-sm font-medium",
                          styles.mutedText,
                        )}
                      >
                        Yearly goal
                      </label>
                      <div className="relative">
                        <input
                          id={yearlyGoalTargetId}
                          type="number"
                          min={50}
                          max={25000}
                          step={50}
                          value={yearlyDistanceDisplay}
                          onChange={(event) => {
                            const parsed = Number(event.target.value);
                            if (!Number.isFinite(parsed) || parsed <= 0) return;
                            updateGoals({
                              yearlyDistanceTargetMeters: Math.round(parsed * metersPerUnit),
                            });
                          }}
                          className={cn(
                            "h-10 w-full rounded-xl border px-3 pr-10 text-sm font-medium tabular-nums transition-colors focus:outline-none focus:ring-2",
                            styles.input,
                          )}
                        />
                        <span
                          className={cn(
                            "pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold",
                            styles.mutedText,
                          )}
                        >
                          {unitLabel}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </details>
          </div>

          {/* Right 5 columns: Sticky Live Strava Card + Actions */}
          <div className="lg:sticky lg:top-24 lg:col-span-5">
            <StravaActivityCard
              activity={activity}
              result={displayedResult}
              unitSystem={profile.unitSystem}
              accent="cobalt"
              dark={isDark}
              athleteName={presetMeta?.athleteName}
              athleteInitials={presetMeta?.athleteInitials}
              timestampLabel={presetMeta?.timestampLabel}
              locationLabel={presetMeta?.locationLabel}
              kudosCount={presetMeta?.kudosCount}
              presetKey={selectedPresetId}
              customFooter={customSignoffText}
              className={isDark ? "shadow-2xl shadow-black/40" : "shadow-lg"}
            />

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleTestLiveApi}
                disabled={isTestingApi}
                className={cn(
                  "inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                  styles.primaryButton,
                )}
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {isTestingApi ? "Testing live API..." : "Test live API"}
              </button>

              <button
                type="button"
                onClick={handleCopyDescription}
                className={cn(
                  "inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors",
                  styles.secondaryButton,
                )}
              >
                {copied ? (
                  <Check
                    className={cn("h-4 w-4", styles.copiedIcon)}
                    aria-hidden="true"
                  />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                {copied ? "Copied" : "Copy description"}
              </button>
            </div>

            <div className="mt-3 min-h-5 text-center" aria-live="polite">
              {apiStatus && (
                <p
                  className={cn(
                    "text-xs font-medium tabular-nums",
                    styles.mutedText,
                  )}
                >
                  {apiStatus}
                </p>
              )}
              {!apiStatus && copied && (
                <p className={cn("text-xs font-medium", styles.copiedText)}>
                  Copied spruced activity to clipboard.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
