import { useRef, type CSSProperties, type FC, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";

export type TabsAccent = "emerald" | "cobalt" | "midnight";

export interface AccessibleTabItem {
  id: string;
  label: string;
}

export interface AccessibleTabsProps {
  label: string;
  tabs: Array<AccessibleTabItem>;
  activeId: string;
  variant?: "pills" | "underline";
  accent?: TabsAccent;
  dark?: boolean;
  onChange: (id: string) => void;
}

const UNDERLINE_ACCENT_HEX: Record<TabsAccent, { light: string; dark: string }> = {
  emerald: { light: "#059669", dark: "#34D399" },
  cobalt: { light: "#2563EB", dark: "#60A5FA" },
  midnight: { light: "#0D9488", dark: "#2DD4BF" },
};

const ACTIVE_PILL_CLASSES: Record<TabsAccent, { light: string; dark: string }> = {
  emerald: {
    light: "bg-white text-[#0B1F17] shadow-sm ring-1 ring-emerald-600/20",
    dark: "bg-emerald-500/20 text-emerald-200 shadow-sm ring-1 ring-emerald-400/40",
  },
  cobalt: {
    light: "bg-white text-[#0F172A] shadow-sm ring-1 ring-blue-600/20",
    dark: "bg-blue-500/20 text-blue-200 shadow-sm ring-1 ring-blue-400/40",
  },
  midnight: {
    light: "bg-white text-[#0F172A] shadow-sm ring-1 ring-teal-600/25",
    dark: "bg-teal-400/20 text-teal-200 shadow-sm ring-1 ring-teal-400/45",
  },
};

const ACTIVE_UNDERLINE_TEXT_CLASSES: Record<
  TabsAccent,
  { light: string; dark: string }
> = {
  emerald: { light: "text-[#0B1F17]", dark: "text-white" },
  cobalt: { light: "text-[#0F172A]", dark: "text-white" },
  midnight: { light: "text-[#0F172A]", dark: "text-teal-200" },
};

export const AccessibleTabs: FC<AccessibleTabsProps> = ({
  label,
  tabs,
  activeId,
  variant = "pills",
  accent = "emerald",
  dark = false,
  onChange,
}) => {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activateAt = (index: number) => {
    const target = tabs[index];
    if (!target) return;
    onChange(target.id);
    const button = tabRefs.current[index];
    if (button) {
      button.focus();
      button.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  };

  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (tabs.length === 0) return;

    switch (event.key) {
      case "ArrowRight": {
        event.preventDefault();
        activateAt((index + 1) % tabs.length);
        break;
      }
      case "ArrowLeft": {
        event.preventDefault();
        activateAt((index - 1 + tabs.length) % tabs.length);
        break;
      }
      case "Home": {
        event.preventDefault();
        activateAt(0);
        break;
      }
      case "End": {
        event.preventDefault();
        activateAt(tabs.length - 1);
        break;
      }
      default:
        break;
    }
  };

  if (variant === "underline") {
    const underlineStyle = {
      "--wm-tab-accent": UNDERLINE_ACCENT_HEX[accent][dark ? "dark" : "light"],
    } as CSSProperties;

    return (
      <div
        role="tablist"
        aria-label={label}
        style={underlineStyle}
        className={cn(
          "wm-tablist-scroll flex flex-nowrap items-center gap-1 border-b",
          dark ? "border-white/10" : "border-[#E5E7EB]",
        )}
      >
        {tabs.map((tab, index) => {
          const isSelected = tab.id === activeId;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={`wm-tab-${tab.id}`}
              aria-selected={isSelected}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => activateAt(index)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={cn(
                "wm-tab wm-tab-underline cursor-pointer whitespace-nowrap px-3.5 py-2.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset",
                dark
                  ? "focus-visible:ring-teal-400"
                  : "focus-visible:ring-[#0F172A]",
                isSelected
                  ? ACTIVE_UNDERLINE_TEXT_CLASSES[accent][dark ? "dark" : "light"]
                  : dark
                    ? "text-[#94A3B8] hover:text-white"
                    : "text-[#475569] hover:text-[#0F172A]",
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn(
        "wm-tablist-scroll inline-flex max-w-full flex-nowrap items-center gap-1 rounded-full p-1",
        dark ? "border border-white/10 bg-[#111621]" : "bg-slate-100",
      )}
    >
      {tabs.map((tab, index) => {
        const isSelected = tab.id === activeId;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            type="button"
            role="tab"
            id={`wm-tab-${tab.id}`}
            aria-selected={isSelected}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => activateAt(index)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              "wm-tab cursor-pointer whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 forced-colors:aria-selected:outline-2",
              dark
                ? "focus-visible:ring-teal-400 focus-visible:ring-offset-[#070A0F]"
                : "focus-visible:ring-[#0F172A] focus-visible:ring-offset-slate-100",
              isSelected
                ? ACTIVE_PILL_CLASSES[accent][dark ? "dark" : "light"]
                : dark
                  ? "text-[#94A3B8] hover:text-white"
                  : "text-slate-600 hover:text-[#0F172A]",
            )}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
};
