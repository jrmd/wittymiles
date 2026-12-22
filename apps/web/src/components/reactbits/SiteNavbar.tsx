import { useEffect, useState, type FC } from "react";
import { Menu, X } from "lucide-react";
import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogTrigger,
} from "@ui-sdk/react/dialog";
import { cn } from "@/lib/utils";

export interface SiteNavbarProps {
  activeRoute: "home" | "dashboard";
  overDarkHero?: boolean;
  onNavigate: (route: "home" | "dashboard") => void;
  onTryPlayground: () => void;
}

/**
 * Adapted from ReactBits Pro navbar-4 (@reactbits-pro/navbar-4),
 * retaining @ui-sdk/react/dialog mobile drawer accessibility and
 * styled in Alpine Emerald (#059669) + Deep Pine (#0B1F17).
 */
export const SiteNavbar: FC<SiteNavbarProps> = ({
  activeRoute,
  overDarkHero = false,
  onNavigate,
  onTryPlayground,
}) => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isDark = overDarkHero && !scrolled;

  const handleNavigate = (route: "home" | "dashboard") => {
    setMobileOpen(false);
    onNavigate(route);
  };

  const handleTryPlayground = () => {
    setMobileOpen(false);
    onTryPlayground();
  };

  return (
    <Dialog
      open={mobileOpen}
      onOpenChange={setMobileOpen}
      modal="trap-focus"
      closeOnOutsidePress
    >
      <header
        className={cn(
          "sticky top-0 z-50 w-full transition-[background-color,border-color,color] duration-200",
          isDark
            ? "border-b border-white/[0.08] bg-[#070A0F]/75 backdrop-blur-md"
            : "border-b border-[#E5E7EB]/80 bg-white/90 backdrop-blur-md",
        )}
      >
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => handleNavigate("home")}
            className={cn(
              "inline-flex shrink-0 cursor-pointer items-center gap-2.5 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
              isDark
                ? "focus-visible:ring-white focus-visible:ring-offset-[#070A0F]"
                : "focus-visible:ring-[#059669] focus-visible:ring-offset-white",
            )}
          >
            <span
              aria-hidden="true"
              className="inline-flex size-8 items-center justify-center rounded-lg bg-[#059669] text-white shadow-sm"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M2.5 11.2L5.5 4.8L8 9.4L10.5 4.8L13.5 11.2"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span
              className={cn(
                "font-display text-lg font-bold tracking-[-0.025em] transition-colors duration-200",
                isDark ? "text-white" : "text-[#0B1F17]",
              )}
            >
              WittyMiles
            </span>
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 md:flex"
          >
            <button
              type="button"
              onClick={() => handleNavigate("home")}
              aria-current={activeRoute === "home" ? "page" : undefined}
              className={cn(
                "cursor-pointer whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-[color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
                isDark
                  ? activeRoute === "home"
                    ? "bg-white/12 text-white focus-visible:ring-white focus-visible:ring-offset-[#070A0F]"
                    : "text-slate-300 hover:bg-white/[0.07] hover:text-white focus-visible:ring-white focus-visible:ring-offset-[#070A0F]"
                  : activeRoute === "home"
                    ? "bg-[#ECFDF5] text-[#0B1F17] focus-visible:ring-[#059669] focus-visible:ring-offset-white"
                    : "text-[#475569] hover:bg-slate-100/80 hover:text-[#0B1F17] focus-visible:ring-[#059669] focus-visible:ring-offset-white",
              )}
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => handleNavigate("dashboard")}
              aria-current={activeRoute === "dashboard" ? "page" : undefined}
              className={cn(
                "cursor-pointer whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-[color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
                isDark
                  ? activeRoute === "dashboard"
                    ? "bg-white/12 text-white focus-visible:ring-white focus-visible:ring-offset-[#070A0F]"
                    : "text-slate-300 hover:bg-white/[0.07] hover:text-white focus-visible:ring-white focus-visible:ring-offset-[#070A0F]"
                  : activeRoute === "dashboard"
                    ? "bg-[#ECFDF5] text-[#0B1F17] focus-visible:ring-[#059669] focus-visible:ring-offset-white"
                    : "text-[#475569] hover:bg-slate-100/80 hover:text-[#0B1F17] focus-visible:ring-[#059669] focus-visible:ring-offset-white",
              )}
            >
              Dashboard
            </button>
          </nav>

          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={handleTryPlayground}
              className={cn(
                "hidden h-10 cursor-pointer items-center justify-center whitespace-nowrap rounded-full bg-[#059669] px-5 text-sm font-semibold text-white shadow-sm transition-[background-color,transform] duration-150 hover:bg-[#047857] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 sm:inline-flex",
                isDark
                  ? "focus-visible:ring-white focus-visible:ring-offset-[#070A0F]"
                  : "focus-visible:ring-[#059669] focus-visible:ring-offset-white",
              )}
            >
              Try live preview
            </button>

            <DialogTrigger
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              className={cn(
                "inline-flex size-10 cursor-pointer items-center justify-center rounded-full border transition-[background-color,border-color,color] duration-150 md:hidden",
                isDark
                  ? "border-white/15 bg-white/[0.06] text-white hover:bg-white/12"
                  : "border-[#E5E7EB] bg-white text-[#0B1F17] hover:bg-[#F6F8F7]",
              )}
            >
              {mobileOpen ? (
                <X className="size-5" aria-hidden="true" />
              ) : (
                <Menu className="size-5" aria-hidden="true" />
              )}
            </DialogTrigger>
          </div>
        </div>
      </header>

      <DialogBackdrop className="fixed inset-x-0 top-16 bottom-0 z-30 bg-[#070A0F]/40 backdrop-blur-[2px] md:hidden" />
      <DialogContent
        inline
        aria-label="Mobile navigation menu"
        className={cn(
          "fixed inset-x-0 top-16 z-50 border-b p-4 shadow-xl md:hidden",
          isDark
            ? "border-white/10 bg-[#070A0F] text-white"
            : "border-[#E5E7EB] bg-white text-[#0B1F17]",
        )}
      >
        <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => handleNavigate("home")}
            aria-current={activeRoute === "home" ? "page" : undefined}
            className={cn(
              "flex h-11 cursor-pointer items-center rounded-xl px-4 text-left text-base font-medium transition-[background-color,color] duration-150",
              isDark
                ? activeRoute === "home"
                  ? "bg-white/12 text-white"
                  : "text-slate-300 hover:bg-white/[0.07] hover:text-white"
                : activeRoute === "home"
                  ? "bg-[#ECFDF5] text-[#0B1F17]"
                  : "text-[#475569] hover:bg-slate-100/80 hover:text-[#0B1F17]",
            )}
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => handleNavigate("dashboard")}
            aria-current={activeRoute === "dashboard" ? "page" : undefined}
            className={cn(
              "flex h-11 cursor-pointer items-center rounded-xl px-4 text-left text-base font-medium transition-[background-color,color] duration-150",
              isDark
                ? activeRoute === "dashboard"
                  ? "bg-white/12 text-white"
                  : "text-slate-300 hover:bg-white/[0.07] hover:text-white"
                : activeRoute === "dashboard"
                  ? "bg-[#ECFDF5] text-[#0B1F17]"
                  : "text-[#475569] hover:bg-slate-100/80 hover:text-[#0B1F17]",
            )}
          >
            Dashboard
          </button>
          <div
            className={cn(
              "mt-3 border-t pt-3",
              isDark ? "border-white/10" : "border-[#E5E7EB]",
            )}
          >
            <button
              type="button"
              onClick={handleTryPlayground}
              className="flex h-11 w-full cursor-pointer items-center justify-center rounded-full bg-[#059669] px-5 text-base font-semibold text-white transition-colors duration-150 hover:bg-[#047857]"
            >
              Try live preview
            </button>
          </div>
        </nav>
      </DialogContent>
    </Dialog>
  );
};
