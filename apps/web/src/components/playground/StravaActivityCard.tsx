import {
  Bike,
  Footprints,
  MapPin,
  Mountain,
  Share2,
  ThumbsUp,
} from "lucide-react";
import {
  FREE_WATERMARK_TEXT,
  type ActivityInput,
  type SpruceResult,
  type UnitSystem,
} from "@wittymiles/shared";
import { cn } from "@/lib/utils";

const M_PER_MILE = 1609.344;
const M_PER_KM = 1000;
const MPS_PER_MPH = 0.44704;
const MPS_PER_KPH = 1 / 3.6;
const M_PER_FT = 0.3048;

export type ActivityCardAccent = "emerald" | "cobalt" | "midnight";

export interface StravaActivityCardProps {
  activity: ActivityInput;
  result: SpruceResult;
  unitSystem: UnitSystem;
  accent?: ActivityCardAccent;
  dark?: boolean;
  athleteName?: string;
  athleteInitials?: string;
  athleteAvatarColor?: string;
  timestampLabel?: string;
  locationLabel?: string;
  kudosCount?: number;
  presetKey?: string;
  customFooter?: string | null;
  className?: string;
}

function getSportIcon(sportType: string) {
  const normalized = sportType.toLowerCase();
  if (normalized.includes("run") || normalized.includes("walk")) {
    return Footprints;
  }
  if (normalized.includes("hike") || normalized.includes("trail")) {
    return Mountain;
  }
  return Bike;
}

function formatDuration(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hrs > 0) {
    return `${hrs}h ${mins}m`;
  }
  return `${mins}m`;
}

function formatDistanceLabel(meters: number, unitSystem: UnitSystem): string {
  if (unitSystem === "imperial") {
    return `${(meters / M_PER_MILE).toFixed(1)} mi`;
  }
  return `${(meters / M_PER_KM).toFixed(1)} km`;
}

function formatElevationLabel(meters: number, unitSystem: UnitSystem): string {
  if (unitSystem === "imperial") {
    return `${Math.round(meters / M_PER_FT).toLocaleString()} ft`;
  }
  return `${Math.round(meters).toLocaleString()} m`;
}

function formatSpeedLabel(mps: number, unitSystem: UnitSystem): string {
  if (unitSystem === "imperial") {
    return `${(mps / MPS_PER_MPH).toFixed(1)} mph`;
  }
  return `${(mps / MPS_PER_KPH).toFixed(1)} km/h`;
}

function formatSportLabel(sportType: string): string {
  return sportType.replace(/([a-z])([A-Z])/g, "$1 $2");
}

const KUDOS_AVATARS = [
  { initials: "AL", bg: "bg-slate-700" },
  { initials: "SK", bg: "bg-[#2563EB]" },
  { initials: "MR", bg: "bg-[#0284C7]" },
] as const;

export function StravaActivityCard({
  activity,
  result,
  unitSystem,
  accent: _accent = "cobalt",
  dark = false,
  athleteName = "Alex Mercer",
  athleteInitials = "AM",
  athleteAvatarColor,
  timestampLabel = "Today at 8:15 AM",
  locationLabel = "Portland, Oregon",
  kudosCount = 24,
  presetKey: _presetKey,
  customFooter,
  className,
}: StravaActivityCardProps) {
  void _accent;
  void _presetKey;

  const resolvedAvatarGradient =
    athleteAvatarColor ?? "from-[#2563EB] to-[#0284C7]";
  const SportIcon = getSportIcon(activity.sportType);
  const contentSections = result.sections.filter(
    (section) =>
      section.moduleId !== "ai_title_sprucer" &&
      section.moduleId !== "custom_signoff",
  );

  return (
    <article
      className={cn(
        "overflow-hidden rounded-2xl border text-left shadow-lg",
        dark
          ? "border-white/10 bg-[#0F172A] text-slate-100"
          : "border-slate-200/90 bg-white text-slate-900",
        className,
      )}
    >
      <div className="p-5 sm:p-6">
        {/* Athlete header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-sm font-bold text-white shadow-sm",
                resolvedAvatarGradient,
              )}
              aria-hidden="true"
            >
              {athleteInitials}
            </div>
            <div className="min-w-0">
              <p
                className={cn(
                  "truncate text-sm font-semibold",
                  dark ? "text-white" : "text-slate-900",
                )}
              >
                {athleteName}
              </p>
              <div
                className={cn(
                  "mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs",
                  dark ? "text-slate-400" : "text-slate-500",
                )}
              >
                <span>{timestampLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                  {locationLabel}
                </span>
              </div>
            </div>
          </div>

          <span
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold",
              dark
                ? "border-blue-400/25 bg-blue-500/15 text-blue-200"
                : "border-blue-100 bg-blue-50 text-blue-700",
            )}
            title={formatSportLabel(activity.sportType)}
          >
            <SportIcon
              className={cn(
                "h-3.5 w-3.5",
                dark ? "text-blue-300" : "text-[#2563EB]",
              )}
              aria-hidden="true"
            />
            <span className="sr-only sm:not-sr-only">
              {formatSportLabel(activity.sportType)}
            </span>
          </span>
        </div>

        {/* Spruced title */}
        <h3
          className={cn(
            "font-jakarta mt-5 text-xl font-bold leading-snug tracking-tight sm:text-2xl",
            dark ? "text-white" : "text-slate-900",
          )}
        >
          {result.title}
        </h3>

        {/* 4-column telemetry stat bar */}
        <dl
          className={cn(
            "mt-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border px-4 py-3 sm:grid-cols-4 sm:gap-3",
            dark
              ? "border-white/10 bg-white/[0.04]"
              : "border-slate-100 bg-slate-50",
          )}
        >
          <div className="min-w-0">
            <dt
              className={cn(
                "whitespace-nowrap text-[11px] font-medium uppercase tracking-wide",
                dark ? "text-slate-400" : "text-slate-500",
              )}
            >
              Distance
            </dt>
            <dd
              className={cn(
                "mt-0.5 whitespace-nowrap text-sm font-semibold tabular-nums sm:text-[15px]",
                dark ? "text-white" : "text-slate-900",
              )}
            >
              {formatDistanceLabel(activity.distanceMeters, unitSystem)}
            </dd>
          </div>
          <div className="min-w-0">
            <dt
              className={cn(
                "whitespace-nowrap text-[11px] font-medium uppercase tracking-wide",
                dark ? "text-slate-400" : "text-slate-500",
              )}
            >
              Elev
            </dt>
            <dd
              className={cn(
                "mt-0.5 whitespace-nowrap text-sm font-semibold tabular-nums sm:text-[15px]",
                dark ? "text-white" : "text-slate-900",
              )}
            >
              {formatElevationLabel(
                activity.totalElevationGainMeters,
                unitSystem,
              )}
            </dd>
          </div>
          <div className="min-w-0">
            <dt
              className={cn(
                "whitespace-nowrap text-[11px] font-medium uppercase tracking-wide",
                dark ? "text-slate-400" : "text-slate-500",
              )}
            >
              Time
            </dt>
            <dd
              className={cn(
                "mt-0.5 whitespace-nowrap text-sm font-semibold tabular-nums sm:text-[15px]",
                dark ? "text-white" : "text-slate-900",
              )}
            >
              {formatDuration(activity.movingTimeSeconds)}
            </dd>
          </div>
          <div className="min-w-0">
            <dt
              className={cn(
                "whitespace-nowrap text-[11px] font-medium uppercase tracking-wide",
                dark ? "text-slate-400" : "text-slate-500",
              )}
            >
              Top speed
            </dt>
            <dd
              className={cn(
                "mt-0.5 whitespace-nowrap text-sm font-semibold tabular-nums sm:text-[15px]",
                dark ? "text-white" : "text-slate-900",
              )}
            >
              {formatSpeedLabel(activity.maxSpeedMps, unitSystem)}
            </dd>
          </div>
        </dl>

        {/* Spruced description sections */}
        <div
          className={cn(
            "mt-5 space-y-4 text-[15px] leading-relaxed",
            dark ? "text-slate-200" : "text-slate-700",
          )}
        >
          {activity.existingDescription?.trim() && (
            <p className={dark ? "text-slate-400" : "text-slate-600"}>
              {activity.existingDescription.trim()}
            </p>
          )}

          {contentSections.length === 0 ? (
            <p
              className={cn(
                "text-sm",
                dark ? "text-slate-500" : "text-slate-400",
              )}
            >
              Turn on at least one spruce module to generate your activity
              description.
            </p>
          ) : (
            contentSections.map((section) => (
              <div
                key={section.moduleId}
                className={cn(
                  "space-y-0.5 border-l-2 pl-3.5",
                  dark ? "border-blue-500/40" : "border-blue-200",
                )}
              >
                <p
                  className={cn(
                    "text-xs font-semibold tracking-wide",
                    dark ? "text-blue-300" : "text-blue-700",
                  )}
                >
                  {section.label}
                </p>
                <p
                  className={cn(
                    "text-[15px] leading-relaxed",
                    dark ? "text-slate-200" : "text-slate-700",
                  )}
                >
                  {section.text}
                </p>
              </div>
            ))
          )}
        </div>

        {/* Bottom attribution */}
        {customFooter?.trim() && (
          <p
            className={cn(
              "mt-5 border-t pt-3.5 text-xs font-medium italic",
              dark
                ? "border-white/10 text-slate-400"
                : "border-slate-100 text-slate-500",
            )}
          >
            {customFooter.trim()}
          </p>
        )}

        {result.watermarkApplied ? (
          <div
            className={cn(
              "rounded-xl border px-3.5 py-2.5 text-xs font-medium",
              customFooter?.trim() ? "mt-3" : "mt-5",
              dark
                ? "border-blue-400/25 bg-blue-500/10 text-blue-200"
                : "border-blue-100 bg-blue-50 text-blue-800",
            )}
          >
            {result.watermarkText ?? FREE_WATERMARK_TEXT}
          </div>
        ) : (
          !customFooter?.trim() && (
            <p
              className={cn(
                "mt-5 border-t pt-3.5 text-xs font-medium",
                dark
                  ? "border-white/10 text-slate-400"
                  : "border-slate-100 text-slate-400",
              )}
            >
              Clean Pro upload
            </p>
          )
        )}

        {/* Minimal kudos / share strip */}
        <div
          className={cn(
            "mt-4 flex items-center justify-between border-t pt-3.5 text-xs",
            dark
              ? "border-white/10 text-slate-400"
              : "border-slate-100 text-slate-500",
          )}
        >
          <div className="flex items-center gap-2.5">
            <div className="flex -space-x-1.5" aria-hidden="true">
              {KUDOS_AVATARS.map((person) => (
                <span
                  key={person.initials}
                  className={cn(
                    "inline-flex h-5 w-5 items-center justify-center rounded-full border-2 text-[9px] font-semibold text-white",
                    dark ? "border-[#0F172A]" : "border-white",
                    person.bg,
                  )}
                >
                  {person.initials}
                </span>
              ))}
            </div>
            <span
              className={cn(
                "font-medium tabular-nums",
                dark ? "text-slate-300" : "text-slate-600",
              )}
            >
              {kudosCount} kudos
            </span>
          </div>
          <div
            className={cn(
              "flex items-center gap-3",
              dark ? "text-slate-500" : "text-slate-400",
            )}
            aria-hidden="true"
          >
            <ThumbsUp className="h-4 w-4" />
            <Share2 className="h-4 w-4" />
          </div>
        </div>
      </div>
    </article>
  );
}
