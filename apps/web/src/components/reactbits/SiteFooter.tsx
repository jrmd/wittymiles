import type { FC } from "react";
import { motion, useReducedMotion } from "motion/react";

export interface SiteFooterProps {
  onNavigate: (route: "home" | "dashboard") => void;
}

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Adapted from ReactBits Pro footer-1 (@reactbits-pro/footer-1):
 * airy 4-column commercial footer styled in Alpine Emerald (#059669) + Deep Pine (#0B1F17).
 */
export const SiteFooter: FC<SiteFooterProps> = ({ onNavigate }) => {
  const reduce = useReducedMotion();

  const jumpToSection = (sectionId: string) => {
    const scroll = () => {
      const target = document.getElementById(sectionId);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    };
    if (window.location.pathname === "/dashboard") {
      onNavigate("home");
      window.setTimeout(scroll, 90);
    } else {
      scroll();
    }
  };

  return (
    <footer className="relative w-full overflow-hidden border-t border-[#E5E7EB] bg-white pt-16 pb-24 sm:pt-24 sm:pb-28">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.55, ease: EASE }}
          className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]"
        >
          {/* Brand column */}
          <div className="flex flex-col justify-between">
            <div>
              <button
                type="button"
                onClick={() => onNavigate("home")}
                className="inline-flex cursor-pointer items-center gap-2.5 rounded-lg text-left"
              >
                <span
                  aria-hidden="true"
                  className="inline-flex size-8 items-center justify-center rounded-lg bg-[#059669] text-white"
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
                <span className="font-display text-lg font-bold tracking-[-0.025em] text-[#0B1F17]">
                  WittyMiles
                </span>
              </button>
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#475569]">
                Automatic personality, speed roasts, and daily stats for your
                Strava activity descriptions.
              </p>
            </div>
            <p className="mt-8 text-xs font-medium text-[#475569]">
              Built for athletes on Strava. Not affiliated with Strava, Inc.
            </p>
          </div>

          {/* Column 2: Product */}
          <div className="border-t border-[#E5E7EB] pt-6 md:border-t-0 md:border-l md:pt-0 md:pl-8">
            <h3 className="text-sm font-semibold text-[#0B1F17]">Product</h3>
            <ul className="mt-4 space-y-3 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate("home")}
                  className="cursor-pointer text-[#475569] transition-colors duration-150 hover:text-[#059669]"
                >
                  Overview
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => jumpToSection("playground")}
                  className="cursor-pointer text-[#475569] transition-colors duration-150 hover:text-[#059669]"
                >
                  Live preview
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate("dashboard")}
                  className="cursor-pointer text-[#475569] transition-colors duration-150 hover:text-[#059669]"
                >
                  Dashboard
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => jumpToSection("pricing")}
                  className="cursor-pointer text-[#475569] transition-colors duration-150 hover:text-[#059669]"
                >
                  Pricing
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Modules */}
          <div className="border-t border-[#E5E7EB] pt-6 md:border-t-0 md:border-l md:pt-0 md:pl-8">
            <h3 className="text-sm font-semibold text-[#0B1F17]">Modules</h3>
            <ul className="mt-4 space-y-3 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => jumpToSection("modules")}
                  className="cursor-pointer text-[#475569] transition-colors duration-150 hover:text-[#059669]"
                >
                  Speed Roast
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => jumpToSection("modules")}
                  className="cursor-pointer text-[#475569] transition-colors duration-150 hover:text-[#059669]"
                >
                  Daily Miles
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => jumpToSection("modules")}
                  className="cursor-pointer text-[#475569] transition-colors duration-150 hover:text-[#059669]"
                >
                  Snack Math
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => jumpToSection("modules")}
                  className="cursor-pointer text-[#475569] transition-colors duration-150 hover:text-[#059669]"
                >
                  AI Titles
                </button>
              </li>
            </ul>
          </div>

          {/* Column 4: Account */}
          <div className="border-t border-[#E5E7EB] pt-6 md:border-t-0 md:border-l md:pt-0 md:pl-8">
            <h3 className="text-sm font-semibold text-[#0B1F17]">Athlete</h3>
            <ul className="mt-4 space-y-3 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate("dashboard")}
                  className="cursor-pointer text-[#475569] transition-colors duration-150 hover:text-[#059669]"
                >
                  Connect Strava
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate("dashboard")}
                  className="cursor-pointer text-[#475569] transition-colors duration-150 hover:text-[#059669]"
                >
                  Preferences
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => jumpToSection("pricing")}
                  className="cursor-pointer text-[#475569] transition-colors duration-150 hover:text-[#059669]"
                >
                  Pro plan
                </button>
              </li>
              <li className="text-[#475569]">Imperial & metric ready</li>
            </ul>
          </div>
        </motion.div>

        {/* Giant architectural background wordmark (footer-1 motif) */}
        <div
          aria-hidden="true"
          className="mt-16 overflow-hidden border-t border-[#E5E7EB] pt-6 select-none sm:mt-20 sm:pt-8"
        >
          <p className="font-display text-center text-[clamp(3.25rem,14.5vw,11.5rem)] leading-[0.88] font-bold tracking-[-0.045em] text-emerald-50">
            WittyMiles
          </p>
        </div>
      </div>
    </footer>
  );
};
