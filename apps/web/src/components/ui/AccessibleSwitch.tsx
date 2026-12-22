import { useId, type FC } from "react";
import { cn } from "@/lib/utils";

export type SwitchAccent = "emerald" | "cobalt" | "midnight";

export interface AccessibleSwitchProps {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  lockedLabel?: string;
  compact?: boolean;
  accent?: SwitchAccent;
  dark?: boolean;
  onChange: (checked: boolean) => void;
}

const CHECKED_TRACK_CLASSES: Record<SwitchAccent, string> = {
  emerald: "bg-emerald-600",
  cobalt: "bg-blue-600",
  midnight: "bg-teal-500",
};

const LOCKED_BADGE_CLASSES: Record<SwitchAccent, { light: string; dark: string }> = {
  emerald: {
    light: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80",
    dark: "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30",
  },
  cobalt: {
    light: "bg-blue-50 text-blue-700 ring-1 ring-blue-200/80",
    dark: "bg-blue-500/15 text-blue-300 ring-1 ring-blue-500/30",
  },
  midnight: {
    light: "bg-teal-50 text-teal-700 ring-1 ring-teal-200/80",
    dark: "bg-teal-500/15 text-teal-300 ring-1 ring-teal-500/30",
  },
};

export const AccessibleSwitch: FC<AccessibleSwitchProps> = ({
  id,
  label,
  description,
  checked,
  disabled = false,
  lockedLabel,
  compact = false,
  accent = "emerald",
  dark = false,
  onChange,
}) => {
  const descriptionId = useId();
  const badgeStyle = LOCKED_BADGE_CLASSES[accent][dark ? "dark" : "light"];

  return (
    <div
      className={cn(
        "flex items-start justify-between gap-4",
        compact ? "py-0.5" : "py-1",
        disabled && "opacity-75",
      )}
    >
      <div className="min-w-0 flex-1">
        <label
          htmlFor={id}
          className={cn(
            "inline-flex flex-wrap items-center gap-2 text-sm leading-snug font-semibold",
            dark ? "text-[#F8FAFC]" : "text-[#0F172A]",
            disabled ? "cursor-not-allowed" : "cursor-pointer",
          )}
        >
          <span>{label}</span>
          {lockedLabel ? (
            <span
              className={cn(
                "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold",
                badgeStyle,
              )}
            >
              {lockedLabel}
            </span>
          ) : null}
        </label>
        {description ? (
          <p
            id={descriptionId}
            className={cn(
              "leading-relaxed",
              dark ? "text-[#94A3B8]" : "text-[#475569]",
              compact ? "mt-0.5 text-xs" : "mt-1 text-sm",
            )}
          >
            {description}
          </p>
        ) : null}
      </div>

      <span className="relative inline-flex h-6 w-11 shrink-0 items-center">
        <input
          id={id}
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={disabled}
          aria-describedby={description ? descriptionId : undefined}
          onChange={(event) => onChange(event.currentTarget.checked)}
          className="peer absolute inset-0 z-10 m-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        />
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 peer-focus-visible:ring-2 peer-focus-visible:ring-offset-2 peer-disabled:opacity-50 forced-colors:border forced-colors:border-[ButtonText]",
            dark
              ? "peer-focus-visible:ring-teal-400 peer-focus-visible:ring-offset-[#070A0F]"
              : "peer-focus-visible:ring-[#0F172A] peer-focus-visible:ring-offset-white",
            checked
              ? CHECKED_TRACK_CLASSES[accent]
              : dark
                ? "bg-slate-700"
                : "bg-slate-200",
          )}
        >
          <span
            className={cn(
              "pointer-events-none inline-block size-5 rounded-full bg-white shadow-sm ring-1 ring-slate-900/10 transition-transform duration-200 forced-colors:bg-[ButtonText]",
              checked ? "translate-x-[1.375rem]" : "translate-x-0.5",
            )}
          />
        </span>
      </span>
    </div>
  );
};
