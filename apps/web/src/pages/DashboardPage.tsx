import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Activity,
  AlertCircle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  ExternalLink,
  Eye,
  Gauge,
  LayoutGrid,
  Link2,
  Lock,
  LogOut,
  RefreshCw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
} from "lucide-react";
import {
  DEFAULT_FREE_PROFILE,
  DEFAULT_GOALS,
  DEFAULT_PRO_PROFILE,
  FREE_WATERMARK_TEXT,
  MANAGED_DIVIDER,
  SAMPLE_ACTIVITIES,
  SPRUCE_CATALOG,
  TONE_PRESETS,
  isDefaultStravaTitle,
  spruceActivity,
  type ActivityInput,
  type DescriptionMode,
  type PlanTier,
  type SpruceGoals,
  type SpruceModuleId,
  type SpruceProfile,
  type SpruceTone,
  type TitleMode,
  type UnitSystem,
} from "@wittymiles/shared";
import { AccessibleSwitch, AccessibleTabs } from "@/components/ui";
import { StravaActivityCard } from "@/components/playground/StravaActivityCard";
import {
  createBillingPortalSession,
  createCheckoutSession,
  fetchActivities,
  fetchBillingStatus,
  fetchProfile,
  fetchStravaStatus,
  getStravaLoginUrl,
  logoutSession,
  rerunActivitySpruce,
  saveProfile,
  syncRecentActivities,
  type AuthUser,
  type BillingStatusResponse,
  type RerunActivityResponse,
  type StravaStatusResponse,
} from "@/lib/api";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "wittymiles.pipeline.profile.v1";
const WATERMARK_SEPARATOR = "\n\n\u2014\n";
const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const M_PER_MILE = 1609.344;
const M_PER_KM = 1000;
const M_PER_FT = 0.3048;

const SPORT_FILTER_OPTIONS: Array<{ id: string; label: string }> = [
  { id: "Run", label: "Run" },
  { id: "TrailRun", label: "Trail Run" },
  { id: "Ride", label: "Ride" },
  { id: "GravelRide", label: "Gravel Ride" },
  { id: "MountainBikeRide", label: "Mountain Bike Ride" },
  { id: "VirtualRide", label: "Virtual Ride" },
  { id: "Walk", label: "Walk" },
  { id: "Hike", label: "Hike" },
  { id: "Swim", label: "Swim" },
  { id: "Workout", label: "Workout" },
];

const SHORT_SAMPLE_LABELS: Record<string, string> = {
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

const CATALOG_BY_ID = new Map(SPRUCE_CATALOG.map((def) => [def.id, def]));

function normalizeSportKey(sport: string): string {
  return sport.replace(/\s+/g, "").toLowerCase();
}

function normalizeOrderedModules(
  saved: SpruceProfile["modules"],
): SpruceProfile["modules"] {
  const seen = new Set<SpruceModuleId>();
  const ordered: SpruceProfile["modules"] = [];

  for (const mod of saved) {
    if (!CATALOG_BY_ID.has(mod.id) || seen.has(mod.id)) continue;
    seen.add(mod.id);
    ordered.push({
      id: mod.id,
      enabled: Boolean(mod.enabled),
      ...(mod.options ? { options: { ...mod.options } } : {}),
    });
  }

  for (const def of SPRUCE_CATALOG) {
    if (seen.has(def.id)) continue;
    ordered.push({
      id: def.id,
      enabled: false,
    });
  }

  return ordered;
}

function hydrateProfileState(raw: SpruceProfile): SpruceProfile {
  return {
    ...raw,
    descriptionMode: raw.descriptionMode === "replace" ? "replace" : "append",
    showWatermark: raw.showWatermark ?? true,
    protectCustomTitles: raw.protectCustomTitles ?? true,
    modules: normalizeOrderedModules(raw.modules),
    sportFilters: Array.isArray(raw.sportFilters) ? [...raw.sportFilters] : [],
    goals: raw.goals ? { ...DEFAULT_GOALS, ...raw.goals } : { ...DEFAULT_GOALS },
  };
}

function sanitizeGoalsForSave(goals: SpruceGoals | undefined): SpruceGoals {
  const merged = { ...DEFAULT_GOALS, ...(goals ?? {}) };
  const cleaned: SpruceGoals = {
    dailyActiveMode: merged.dailyActiveMode,
    dailyDistanceTargetMeters:
      Number.isFinite(merged.dailyDistanceTargetMeters) &&
      merged.dailyDistanceTargetMeters > 0
        ? merged.dailyDistanceTargetMeters
        : DEFAULT_GOALS.dailyDistanceTargetMeters,
    dailyMinutesTarget:
      Number.isFinite(merged.dailyMinutesTarget) && merged.dailyMinutesTarget > 0
        ? merged.dailyMinutesTarget
        : DEFAULT_GOALS.dailyMinutesTarget,
    yearlyDistanceTargetMeters:
      Number.isFinite(merged.yearlyDistanceTargetMeters) &&
      merged.yearlyDistanceTargetMeters > 0
        ? merged.yearlyDistanceTargetMeters
        : DEFAULT_GOALS.yearlyDistanceTargetMeters,
    streakRestDaysPerWeek:
      typeof merged.streakRestDaysPerWeek === "number" &&
      Number.isFinite(merged.streakRestDaysPerWeek)
        ? Math.min(6, Math.max(0, Math.round(merged.streakRestDaysPerWeek)))
        : 0,
    beatLastYearEnabled: merged.beatLastYearEnabled ?? true,
  };

  if (
    typeof merged.monthlyDistanceTargetMeters === "number" &&
    Number.isFinite(merged.monthlyDistanceTargetMeters) &&
    merged.monthlyDistanceTargetMeters > 0
  ) {
    cleaned.monthlyDistanceTargetMeters = Math.round(
      merged.monthlyDistanceTargetMeters,
    );
  }
  if (
    typeof merged.monthlyMinutesTarget === "number" &&
    Number.isFinite(merged.monthlyMinutesTarget) &&
    merged.monthlyMinutesTarget > 0
  ) {
    cleaned.monthlyMinutesTarget = Math.round(merged.monthlyMinutesTarget);
  }
  if (
    typeof merged.monthlyElevationTargetMeters === "number" &&
    Number.isFinite(merged.monthlyElevationTargetMeters) &&
    merged.monthlyElevationTargetMeters > 0
  ) {
    cleaned.monthlyElevationTargetMeters = Math.round(
      merged.monthlyElevationTargetMeters,
    );
  }
  if (
    typeof merged.yearlyMinutesTarget === "number" &&
    Number.isFinite(merged.yearlyMinutesTarget) &&
    merged.yearlyMinutesTarget > 0
  ) {
    cleaned.yearlyMinutesTarget = Math.round(merged.yearlyMinutesTarget);
  }
  if (
    typeof merged.yearlyElevationTargetMeters === "number" &&
    Number.isFinite(merged.yearlyElevationTargetMeters) &&
    merged.yearlyElevationTargetMeters > 0
  ) {
    cleaned.yearlyElevationTargetMeters = Math.round(
      merged.yearlyElevationTargetMeters,
    );
  }
  if (merged.raceName?.trim()) {
    cleaned.raceName = merged.raceName.trim().slice(0, 120);
  }
  if (merged.raceDateIso?.trim()) {
    cleaned.raceDateIso = merged.raceDateIso.trim().slice(0, 64);
  }
  if (
    typeof merged.raceTargetDistanceMeters === "number" &&
    Number.isFinite(merged.raceTargetDistanceMeters) &&
    merged.raceTargetDistanceMeters > 0
  ) {
    cleaned.raceTargetDistanceMeters = Math.round(
      merged.raceTargetDistanceMeters,
    );
  }

  return cleaned;
}

function parseOptionalPositive(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed <= 0) return undefined;
  return parsed;
}

interface GoalDrafts {
  dailyDistance: string;
  dailyMinutes: string;
  yearlyDistance: string;
  monthlyDistance: string;
  monthlyMinutes: string;
  monthlyElevation: string;
  yearlyTime: string;
  yearlyElevation: string;
  raceTargetDistance: string;
}

function formatDistanceDraft(
  meters: number | undefined,
  unitSystem: UnitSystem,
): string {
  if (meters === undefined || !Number.isFinite(meters) || meters <= 0) return "";
  const factor = unitSystem === "imperial" ? M_PER_MILE : M_PER_KM;
  return String(Number((meters / factor).toFixed(1)));
}

function formatElevationDraft(
  meters: number | undefined,
  unitSystem: UnitSystem,
): string {
  if (meters === undefined || !Number.isFinite(meters) || meters <= 0) return "";
  return String(
    unitSystem === "imperial" ? Math.round(meters / M_PER_FT) : Math.round(meters),
  );
}

function formatGoalDrafts(
  goals: SpruceGoals | undefined,
  unitSystem: UnitSystem,
): GoalDrafts {
  const merged = { ...DEFAULT_GOALS, ...(goals ?? {}) };
  const distanceFactor = unitSystem === "imperial" ? M_PER_MILE : M_PER_KM;
  return {
    dailyDistance: String(
      Number((merged.dailyDistanceTargetMeters / distanceFactor).toFixed(1)),
    ),
    dailyMinutes: String(merged.dailyMinutesTarget),
    yearlyDistance: String(
      Math.round(merged.yearlyDistanceTargetMeters / distanceFactor),
    ),
    monthlyDistance: formatDistanceDraft(
      merged.monthlyDistanceTargetMeters,
      unitSystem,
    ),
    monthlyMinutes:
      merged.monthlyMinutesTarget !== undefined
        ? String(merged.monthlyMinutesTarget)
        : "",
    monthlyElevation: formatElevationDraft(
      merged.monthlyElevationTargetMeters,
      unitSystem,
    ),
    yearlyTime:
      merged.yearlyMinutesTarget !== undefined
        ? String(Number((merged.yearlyMinutesTarget / 60).toFixed(1)))
        : "",
    yearlyElevation: formatElevationDraft(
      merged.yearlyElevationTargetMeters,
      unitSystem,
    ),
    raceTargetDistance: formatDistanceDraft(
      merged.raceTargetDistanceMeters,
      unitSystem,
    ),
  };
}

function serializeProfileSnapshot(profile: SpruceProfile): string {
  const normalized: SpruceProfile = {
    ...profile,
    descriptionMode: profile.descriptionMode === "replace" ? "replace" : "append",
    protectCustomTitles: profile.protectCustomTitles ?? true,
    showWatermark: profile.showWatermark ?? true,
    modules: normalizeOrderedModules(profile.modules),
    sportFilters: [...profile.sportFilters],
    goals: sanitizeGoalsForSave(profile.goals),
  };
  return JSON.stringify(normalized);
}

function toDateInputValue(iso: string | undefined): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

function parseWorkspaceTab(value: string | null): WorkspaceTabId | null {
  if (
    value === "overview" ||
    value === "pipeline" ||
    value === "activity" ||
    value === "connections"
  ) {
    return value;
  }
  return null;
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

type WorkspaceTabId = "overview" | "pipeline" | "activity" | "connections";

const WORKSPACE_TABS: Array<{
  id: WorkspaceTabId;
  label: string;
  icon: typeof LayoutGrid;
}> = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "pipeline", label: "Spruce Pipeline", icon: SlidersHorizontal },
  { id: "activity", label: "Activity Log", icon: Activity },
  { id: "connections", label: "Connections", icon: Link2 },
];

interface FeedItem {
  id: string;
  stravaActivityId?: number;
  originalTitle: string;
  sprucedTitle: string;
  sprucedDescription: string;
  sportType: string;
  distanceMeters: number;
  maxSpeedMps?: number;
  watermarkApplied: boolean;
  status: string;
  latencyMs?: number;
  activityStartedAt?: string | null;
  createdAt: string;
}

export interface DashboardPageProps {
  user: AuthUser;
  onUserChange: (user: AuthUser) => void;
  onSignedOut: () => void;
  onNavigateHome?: () => void;
}

function formatDistance(meters: number, unitSystem: UnitSystem): string {
  if (unitSystem === "imperial") {
    return `${(meters / 1609.344).toFixed(1)} mi`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}

function formatSpeed(mps: number, unitSystem: UnitSystem): string {
  if (unitSystem === "imperial") {
    return `${(mps * 2.23694).toFixed(1)} mph`;
  }
  return `${(mps * 3.6).toFixed(1)} km/h`;
}

function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Just now";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function stripWatermark(description: string): string {
  let cleaned = description;
  for (const sep of [MANAGED_DIVIDER, WATERMARK_SEPARATOR]) {
    const withSeparator = `${sep}${FREE_WATERMARK_TEXT}`;
    if (cleaned.includes(withSeparator)) {
      cleaned = cleaned.replace(withSeparator, "");
    }
  }
  if (cleaned.endsWith(FREE_WATERMARK_TEXT)) {
    cleaned = cleaned.slice(0, -FREE_WATERMARK_TEXT.length);
  }
  return cleaned.trim();
}

function parseMaxSpeed(value: string | number | undefined): number | undefined {
  if (value === undefined) return undefined;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

function getModuleDisplayLabel(id: SpruceModuleId, fallback: string): string {
  return MODULE_DISPLAY_LABELS[id] ?? fallback;
}

function useScrollEdges<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [edges, setEdges] = useState({ start: false, end: false });

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const { scrollWidth, clientWidth } = el;
    const scrolled = Math.abs(el.scrollLeft);
    setEdges({
      start: scrolled > 1,
      end: Math.ceil(scrolled + clientWidth) < scrollWidth - 1,
    });
  }, []);

  useEffect(() => {
    update();
    const el = ref.current;
    const view = el?.ownerDocument.defaultView;
    if (!el || !view?.ResizeObserver) return;
    const observer = new view.ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [update]);

  return { ref, edges, onScroll: update };
}

function WittyLogoMark() {
  return (
    <img
      src="/logo.svg"
      alt=""
      aria-hidden="true"
      className="h-9 w-9 shrink-0 object-contain"
    />
  );
}

interface TonePillBarProps {
  activeTone: SpruceTone;
  onChange: (tone: SpruceTone) => void;
  layoutGroup: string;
}

function TonePillBar({ activeTone, onChange, layoutGroup }: TonePillBarProps) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const reduce = useReducedMotion();

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const count = TONE_PRESETS.length;
    if (count === 0) return;

    let targetIndex: number | null = null;
    if (event.key === "ArrowRight") targetIndex = (index + 1) % count;
    else if (event.key === "ArrowLeft") targetIndex = (index - 1 + count) % count;
    else if (event.key === "Home") targetIndex = 0;
    else if (event.key === "End") targetIndex = count - 1;

    if (targetIndex === null) return;
    event.preventDefault();
    const target = TONE_PRESETS[targetIndex];
    if (!target) return;
    onChange(target.id);
    buttonRefs.current[targetIndex]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label="Default pipeline tone"
      className="flex w-full flex-nowrap items-center gap-0.5 overflow-x-auto rounded-full border border-slate-200/80 bg-slate-100/90 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {TONE_PRESETS.map((tone, index) => {
        const isSelected = tone.id === activeTone;
        return (
          <button
            key={tone.id}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isSelected}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onChange(tone.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              "relative flex-1 shrink-0 cursor-pointer whitespace-nowrap rounded-full px-2.5 py-1.5 text-center text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]",
              isSelected
                ? "text-[#1D4ED8]"
                : "text-slate-600 hover:text-slate-900",
            )}
          >
            {isSelected && (
              <motion.span
                layoutId={layoutGroup}
                transition={{
                  type: "spring",
                  stiffness: 420,
                  damping: 34,
                  duration: reduce ? 0 : undefined,
                }}
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-white shadow-xs ring-1 ring-[#BFDBFE]"
              />
            )}
            <span className="relative z-10">{tone.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function DashboardPage({
  user,
  onUserChange,
  onSignedOut,
  onNavigateHome,
}: DashboardPageProps) {
  const reduce = useReducedMotion();
  const plan: PlanTier = user.effectivePlan;
  const userRef = useRef(user);
  userRef.current = user;
  const onUserChangeRef = useRef(onUserChange);
  onUserChangeRef.current = onUserChange;
  const onSignedOutRef = useRef(onSignedOut);
  onSignedOutRef.current = onSignedOut;

  const [activeTab, setActiveTab] = useState<WorkspaceTabId>(() => {
    if (typeof window === "undefined") return "overview";
    const params = new URLSearchParams(window.location.search);
    return parseWorkspaceTab(params.get("tab")) ?? "overview";
  });
  const [profile, setProfile] = useState<SpruceProfile>(() =>
    hydrateProfileState(
      plan === "pro" ? DEFAULT_PRO_PROFILE : DEFAULT_FREE_PROFILE,
    ),
  );
  const profileVersionRef = useRef(0);
  const [savedProfileSnapshot, setSavedProfileSnapshot] = useState<string>(() =>
    serializeProfileSnapshot(
      hydrateProfileState(
        plan === "pro" ? DEFAULT_PRO_PROFILE : DEFAULT_FREE_PROFILE,
      ),
    ),
  );
  const [goalDrafts, setGoalDrafts] = useState<GoalDrafts>(() =>
    formatGoalDrafts(
      (plan === "pro" ? DEFAULT_PRO_PROFILE : DEFAULT_FREE_PROFILE).goals,
      (plan === "pro" ? DEFAULT_PRO_PROFILE : DEFAULT_FREE_PROFILE).unitSystem,
    ),
  );
  const prevUnitSystemRef = useRef<UnitSystem>(profile.unitSystem);

  const updateProfile = useCallback(
    (updater: SpruceProfile | ((current: SpruceProfile) => SpruceProfile)) => {
      profileVersionRef.current += 1;
      setProfile(updater);
    },
    [],
  );

  useEffect(() => {
    if (prevUnitSystemRef.current === profile.unitSystem) return;
    prevUnitSystemRef.current = profile.unitSystem;
    setGoalDrafts(formatGoalDrafts(profile.goals, profile.unitSystem));
  }, [profile.unitSystem, profile.goals]);

  const [showMoreGoals, setShowMoreGoals] = useState(false);
  const [previewPresetId, setPreviewPresetId] = useState<string>(
    SAMPLE_ACTIVITIES[0]?.id ?? "slow-coffee-spin",
  );
  const [useCustomPreviewTitle, setUseCustomPreviewTitle] = useState(false);
  const [customPreviewTitle, setCustomPreviewTitle] = useState(
    "Coffee loop with Maya",
  );
  const [activities, setActivities] = useState<FeedItem[]>([]);
  const [isLoadingFeed, setIsLoadingFeed] = useState(true);
  const [isRefreshingFeed, setIsRefreshingFeed] = useState(false);
  const [isSyncingRecent, setIsSyncingRecent] = useState(false);
  const [rerunningActivityIds, setRerunningActivityIds] = useState<Record<number, boolean>>({});
  const [previewingActivityIds, setPreviewingActivityIds] = useState<Record<number, boolean>>({});
  const [confirmRerunId, setConfirmRerunId] = useState<number | null>(null);
  const [rerunPreviews, setRerunPreviews] = useState<Record<number, RerunActivityResponse>>({});
  const [feedNotice, setFeedNotice] = useState<{
    tone: "success" | "info" | "error";
    message: string;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const [stravaInfo, setStravaInfo] = useState<StravaStatusResponse | null>(null);
  const [billingInfo, setBillingInfo] = useState<BillingStatusResponse | null>(null);
  const [stripeStatus, setStripeStatus] = useState<string | null>(null);
  const [isStartingCheckout, setIsStartingCheckout] = useState(false);
  const [isOpeningPortal, setIsOpeningPortal] = useState(false);
  const [callbackBanner, setCallbackBanner] = useState<{
    tone: "success" | "info" | "error";
    message: string;
  } | null>(null);

  const customFooterId = useId();
  const dailyGoalTargetId = useId();
  const yearlyGoalTargetId = useId();
  const monthlyDistanceId = useId();
  const monthlyMinutesId = useId();
  const monthlyElevationId = useId();
  const yearlyMinutesId = useId();
  const yearlyElevationId = useId();
  const raceNameId = useId();
  const raceDateId = useId();
  const raceDistanceId = useId();
  const restDaysId = useId();
  const customPreviewTitleId = useId();
  const {
    ref: navTabsRef,
    edges: navTabEdges,
    onScroll: onNavTabsScroll,
  } = useScrollEdges<HTMLDivElement>();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = parseWorkspaceTab(params.get("tab"));
    const authParam = params.get("auth");
    const billingParam = params.get("billing");

    if (tabParam) {
      setActiveTab(tabParam);
    }

    let handledCallback = false;
    if (authParam === "connected") {
      handledCallback = true;
      setActiveTab("connections");
      setCallbackBanner({
        tone: "success",
        message: "Strava connected. Auto-spruce is ready for new uploads.",
      });
    }

    if (billingParam === "success") {
      handledCallback = true;
      setActiveTab("connections");
      setCallbackBanner({
        tone: "success",
        message:
          "Thanks for subscribing to WittyMiles Pro. Your billing status will sync shortly.",
      });
    } else if (billingParam === "canceled") {
      handledCallback = true;
      setActiveTab("connections");
      setCallbackBanner({
        tone: "info",
        message: "Checkout was canceled. No charges were made.",
      });
    }

    if (
      handledCallback ||
      params.has("auth") ||
      params.has("strava") ||
      params.has("billing") ||
      params.has("userId") ||
      params.has("athlete") ||
      params.has("reason") ||
      params.has("session_id")
    ) {
      const nextParams = new URLSearchParams();
      if (tabParam || handledCallback) {
        nextParams.set("tab", tabParam ?? "connections");
      }
      const nextQuery = nextParams.toString();
      window.history.replaceState(
        {},
        "",
        `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}`,
      );
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      try {
        const profileRes = await fetchProfile("me");
        if (!cancelled && profileRes?.profile) {
          const hydrated = hydrateProfileState(profileRes.profile);
          setSavedProfileSnapshot(serializeProfileSnapshot(hydrated));
          if (profileVersionRef.current === 0) {
            prevUnitSystemRef.current = hydrated.unitSystem;
            setProfile(hydrated);
            setGoalDrafts(formatGoalDrafts(hydrated.goals, hydrated.unitSystem));
          }
        }
      } catch (err) {
        if (!cancelled && err instanceof Error && err.message === "UNAUTHORIZED") {
          onSignedOutRef.current();
          return;
        }
      }

      try {
        const stravaRes = await fetchStravaStatus("me");
        if (!cancelled) {
          setStravaInfo(stravaRes);
        }
      } catch (err) {
        if (!cancelled && err instanceof Error && err.message === "UNAUTHORIZED") {
          onSignedOutRef.current();
          return;
        }
      }

      try {
        const billingRes = await fetchBillingStatus("me");
        if (!cancelled) {
          setBillingInfo(billingRes);
          const current = userRef.current;
          if (
            billingRes.effectivePlan !== current.effectivePlan ||
            billingRes.subscriptionStatus !== current.subscriptionStatus ||
            billingRes.isTrialing !== current.isTrialing ||
            billingRes.trialDaysRemaining !== current.trialDaysRemaining ||
            Boolean(billingRes.hasStripeCustomer) !== current.hasStripeCustomer
          ) {
            onUserChangeRef.current({
              ...current,
              plan: billingRes.plan,
              effectivePlan: billingRes.effectivePlan,
              subscriptionStatus: billingRes.subscriptionStatus,
              isTrialing: billingRes.isTrialing,
              trialDaysRemaining: billingRes.trialDaysRemaining,
              hasStripeCustomer: Boolean(billingRes.hasStripeCustomer),
              currentPeriodEnd: billingRes.currentPeriodEnd ?? null,
              trialEndsAt: billingRes.trialEndsAt ?? null,
            });
          }
        }
      } catch (err) {
        if (!cancelled && err instanceof Error && err.message === "UNAUTHORIZED") {
          onSignedOutRef.current();
          return;
        }
      }

      try {
        const activityRes = await fetchActivities("me");
        if (!cancelled && Array.isArray(activityRes?.activities)) {
          setActivities(
            activityRes.activities.map((item) => ({
              id: String(item.id),
              stravaActivityId: item.stravaActivityId,
              originalTitle: item.originalTitle,
              sprucedTitle: item.sprucedTitle,
              sprucedDescription: item.sprucedDescription,
              sportType: item.sportType,
              distanceMeters: item.distanceMeters,
              maxSpeedMps: parseMaxSpeed(item.maxSpeedMps),
              watermarkApplied: item.watermarkApplied,
              status: item.status,
              activityStartedAt: item.activityStartedAt ?? null,
              createdAt: item.createdAt,
            })),
          );
        }
      } catch (err) {
        if (!cancelled && err instanceof Error && err.message === "UNAUTHORIZED") {
          onSignedOutRef.current();
          return;
        }
      } finally {
        if (!cancelled) {
          setIsLoadingFeed(false);
        }
      }
    }

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [user.id]);

  const handleSavePipeline = async () => {
    setIsSaving(true);
    setSaveMessage(null);
    const versionAtSaveStart = profileVersionRef.current;
    const payload: SpruceProfile = {
      ...profile,
      protectCustomTitles: profile.protectCustomTitles ?? true,
      showWatermark: profile.showWatermark ?? true,
      modules: normalizeOrderedModules(profile.modules),
      sportFilters: [...profile.sportFilters],
      goals: sanitizeGoalsForSave(profile.goals),
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }

    try {
      const response = await saveProfile("me", payload);
      const savedProfile = response?.profile
        ? hydrateProfileState(response.profile)
        : hydrateProfileState(payload);
      setSavedProfileSnapshot(serializeProfileSnapshot(savedProfile));
      if (profileVersionRef.current === versionAtSaveStart) {
        prevUnitSystemRef.current = savedProfile.unitSystem;
        setProfile(savedProfile);
        setGoalDrafts(
          formatGoalDrafts(savedProfile.goals, savedProfile.unitSystem),
        );
        setSaveMessage(
          response?.persisted ? "Saved to your account." : "Saved locally.",
        );
      } else {
        setSaveMessage(
          response?.persisted
            ? "Saved previous changes. Newer edits are still unsaved."
            : "Saved locally. Newer edits are still unsaved.",
        );
      }
    } catch (err) {
      if (err instanceof Error && err.message === "UNAUTHORIZED") {
        onSignedOutRef.current();
        return;
      }
      setSaveMessage("Could not save to server right now. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await logoutSession();
    } finally {
      setIsSigningOut(false);
      onSignedOut();
    }
  };

  const handleReconnectStrava = () => {
    window.location.assign(getStravaLoginUrl());
  };

  const handleStartStripeCheckout = async () => {
    setIsStartingCheckout(true);
    setStripeStatus(null);
    try {
      const result = await createCheckoutSession();
      if (result.ok && result.url) {
        window.location.assign(result.url);
        return;
      }
      setStripeStatus(
        result.error ?? "Unable to start Stripe Checkout right now.",
      );
    } catch (error) {
      setStripeStatus(
        error instanceof Error
          ? error.message
          : "Could not reach Stripe checkout endpoint.",
      );
    } finally {
      setIsStartingCheckout(false);
    }
  };

  const handleOpenBillingPortal = async () => {
    setIsOpeningPortal(true);
    setStripeStatus(null);
    try {
      const result = await createBillingPortalSession({
        returnUrl: `${window.location.origin}/dashboard?tab=connections`,
      });
      if (result.ok && result.url) {
        window.location.assign(result.url);
        return;
      }
      setStripeStatus(
        result.error ?? "Could not open the Stripe billing portal right now.",
      );
    } catch (error) {
      setStripeStatus(
        error instanceof Error
          ? error.message
          : "Could not reach the Stripe billing portal endpoint.",
      );
    } finally {
      setIsOpeningPortal(false);
    }
  };

  const hasUnsavedChanges = useMemo(
    () => serializeProfileSnapshot(profile) !== savedProfileSnapshot,
    [profile, savedProfileSnapshot],
  );

  const activeGoals: SpruceGoals = profile.goals ?? DEFAULT_GOALS;

  const updateGoals = (patch: Partial<SpruceGoals>) => {
    updateProfile((current) => ({
      ...current,
      goals: {
        ...(current.goals ?? DEFAULT_GOALS),
        ...patch,
      },
    }));
  };

  const normalizeGoalDraft = (field: keyof GoalDrafts) => {
    const formatted = formatGoalDrafts(profile.goals, profile.unitSystem);
    setGoalDrafts((prev) => ({ ...prev, [field]: formatted[field] }));
  };

  const handleRefreshActivities = async (): Promise<"ok" | "unauthorized" | "error"> => {
    setIsRefreshingFeed(true);
    try {
      const activityRes = await fetchActivities("me");
      if (Array.isArray(activityRes?.activities)) {
        setActivities(
          activityRes.activities.map((item) => ({
            id: String(item.id),
            stravaActivityId: item.stravaActivityId,
            originalTitle: item.originalTitle,
            sprucedTitle: item.sprucedTitle,
            sprucedDescription: item.sprucedDescription,
            sportType: item.sportType,
            distanceMeters: item.distanceMeters,
            maxSpeedMps: parseMaxSpeed(item.maxSpeedMps),
            watermarkApplied: item.watermarkApplied,
            status: item.status,
            activityStartedAt: item.activityStartedAt ?? null,
            createdAt: item.createdAt,
          })),
        );
      }
      return "ok";
    } catch (err) {
      if (err instanceof Error && err.message === "UNAUTHORIZED") {
        onSignedOutRef.current();
        return "unauthorized";
      }
      return "error";
    } finally {
      setIsRefreshingFeed(false);
    }
  };

  const handleSyncRecentActivities = async () => {
    setIsSyncingRecent(true);
    setFeedNotice(null);
    try {
      const res = await syncRecentActivities(10);
      if (!res.ok) {
        setFeedNotice({
          tone: "error",
          message: res.error ?? "Could not pull recent activities from Strava.",
        });
        return;
      }
      const refreshStatus = await handleRefreshActivities();
      if (refreshStatus === "unauthorized") {
        return;
      }
      if (refreshStatus === "error") {
        setFeedNotice({
          tone: "error",
          message:
            "Sync completed, but refreshing the activity feed failed. Click Refresh to try again.",
        });
        return;
      }
      if (
        res.ingestedCount === 0 &&
        res.failedCount === 0 &&
        res.skippedCount === 0
      ) {
        setFeedNotice({
          tone: "info",
          message:
            res.alreadyIngestedCount > 0
              ? `All ${res.alreadyIngestedCount} recent Strava ${res.alreadyIngestedCount === 1 ? "activity is" : "activities are"} already in your log.`
              : "No new recent Strava activities found.",
        });
        return;
      }
      const parts: string[] = [];
      if (res.ingestedCount > 0) {
        parts.push(
          `Pulled in ${res.ingestedCount} recent ${res.ingestedCount === 1 ? "activity" : "activities"} (not spruced yet)`,
        );
      } else {
        parts.push("No new activities pulled in");
      }
      if (res.alreadyIngestedCount > 0) {
        parts.push(`${res.alreadyIngestedCount} already in log`);
      }
      if (res.skippedCount > 0) {
        parts.push(`${res.skippedCount} skipped`);
      }
      if (res.failedCount > 0) {
        parts.push(`${res.failedCount} failed`);
      }
      const hint =
        res.ingestedCount > 0
          ? " Use Preview spruce or Spruce now on any activity when you want to spruce it."
          : "";
      setFeedNotice({
        tone:
          res.failedCount > 0 && res.ingestedCount === 0
            ? "error"
            : res.ingestedCount === 0
              ? "info"
              : "success",
        message: `${parts.join(", ")}.${hint}`,
      });
    } catch (err) {
      if (err instanceof Error && err.message === "UNAUTHORIZED") {
        onSignedOutRef.current();
        return;
      }
      setFeedNotice({
        tone: "error",
        message: "Could not reach WittyMiles to pull recent activities.",
      });
    } finally {
      setIsSyncingRecent(false);
    }
  };

  const handlePreviewRerun = async (stravaActivityId: number) => {
    setConfirmRerunId((prev) => (prev === stravaActivityId ? null : prev));
    setPreviewingActivityIds((prev) => ({ ...prev, [stravaActivityId]: true }));
    setFeedNotice(null);
    try {
      const res = await rerunActivitySpruce(stravaActivityId, {
        reroll: true,
        preview: true,
      });
      if (!res.ok || !res.result) {
        setFeedNotice({
          tone: "error",
          message: res.error ?? "Could not generate a rerun preview right now.",
        });
        return;
      }
      setRerunPreviews((prev) => ({ ...prev, [stravaActivityId]: res }));
    } catch (err) {
      if (err instanceof Error && err.message === "UNAUTHORIZED") {
        onSignedOutRef.current();
        return;
      }
      setFeedNotice({
        tone: "error",
        message: "Could not reach WittyMiles to preview rerun.",
      });
    } finally {
      setPreviewingActivityIds((prev) => {
        const next = { ...prev };
        delete next[stravaActivityId];
        return next;
      });
    }
  };

  const handleRerunWittyness = async (
    stravaActivityId: number,
    seed?: number,
  ) => {
    setConfirmRerunId((prev) => (prev === stravaActivityId ? null : prev));
    setRerunningActivityIds((prev) => ({ ...prev, [stravaActivityId]: true }));
    setFeedNotice(null);
    try {
      const res = await rerunActivitySpruce(stravaActivityId, {
        reroll: seed === undefined,
        seed,
        preview: false,
      });
      if (!res.ok || !res.activity) {
        setFeedNotice({
          tone: "error",
          message: res.error ?? "Could not rerun wittyness for that activity.",
        });
        return;
      }
      const updated = res.activity;
      setActivities((prev) =>
        prev.map((item) =>
          item.stravaActivityId === stravaActivityId
            ? {
                id: String(updated.id),
                stravaActivityId: updated.stravaActivityId,
                originalTitle: updated.originalTitle,
                sprucedTitle: updated.sprucedTitle,
                sprucedDescription: updated.sprucedDescription,
                sportType: updated.sportType,
                distanceMeters: updated.distanceMeters,
                maxSpeedMps: parseMaxSpeed(updated.maxSpeedMps),
                watermarkApplied: updated.watermarkApplied,
                status: updated.status,
                activityStartedAt: updated.activityStartedAt ?? null,
                createdAt: updated.createdAt,
              }
            : item,
        ),
      );
      setRerunPreviews((prev) => {
        const next = { ...prev };
        delete next[stravaActivityId];
        return next;
      });
      setFeedNotice({
        tone: "success",
        message: res.writeEnabled
          ? "Reran wittyness and updated the activity on Strava."
          : "Reran wittyness locally (dry-run mode — Strava wasn't modified).",
      });
    } catch (err) {
      if (err instanceof Error && err.message === "UNAUTHORIZED") {
        onSignedOutRef.current();
        return;
      }
      setFeedNotice({
        tone: "error",
        message: "Could not reach WittyMiles to rerun wittyness.",
      });
    } finally {
      setRerunningActivityIds((prev) => {
        const next = { ...prev };
        delete next[stravaActivityId];
        return next;
      });
    }
  };

  const speedMode = getSpeedRoastMode(profile.modules);

  const handleSpeedModeChange = (mode: SpeedRoastMode) => {
    updateProfile((current) => {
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

  const handleToggleModule = (moduleId: SpruceModuleId, enabled: boolean) => {
    updateProfile((current) => {
      const ordered = normalizeOrderedModules(current.modules);
      return {
        ...current,
        modules: ordered.map((mod) =>
          mod.id === moduleId ? { ...mod, enabled } : mod,
        ),
      };
    });
  };

  const handleMoveModule = (
    moduleId: SpruceModuleId,
    direction: "up" | "down",
  ) => {
    updateProfile((current) => {
      const ordered = normalizeOrderedModules(current.modules);
      const index = ordered.findIndex((mod) => mod.id === moduleId);
      if (index === -1) return current;
      const targetIndex = direction === "up" ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= ordered.length) return current;
      const nextModules = [...ordered];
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

  const handleToggleSportFilter = (sportId: string) => {
    updateProfile((current) => {
      const key = normalizeSportKey(sportId);
      const exists = current.sportFilters.some(
        (item) => normalizeSportKey(item) === key,
      );
      const nextFilters = exists
        ? current.sportFilters.filter(
            (item) => normalizeSportKey(item) !== key,
          )
        : [...current.sportFilters, sportId];
      return {
        ...current,
        sportFilters: nextFilters,
      };
    });
  };

  const orderedModules = useMemo(
    () => normalizeOrderedModules(profile.modules),
    [profile.modules],
  );

  const totalModules = SPRUCE_CATALOG.length;

  const activeModuleCount = useMemo(
    () =>
      orderedModules.reduce((count, config) => {
        const def = CATALOG_BY_ID.get(config.id);
        if (!def) return count;
        const isLocked = plan === "free" && def.tier === "pro";
        return config.enabled && !isLocked ? count + 1 : count;
      }, 0),
    [orderedModules, plan],
  );

  const previewPreset = useMemo(
    () =>
      SAMPLE_ACTIVITIES.find((item) => item.id === previewPresetId) ??
      SAMPLE_ACTIVITIES[0],
    [previewPresetId],
  );

  const previewActivity: ActivityInput | null = useMemo(() => {
    if (!previewPreset) return null;
    if (useCustomPreviewTitle && customPreviewTitle.trim()) {
      return {
        ...previewPreset.activity,
        name: customPreviewTitle.trim(),
      };
    }
    const defaultTitle =
      DEFAULT_SAMPLE_TITLES[previewPreset.id] ?? previewPreset.activity.name;
    return {
      ...previewPreset.activity,
      name: defaultTitle,
    };
  }, [previewPreset, useCustomPreviewTitle, customPreviewTitle]);

  const previewTitleIsDefault = useMemo(() => {
    if (!previewActivity) return true;
    return isDefaultStravaTitle(previewActivity.name, previewActivity.sportType);
  }, [previewActivity]);

  const previewResult = useMemo(() => {
    if (!previewActivity) return null;
    return spruceActivity({
      activity: previewActivity,
      profile,
      plan,
    });
  }, [previewActivity, profile, plan]);

  const previewMatchesSportFilter = useMemo(() => {
    if (!previewActivity || profile.sportFilters.length === 0) return true;
    const sportKey = normalizeSportKey(previewActivity.sportType);
    return profile.sportFilters.some(
      (item) => normalizeSportKey(item) === sportKey,
    );
  }, [previewActivity, profile.sportFilters]);

  const renderOverviewStatusBar = () => {
    const isTrialing = billingInfo?.isTrialing ?? user.isTrialing;
    const trialDays = billingInfo?.trialDaysRemaining ?? user.trialDaysRemaining;
    const subStatus = billingInfo?.subscriptionStatus ?? user.subscriptionStatus;
    const hasCustomer = billingInfo?.hasStripeCustomer ?? user.hasStripeCustomer;
    const stravaConnected = stravaInfo?.connected ?? user.stravaConnected;
    const athleteLabel = stravaInfo?.athlete?.name ?? user.displayName;

    const statusSummary =
      subStatus === "active"
        ? "WittyMiles Pro · Active subscription"
        : isTrialing
          ? `Pro Trial · ${trialDays} day${trialDays === 1 ? "" : "s"} remaining`
          : "Free plan · 7 core modules";

    return (
      <section
        aria-labelledby="overview-status-heading"
        className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-xs sm:px-6"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Left: Plan badge + real status summary */}
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 id="overview-status-heading" className="sr-only">
              Account overview status
            </h2>
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                plan === "pro"
                  ? "border border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]"
                  : "border border-slate-200 bg-slate-100 text-slate-700",
              )}
            >
              {plan === "pro" ? (isTrialing ? "Pro Trial" : "Pro") : "Free"}
            </span>
            <p className="text-sm font-semibold text-[#0F172A]">
              {statusSummary}
            </p>
          </div>

          {/* Right: Strava chip, real activity count & contextual action */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-[#475569]">
              <span className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-[#F8FAFC] px-3 py-1 text-[#0F172A]">
                <span
                  className={cn(
                    "h-2 w-2 shrink-0 rounded-full",
                    stravaConnected ? "bg-emerald-500" : "bg-amber-500",
                  )}
                  aria-hidden="true"
                />
                <span>
                  {stravaConnected
                    ? `Strava · ${athleteLabel}`
                    : "Strava disconnected"}
                </span>
              </span>
              <span className="tabular-nums">
                {activities.length}{" "}
                {activities.length === 1 ? "activity" : "activities"} spruced
              </span>
            </div>

            {plan === "free" || !hasCustomer ? (
              <button
                type="button"
                onClick={handleStartStripeCheckout}
                disabled={isStartingCheckout}
                className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#2563EB] px-4 text-xs font-semibold text-white shadow-xs transition-[background-color,transform] duration-150 hover:bg-[#1D4ED8] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isStartingCheckout ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {isStartingCheckout ? "Opening Stripe..." : "Upgrade ($8/yr)"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab("connections")}
                className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-[#0F172A] shadow-xs transition-[border-color,background-color,color] duration-150 hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
              >
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                Connections &amp; Billing
              </button>
            )}
          </div>
        </div>

        <AnimatePresence initial={false}>
          {stripeStatus && (
            <motion.div
              initial={reduce ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: reduce ? 0 : 0.18, ease: EASE }}
              aria-live="polite"
              className="mt-4 flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-[#0284C7]"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-[#0F172A]">{stripeStatus}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    );
  };

  const renderPipelineCard = (isFullWidth = false) => (
    <section
      aria-labelledby="pipeline-heading"
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2
            id="pipeline-heading"
            className="font-jakarta text-lg font-bold tracking-tight text-[#0F172A]"
          >
            Spruce Pipeline
          </h2>
          <p className="mt-0.5 text-xs font-medium text-[#475569] tabular-nums">
            {activeModuleCount} of {totalModules} modules active
          </p>
        </div>

        <div className="shrink-0">
          <AccessibleSwitch
            id={`pipeline-enabled-${isFullWidth ? "full" : "overview"}`}
            label={profile.enabled ? "Auto-spruce" : "Paused"}
            compact
            accent="cobalt"
            checked={profile.enabled}
            onChange={(checked) =>
              updateProfile((current) => ({ ...current, enabled: checked }))
            }
          />
        </div>
      </div>

      <div className="mt-5 space-y-5">
        {/* Default tone, Units & Speed mode */}
        <div className="space-y-5">
          <div>
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <p className="shrink-0 text-sm font-semibold text-[#0F172A]">
                Default tone
              </p>
              <span className="truncate text-right text-xs text-[#475569]">
                {TONE_PRESETS.find((t) => t.id === profile.tone)?.description}
              </span>
            </div>
            <TonePillBar
              activeTone={profile.tone}
              onChange={(tone) =>
                updateProfile((current) => ({ ...current, tone }))
              }
              layoutGroup={
                isFullWidth
                  ? "dashboard-tone-pill-full"
                  : "dashboard-tone-pill-overview"
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-sm font-semibold text-[#0F172A]">Units</p>
              <AccessibleTabs
                label="Default measurement units"
                variant="pills"
                accent="cobalt"
                activeId={profile.unitSystem}
                onChange={(value) =>
                  updateProfile((current) => ({
                    ...current,
                    unitSystem: value as UnitSystem,
                  }))
                }
                tabs={[
                  { id: "imperial", label: "Imperial" },
                  { id: "metric", label: "Metric" },
                ]}
              />
            </div>

            <div>
              <p className="mb-2 text-sm font-semibold text-[#0F172A]">
                Speed mode
              </p>
              <div
                role="group"
                aria-label="Speed style mode"
                className="inline-flex max-w-full items-center rounded-full border border-slate-200 bg-slate-100 p-1 text-xs font-semibold"
              >
                <button
                  type="button"
                  aria-pressed={speedMode === "roast"}
                  onClick={() => handleSpeedModeChange("roast")}
                  className={cn(
                    "cursor-pointer whitespace-nowrap rounded-full px-3.5 py-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]",
                    speedMode === "roast"
                      ? "bg-[#2563EB] text-white shadow-xs"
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
                    "cursor-pointer whitespace-nowrap rounded-full px-3.5 py-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]",
                    speedMode === "animal"
                      ? "bg-[#2563EB] text-white shadow-xs"
                      : "text-slate-600 hover:text-[#0F172A]",
                  )}
                >
                  Animal comparison
                </button>
              </div>
            </div>

            <div>
              <p className="mb-2 inline-flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                <span>Title mode</span>
                {plan === "free" && (
                  <span className="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700 ring-1 ring-blue-200/80">
                    Pro
                  </span>
                )}
              </p>
              <div
                role="group"
                aria-label="Title update mode"
                className={cn(
                  "inline-flex max-w-full flex-nowrap items-center gap-1 rounded-full bg-slate-100 p-1",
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
                        updateProfile((current) => ({
                          ...current,
                          titleMode: option.id,
                        }))
                      }
                      className={cn(
                        "cursor-pointer whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] focus-visible:ring-offset-1 focus-visible:ring-offset-slate-100 disabled:cursor-not-allowed",
                        isSelected
                          ? "bg-white text-[#0F172A] shadow-sm ring-1 ring-blue-600/20"
                          : "text-slate-600 hover:text-[#0F172A] disabled:hover:text-slate-600",
                      )}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-semibold text-[#0F172A]">
                Description
              </p>
              <div
                role="group"
                aria-label="Description update mode"
                className="inline-flex max-w-full flex-nowrap items-center gap-1 rounded-full bg-slate-100 p-1"
              >
                {(
                  [
                    { id: "append", label: "Append" },
                    { id: "replace", label: "Replace all" },
                  ] as const
                ).map((option) => {
                  const effectiveMode: DescriptionMode =
                    profile.descriptionMode === "replace" ? "replace" : "append";
                  const isSelected = effectiveMode === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() =>
                        updateProfile((current) => ({
                          ...current,
                          descriptionMode: option.id,
                        }))
                      }
                      className={cn(
                        "cursor-pointer whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F172A] focus-visible:ring-offset-1 focus-visible:ring-offset-slate-100",
                        isSelected
                          ? "bg-white text-[#0F172A] shadow-sm ring-1 ring-blue-600/20"
                          : "text-slate-600 hover:text-[#0F172A]",
                      )}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-xs text-[#475569]">
                {(profile.descriptionMode ?? "append") === "replace"
                  ? "Overwrites everything in your Strava description with your spruces."
                  : "Keeps your own notes above the divider and adds spruces below."}
              </p>
            </div>
          </div>

          {/* Protect custom titles */}
          <div
            className={cn(
              "rounded-xl border px-4 py-3 transition-[border-color,background-color] duration-150",
              plan === "free"
                ? "border-slate-200/70 bg-slate-50/70"
                : "border-slate-200/80 bg-[#F8FAFC]",
            )}
          >
            <AccessibleSwitch
              id={`dash-protect-titles-${isFullWidth ? "full" : "overview"}`}
              label="Protect custom titles"
              description={
                plan === "free"
                  ? 'Only changes default Strava titles (e.g. "Morning Run", "Afternoon Ride") and never overwrites titles you wrote yourself. Upgrade to Pro to unlock title updates.'
                  : 'Only changes default Strava titles (e.g. "Morning Run", "Afternoon Ride") and never overwrites titles you wrote yourself.'
              }
              compact
              accent="cobalt"
              checked={profile.protectCustomTitles ?? true}
              disabled={plan === "free"}
              lockedLabel={plan === "free" ? "Pro" : undefined}
              onChange={(checked) =>
                updateProfile((current) => ({
                  ...current,
                  protectCustomTitles: checked,
                }))
              }
            />
            {plan === "free" ? (
              <p className="mt-2 text-xs font-medium text-[#475569]">
                Title updates require Pro. Upgrade to unlock Prefix or Replace
                modes with custom title protection.
              </p>
            ) : (
              profile.titleMode === "keep" && (
                <p className="mt-2 text-xs font-medium text-[#475569]">
                  Title mode is set to Keep — pick Prefix or Replace to update
                  default Strava titles.
                </p>
              )
            )}
          </div>

          {/* Sport filters */}
          <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-4">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-[#0F172A]">
                Sports to spruce
              </p>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-[#475569] tabular-nums">
                  {profile.sportFilters.length === 0
                    ? "All sports"
                    : `${profile.sportFilters.length} selected`}
                </span>
                {profile.sportFilters.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      updateProfile((current) => ({
                        ...current,
                        sportFilters: [],
                      }))
                    }
                    className="cursor-pointer rounded-full px-2 py-0.5 text-xs font-semibold text-[#2563EB] hover:bg-[#EFF6FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
            <div
              role="group"
              aria-label="Filter sports to spruce"
              className="flex flex-wrap gap-2"
            >
              <button
                type="button"
                aria-pressed={profile.sportFilters.length === 0}
                onClick={() =>
                  updateProfile((current) => ({ ...current, sportFilters: [] }))
                }
                className={cn(
                  "cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]",
                  profile.sportFilters.length === 0
                    ? "border-[#2563EB] bg-[#2563EB] text-white shadow-xs"
                    : "border-slate-200 bg-white text-[#475569] hover:border-[#BFDBFE] hover:text-[#1D4ED8]",
                )}
              >
                All sports
              </button>
              {SPORT_FILTER_OPTIONS.map((sport) => {
                const key = normalizeSportKey(sport.id);
                const isSelected = profile.sportFilters.some(
                  (item) => normalizeSportKey(item) === key,
                );
                return (
                  <button
                    key={sport.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleToggleSportFilter(sport.id)}
                    className={cn(
                      "cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]",
                      isSelected
                        ? "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]"
                        : "border-slate-200 bg-white text-[#475569] hover:border-slate-300 hover:text-[#0F172A]",
                    )}
                  >
                    {sport.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Ordered spruce modules */}
        <div>
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-[#0F172A]">
                Spruce modules
              </p>
              <p className="mt-0.5 text-xs text-[#475569]">
                Use the arrows to reorder. Sections appear in this exact order on Strava.
              </p>
            </div>
            {plan === "free" ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-0.5 text-xs font-semibold text-[#1D4ED8]">
                <Lock className="h-3 w-3" aria-hidden="true" />
                7 free, 8 Pro
              </span>
            ) : (
              <span className="rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-0.5 text-xs font-semibold text-[#1D4ED8]">
                All 15 unlocked
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2">
            {orderedModules.map((config, index) => {
              const mod = CATALOG_BY_ID.get(config.id);
              if (!mod) return null;
              const isLocked = plan === "free" && mod.tier === "pro";
              const isEnabled = config.enabled && !isLocked;
              const displayLabel = getModuleDisplayLabel(mod.id, mod.name);
              const isFirst = index === 0;
              const isLast = index === orderedModules.length - 1;

              return (
                <div
                  key={mod.id}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl border px-3 py-2.5 transition-[border-color,background-color] duration-150",
                    isLocked
                      ? "border-slate-200/70 bg-slate-50/70"
                      : isEnabled
                        ? "border-[#BFDBFE] bg-[#EFF6FF]/45"
                        : "border-slate-200/80 bg-white hover:border-slate-300",
                  )}
                >
                  <div className="flex shrink-0 items-center gap-1">
                    <span
                      className="w-5 text-center text-xs font-semibold text-slate-400 tabular-nums"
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
                        className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded border border-slate-200/80 bg-white text-slate-500 transition-colors hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-slate-200/80 disabled:hover:bg-white disabled:hover:text-slate-500"
                      >
                        <ArrowUp className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveModule(mod.id, "down")}
                        disabled={isLast}
                        aria-label={`Move ${displayLabel} down`}
                        className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded border border-slate-200/80 bg-white text-slate-500 transition-colors hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-slate-200/80 disabled:hover:bg-white disabled:hover:text-slate-500"
                      >
                        <ArrowDown className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <AccessibleSwitch
                      id={`dash-mod-${isFullWidth ? "full" : "overview"}-${mod.id}`}
                      label={displayLabel}
                      description={isFullWidth ? mod.tagline : undefined}
                      compact
                      accent="cobalt"
                      checked={isEnabled}
                      disabled={isLocked}
                      lockedLabel={isLocked ? "Pro" : undefined}
                      onChange={(checked) => handleToggleModule(mod.id, checked)}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Goals & Targets */}
        <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
              <p className="text-sm font-semibold text-[#0F172A]">
                Goals &amp; Targets
              </p>
            </div>
            <span className="text-xs font-medium text-[#475569]">
              Powers Daily Active Goal &amp; Yearly Goal
            </span>
          </div>

          <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-2 flex h-6 items-center justify-between gap-2">
                <label
                  htmlFor={`${dailyGoalTargetId}-${isFullWidth ? "full" : "overview"}`}
                  className="text-xs font-semibold text-[#0F172A]"
                >
                  Daily active goal
                </label>
                <div className="inline-flex rounded-full border border-slate-200 bg-white p-0.5 text-[11px] font-semibold">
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
                    id={`${dailyGoalTargetId}-${isFullWidth ? "full" : "overview"}`}
                    type="number"
                    min={0.5}
                    max={200}
                    step={0.5}
                    value={goalDrafts.dailyDistance}
                    onChange={(event) => {
                      const raw = event.target.value;
                      setGoalDrafts((prev) => ({ ...prev, dailyDistance: raw }));
                      const parsed = parseOptionalPositive(raw);
                      if (parsed === undefined) return;
                      const factor = profile.unitSystem === "imperial" ? M_PER_MILE : M_PER_KM;
                      updateGoals({
                        dailyDistanceTargetMeters: Math.round(parsed * factor),
                      });
                    }}
                    onBlur={() => normalizeGoalDraft("dailyDistance")}
                    className="wm-no-spinner h-10 w-full rounded-xl border border-slate-200 bg-white px-3 pr-10 text-sm font-medium text-[#0F172A] tabular-nums transition-[border-color,box-shadow] duration-150 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#475569]">
                    {profile.unitSystem === "imperial" ? "mi" : "km"}
                  </span>
                </div>
              ) : (
                <div className="relative">
                  <input
                    id={`${dailyGoalTargetId}-${isFullWidth ? "full" : "overview"}`}
                    type="number"
                    min={5}
                    max={600}
                    step={5}
                    value={goalDrafts.dailyMinutes}
                    onChange={(event) => {
                      const raw = event.target.value;
                      setGoalDrafts((prev) => ({ ...prev, dailyMinutes: raw }));
                      const parsed = parseOptionalPositive(raw);
                      if (parsed === undefined) return;
                      updateGoals({
                        dailyMinutesTarget: Math.round(parsed),
                      });
                    }}
                    onBlur={() => normalizeGoalDraft("dailyMinutes")}
                    className="wm-no-spinner h-10 w-full rounded-xl border border-slate-200 bg-white px-3 pr-12 text-sm font-medium text-[#0F172A] tabular-nums transition-[border-color,box-shadow] duration-150 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#475569]">
                    min
                  </span>
                </div>
              )}
            </div>

            <div>
              <div className="mb-2 flex h-6 items-center">
                <label
                  htmlFor={`${yearlyGoalTargetId}-${isFullWidth ? "full" : "overview"}`}
                  className="text-xs font-semibold text-[#0F172A]"
                >
                  Yearly total goal
                </label>
              </div>
              <div className="relative">
                <input
                  id={`${yearlyGoalTargetId}-${isFullWidth ? "full" : "overview"}`}
                  type="number"
                  min={50}
                  max={25000}
                  step={50}
                  value={goalDrafts.yearlyDistance}
                  onChange={(event) => {
                    const raw = event.target.value;
                    setGoalDrafts((prev) => ({ ...prev, yearlyDistance: raw }));
                    const parsed = parseOptionalPositive(raw);
                    if (parsed === undefined) return;
                    const factor = profile.unitSystem === "imperial" ? M_PER_MILE : M_PER_KM;
                    updateGoals({
                      yearlyDistanceTargetMeters: Math.round(parsed * factor),
                    });
                  }}
                  onBlur={() => normalizeGoalDraft("yearlyDistance")}
                  className="wm-no-spinner h-10 w-full rounded-xl border border-slate-200 bg-white px-3 pr-10 text-sm font-medium text-[#0F172A] tabular-nums transition-[border-color,box-shadow] duration-150 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#475569]">
                  {profile.unitSystem === "imperial" ? "mi" : "km"}
                </span>
              </div>
            </div>
          </div>

          {/* Expanded Goal Tracking Depth ("More goals") */}
          <div className="mt-4 border-t border-slate-200/80 pt-3">
            <button
              type="button"
              aria-expanded={showMoreGoals}
              aria-controls="more-goals-panel"
              onClick={() => setShowMoreGoals((prev) => !prev)}
              className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg py-1 text-left text-xs font-semibold text-[#1D4ED8] transition-colors hover:text-[#1E40AF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
            >
              <span>
                {showMoreGoals
                  ? "Hide more goals"
                  : "More goals (monthly, time/elevation, race countdown, streak)"}
              </span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 transition-transform duration-150",
                  showMoreGoals && "rotate-180",
                )}
                aria-hidden="true"
              />
            </button>

            <AnimatePresence initial={false}>
              {showMoreGoals && (
                <motion.div
                  id="more-goals-panel"
                  initial={reduce ? false : { opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={reduce ? undefined : { opacity: 0, height: 0 }}
                  transition={{ duration: reduce ? 0 : 0.2, ease: EASE }}
                  className="overflow-hidden"
                >
                  <div className="mt-3 space-y-3">
                    {/* Monthly targets */}
                    <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                      <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#475569]">
                        Monthly targets (optional)
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div>
                          <label
                            htmlFor={`${monthlyDistanceId}-${isFullWidth ? "full" : "overview"}`}
                            className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                          >
                            Distance
                          </label>
                          <div className="relative">
                            <input
                              id={`${monthlyDistanceId}-${isFullWidth ? "full" : "overview"}`}
                              type="number"
                              min={1}
                              step={1}
                              placeholder="Optional"
                              value={goalDrafts.monthlyDistance}
                              onChange={(event) => {
                                const raw = event.target.value;
                                setGoalDrafts((prev) => ({ ...prev, monthlyDistance: raw }));
                                if (raw.trim() === "") {
                                  updateGoals({ monthlyDistanceTargetMeters: undefined });
                                  return;
                                }
                                const parsed = parseOptionalPositive(raw);
                                if (parsed === undefined) return;
                                const factor =
                                  profile.unitSystem === "imperial" ? M_PER_MILE : M_PER_KM;
                                updateGoals({
                                  monthlyDistanceTargetMeters: Math.round(parsed * factor),
                                });
                              }}
                              onBlur={() => normalizeGoalDraft("monthlyDistance")}
                              className="wm-no-spinner h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 pr-10 text-sm font-medium text-[#0F172A] placeholder:text-slate-400 tabular-nums transition-[border-color,box-shadow,background-color] duration-150 focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                            />
                            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#475569]">
                              {profile.unitSystem === "imperial" ? "mi" : "km"}
                            </span>
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor={`${monthlyMinutesId}-${isFullWidth ? "full" : "overview"}`}
                            className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                          >
                            Minutes
                          </label>
                          <div className="relative">
                            <input
                              id={`${monthlyMinutesId}-${isFullWidth ? "full" : "overview"}`}
                              type="number"
                              min={10}
                              step={10}
                              placeholder="Optional"
                              value={goalDrafts.monthlyMinutes}
                              onChange={(event) => {
                                const raw = event.target.value;
                                setGoalDrafts((prev) => ({ ...prev, monthlyMinutes: raw }));
                                if (raw.trim() === "") {
                                  updateGoals({ monthlyMinutesTarget: undefined });
                                  return;
                                }
                                const parsed = parseOptionalPositive(raw);
                                if (parsed === undefined) return;
                                updateGoals({
                                  monthlyMinutesTarget: Math.round(parsed),
                                });
                              }}
                              onBlur={() => normalizeGoalDraft("monthlyMinutes")}
                              className="wm-no-spinner h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 pr-12 text-sm font-medium text-[#0F172A] placeholder:text-slate-400 tabular-nums transition-[border-color,box-shadow,background-color] duration-150 focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                            />
                            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#475569]">
                              min
                            </span>
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor={`${monthlyElevationId}-${isFullWidth ? "full" : "overview"}`}
                            className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                          >
                            Elevation
                          </label>
                          <div className="relative">
                            <input
                              id={`${monthlyElevationId}-${isFullWidth ? "full" : "overview"}`}
                              type="number"
                              min={50}
                              step={50}
                              placeholder="Optional"
                              value={goalDrafts.monthlyElevation}
                              onChange={(event) => {
                                const raw = event.target.value;
                                setGoalDrafts((prev) => ({ ...prev, monthlyElevation: raw }));
                                if (raw.trim() === "") {
                                  updateGoals({ monthlyElevationTargetMeters: undefined });
                                  return;
                                }
                                const parsed = parseOptionalPositive(raw);
                                if (parsed === undefined) return;
                                const meters =
                                  profile.unitSystem === "imperial"
                                    ? Math.round(parsed * M_PER_FT)
                                    : Math.round(parsed);
                                updateGoals({ monthlyElevationTargetMeters: meters });
                              }}
                              onBlur={() => normalizeGoalDraft("monthlyElevation")}
                              className="wm-no-spinner h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 pr-9 text-sm font-medium text-[#0F172A] placeholder:text-slate-400 tabular-nums transition-[border-color,box-shadow,background-color] duration-150 focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                            />
                            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#475569]">
                              {profile.unitSystem === "imperial" ? "ft" : "m"}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Yearly time & elevation targets */}
                    <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                      <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#475569]">
                        Yearly time &amp; elevation (optional)
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor={`${yearlyMinutesId}-${isFullWidth ? "full" : "overview"}`}
                            className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                          >
                            Yearly time
                          </label>
                          <div className="relative">
                            <input
                              id={`${yearlyMinutesId}-${isFullWidth ? "full" : "overview"}`}
                              type="number"
                              min={1}
                              step={1}
                              placeholder="Optional"
                              value={goalDrafts.yearlyTime}
                              onChange={(event) => {
                                const raw = event.target.value;
                                setGoalDrafts((prev) => ({ ...prev, yearlyTime: raw }));
                                if (raw.trim() === "") {
                                  updateGoals({ yearlyMinutesTarget: undefined });
                                  return;
                                }
                                const parsed = parseOptionalPositive(raw);
                                if (parsed === undefined) return;
                                updateGoals({
                                  yearlyMinutesTarget: Math.round(parsed * 60),
                                });
                              }}
                              onBlur={() => normalizeGoalDraft("yearlyTime")}
                              className="wm-no-spinner h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 pr-11 text-sm font-medium text-[#0F172A] placeholder:text-slate-400 tabular-nums transition-[border-color,box-shadow,background-color] duration-150 focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                            />
                            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#475569]">
                              hrs
                            </span>
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor={`${yearlyElevationId}-${isFullWidth ? "full" : "overview"}`}
                            className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                          >
                            Yearly elevation
                          </label>
                          <div className="relative">
                            <input
                              id={`${yearlyElevationId}-${isFullWidth ? "full" : "overview"}`}
                              type="number"
                              min={100}
                              step={100}
                              placeholder="Optional"
                              value={goalDrafts.yearlyElevation}
                              onChange={(event) => {
                                const raw = event.target.value;
                                setGoalDrafts((prev) => ({ ...prev, yearlyElevation: raw }));
                                if (raw.trim() === "") {
                                  updateGoals({ yearlyElevationTargetMeters: undefined });
                                  return;
                                }
                                const parsed = parseOptionalPositive(raw);
                                if (parsed === undefined) return;
                                const meters =
                                  profile.unitSystem === "imperial"
                                    ? Math.round(parsed * M_PER_FT)
                                    : Math.round(parsed);
                                updateGoals({ yearlyElevationTargetMeters: meters });
                              }}
                              onBlur={() => normalizeGoalDraft("yearlyElevation")}
                              className="wm-no-spinner h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 pr-9 text-sm font-medium text-[#0F172A] placeholder:text-slate-400 tabular-nums transition-[border-color,box-shadow,background-color] duration-150 focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                            />
                            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#475569]">
                              {profile.unitSystem === "imperial" ? "ft" : "m"}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Race / event countdown */}
                    <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                      <div className="mb-2.5 flex items-center justify-between gap-2">
                        <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#475569]">
                          <Calendar className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                          Race / event countdown (optional)
                        </p>
                        {(activeGoals.raceName ||
                          activeGoals.raceDateIso ||
                          activeGoals.raceTargetDistanceMeters !== undefined) && (
                          <button
                            type="button"
                            onClick={() => {
                              setGoalDrafts((prev) => ({
                                ...prev,
                                raceTargetDistance: "",
                              }));
                              updateGoals({
                                raceName: undefined,
                                raceDateIso: undefined,
                                raceTargetDistanceMeters: undefined,
                              });
                            }}
                            className="cursor-pointer rounded-full px-2 py-0.5 text-[11px] font-semibold text-[#2563EB] hover:bg-[#EFF6FF]"
                          >
                            Clear race
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="sm:col-span-1">
                          <label
                            htmlFor={`${raceNameId}-${isFullWidth ? "full" : "overview"}`}
                            className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                          >
                            Event name
                          </label>
                          <input
                            id={`${raceNameId}-${isFullWidth ? "full" : "overview"}`}
                            type="text"
                            maxLength={120}
                            placeholder="Spring Half"
                            value={activeGoals.raceName ?? ""}
                            onChange={(event) => {
                              const value = event.target.value;
                              updateGoals({
                                raceName: value.length > 0 ? value : undefined,
                              });
                            }}
                            className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm font-medium text-[#0F172A] placeholder:text-slate-400 transition-[border-color,box-shadow,background-color] duration-150 focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`${raceDateId}-${isFullWidth ? "full" : "overview"}`}
                            className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                          >
                            Race date
                          </label>
                          <input
                            id={`${raceDateId}-${isFullWidth ? "full" : "overview"}`}
                            type="date"
                            value={toDateInputValue(activeGoals.raceDateIso)}
                            onChange={(event) => {
                              const value = event.target.value;
                              updateGoals({
                                raceDateIso: value ? value : undefined,
                              });
                            }}
                            className="h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm font-medium text-[#0F172A] tabular-nums transition-[border-color,box-shadow,background-color] duration-150 focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`${raceDistanceId}-${isFullWidth ? "full" : "overview"}`}
                            className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                          >
                            Target distance
                          </label>
                          <div className="relative">
                            <input
                              id={`${raceDistanceId}-${isFullWidth ? "full" : "overview"}`}
                              type="number"
                              min={0.5}
                              step={0.1}
                              placeholder="Optional"
                              value={goalDrafts.raceTargetDistance}
                              onChange={(event) => {
                                const raw = event.target.value;
                                setGoalDrafts((prev) => ({
                                  ...prev,
                                  raceTargetDistance: raw,
                                }));
                                if (raw.trim() === "") {
                                  updateGoals({ raceTargetDistanceMeters: undefined });
                                  return;
                                }
                                const parsed = parseOptionalPositive(raw);
                                if (parsed === undefined) return;
                                const factor =
                                  profile.unitSystem === "imperial" ? M_PER_MILE : M_PER_KM;
                                updateGoals({
                                  raceTargetDistanceMeters: Math.round(parsed * factor),
                                });
                              }}
                              onBlur={() => normalizeGoalDraft("raceTargetDistance")}
                              className="wm-no-spinner h-10 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 pr-10 text-sm font-medium text-[#0F172A] placeholder:text-slate-400 tabular-nums transition-[border-color,box-shadow,background-color] duration-150 focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                            />
                            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#475569]">
                              {profile.unitSystem === "imperial" ? "mi" : "km"}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Streak rest days & Beat last year */}
                    <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                      <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#475569]">
                        Streak &amp; comparison
                      </p>
                      <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor={`${restDaysId}-${isFullWidth ? "full" : "overview"}`}
                            className="mb-1.5 block text-xs font-semibold text-[#0F172A]"
                          >
                            Streak rest days per week
                          </label>
                          <select
                            id={`${restDaysId}-${isFullWidth ? "full" : "overview"}`}
                            value={activeGoals.streakRestDaysPerWeek ?? 0}
                            onChange={(event) =>
                              updateGoals({
                                streakRestDaysPerWeek: Number(event.target.value),
                              })
                            }
                            className="h-10 w-full cursor-pointer rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm font-medium text-[#0F172A] tabular-nums transition-[border-color,box-shadow,background-color] duration-150 focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                          >
                            {[0, 1, 2, 3, 4, 5, 6].map((days) => (
                              <option key={days} value={days}>
                                {days === 0
                                  ? "0 rest days (strict daily)"
                                  : `${days} rest day${days === 1 ? "" : "s"} / week`}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex h-full items-center rounded-xl border border-slate-200/80 bg-[#F8FAFC] px-3.5 py-2.5">
                          <div className="w-full">
                            <AccessibleSwitch
                              id={`dash-beat-last-year-${isFullWidth ? "full" : "overview"}`}
                              label="Beat last year comparison"
                              description="Compare YTD distance to last year when available."
                              compact
                              accent="cobalt"
                              checked={activeGoals.beatLastYearEnabled ?? true}
                              onChange={(checked) =>
                                updateGoals({ beatLastYearEnabled: checked })
                              }
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* WittyMiles watermark (opt-out on Pro) */}
        <div
          className={cn(
            "rounded-xl border px-4 py-3 transition-[border-color,background-color] duration-150",
            plan === "free"
              ? "border-slate-200/70 bg-slate-50/70"
              : (profile.showWatermark ?? true)
                ? "border-[#BFDBFE] bg-[#EFF6FF]/45"
                : "border-slate-200/80 bg-white",
          )}
        >
          <AccessibleSwitch
            id={`dash-watermark-${isFullWidth ? "full" : "overview"}`}
            label="WittyMiles watermark"
            description={
              plan === "free"
                ? `Appends "${FREE_WATERMARK_TEXT}" to descriptions. Upgrade to Pro to turn it off.`
                : (profile.showWatermark ?? true)
                  ? "Shown at the bottom of spruced descriptions. Toggle off to hide it."
                  : "Hidden on your Strava descriptions."
            }
            compact
            accent="cobalt"
            checked={plan === "free" ? true : (profile.showWatermark ?? true)}
            disabled={plan === "free"}
            lockedLabel={plan === "free" ? "Pro" : undefined}
            onChange={(checked) =>
              updateProfile((current) => ({
                ...current,
                showWatermark: checked,
              }))
            }
          />
        </div>

        {/* Custom sign-off (Pro) */}
        <AnimatePresence initial={false}>
          {plan === "pro" && (
            <motion.div
              initial={reduce ? false : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={reduce ? undefined : { opacity: 0, height: 0 }}
              transition={{ duration: reduce ? 0 : 0.2, ease: EASE }}
              className="overflow-hidden"
            >
              <label
                htmlFor={customFooterId}
                className="mb-2 block text-sm font-semibold text-[#0F172A]"
              >
                Custom sign-off
              </label>
              <input
                id={customFooterId}
                type="text"
                value={profile.customFooter ?? ""}
                onChange={(event) =>
                  updateProfile((current) => ({
                    ...current,
                    customFooter: event.target.value,
                  }))
                }
                placeholder="Miles before emails."
                className="h-11 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm text-[#0F172A] placeholder:text-slate-400 transition-[border-color,background-color,box-shadow] duration-150 focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Save preferences */}
        <div className="pt-1">
          <button
            type="button"
            onClick={handleSavePipeline}
            disabled={isSaving}
            className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#2563EB] px-5 text-sm font-semibold text-white shadow-xs transition-[background-color,box-shadow,transform] duration-150 hover:bg-[#1D4ED8] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? (
              <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            {isSaving ? "Saving..." : "Save preferences"}
          </button>
          {saveMessage && (
            <p
              className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs font-semibold text-[#1D4ED8]"
              aria-live="polite"
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {saveMessage}
            </p>
          )}
        </div>
      </div>
    </section>
  );

  const renderActivityFeed = () => (
    <section aria-labelledby="recent-activities-heading">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="recent-activities-heading"
            className="font-jakarta text-lg font-bold tracking-tight text-[#0F172A]"
          >
            Activity Log
          </h2>
          <p className="mt-0.5 text-xs font-medium text-[#475569]">
            Automatically synced from Strava
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSyncRecentActivities}
            disabled={isSyncingRecent || isRefreshingFeed || isLoadingFeed}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-4 text-xs font-semibold text-[#1D4ED8] shadow-xs transition-[border-color,background-color,color,transform] duration-150 hover:border-[#2563EB] hover:bg-[#DBEAFE] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Sparkles
              className={cn(
                "h-3.5 w-3.5 text-[#2563EB]",
                isSyncingRecent && "animate-pulse",
              )}
              aria-hidden="true"
            />
            {isSyncingRecent ? "Pulling recent..." : "Pull recent"}
          </button>

          <button
            type="button"
            onClick={handleRefreshActivities}
            disabled={isRefreshingFeed || isSyncingRecent || isLoadingFeed}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-[#0F172A] shadow-xs transition-[border-color,background-color,color,transform] duration-150 hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw
              className={cn(
                "h-3.5 w-3.5 text-[#2563EB]",
                isRefreshingFeed && "animate-spin",
              )}
              aria-hidden="true"
            />
            {isRefreshingFeed ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      {hasUnsavedChanges && (
        <div
          role="status"
          className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
          <span>
            You have unsaved pipeline edits. Reruns and syncs use your last saved
            preferences until you save.
          </span>
        </div>
      )}

      {feedNotice && (
        <div
          role={feedNotice.tone === "error" ? "alert" : "status"}
          className={cn(
            "mb-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium",
            feedNotice.tone === "success" &&
              "border-emerald-200 bg-emerald-50 text-emerald-800",
            feedNotice.tone === "info" &&
              "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]",
            feedNotice.tone === "error" &&
              "border-rose-200 bg-rose-50 text-rose-800",
          )}
        >
          <span>{feedNotice.message}</span>
          <button
            type="button"
            onClick={() => setFeedNotice(null)}
            className="cursor-pointer font-semibold underline underline-offset-2 hover:opacity-80"
          >
            Dismiss
          </button>
        </div>
      )}

      {isLoadingFeed ? (
        <div className="space-y-4" aria-label="Loading recent activities">
          {[0, 1].map((skeleton) => (
            <div
              key={skeleton}
              className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="h-5 w-32 animate-pulse rounded-full bg-slate-100" />
                <div className="h-4 w-28 animate-pulse rounded-full bg-slate-100" />
              </div>
              <div className="mt-4 h-6 w-2/3 animate-pulse rounded-lg bg-slate-100" />
              <div className="mt-4 h-20 w-full animate-pulse rounded-xl bg-slate-100" />
            </div>
          ))}
        </div>
      ) : activities.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] text-[#2563EB]">
            <Sparkles className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="mt-4 font-jakarta text-lg font-bold text-[#0F172A]">
            No spruced activities yet
          </p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-[#475569]">
            Upload your next workout to Strava and WittyMiles will automatically
            spruce it using your saved pipeline.
          </p>
        </div>
      ) : (
        <ul className="space-y-4">
          <AnimatePresence initial={false}>
            {activities.map((item) => {
              const titleChanged = item.originalTitle !== item.sprucedTitle;
              const cleanDescription = stripWatermark(item.sprucedDescription);
              const isSimulated = item.status.startsWith("simulated");
              const isImported = item.status === "imported";

              return (
                <motion.li
                  key={item.id}
                  layout
                  initial={reduce ? false : { opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? undefined : { opacity: 0 }}
                  transition={{ duration: reduce ? 0 : 0.22, ease: EASE }}
                  className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-[border-color,box-shadow] duration-150 hover:border-[#BFDBFE] sm:p-6"
                >
                  {/* Meta & single-line telemetry pills */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#475569]">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1 font-semibold text-[#1D4ED8]">
                        <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                        {item.sportType}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-[#0F172A] tabular-nums">
                        {formatDistance(item.distanceMeters, profile.unitSystem)}
                      </span>
                      {item.maxSpeedMps !== undefined && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 font-medium text-[#475569] tabular-nums">
                          <Gauge
                            className="h-3.5 w-3.5 text-[#0284C7]"
                            aria-hidden="true"
                          />
                          {formatSpeed(item.maxSpeedMps, profile.unitSystem)} max
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-xs text-[#475569] tabular-nums">
                      <span>
                        {formatRelativeDate(item.activityStartedAt ?? item.createdAt)}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 font-semibold capitalize",
                          isSimulated
                            ? "border border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]"
                            : "bg-slate-100 text-slate-600",
                        )}
                      >
                        {item.status}
                      </span>
                    </div>
                  </div>

                  {/* Before vs After title diff */}
                  <div className="mt-4">
                    {titleChanged ? (
                      <div className="space-y-1">
                        <p className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                          <span className="font-semibold uppercase tracking-wide text-slate-400">
                            Before
                          </span>
                          <span className="line-through decoration-slate-300">
                            {item.originalTitle}
                          </span>
                          <ArrowRight
                            className="h-3 w-3 text-slate-300"
                            aria-hidden="true"
                          />
                          <span className="font-semibold uppercase tracking-wide text-[#2563EB]">
                            After
                          </span>
                        </p>
                        <h3 className="font-jakarta text-lg font-bold tracking-tight text-[#0F172A] sm:text-xl">
                          {item.sprucedTitle}
                        </h3>
                      </div>
                    ) : (
                      <div>
                        <h3 className="font-jakarta text-lg font-bold tracking-tight text-[#0F172A] sm:text-xl">
                          {item.sprucedTitle}
                        </h3>
                        <p className="mt-0.5 text-xs font-medium text-slate-400">
                          {isImported
                            ? "Imported from Strava — not spruced yet"
                            : "Title kept from Strava"}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Formatted multi-line description */}
                  {cleanDescription && (
                    <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm leading-relaxed whitespace-pre-line text-slate-700">
                      {cleanDescription}
                    </div>
                  )}

                  {/* Watermark attribution tag & official View on Strava link */}
                  {(item.watermarkApplied ||
                    (item.stravaActivityId &&
                      !item.status.startsWith("simulated") &&
                      item.status !== "demo" &&
                      item.status !== "local")) && (
                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5">
                      <div>
                        {item.watermarkApplied && (
                          <p className="inline-flex items-center gap-1.5 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                            {FREE_WATERMARK_TEXT}
                          </p>
                        )}
                      </div>
                      {item.stravaActivityId &&
                        !item.status.startsWith("simulated") &&
                        item.status !== "demo" &&
                        item.status !== "local" && (
                          <div className="flex flex-wrap items-center gap-2.5">
                            <button
                              type="button"
                              aria-label={`${isImported ? "Preview spruce" : "Preview rerun"} for ${item.sprucedTitle}`}
                              onClick={() => handlePreviewRerun(item.stravaActivityId!)}
                              disabled={
                                Boolean(previewingActivityIds[item.stravaActivityId]) ||
                                Boolean(rerunningActivityIds[item.stravaActivityId])
                              }
                              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3 text-xs font-semibold text-[#1D4ED8] transition-[border-color,background-color,color] duration-150 hover:border-[#2563EB] hover:bg-[#DBEAFE] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              <Sparkles
                                className={cn(
                                  "h-3 w-3 text-[#2563EB]",
                                  previewingActivityIds[item.stravaActivityId] &&
                                    "animate-pulse",
                                )}
                                aria-hidden="true"
                              />
                              {previewingActivityIds[item.stravaActivityId]
                                ? "Previewing..."
                                : isImported
                                  ? "Preview spruce"
                                  : "Preview rerun"}
                            </button>
                            {confirmRerunId === item.stravaActivityId &&
                            stravaInfo?.writeEnabled ? (
                              <span className="inline-flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  aria-label={`Confirm ${isImported ? "spruce" : "overwrite"} on Strava for ${item.sprucedTitle}`}
                                  onClick={() =>
                                    handleRerunWittyness(item.stravaActivityId!)
                                  }
                                  disabled={
                                    Boolean(rerunningActivityIds[item.stravaActivityId]) ||
                                    Boolean(previewingActivityIds[item.stravaActivityId])
                                  }
                                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-amber-600 px-3 text-xs font-semibold text-white transition-colors duration-150 hover:bg-amber-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  <RefreshCw
                                    className={cn(
                                      "h-3 w-3",
                                      rerunningActivityIds[item.stravaActivityId] &&
                                        "animate-spin",
                                    )}
                                    aria-hidden="true"
                                  />
                                  {rerunningActivityIds[item.stravaActivityId]
                                    ? isImported
                                      ? "Sprucing..."
                                      : "Rerunning..."
                                    : isImported
                                      ? "Confirm spruce?"
                                      : "Confirm overwrite?"}
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Cancel ${isImported ? "spruce" : "rerun"} for ${item.sprucedTitle}`}
                                  onClick={() => setConfirmRerunId(null)}
                                  className="inline-flex h-8 cursor-pointer items-center rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-[#475569] transition-colors duration-150 hover:border-slate-300 hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
                                >
                                  Cancel
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                aria-label={`${isImported ? "Spruce now" : "Rerun wittyness"} for ${item.sprucedTitle}`}
                                onClick={() => {
                                  if (stravaInfo?.writeEnabled) {
                                    setConfirmRerunId(item.stravaActivityId!);
                                    return;
                                  }
                                  void handleRerunWittyness(item.stravaActivityId!);
                                }}
                                disabled={
                                  Boolean(rerunningActivityIds[item.stravaActivityId]) ||
                                  Boolean(previewingActivityIds[item.stravaActivityId])
                                }
                                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-[#0F172A] transition-[border-color,background-color,color] duration-150 hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                <RefreshCw
                                  className={cn(
                                    "h-3 w-3 text-[#2563EB]",
                                    rerunningActivityIds[item.stravaActivityId] &&
                                      "animate-spin",
                                  )}
                                  aria-hidden="true"
                                />
                                {rerunningActivityIds[item.stravaActivityId]
                                  ? isImported
                                    ? "Sprucing..."
                                    : "Rerunning..."
                                  : isImported
                                    ? "Spruce now"
                                    : "Rerun wittyness"}
                              </button>
                            )}
                            <a
                              href={`https://www.strava.com/activities/${item.stravaActivityId}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-bold text-[#FC5200] underline underline-offset-2 hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FC5200]"
                            >
                              View on Strava
                            </a>
                          </div>
                        )}
                    </div>
                  )}

                  {item.stravaActivityId && rerunPreviews[item.stravaActivityId]?.result && (() => {
                    const activityId = item.stravaActivityId;
                    const preview = rerunPreviews[activityId]!;
                    const previewResult = preview.result!;
                    const enrichment = preview.enrichment;
                    const previewTitleChanged =
                      preview.originalTitle !== undefined &&
                      preview.originalTitle !== previewResult.title;

                    return (
                      <div
                        aria-live="polite"
                        className="mt-4 rounded-xl border border-[#BFDBFE] bg-[#F8FAFC] p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#2563EB] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
                              Preview only
                            </span>
                            <span className="text-xs font-medium text-[#475569]">
                              Not saved to DB or Strava
                              {preview.roastVariantSeed !== undefined
                                ? ` · seed #${preview.roastVariantSeed}`
                                : ""}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setRerunPreviews((prev) => {
                                const next = { ...prev };
                                delete next[activityId];
                                return next;
                              })
                            }
                            className="cursor-pointer text-xs font-semibold text-[#475569] underline underline-offset-2 hover:text-[#0F172A]"
                          >
                            Close
                          </button>
                        </div>

                        <div className="mt-3">
                          {previewTitleChanged ? (
                            <p className="text-xs text-[#475569]">
                              <span className="font-semibold uppercase tracking-wide text-slate-400">
                                Title:{" "}
                              </span>
                              <span className="line-through">{preview.originalTitle}</span>{" "}
                              →{" "}
                              <span className="font-bold text-[#0F172A]">
                                {previewResult.title}
                              </span>
                            </p>
                          ) : (
                            <p className="text-xs text-[#475569]">
                              <span className="font-semibold uppercase tracking-wide text-slate-400">
                                Title kept:{" "}
                              </span>
                              <span className="font-bold text-[#0F172A]">
                                {previewResult.title}
                              </span>
                            </p>
                          )}
                        </div>

                        <div className="mt-2.5 rounded-lg border border-slate-200 bg-white p-3.5 text-sm leading-relaxed whitespace-pre-line text-slate-700">
                          {previewResult.description || "(empty description)"}
                        </div>

                        {enrichment && (
                          <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-medium text-[#475569]">
                            <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5">
                              Weather: {enrichment.weather ? enrichment.weather.condition : "none"}
                              {enrichment.weather?.headwindPercent !== undefined
                                ? ` · ${enrichment.weather.headwindPercent}% headwind`
                                : ""}
                              {enrichment.weather?.aqi !== undefined
                                ? ` · AQI ${enrichment.weather.aqi}`
                                : ""}
                            </span>
                            <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5">
                              Peaks:{" "}
                              {enrichment.peaksCrossed.length > 0
                                ? enrichment.peaksCrossed.join(", ")
                                : "none"}
                            </span>
                            <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5">
                              Pacing:{" "}
                              {enrichment.pacingBreakdown
                                ? `${enrichment.pacingBreakdown.movingPercent}% moving · ${enrichment.pacingBreakdown.stopCount} stops`
                                : "none"}
                            </span>
                            <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5">
                              Gear: {enrichment.gearName ?? "none"}
                            </span>
                            <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5">
                              YTD source: {enrichment.ytdSource}
                              {enrichment.ytdDistanceMeters !== null
                                ? ` (${formatDistance(enrichment.ytdDistanceMeters, profile.unitSystem)})`
                                : ""}
                            </span>
                            {enrichment.streakDays !== null && (
                              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5">
                                Streak: {enrichment.streakDays}d
                              </span>
                            )}
                          </div>
                        )}

                        {hasUnsavedChanges && (
                          <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                            Note: You have unsaved pipeline edits. This preview and
                            applying it use your last saved preferences.
                          </p>
                        )}

                        <div className="mt-3.5 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleRerunWittyness(activityId, preview.roastVariantSeed)
                            }
                            disabled={
                              Boolean(rerunningActivityIds[activityId]) ||
                              Boolean(previewingActivityIds[activityId])
                            }
                            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#2563EB] px-3.5 text-xs font-semibold text-white transition-[background-color] duration-150 hover:bg-[#1D4ED8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {rerunningActivityIds[activityId]
                              ? "Applying..."
                              : preview.writeEnabled
                                ? "Apply this preview to Strava"
                                : "Save this preview (dry-run)"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePreviewRerun(activityId)}
                            disabled={
                              Boolean(previewingActivityIds[activityId]) ||
                              Boolean(rerunningActivityIds[activityId])
                            }
                            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-[#0F172A] hover:border-[#2563EB] hover:text-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            <RefreshCw
                              className={cn(
                                "h-3 w-3",
                                previewingActivityIds[activityId] && "animate-spin",
                              )}
                              aria-hidden="true"
                            />
                            Roll again
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </section>
  );

  const renderConnectionsView = () => {
    const stravaConnected = stravaInfo?.connected ?? user.stravaConnected;
    const athlete = stravaInfo?.athlete ?? user.athlete;
    const scopes = (stravaInfo?.scope || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const hasReadScope =
      scopes.length === 0
        ? stravaConnected
        : scopes.some((s) => s === "activity:read_all" || s === "activity:read");
    const hasWriteScope =
      scopes.length === 0 ? stravaConnected : scopes.includes("activity:write");
    const isTrialing = billingInfo?.isTrialing ?? user.isTrialing;
    const trialDays = billingInfo?.trialDaysRemaining ?? user.trialDaysRemaining;
    const subStatus = billingInfo?.subscriptionStatus ?? user.subscriptionStatus;
    const hasCustomer = billingInfo?.hasStripeCustomer ?? user.hasStripeCustomer;
    const periodEnd = billingInfo?.currentPeriodEnd ?? user.currentPeriodEnd;
    const trialEndsAt = billingInfo?.trialEndsAt ?? user.trialEndsAt;

    const syncStatusText =
      stravaInfo?.writeEnabled === false
        ? "Dry-run mode"
        : profile.enabled
          ? "Active · Spruces new uploads automatically"
          : "Paused · Enable Auto-spruce in Spruce Pipeline";

    const planSummaryLabel =
      subStatus === "active"
        ? "WittyMiles Pro ($8/year)"
        : isTrialing
          ? `Pro Trial (${trialDays} day${trialDays === 1 ? "" : "s"} left)`
          : "Free plan";

    const renewalOrTrialDate =
      subStatus === "active" && periodEnd
        ? { label: "Current period ends", value: periodEnd }
        : isTrialing && trialEndsAt
          ? { label: "Trial ends", value: trialEndsAt }
          : null;

    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-jakarta text-xl font-bold tracking-tight text-[#0F172A]">
            Connections &amp; Billing
          </h2>
          <p className="mt-1 text-sm text-[#475569]">
            Manage your linked Strava account, permissions, and WittyMiles subscription.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Strava Connection Card */}
          <section
            aria-labelledby="strava-connection-heading"
            className="flex flex-col justify-between gap-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs"
          >
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  {athlete?.profile ? (
                    <img
                      src={athlete.profile}
                      alt={athlete.name}
                      className="h-11 w-11 shrink-0 rounded-full border border-slate-200 object-cover"
                    />
                  ) : (
                    <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#BFDBFE] bg-[#EFF6FF] text-[#2563EB]">
                      <Activity className="h-5 w-5" aria-hidden="true" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <h3
                      id="strava-connection-heading"
                      className="font-jakarta text-lg font-bold tracking-tight text-[#0F172A]"
                    >
                      Strava
                    </h3>
                    <p className="truncate text-sm text-[#475569]">
                      {stravaConnected && athlete
                        ? `${athlete.name}${athlete.username ? ` (@${athlete.username})` : ""}`
                        : "Not connected"}
                    </p>
                  </div>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold",
                    stravaConnected
                      ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border border-amber-200 bg-amber-50 text-amber-800",
                  )}
                >
                  {stravaConnected ? "Connected" : "Disconnected"}
                </span>
              </div>

              {stravaConnected ? (
                <div className="divide-y divide-slate-200/70 rounded-xl border border-slate-200/80 bg-[#F8FAFC]">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                    <span className="font-medium text-[#475569]">Account</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#0F172A]">
                        {athlete?.name ?? user.displayName}
                      </span>
                      {athlete?.id && (
                        <a
                          href={`https://www.strava.com/athletes/${athlete.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#FC5200] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FC5200]"
                        >
                          View profile on Strava
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                    <span className="font-medium text-[#475569]">
                      Auto-spruce sync
                    </span>
                    <span className="text-right font-semibold text-[#0F172A]">
                      {syncStatusText}
                    </span>
                  </div>

                  <div className="px-4 py-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#475569]">
                      <ShieldCheck
                        className="h-3.5 w-3.5 text-[#0284C7]"
                        aria-hidden="true"
                      />
                      <span>Permissions</span>
                    </div>
                    <ul className="mt-2.5 space-y-2 text-sm text-[#0F172A]">
                      <li className="flex items-center gap-2">
                        {hasReadScope ? (
                          <Check
                            className="h-4 w-4 shrink-0 text-emerald-600"
                            aria-hidden="true"
                          />
                        ) : (
                          <AlertCircle
                            className="h-4 w-4 shrink-0 text-amber-500"
                            aria-hidden="true"
                          />
                        )}
                        <span>Read your Strava activities</span>
                      </li>
                      <li className="flex items-center gap-2">
                        {hasWriteScope ? (
                          <Check
                            className="h-4 w-4 shrink-0 text-emerald-600"
                            aria-hidden="true"
                          />
                        ) : (
                          <AlertCircle
                            className="h-4 w-4 shrink-0 text-amber-500"
                            aria-hidden="true"
                          />
                        )}
                        <span>Update activity titles &amp; descriptions</span>
                      </li>
                    </ul>
                    {!hasWriteScope && (
                      <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                        Write permission is missing. Click Refresh permissions below so WittyMiles can update your Strava activity descriptions.
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-4 text-sm leading-relaxed text-[#475569]">
                  Connect your Strava account to let WittyMiles automatically
                  spruce new activity titles and descriptions as soon as you
                  upload them.
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              {stravaConnected ? (
                <>
                  <button
                    type="button"
                    onClick={handleReconnectStrava}
                    className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-[#0F172A] shadow-xs transition-[border-color,background-color,color,transform] duration-150 hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    Refresh permissions
                  </button>
                  <a
                    href="https://www.strava.com/settings/apps"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#475569] underline-offset-4 hover:text-[#0F172A] hover:underline"
                  >
                    Manage access on Strava
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </>
              ) : (
                <a
                  href={getStravaLoginUrl()}
                  aria-label="Connect with Strava"
                  className="inline-flex rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FC5200]"
                >
                  <img
                    src="/strava/btn_strava_connect_with_orange.svg"
                    alt="Connect with Strava"
                    className="h-12 w-auto"
                  />
                </a>
              )}
            </div>
          </section>

          {/* WittyMiles Pro Billing Card */}
          <section
            aria-labelledby="stripe-billing-heading"
            className="flex flex-col justify-between gap-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs"
          >
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#BFDBFE] bg-[#EFF6FF] text-[#2563EB]">
                    <CreditCard className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h3
                      id="stripe-billing-heading"
                      className="font-jakarta text-lg font-bold tracking-tight text-[#0F172A]"
                    >
                      WittyMiles Pro Billing
                    </h3>
                    <p className="text-sm text-[#475569]">
                      $8/year · 4-week free trial, no card required
                    </p>
                  </div>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold",
                    subStatus === "active"
                      ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                      : isTrialing
                        ? "border border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]"
                        : "bg-slate-100 text-slate-700",
                  )}
                >
                  {subStatus === "active"
                    ? "Pro Active"
                    : isTrialing
                      ? `${trialDays}d Trial`
                      : "Free plan"}
                </span>
              </div>

              <div className="divide-y divide-slate-200/70 rounded-xl border border-slate-200/80 bg-[#F8FAFC]">
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                  <span className="font-medium text-[#475569]">Plan</span>
                  <span className="font-semibold text-[#0F172A]">
                    {planSummaryLabel}
                  </span>
                </div>

                {renewalOrTrialDate && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                    <span className="font-medium text-[#475569]">
                      {renewalOrTrialDate.label}
                    </span>
                    <span className="font-semibold text-[#0F172A]">
                      {new Date(renewalOrTrialDate.value).toLocaleDateString(
                        undefined,
                        {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        },
                      )}
                    </span>
                  </div>
                )}

                <div className="px-4 py-3 text-sm">
                  <p className="text-xs font-semibold text-[#475569]">Included</p>
                  <p className="mt-1.5 leading-relaxed text-[#0F172A]">
                    {plan === "pro"
                      ? "All 15 spruce modules, custom sign-off, and optional watermark removal."
                      : "7 core spruce modules with the WittyMiles watermark. Upgrade anytime to unlock all 15 modules, custom sign-off, and optional watermark removal."}
                  </p>
                </div>
              </div>

              <AnimatePresence initial={false}>
                {stripeStatus && (
                  <motion.div
                    initial={reduce ? false : { opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduce ? undefined : { opacity: 0, y: -6 }}
                    transition={{ duration: reduce ? 0 : 0.18, ease: EASE }}
                    aria-live="polite"
                    className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
                  >
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#0284C7]"
                      aria-hidden="true"
                    />
                    <p className="text-sm font-medium text-[#0F172A]">
                      {stripeStatus}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {hasCustomer ? (
                <button
                  type="button"
                  onClick={handleOpenBillingPortal}
                  disabled={isOpeningPortal}
                  className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#2563EB] px-5 text-sm font-semibold text-white shadow-xs transition-[background-color,transform] duration-150 hover:bg-[#1D4ED8] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isOpeningPortal ? (
                    <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <CreditCard className="h-4 w-4" aria-hidden="true" />
                  )}
                  {isOpeningPortal ? "Opening portal..." : "Manage Billing"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStartStripeCheckout}
                  disabled={isStartingCheckout}
                  className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#2563EB] px-5 text-sm font-semibold text-white shadow-xs transition-[background-color,transform] duration-150 hover:bg-[#1D4ED8] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isStartingCheckout ? (
                    <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <CreditCard className="h-4 w-4" aria-hidden="true" />
                  )}
                  {isStartingCheckout
                    ? "Opening Stripe..."
                    : "Upgrade to Pro ($8/yr)"}
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-sans text-[#0F172A]">
      {/* Two-Tier Sticky Workspace Header (adapted from navbar-7.tsx) */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        {/* Tier 1 */}
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigateHome?.()}
              className="inline-flex shrink-0 cursor-pointer items-center gap-2.5 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
              aria-label="WittyMiles home"
            >
              <WittyLogoMark />
              <span className="font-jakarta text-base font-bold tracking-tight text-[#0F172A]">
                WittyMiles
              </span>
            </button>
            <span
              aria-hidden="true"
              className="hidden text-slate-300 sm:inline"
            >
              /
            </span>
            <span className="hidden items-center gap-2 sm:inline-flex">
              {user.athlete?.profile && (
                <img
                  src={user.athlete.profile}
                  alt=""
                  className="h-6 w-6 rounded-full border border-slate-200 object-cover"
                />
              )}
              <span className="truncate text-sm font-medium text-[#475569]">
                {user.displayName}
              </span>
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={handleSignOut}
              disabled={isSigningOut}
              className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-[#475569] shadow-xs transition-[border-color,color,background-color] duration-150 hover:border-slate-300 hover:bg-slate-50 hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="whitespace-nowrap">Sign out</span>
            </button>
          </div>
        </div>

        {/* Tier 2: Sub-navigation tabs with animated underline */}
        <div className="border-t border-slate-100">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="relative min-w-0 flex-1">
              <div
                ref={navTabsRef}
                onScroll={onNavTabsScroll}
                role="tablist"
                aria-label="Workspace sections"
                className="flex h-12 items-stretch gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {WORKSPACE_TABS.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        "relative inline-flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap px-3 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#2563EB]",
                        isActive
                          ? "text-[#1D4ED8]"
                          : "text-[#475569] hover:text-[#0F172A]",
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{tab.label}</span>
                      {isActive && (
                        <motion.span
                          layoutId="dashboard-nav-underline"
                          transition={{
                            type: "spring",
                            stiffness: 420,
                            damping: 36,
                            duration: reduce ? 0 : undefined,
                          }}
                          aria-hidden="true"
                          className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[#2563EB]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Scroll edge fades on narrow viewports */}
              <div
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute inset-y-0 start-0 w-8 bg-linear-to-r from-white to-transparent transition-opacity duration-150",
                  navTabEdges.start ? "opacity-100" : "opacity-0",
                )}
              />
              <div
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute inset-y-0 end-0 w-8 bg-linear-to-l from-white to-transparent transition-opacity duration-150",
                  navTabEdges.end ? "opacity-100" : "opacity-0",
                )}
              />
            </div>

            <div className="hidden shrink-0 items-center gap-2 text-xs font-medium text-[#475569] md:flex tabular-nums">
              <span
                className="h-2 w-2 rounded-full bg-[#0284C7]"
                aria-hidden="true"
              />
              <span>{plan === "pro" ? "Pro plan" : "Free plan"}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Workspace Content */}
      <div className="mx-auto w-full max-w-7xl px-4 py-6 pb-20 sm:px-6 sm:py-8 lg:px-8">
        {callbackBanner && (
          <div
            role="status"
            aria-live="polite"
            className={cn(
              "mb-5 flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium",
              callbackBanner.tone === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : callbackBanner.tone === "error"
                  ? "border-rose-200 bg-rose-50 text-rose-900"
                  : "border-[#BFDBFE] bg-[#EFF6FF] text-[#1E3A8A]",
            )}
          >
            <div className="flex items-center gap-2.5">
              {callbackBanner.tone === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              ) : callbackBanner.tone === "error" ? (
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4 shrink-0 text-[#2563EB]" aria-hidden="true" />
              )}
              <span>{callbackBanner.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setCallbackBanner(null)}
              className="shrink-0 cursor-pointer rounded-lg px-2 py-0.5 text-xs font-semibold opacity-70 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Mobile athlete summary */}
        <div className="mb-5 flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs sm:hidden">
          <div className="flex min-w-0 items-center gap-2.5">
            {user.athlete?.profile && (
              <img
                src={user.athlete.profile}
                alt=""
                className="h-7 w-7 shrink-0 rounded-full border border-slate-200 object-cover"
              />
            )}
            <span className="truncate text-sm font-semibold text-[#0F172A]">
              {user.displayName}
            </span>
          </div>
          <span
            className={cn(
              "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold",
              plan === "pro"
                ? "border border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]"
                : "bg-slate-100 text-slate-700",
            )}
          >
            {plan === "pro" ? (user.isTrialing ? "Pro Trial" : "Pro") : "Free"}
          </span>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {activeTab === "overview" && (
            <motion.div
              key="overview"
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: reduce ? 0 : 0.18, ease: EASE }}
              className="space-y-6"
            >
              {/* Compact Overview Status Bar */}
              {renderOverviewStatusBar()}

              {/* Main 2-column Overview Grid */}
              <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                <div className="lg:col-span-6 xl:col-span-5">
                  {renderPipelineCard(false)}
                </div>
                <div className="lg:col-span-6 xl:col-span-7">
                  {renderActivityFeed()}
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === "pipeline" && (
            <motion.div
              key="pipeline"
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: reduce ? 0 : 0.18, ease: EASE }}
              className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
            >
              <div className="lg:col-span-7">{renderPipelineCard(true)}</div>

              {/* Sticky Live Preview */}
              <aside
                aria-labelledby="pipeline-preview-heading"
                className="space-y-4 lg:sticky lg:top-32 lg:col-span-5"
              >
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h3
                      id="pipeline-preview-heading"
                      className="inline-flex items-center gap-2 font-jakarta text-sm font-bold text-[#0F172A]"
                    >
                      <Eye className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
                      Live preview
                    </h3>
                    <span className="text-[11px] font-medium text-[#475569]">
                      Updates instantly
                    </span>
                  </div>

                  <div
                    role="group"
                    aria-label="Sample activity presets"
                    className="mt-3 flex flex-wrap gap-1.5"
                  >
                    {SAMPLE_ACTIVITIES.map((preset) => {
                      const isActive = preset.id === previewPresetId;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => setPreviewPresetId(preset.id)}
                          className={cn(
                            "cursor-pointer rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]",
                            isActive
                              ? "border-[#2563EB] bg-[#2563EB] text-white"
                              : "border-slate-200 bg-[#F8FAFC] text-[#475569] hover:border-[#BFDBFE] hover:text-[#1D4ED8]",
                          )}
                        >
                          {SHORT_SAMPLE_LABELS[preset.id] ?? preset.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-3 border-t border-slate-100 pt-3">
                    <AccessibleSwitch
                      id="pipeline-preview-custom-title"
                      label="Simulate custom Strava title"
                      description={
                        useCustomPreviewTitle
                          ? `Using custom title (${previewTitleIsDefault ? "matches default pattern" : "protected when Protect custom titles is on"}).`
                          : `Using default Strava title ("${previewActivity?.name ?? "Morning Ride"}").`
                      }
                      compact
                      accent="cobalt"
                      checked={useCustomPreviewTitle}
                      onChange={setUseCustomPreviewTitle}
                    />
                    {useCustomPreviewTitle && (
                      <div className="mt-2">
                        <label htmlFor={customPreviewTitleId} className="sr-only">
                          Sample custom title
                        </label>
                        <input
                          id={customPreviewTitleId}
                          type="text"
                          value={customPreviewTitle}
                          onChange={(event) =>
                            setCustomPreviewTitle(event.target.value)
                          }
                          placeholder="Coffee loop with Maya"
                          className="h-9 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-xs font-medium text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {!profile.enabled && (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
                    Auto-spruce is paused. Toggle it on above to preview active
                    modules.
                  </p>
                )}

                {profile.enabled &&
                  previewActivity &&
                  !previewMatchesSportFilter && (
                    <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-[#475569]">
                      Skipped by sport filter ({previewActivity.sportType} is not
                      in your selected sports).
                    </p>
                  )}

                {previewActivity && previewResult && (
                  <StravaActivityCard
                    activity={previewActivity}
                    result={previewResult}
                    unitSystem={profile.unitSystem}
                    accent="cobalt"
                    customFooter={
                      previewResult.modulesApplied.includes("custom_signoff")
                        ? profile.customFooter
                        : null
                    }
                    className="shadow-sm"
                  />
                )}
              </aside>
            </motion.div>
          )}

          {activeTab === "activity" && (
            <motion.div
              key="activity"
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: reduce ? 0 : 0.18, ease: EASE }}
              className="space-y-6"
            >
              {renderActivityFeed()}
            </motion.div>
          )}

          {activeTab === "connections" && (
            <motion.div
              key="connections"
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: reduce ? 0 : 0.18, ease: EASE }}
            >
              {renderConnectionsView()}
            </motion.div>
          )}
        </AnimatePresence>

        <footer className="mt-10 flex items-center justify-end border-t border-slate-200/80 pt-5">
          <img
            src="/strava/api_logo_pwrdBy_strava_horiz_orange.svg"
            alt="Powered by Strava"
            className="h-6 w-auto"
          />
        </footer>
      </div>
    </div>
  );
}
