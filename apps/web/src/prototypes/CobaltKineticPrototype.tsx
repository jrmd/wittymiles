"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useReducedMotion,
  type Variants,
} from "motion/react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarRange,
  Check,
  CloudRain,
  Cookie,
  Flame,
  Gauge,
  Menu,
  Mountain,
  Route,
  Sparkles,
  Target,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import {
  DEFAULT_FREE_PROFILE,
  DEFAULT_PRO_PROFILE,
  SAMPLE_ACTIVITIES,
  spruceActivity,
  type SpruceModuleId,
  type SpruceTone,
} from "@wittymiles/shared";
import { SprucePlayground } from "@/components/playground/SprucePlayground";
import type { PrototypePageProps } from "@/prototypes/types";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface MarqueeCardData {
  id: string;
  tag: string;
  toneLabel: string;
  title: string;
  body: string;
  meta: string;
  accent: "cobalt" | "sky";
  icon: LucideIcon;
}

function buildSectionMap(
  presetIndex: number,
  tone: SpruceTone,
  plan: "free" | "pro",
) {
  const preset = SAMPLE_ACTIVITIES[presetIndex] ?? SAMPLE_ACTIVITIES[0];
  if (!preset) return null;
  const baseProfile =
    plan === "pro" ? DEFAULT_PRO_PROFILE : DEFAULT_FREE_PROFILE;
  const result = spruceActivity({
    activity: preset.activity,
    profile: { ...baseProfile, tone },
    plan,
  });
  const byId = new Map<SpruceModuleId, string>();
  for (const section of result.sections) {
    byId.set(section.moduleId, section.text);
  }
  return { preset, result, byId };
}

function formatMiles(meters: number): string {
  return (meters / 1609.344).toFixed(1);
}

function useCountUp(target: number, active: boolean, reduce: boolean) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!active || reduce) return;
    const controls = animate(0, target, {
      duration: 1.3,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setValue(Math.round(latest)),
    });
    return () => controls.stop();
  }, [active, reduce, target]);
  return reduce ? target : value;
}

function WittyLogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <img
      src="/logo.svg"
      alt=""
      aria-hidden="true"
      className={`shrink-0 object-contain ${className}`}
    />
  );
}

/* -------------------------------------------------------------------------- */
/* Section 2: Hero (adapted from hero-10.tsx)                                 */
/* -------------------------------------------------------------------------- */

function CobaltHero({ onTryPreview }: { onTryPreview: () => void }) {
  const reduce = !!useReducedMotion();

  const heroData = useMemo(() => {
    const coffeeFree = buildSectionMap(0, "roast", "free");
    const coffeePro = buildSectionMap(0, "roast", "pro");
    const tempoPro = buildSectionMap(1, "wholesome", "pro");

    const roastText =
      coffeeFree?.byId.get("speed_roast") ??
      "3.1x slower than an aardvark, 40.5x faster than a giant tortoise. (8.1 mph max)";
    const dailyTotal =
      coffeeFree?.byId.get("daily_miles") ??
      "Today: 4.8 mi (1.5 mi earlier + 3.3 mi here).";
    const verseText =
      tempoPro?.byId.get("bible_verse") ??
      '"Those who hope in the Lord will renew their strength. They will soar on wings like eagles; they will run and not grow weary, they will walk and not be faint." (Isaiah 40:31)';
    const calorieText =
      coffeePro?.byId.get("calorie_translator") ??
      "~185 kcal burned, about 0.7 glazed donuts.";
    const customFooter =
      coffeePro?.byId.get("custom_signoff") ?? "Miles before emails.";

    const coffeeMeters = coffeeFree?.preset.activity.distanceMeters ?? 5310;
    const beforeMeters =
      coffeeFree?.preset.activity.dailyDistanceBeforeMeters ?? 2414;
    const combinedMiles = formatMiles(coffeeMeters + beforeMeters);

    return {
      roastText,
      dailyTotal,
      verseText,
      calorieText,
      customFooter,
      combinedMiles,
    };
  }, []);

  const rise = (delay: number) => ({
    initial: { opacity: 0, y: reduce ? 0 : 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6, ease: EASE, delay },
  });

  const stackCards = [
    {
      id: "speed-roast",
      rotate: -10,
      translateY: 44,
      zClass: "z-10",
      badge: "Animal Speed Roast",
      metric: "8.1 mph",
      icon: Flame,
      accentBg: "bg-[#EFF6FF] text-[#2563EB]",
      borderClass: "border-slate-200 bg-white",
      body: heroData.roastText,
      footer: "75+ animal comparisons • Roast tone",
    },
    {
      id: "daily-verse",
      rotate: 0,
      translateY: 0,
      zClass: "z-20",
      badge: "Verse + Daily Miles",
      metric: `${heroData.combinedMiles} mi`,
      icon: BookOpen,
      accentBg: "bg-[#2563EB] text-white",
      borderClass:
        "border-[#2563EB]/25 bg-white shadow-[0_24px_60px_-18px_rgba(37,99,235,0.28)]",
      body: heroData.verseText,
      subLine: heroData.dailyTotal,
      footer: "Morning scripture • Synced automatically",
    },
    {
      id: "snack-math",
      rotate: 10,
      translateY: 44,
      zClass: "z-10",
      badge: "Snack Math • Pro",
      metric: "Hide watermark",
      icon: Cookie,
      accentBg: "bg-[#E0F2FE] text-[#0284C7]",
      borderClass: "border-slate-200 bg-white",
      body: heroData.calorieText,
      subLine: `Footer: "${heroData.customFooter}"`,
      footer: "Clean Pro card • Custom sign-off",
    },
  ];

  return (
    <section
      id="top"
      className="relative flex w-full items-center overflow-hidden bg-white px-4 pb-8 pt-28 sm:px-6 sm:pb-12 sm:pt-32 lg:px-8 lg:pt-36"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(ellipse_65%_55%_at_50%_0%,rgba(37,99,235,0.09),rgba(2,132,199,0.04)_45%,transparent_75%)]"
      />

      <div className="relative z-10 mx-auto w-full max-w-[1400px]">
        <div className="mb-12 flex flex-col items-center text-center sm:mb-16 lg:mb-20">
          <motion.h1
            {...rise(0)}
            className="font-jakarta max-w-4xl text-balance text-4xl font-bold leading-[1.03] tracking-[-0.03em] text-[#0F172A] sm:text-6xl lg:text-7xl"
          >
            Every workout deserves a{" "}
            <span className="bg-gradient-to-r from-[#2563EB] to-[#0284C7] bg-clip-text text-transparent">
              real story.
            </span>
          </motion.h1>

          <motion.p
            {...rise(0.08)}
            className="mt-6 max-w-xl text-base leading-relaxed text-[#475569] sm:text-lg"
          >
            Turn plain uploads like &ldquo;Morning Ride&rdquo; into animal
            speed roasts, daily and yearly goal progress, scripture, donut math,
            and clean Pro sign-offs inside Strava.
          </motion.p>

          <motion.div
            {...rise(0.14)}
            className="mt-8 flex flex-wrap items-center justify-center gap-3"
          >
            <button
              type="button"
              onClick={onTryPreview}
              className="group inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#2563EB] px-7 text-sm font-semibold text-white shadow-[0_10px_28px_-8px_rgba(37,99,235,0.65)] transition-[background-color,box-shadow,transform] duration-200 hover:bg-[#1D4ED8] hover:shadow-[0_14px_32px_-8px_rgba(29,78,216,0.72)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
            >
              Try live preview
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                strokeWidth={2}
              />
            </button>
          </motion.div>
        </div>

        {/* Hero-10 signature horizon arc + 3 fanned animated cards */}
        <div className="relative pt-4 sm:pt-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-[76%] z-0 aspect-square w-[250%] -translate-x-1/2 rounded-full bg-[#F8FAFC] ring-1 ring-slate-200/90 sm:top-[58%] sm:w-[190%]"
          />

          <div className="relative z-10 mx-auto flex max-w-5xl flex-col items-center justify-center gap-4 pb-6 md:flex-row md:items-end md:gap-0 md:-space-x-8 lg:-space-x-10">
            {stackCards.map((card, index) => {
              const Icon = card.icon;
              return (
                <motion.article
                  key={card.id}
                  initial={{
                    opacity: 0,
                    y: reduce ? card.translateY : 76,
                    rotate: reduce ? card.rotate : 0,
                  }}
                  animate={{
                    opacity: 1,
                    y: card.translateY,
                    rotate: card.rotate,
                  }}
                  whileHover={
                    reduce
                      ? undefined
                      : {
                          y: card.translateY - 14,
                          rotate: card.rotate * 0.4,
                          transition: {
                            type: "spring",
                            stiffness: 400,
                            damping: 25,
                          },
                        }
                  }
                  transition={{
                    duration: 0.72,
                    delay: 0.28 + index * 0.09,
                    ease: EASE,
                  }}
                  className={`relative flex w-full max-w-[330px] origin-bottom flex-col justify-between rounded-3xl border p-6 shadow-[0_14px_40px_-16px_rgba(15,23,42,0.14)] md:min-h-[270px] md:w-[310px] lg:min-h-[290px] lg:w-[340px] ${card.zClass} ${card.borderClass}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${card.accentBg}`}
                      >
                        <Icon className="h-3.5 w-3.5" strokeWidth={2.2} />
                        {card.badge}
                      </span>
                      <span className="font-jakarta text-sm font-bold tabular-nums text-[#0F172A]">
                        {card.metric}
                      </span>
                    </div>

                    <p className="mt-5 text-sm font-medium leading-relaxed text-[#0F172A]">
                      {card.body}
                    </p>

                    {card.subLine && (
                      <p className="mt-3 rounded-xl border border-slate-100 bg-[#F8FAFC] px-3 py-2 text-xs leading-relaxed text-[#475569]">
                        {card.subLine}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 text-[11px] font-medium text-[#475569]">
                    <span>{card.footer}</span>
                    <span className="inline-flex h-2 w-2 rounded-full bg-[#2563EB]" />
                  </div>
                </motion.article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Section 3: Opposite-Scrolling Marquees (adapted from features-3.tsx)       */
/* -------------------------------------------------------------------------- */

function FeedMarqueeSection() {
  const row1Ref = useRef<HTMLDivElement>(null);
  const row2Ref = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);
  const reduce = !!useReducedMotion();

  const { row1, row2 } = useMemo(() => {
    const coffeeRoast = buildSectionMap(0, "roast", "pro");
    const tempoHype = buildSectionMap(1, "hype", "pro");
    const rainyDryWit = buildSectionMap(2, "dry_wit", "pro");
    const centuryChaotic = buildSectionMap(3, "chaotic", "pro");
    const tempoWholesome = buildSectionMap(1, "wholesome", "pro");

    const topRow: MarqueeCardData[] = [
      {
        id: "roast-speed",
        tag: "Animal Speed Roast",
        toneLabel: "75+ animals",
        title: "8.1 mph max velocity",
        body:
          coffeeRoast?.byId.get("speed_roast") ??
          "3.1x slower than an aardvark, 40.5x faster than a giant tortoise.",
        meta: "Slow Coffee Spin • 3.3 mi",
        accent: "cobalt",
        icon: Flame,
      },
      {
        id: "daily-active-goal",
        tag: "Daily Active Goal",
        toneLabel: "Free",
        title: "Distance or minutes target",
        body:
          coffeeRoast?.byId.get("daily_active_goal") ??
          "4.8 / 5.0 mi today (96%). One brisk walk from green.",
        meta: "Customizable daily target",
        accent: "sky",
        icon: Target,
      },
      {
        id: "hype-title",
        tag: "Title Sprucer",
        toneLabel: "Hype",
        title: tempoHype?.result.title ?? "Main Character Energy | Lunch Tempo Run",
        body:
          tempoHype?.byId.get("effort_verdict") ??
          "Honest tempo work (168 bpm avg, 96% moving).",
        meta: "Lunch Tempo Run • 6.5 mi",
        accent: "cobalt",
        icon: Sparkles,
      },
      {
        id: "bible-verse",
        tag: "Daily Bible Verse",
        toneLabel: "Wholesome",
        title: "Scripture for the road",
        body:
          tempoWholesome?.byId.get("bible_verse") ??
          '"Those who hope in the Lord will renew their strength. They will soar on wings like eagles; they will run and not grow weary, they will walk and not be faint." (Isaiah 40:31)',
        meta: "Deterministic daily pick",
        accent: "sky",
        icon: BookOpen,
      },
      {
        id: "weather-alibi",
        tag: "Weather Excuse",
        toneLabel: "Dry Wit",
        title: "Certified wind & rain alibi",
        body:
          rainyDryWit?.byId.get("weather_excuse") ??
          "48 F, steady rain, 26 km/h wind. Bonus grit credited.",
        meta: "Evening Commute • 8.0 mi",
        accent: "cobalt",
        icon: CloudRain,
      },
    ];

    const bottomRow: MarqueeCardData[] = [
      {
        id: "yearly-goal",
        tag: "Yearly Goal",
        toneLabel: "Free",
        title: "Live annual progress bar",
        body:
          coffeeRoast?.byId.get("yearly_goal") ??
          "642.0 / 1,200.0 mi (54%). Ahead of pace.",
        meta: "Synced on every upload",
        accent: "cobalt",
        icon: CalendarRange,
      },
      {
        id: "ytd-counter",
        tag: "YTD Counter",
        toneLabel: "Free",
        title: "Season totals at a glance",
        body:
          coffeeRoast?.byId.get("ytd_counter") ??
          "645.3 mi across 54 activities (+18,420 ft).",
        meta: "Automatic running tally",
        accent: "sky",
        icon: Gauge,
      },
      {
        id: "gear-nudge",
        tag: "Gear Nudge",
        toneLabel: "Pro Module",
        title: "Shoe rotation check-in",
        body:
          tempoHype?.byId.get("gear_nudge") ??
          "Pegasus 41 at 342.0 mi. Rotate near 400 mi.",
        meta: "Pegasus 41 • Active gear",
        accent: "cobalt",
        icon: Wrench,
      },
      {
        id: "donut-math",
        tag: "Calorie Translator",
        toneLabel: "Snack Math",
        title: "Post-ride bakery audit",
        body:
          centuryChaotic?.byId.get("calorie_translator") ??
          "~3,840 kcal burned on a Saturday century.",
        meta: "Saturday Century • 100.0 mi",
        accent: "sky",
        icon: Cookie,
      },
      {
        id: "elevation-check",
        tag: "Elevation Reality Check",
        toneLabel: "Stats",
        title: "Stairs you didn't ask for",
        body:
          tempoHype?.byId.get("elevation_reality_check") ??
          "938 ft climbed (~94 flights of stairs).",
        meta: "Hilly Tempo Run • +938 ft",
        accent: "cobalt",
        icon: Mountain,
      },
      {
        id: "streak-ytd",
        tag: "Streak & YTD",
        toneLabel: "Consistency",
        title: "Momentum on autopilot",
        body:
          rainyDryWit?.byId.get("streak_and_ytd") ??
          "9-day streak alive. YTD synced.",
        meta: "Daily habit tracker",
        accent: "sky",
        icon: Route,
      },
    ];

    return { row1: topRow, row2: bottomRow };
  }, []);

  useEffect(() => {
    const track1 = row1Ref.current;
    const track2 = row2Ref.current;
    if (!track1 || !track2 || reduce) return;

    let frame = 0;
    let progress1 = 0;
    let progress2 = 50;

    const tick = () => {
      if (!pausedRef.current) {
        progress1 += 0.022;
        if (progress1 >= 50) progress1 = 0;
        progress2 -= 0.022;
        if (progress2 <= 0) progress2 = 50;
      }
      track1.style.transform = `translate3d(-${progress1}%, 0, 0)`;
      track2.style.transform = `translate3d(-${progress2}%, 0, 0)`;
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reduce]);

  const features = [
    { icon: Flame, label: "75+ animal speed roasts across 5 tones" },
    { icon: Target, label: "Daily Active Goal, Yearly Goal & YTD Counter free" },
    { icon: BookOpen, label: "Same uplifting verse for every athlete daily" },
    { icon: Gauge, label: "Instant updates inside your Strava feed" },
  ];

  const renderCard = (item: MarqueeCardData, key: string) => {
    const Icon = item.icon;
    const badgeClass =
      item.accent === "cobalt"
        ? "bg-[#EFF6FF] text-[#2563EB] border-[#2563EB]/15"
        : "bg-[#E0F2FE] text-[#0284C7] border-[#0284C7]/15";
    return (
      <div
        key={key}
        className="w-[310px] shrink-0 pr-4 sm:w-[350px] sm:pr-5"
      >
        <article className="flex h-full min-h-[192px] flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.12)] transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-[#2563EB]/40 hover:shadow-[0_14px_30px_-14px_rgba(37,99,235,0.22)]">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badgeClass}`}
              >
                <Icon className="h-3 w-3" strokeWidth={2.2} />
                {item.tag}
              </span>
              <span className="text-[11px] font-medium text-slate-400">
                {item.toneLabel}
              </span>
            </div>

            <h3 className="font-jakarta mt-3 text-[15px] font-bold tracking-tight text-[#0F172A]">
              {item.title}
            </h3>

            <p className="mt-2 text-[13px] leading-relaxed text-[#475569]">
              {item.body}
            </p>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] font-medium text-slate-500">
            <span>{item.meta}</span>
            <span className="text-[#2563EB]">Live output</span>
          </div>
        </article>
      </div>
    );
  };

  return (
    <section
      id="feed"
      className="relative w-full overflow-hidden border-y border-slate-200/70 bg-[#F8FAFC] py-20 sm:py-24 lg:py-28"
    >
      <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <motion.div
            initial={{ opacity: 0, y: reduce ? 0 : 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.6, ease: EASE }}
            className="max-w-2xl"
          >
            <h2 className="font-jakarta text-balance text-3xl font-bold leading-[1.08] tracking-[-0.025em] text-[#0F172A] sm:text-4xl lg:text-5xl">
              Fifteen witty modules, zero awkward templates.
            </h2>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#475569]">
              Every line below is generated directly by the WittyMiles engine
              from real sample activities. Hover any strip to pause and read.
            </p>
          </motion.div>

          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:max-w-md">
            {features.map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.label}
                  className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                    <Icon className="h-4 w-4" strokeWidth={2} />
                  </span>
                  <span className="text-xs font-medium leading-snug text-[#0F172A]">
                    {item.label}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Dual opposite-scrolling marquees with pause-on-hover */}
      <div
        className="relative mt-12 space-y-4 sm:mt-14 sm:space-y-5"
        onMouseEnter={() => {
          pausedRef.current = true;
        }}
        onMouseLeave={() => {
          pausedRef.current = false;
        }}
      >
        {/* Edge fade masks */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-[#F8FAFC] to-transparent sm:w-28"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-[#F8FAFC] to-transparent sm:w-28"
        />

        <div className="overflow-hidden">
          <div ref={row1Ref} className="flex w-max will-change-transform">
            {[...row1, ...row1].map((card, index) =>
              renderCard(card, `row1-${card.id}-${index}`),
            )}
          </div>
        </div>

        <div className="overflow-hidden">
          <div
            ref={row2Ref}
            className="flex w-max will-change-transform"
            style={{ transform: "translate3d(-50%, 0, 0)" }}
          >
            {[...row2, ...row2].map((card, index) =>
              renderCard(card, `row2-${card.id}-${index}`),
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Section 4: Bento Analytics & Hub (adapted from bento-2.tsx + bento-1.tsx)  */
/* -------------------------------------------------------------------------- */

type ChartStop = { x: number; y: number; label: string };
type ChartDataset = {
  tab: string;
  metric: string;
  value: number;
  suffix: string;
  delta: string;
  compare: string;
  line: string;
  stops: [ChartStop, ChartStop, ChartStop, ChartStop];
};

const ANALYTICS_DATASETS: [ChartDataset, ChartDataset, ChartDataset] = [
  {
    tab: "Miles",
    metric: "Weekly miles banked",
    value: 124,
    suffix: " mi",
    delta: "28%",
    compare: "vs 97 mi last week",
    line: "M0 98 C30 96 44 88 70 84 S118 78 140 70 S190 62 220 50 S270 44 300 34 S350 24 400 16",
    stops: [
      { x: 70, y: 84, label: "32 mi" },
      { x: 140, y: 70, label: "61 mi" },
      { x: 220, y: 50, label: "89 mi" },
      { x: 300, y: 34, label: "124 mi" },
    ],
  },
  {
    tab: "Spruces",
    metric: "Activities spruced",
    value: 2840,
    suffix: "",
    delta: "42%",
    compare: "vs 2,001 last month",
    line: "M0 90 C40 92 60 70 90 74 S140 92 170 76 S220 40 260 46 S320 52 400 20",
    stops: [
      { x: 90, y: 74, label: "1,120" },
      { x: 170, y: 76, label: "1,540" },
      { x: 260, y: 46, label: "2,290" },
      { x: 340, y: 32, label: "2,840" },
    ],
  },
  {
    tab: "Streak",
    metric: "Active day streak",
    value: 21,
    suffix: " days",
    delta: "6d",
    compare: "longest block this year",
    line: "M0 78 C35 68 55 92 85 82 S135 44 165 56 S215 74 255 52 S325 28 400 26",
    stops: [
      { x: 85, y: 82, label: "Day 6" },
      { x: 165, y: 56, label: "Day 11" },
      { x: 255, y: 52, label: "Day 16" },
      { x: 335, y: 32, label: "Day 21" },
    ],
  },
];

const MODULE_SHARES = [
  { label: "Speed Roast", share: 88 },
  { label: "Daily Bible Verse", share: 74 },
  { label: "Calorie Translator", share: 62 },
];

const FOOTER_STATS = [
  { label: "Weekly mi", value: "124.2", bars: [42, 58, 52, 74, 66, 86, 78, 96] },
  { label: "Pro clean", value: "100%", bars: [68, 74, 78, 84, 88, 92, 96, 100] },
  { label: "Avg. sync", value: "1.4s", bars: [72, 60, 56, 48, 44, 40, 38, 34] },
];

const pct = (n: number, of: number) => `${(n / of) * 100}%`;

function BentoAnalyticsCard() {
  const areaId = useId();
  const reduce = !!useReducedMotion();
  const [inView, setInView] = useState(false);
  const [tab, setTab] = useState<0 | 1 | 2>(0);
  const [pinned, setPinned] = useState<number | null>(null);
  const [liveTick, setLiveTick] = useState(0);

  const data = ANALYTICS_DATASETS[tab];
  const count = useCountUp(data.value, inView, reduce);

  useEffect(() => {
    if (!inView || reduce) return;
    const id = window.setInterval(() => {
      setLiveTick((n) => n + 1);
    }, 3200);
    return () => window.clearInterval(id);
  }, [inView, reduce]);

  const tour = [...data.stops, data.stops[0]];
  const cycle = {
    duration: 9,
    repeat: Infinity,
    ease: "easeInOut" as const,
    times: [0, 0.3, 0.55, 0.8, 1],
  };

  const stop =
    pinned === null ? null : (data.stops[pinned] ?? data.stops[0]);

  const markerTarget =
    stop === null
      ? reduce
        ? undefined
        : {
            left: tour.map((p) => pct(p.x, 400)),
            top: tour.map((p) => pct(p.y, 120)),
          }
      : { left: pct(stop.x, 400), top: pct(stop.y, 120) };

  const markerTransition = stop === null ? cycle : { duration: 0.32, ease: EASE };

  const pinFromPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 400;
    let nearest = 0;
    let bestDist = Math.abs(data.stops[0].x - x);
    for (let i = 1; i < data.stops.length; i++) {
      const candidate = data.stops[i];
      if (!candidate) continue;
      const dist = Math.abs(candidate.x - x);
      if (dist < bestDist) {
        bestDist = dist;
        nearest = i;
      }
    }
    setPinned(nearest);
  };

  const displayedValue =
    tab === 1 ? count + liveTick : count;

  return (
    <article className="flex h-full min-h-[470px] w-full flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_12px_36px_-22px_rgba(15,23,42,0.16)]">
      <div className="@container relative min-h-[340px] flex-1 overflow-hidden p-3 sm:p-4">
        <motion.div
          initial={{ opacity: 0, y: reduce ? 0 : 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          onViewportEnter={() => setInView(true)}
          transition={{ duration: 0.7, ease: EASE }}
          className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-[#F8FAFC]/60"
        >
          {/* Top chrome bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <WittyLogoMark className="h-6 w-6 rounded-lg" />
              <div className="leading-tight">
                <p className="font-jakarta truncate text-xs font-bold text-[#0F172A]">
                  WittyMiles telemetry
                </p>
                <p className="truncate text-[10px] text-slate-500">
                  Strava webhook • live
                </p>
              </div>
            </div>

            <div
              role="tablist"
              aria-label="Analytics metric"
              className="flex items-center gap-1 rounded-full bg-[#F8FAFC] p-0.5 ring-1 ring-slate-200/80"
            >
              {ANALYTICS_DATASETS.map((set, index) => {
                const selected = index === tab;
                return (
                  <button
                    key={set.tab}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => {
                      setTab(index as 0 | 1 | 2);
                      setPinned(null);
                    }}
                    className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                      selected
                        ? "bg-[#2563EB] text-white"
                        : "text-slate-600 hover:text-[#0F172A]"
                    }`}
                  >
                    {set.tab}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chart + breakdown */}
          <div className="grid flex-1 gap-3 p-3 sm:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
            <div className="flex flex-col rounded-xl border border-slate-200/80 bg-white p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium text-[#475569]">
                    {data.metric}
                  </p>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-jakarta text-2xl font-bold tabular-nums tracking-tight text-[#0F172A]">
                      {displayedValue.toLocaleString("en-US")}
                      {data.suffix}
                    </span>
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-semibold text-[#2563EB]">
                      <ArrowUpRight className="h-3 w-3" strokeWidth={2.2} />
                      {data.delta}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {data.compare}
                  </p>
                </div>

                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-[#F8FAFC] px-2.5 py-0.5 text-[10px] font-semibold text-[#0F172A]">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inset-0 rounded-full bg-[#2563EB] motion-safe:animate-ping" />
                    <span className="relative h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
                  </span>
                  Live
                </span>
              </div>

              <div
                className="relative mt-4 min-h-[120px] flex-1 cursor-crosshair"
                onPointerMove={pinFromPointer}
                onPointerLeave={() => setPinned(null)}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 400 120"
                  preserveAspectRatio="none"
                  className="absolute inset-0 h-full w-full overflow-visible"
                >
                  {[30, 60, 90].map((y) => (
                    <line
                      key={y}
                      x1={0}
                      x2={400}
                      y1={y}
                      y2={y}
                      stroke="currentColor"
                      strokeDasharray="2 4"
                      vectorEffect="non-scaling-stroke"
                      className="text-slate-200"
                    />
                  ))}
                  <defs>
                    <linearGradient id={areaId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="#2563EB" stopOpacity={0.22} />
                      <stop offset="1" stopColor="#0284C7" stopOpacity={0} />
                    </linearGradient>
                  </defs>

                  <motion.g
                    key={`chart-${tab}`}
                    initial={{
                      clipPath: reduce
                        ? "inset(-8px 0% -8px 0)"
                        : "inset(-8px 100% -8px 0)",
                    }}
                    animate={
                      inView ? { clipPath: "inset(-8px 0% -8px 0)" } : undefined
                    }
                    transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <path
                      d={`${data.line} L400 120 L0 120 Z`}
                      fill={`url(#${areaId})`}
                    />
                    <path
                      d={data.line}
                      fill="none"
                      stroke="#2563EB"
                      strokeWidth={2.2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </motion.g>
                </svg>

                {/* Crosshair */}
                <motion.div
                  aria-hidden="true"
                  initial={{ left: pct(data.stops[0].x, 400) }}
                  animate={
                    stop === null
                      ? reduce
                        ? undefined
                        : { left: tour.map((p) => pct(p.x, 400)) }
                      : { left: pct(stop.x, 400) }
                  }
                  transition={markerTransition}
                  className="absolute inset-y-0 w-px border-l border-dashed border-[#2563EB]/45"
                />

                {/* Pulsing marker dot + tooltip */}
                <motion.div
                  aria-hidden="true"
                  initial={{
                    left: pct(data.stops[0].x, 400),
                    top: pct(data.stops[0].y, 120),
                  }}
                  animate={markerTarget}
                  transition={markerTransition}
                  className="absolute h-0 w-0"
                >
                  {!reduce && (
                    <motion.span
                      aria-hidden="true"
                      animate={{ scale: [1, 3], opacity: [0.4, 0] }}
                      transition={{
                        duration: 1.8,
                        repeat: Infinity,
                        ease: "easeOut",
                      }}
                      className="absolute left-0 top-0 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#2563EB]"
                    />
                  )}
                  <span className="absolute left-0 top-0 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#2563EB] bg-white shadow-[0_0_0_3px_rgba(37,99,235,0.14)]" />
                  <motion.span
                    animate={{
                      opacity: stop === null ? 0 : 1,
                      y: stop === null ? 4 : 0,
                    }}
                    transition={{ duration: 0.18 }}
                    className="absolute bottom-3.5 left-0 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#0F172A] px-2 py-1 text-[10px] font-semibold tabular-nums text-white shadow-sm"
                  >
                    {stop?.label ?? ""}
                  </motion.span>
                </motion.div>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                <p className="text-[11px] font-medium text-[#475569]">
                  Tone split
                </p>
                <div className="mt-1.5 flex items-baseline justify-between text-[11px] font-semibold text-[#0F172A]">
                  <span>Roast 64%</span>
                  <span className="text-[#0284C7]">Other 36%</span>
                </div>
                <div className="mt-2 flex h-2 w-full gap-1 overflow-hidden rounded-full">
                  <motion.span
                    initial={{ scaleX: reduce ? 1 : 0 }}
                    animate={inView ? { scaleX: 1 } : undefined}
                    transition={{ duration: 1.1, delay: 0.5, ease: EASE }}
                    className="h-full w-[64%] origin-left rounded-full bg-[#2563EB]"
                  />
                  <span className="h-full flex-1 rounded-full bg-[#BAE6FD]" />
                </div>
              </div>

              <div className="flex flex-1 flex-col rounded-xl border border-slate-200/80 bg-white p-3.5">
                <p className="text-[11px] font-medium text-[#475569]">
                  Most-enabled modules
                </p>
                <ul className="mt-3 flex flex-1 flex-col justify-between gap-2.5">
                  {MODULE_SHARES.map((item, index) => (
                    <li key={item.label} className="text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-[#0F172A]">
                          {item.label}
                        </span>
                        <span className="tabular-nums text-slate-500">
                          {item.share}%
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <motion.span
                          initial={{ scaleX: reduce ? 1 : 0 }}
                          animate={inView ? { scaleX: 1 } : undefined}
                          transition={{
                            duration: 0.9,
                            delay: 0.65 + index * 0.1,
                            ease: EASE,
                          }}
                          className={`block h-full origin-left rounded-full ${
                            index === 1 ? "bg-[#0284C7]" : "bg-[#2563EB]"
                          }`}
                          style={{ width: `${item.share}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* 3 mini sparkline cards */}
          <div className="grid grid-cols-3 gap-3 px-3 pb-3">
            {FOOTER_STATS.map((stat, index) => (
              <div
                key={stat.label}
                className="flex items-end justify-between gap-2 rounded-xl border border-slate-200/80 bg-white p-3"
              >
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-[10px] font-medium text-slate-500">
                    {stat.label}
                  </p>
                  <p className="font-jakarta mt-0.5 whitespace-nowrap text-sm font-bold tabular-nums text-[#0F172A]">
                    {stat.value}
                  </p>
                </div>
                <div className="hidden h-7 items-end gap-0.5 sm:flex">
                  {stat.bars.map((h, i) => (
                    <motion.span
                      key={i}
                      initial={{ scaleY: reduce ? 1 : 0 }}
                      animate={inView ? { scaleY: 1 } : undefined}
                      transition={{
                        duration: 0.55,
                        delay: 0.8 + index * 0.08 + i * 0.035,
                        ease: EASE,
                      }}
                      className={`w-1 origin-bottom rounded-sm ${
                        i === stat.bars.length - 1
                          ? "bg-[#2563EB]"
                          : "bg-[#BFDBFE]"
                      }`}
                      style={{ height: `${h}%` }}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      <div className="px-6 pb-6 pt-2">
        <h3 className="font-jakarta text-lg font-bold tracking-tight text-[#0F172A]">
          Weekly mileage &amp; spruce telemetry
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
          Track miles banked, active streaks, and which tone gets the most
          kudos. Hover the curve to pin any weekly checkpoint.
        </p>
      </div>
    </article>
  );
}

interface HubSource {
  label: string;
  icon: LucideIcon;
  count: string;
  sample: string;
}

const HUB_CONNECTOR_PATHS = [
  "M50 0 C50 44 200 22 200 68",
  "M150 0 C150 40 200 30 200 68",
  "M250 0 C250 40 200 30 200 68",
  "M350 0 C350 44 200 22 200 68",
];

function BentoHubCard() {
  const reduce = !!useReducedMotion();
  const [hovered, setHovered] = useState<number | null>(null);

  const sources: HubSource[] = useMemo(
    () => [
      {
        label: "Roast",
        icon: Flame,
        count: "75+ animals",
        sample: "3.1x slower than an aardvark. (8.1 mph max)",
      },
      {
        label: "Verse",
        icon: BookOpen,
        count: "365 days",
        sample:
          '"Those who hope in the Lord will renew their strength. They will soar on wings like eagles; they will run and not grow weary, they will walk and not be faint." (Isaiah 40:31)',
      },
      {
        label: "Snacks",
        icon: Cookie,
        count: "4,920 kcal",
        sample: "Roughly 1.5 glazed donuts earned cleanly.",
      },
      {
        label: "Weather",
        icon: CloudRain,
        count: "Live sky",
        sample: "48 F, steady rain, 26 km/h headwind alibi.",
      },
    ],
    [],
  );

  const active = hovered === null ? null : (sources[hovered] ?? null);

  return (
    <article className="flex h-full min-h-[470px] w-full flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_12px_36px_-22px_rgba(15,23,42,0.16)]">
      <div className="relative flex min-h-[340px] flex-1 flex-col items-center justify-center overflow-hidden px-5 py-8 sm:px-8">
        {/* Radial dot matrix backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,rgba(37,99,235,0.16)_1.1px,transparent_1.1px)] [background-size:18px_18px] [mask-image:radial-gradient(ellipse_at_center,black_28%,transparent_76%)]"
        />

        <motion.div
          initial={{ opacity: 0, y: reduce ? 0 : 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.6, ease: EASE }}
          className="relative z-10 flex w-full max-w-[460px] flex-col items-center"
        >
          {/* Interactive module chips */}
          <div className="grid w-full grid-cols-4 gap-2">
            {sources.map((source, index) => {
              const Icon = source.icon;
              const isActive = hovered === index;
              return (
                <div
                  key={source.label}
                  className="flex justify-center"
                  onMouseEnter={() => setHovered(index)}
                  onMouseLeave={() => setHovered(null)}
                >
                  <button
                    type="button"
                    aria-label={`Inspect ${source.label} module`}
                    aria-pressed={isActive}
                    onClick={() => setHovered(isActive ? null : index)}
                    onFocus={() => setHovered(index)}
                    onBlur={() => setHovered(null)}
                    className={`inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold shadow-sm transition-[background-color,border-color,color,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                      isActive
                        ? "-translate-y-0.5 border-[#2563EB] bg-[#2563EB] text-white"
                        : "border-slate-200 bg-white text-[#0F172A] hover:border-[#2563EB]/45 hover:bg-[#EFF6FF]"
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isActive ? "text-white" : "text-[#2563EB]"
                      }`}
                      strokeWidth={2.2}
                    />
                    <span className="hidden sm:inline">{source.label}</span>
                  </button>
                </div>
              );
            })}
          </div>

          {/* Animated SVG Bezier connector paths */}
          <svg
            aria-hidden="true"
            viewBox="0 0 400 68"
            preserveAspectRatio="none"
            className="h-16 w-full overflow-visible"
          >
            {HUB_CONNECTOR_PATHS.map((d, index) => {
              const lit = hovered === index;
              return (
                <g key={d}>
                  <path
                    d={d}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={lit ? 2.2 : 1.35}
                    vectorEffect="non-scaling-stroke"
                    className={`transition-colors duration-200 ${
                      lit
                        ? "text-[#2563EB]"
                        : hovered === null
                          ? "text-slate-200"
                          : "text-slate-100"
                    }`}
                  />
                  {!reduce && (hovered === null || lit) && (
                    <motion.path
                      d={d}
                      fill="none"
                      stroke={index % 2 === 0 ? "#2563EB" : "#0284C7"}
                      strokeWidth={2}
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                      pathLength={100}
                      strokeDasharray={lit ? "22 78" : "12 88"}
                      initial={{ strokeDashoffset: 100 }}
                      animate={{ strokeDashoffset: [100, 0] }}
                      transition={{
                        duration: lit ? 1.15 : 2.2,
                        repeat: Infinity,
                        ease: "linear",
                        delay: lit ? 0 : index * 0.5,
                      }}
                    />
                  )}
                </g>
              );
            })}
          </svg>

          {/* Central WittyMiles Cobalt Hub */}
          <div className="relative">
            <span
              aria-hidden="true"
              className="absolute -inset-1.5 rounded-full bg-[#2563EB]/20 blur-lg"
            />
            <motion.div
              animate={
                reduce ? undefined : { scale: hovered === null ? 1 : 1.06 }
              }
              transition={{ duration: 0.25, ease: EASE }}
              className="relative inline-flex items-center gap-2 rounded-full bg-[#2563EB] px-5 py-2 text-xs font-bold tracking-tight text-white shadow-[0_10px_28px_-6px_rgba(37,99,235,0.65)]"
            >
              <Zap className="h-3.5 w-3.5" strokeWidth={2.3} />
              WittyMiles Hub
            </motion.div>
          </div>

          {/* Vertical connector */}
          <svg
            aria-hidden="true"
            viewBox="0 0 2 32"
            preserveAspectRatio="none"
            className="h-8 w-[2px]"
          >
            <line
              x1={1}
              y1={0}
              x2={1}
              y2={32}
              stroke="currentColor"
              strokeWidth={1.5}
              vectorEffect="non-scaling-stroke"
              className="text-slate-200"
            />
            {!reduce && (
              <motion.line
                x1={1}
                y1={0}
                x2={1}
                y2={32}
                stroke="#0284C7"
                strokeWidth={2}
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                pathLength={100}
                strokeDasharray="28 72"
                animate={{ strokeDashoffset: [100, 0] }}
                transition={{
                  duration: 1.1,
                  repeat: Infinity,
                  ease: "linear",
                  repeatDelay: 0.8,
                }}
              />
            )}
          </svg>

          {/* Live sync output card */}
          <div className="w-full max-w-[390px] rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.14)]">
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inset-0 rounded-full bg-[#0284C7] motion-safe:animate-ping" />
                  <span className="relative h-2 w-2 rounded-full bg-[#0284C7]" />
                </span>
                {active ? `Previewing ${active.label}` : "Syncing 7 core modules"}
              </span>
              <span className="shrink-0 whitespace-nowrap text-[11px] font-medium tabular-nums text-slate-500">
                {active ? active.count : "15 available"}
              </span>
            </div>

            <div className="mt-2 grid rounded-lg bg-[#F8FAFC] px-2.5 py-2 text-[11px] leading-relaxed text-[#475569]">
              {sources.map((source) => (
                <span
                  key={source.label}
                  aria-hidden="true"
                  className="pointer-events-none invisible col-start-1 row-start-1 select-none"
                >
                  {source.sample}
                </span>
              ))}
              <p className="col-start-1 row-start-1 flex items-center">
                {active
                  ? active.sample
                  : "Hover or tap any module chip above to trace its route."}
              </p>
            </div>

            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#EFF6FF]">
              <motion.div
                initial={{ scaleX: reduce ? 0.72 : 0.12 }}
                animate={
                  reduce
                    ? undefined
                    : active
                      ? { scaleX: 1 }
                      : { scaleX: [0.15, 0.78, 0.78, 0.15] }
                }
                transition={
                  active
                    ? { duration: 0.5, ease: EASE }
                    : {
                        duration: 4.2,
                        times: [0, 0.55, 0.85, 1],
                        repeat: Infinity,
                        ease: "easeInOut",
                      }
                }
                className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#2563EB] to-[#0284C7] will-change-transform"
              />
            </div>
          </div>
        </motion.div>
      </div>

      <div className="px-6 pb-6 pt-2">
        <h3 className="font-jakarta text-lg font-bold tracking-tight text-[#0F172A]">
          Composable module pipeline
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
          Mix and match roasts, daily scripture, weather excuses, and snack math
          in one tidy pipeline, updated automatically on every upload.
        </p>
      </div>
    </article>
  );
}

function BentoSection() {
  const reduce = !!useReducedMotion();
  return (
    <section
      id="analytics"
      className="relative w-full bg-white px-4 py-20 sm:px-6 sm:py-24 lg:px-8 lg:py-28"
    >
      <div className="mx-auto w-full max-w-[1400px]">
        <motion.div
          initial={{ opacity: 0, y: reduce ? 0 : 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.6, ease: EASE }}
          className="mb-10 max-w-2xl sm:mb-14"
        >
          <h2 className="font-jakarta text-balance text-3xl font-bold leading-[1.08] tracking-[-0.025em] text-[#0F172A] sm:text-4xl lg:text-5xl">
            Sharp analytics meet playful automation.
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <BentoAnalyticsCard />
          <BentoHubCard />
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Section 6: Pricing (adapted from pricing-5.tsx)                            */
/* -------------------------------------------------------------------------- */

function CobaltPricing({
  selectedPlan,
  onSelectPlan,
  onNavigateDashboard,
}: PrototypePageProps) {
  const headingId = useId();
  const reduce = !!useReducedMotion();

  const plans = [
    {
      id: "free" as const,
      name: "Free",
      price: "$0",
      label: "/mo forever",
      subtitle: "7 core spruces to wake up your Strava feed.",
      features: [
        "7 core spruces (Animal Speed Roasts, Daily Active Goal, Yearly Goal, YTD Counter)",
        "Daily Bible Verse, Calorie Translator & Daily Miles included",
        "Choose your tone & unit system",
        "Small bottom WittyMiles watermark",
      ],
    },
    {
      id: "pro" as const,
      name: "Pro",
      price: "$8",
      label: "/year",
      subtitle: "4-week free trial, no card required. Then $8/year.",
      features: [
        "All 15 modules unlocked (7 Free + 8 Pro)",
        "Title Sprucer, Weather Excuse, Elevation Check & Gear Nudge",
        "Custom sign-off footer line",
        "Option to turn off the WittyMiles watermark",
      ],
    },
  ];

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.06, delayChildren: 0.08 },
    },
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: reduce ? 0 : 16 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
  };

  return (
    <section
      id="pricing"
      aria-labelledby={headingId}
      className="relative flex w-full items-center overflow-hidden bg-white px-4 py-20 sm:px-6 sm:py-24 lg:px-8 lg:py-28"
    >
      <motion.div
        className="mx-auto flex w-full max-w-[1400px] flex-col items-center"
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-80px" }}
        variants={containerVariants}
      >
        <div className="text-center">
          <motion.h2
            id={headingId}
            variants={itemVariants}
            className="font-jakarta mx-auto max-w-2xl text-balance text-3xl font-bold leading-[1.08] tracking-[-0.025em] text-[#0F172A] sm:text-5xl"
          >
            Start free. Go Pro for{" "}
            <span className="text-[#475569]">less than two coffees a year.</span>
          </motion.h2>
        </div>

        {/* Pricing-5 joined border card strip */}
        <motion.div
          variants={containerVariants}
          className="mx-auto mt-12 grid w-full max-w-4xl grid-cols-1 gap-4 sm:mt-14 lg:grid-cols-2 lg:gap-0"
        >
          {plans.map((plan, index) => {
            const isSelected = selectedPlan === plan.id;
            const isPro = plan.id === "pro";
            return (
              <motion.button
                key={plan.id}
                type="button"
                variants={itemVariants}
                onClick={() => onSelectPlan(plan.id)}
                className={`group relative flex cursor-pointer flex-col rounded-2xl border p-8 text-left transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2563EB] sm:p-10 lg:rounded-none lg:border-y ${
                  index === 0
                    ? "lg:rounded-l-3xl lg:border-l lg:border-r-0"
                    : "lg:rounded-r-3xl lg:border-l lg:border-r"
                } ${
                  isPro
                    ? isSelected
                      ? "border-[#2563EB]/40 bg-[#EFF6FF]/90 hover:bg-[#EFF6FF]"
                      : "border-slate-200 bg-[#F8FAFC] hover:bg-[#EFF6FF]/70"
                    : isSelected
                      ? "border-[#2563EB]/40 bg-[#EFF6FF]/45 hover:bg-[#F8FAFC]"
                      : "border-slate-200 bg-white hover:bg-[#F8FAFC]"
                }`}
              >
                <div className="mb-8 flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-jakarta text-xl font-bold tracking-tight text-[#0F172A]">
                        {plan.name}
                      </h3>
                      {isPro && (
                        <span className="rounded-full bg-[#2563EB] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                          Best value
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-sm text-[#475569]">
                      {plan.subtitle}
                    </p>
                  </div>

                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors duration-200 ${
                      isSelected
                        ? "border-[#2563EB] bg-[#2563EB] text-white"
                        : "border-slate-300 bg-white text-transparent"
                    }`}
                    aria-hidden="true"
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                  </span>
                </div>

                <div className="mb-8 flex items-baseline gap-2.5">
                  <span className="font-jakarta text-5xl font-bold tabular-nums tracking-tight text-[#0F172A]">
                    {plan.price}
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-[#475569] ring-1 ring-slate-200/80">
                    {plan.label}
                  </span>
                </div>

                <ul className="space-y-4">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                          isPro
                            ? "bg-[#2563EB]/12 text-[#2563EB]"
                            : "bg-slate-200/70 text-[#0F172A]"
                        }`}
                      >
                        <Check className="h-3 w-3" strokeWidth={2.5} />
                      </span>
                      <span className="text-sm leading-relaxed text-[#0F172A]/85 sm:text-[15px]">
                        {feature}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-8 pt-4 text-xs font-semibold text-[#2563EB]">
                  {isSelected
                    ? `Previewing ${plan.name} in Studio above`
                    : `Click to preview ${plan.name} tier`}
                </div>
              </motion.button>
            );
          })}
        </motion.div>

        {/* Pricing-5 signature glowing Cobalt button */}
        <motion.div
          variants={itemVariants}
          className="mt-12 flex flex-col items-center gap-3 sm:mt-14"
        >
          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-2 rounded-full bg-[#2563EB]/30 blur-xl"
            />
            <button
              type="button"
              onClick={() => {
                onSelectPlan("pro");
                onNavigateDashboard();
              }}
              className="relative inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#2563EB] px-8 text-sm font-semibold text-white shadow-[0_14px_34px_-6px_rgba(37,99,235,0.65),0_0_0_1px_rgba(255,255,255,0.2)_inset] transition-[background-color,box-shadow,transform] duration-200 hover:bg-[#1D4ED8] hover:shadow-[0_18px_40px_-6px_rgba(29,78,216,0.75)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
            >
              {selectedPlan === "pro"
                ? "Start 4-week free trial (no card)"
                : "Try Pro free for 4 weeks"}
              <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
            </button>
          </div>
          <p className="text-xs text-[#475569]">
            4-week free trial, no card required • Then $8/year • Cancel anytime
          </p>
        </motion.div>
      </motion.div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Section 7: Footer (adapted from footer-1.tsx)                              */
/* -------------------------------------------------------------------------- */

function CobaltFooter({
  onNavigateDashboard,
  onScrollTo,
}: {
  onNavigateDashboard: () => void;
  onScrollTo: (id: string) => void;
}) {
  const reduce = !!useReducedMotion();

  const columns: {
    title: string;
    links: { text: string; action?: () => void; external?: boolean }[];
  }[] = [
    {
      title: "Product",
      links: [
        { text: "Output Feed", action: () => onScrollTo("feed") },
        { text: "Telemetry Hub", action: () => onScrollTo("analytics") },
        { text: "Live Studio", action: () => onScrollTo("studio") },
        { text: "Pricing", action: () => onScrollTo("pricing") },
      ],
    },
    {
      title: "Spruces",
      links: [
        { text: "Speed Roast", action: () => onScrollTo("feed") },
        { text: "Daily Bible Verse", action: () => onScrollTo("feed") },
        { text: "Calorie Translator", action: () => onScrollTo("feed") },
        { text: "Weather Excuse", action: () => onScrollTo("studio") },
      ],
    },
    {
      title: "Account",
      links: [
        { text: "Open Dashboard", action: onNavigateDashboard, external: true },
        { text: "Connect Strava", action: onNavigateDashboard, external: true },
        { text: "Pro FAQ", action: () => onScrollTo("pricing") },
        { text: "Privacy Promise", action: () => onScrollTo("top") },
      ],
    },
  ];

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.06 } },
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: reduce ? 0 : 18 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
  };

  return (
    <footer className="relative w-full overflow-hidden border-t border-slate-200/80 bg-[#F8FAFC] px-4 pb-12 pt-14 sm:px-6 sm:pb-16 sm:pt-16 lg:px-8 lg:pt-20">
      <div className="mx-auto w-full max-w-[1400px]">
        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-60px" }}
          className="space-y-8"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[1.25fr_1fr_1fr_1fr]">
            <motion.div
              variants={itemVariants}
              className="mb-8 flex flex-col justify-between gap-6 pr-6 lg:mb-0"
            >
              <div className="flex items-center gap-2.5">
                <WittyLogoMark className="h-11 w-11" />
                <span className="font-jakarta text-xl font-bold tracking-tight text-[#0F172A]">
                  WittyMiles
                </span>
              </div>

              <h3 className="font-jakarta text-xl font-semibold leading-snug tracking-tight text-[#0F172A]">
                Witty stories for
                <br />
                every mile you bank.
              </h3>

              <p className="text-sm text-[#475569]">
                Automatic Strava descriptions built for runners &amp; cyclists.
              </p>
            </motion.div>

            {columns.map((column, index) => (
              <motion.div
                key={column.title}
                variants={itemVariants}
                className={`border border-slate-200 bg-white/80 p-6 transition-colors duration-200 hover:bg-[#EFF6FF]/50 sm:p-8 md:min-h-[250px] ${
                  index > 0 ? "-mt-px lg:mt-0 lg:-ml-px" : ""
                } ${index === 1 ? "md:mt-0 md:-ml-px" : ""} ${
                  index === 2 ? "md:-mt-px lg:mt-0" : ""
                }`}
              >
                <h4 className="font-jakarta mb-5 text-sm font-bold text-[#0F172A] sm:text-base">
                  {column.title}
                </h4>
                <ul className="space-y-3">
                  {column.links.map((link) => (
                    <li key={link.text}>
                      <button
                        type="button"
                        onClick={link.action}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-sm text-sm font-medium text-[#475569] transition-colors duration-200 hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 sm:text-[15px]"
                      >
                        {link.text}
                        {link.external && (
                          <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} />
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </motion.div>
            ))}
          </div>

          {/* Giant subtle WittyMiles background wordmark */}
          <motion.div
            variants={itemVariants}
            aria-hidden="true"
            className="flex select-none items-center justify-center overflow-hidden pt-4 sm:pt-8"
          >
            <span className="font-jakarta whitespace-nowrap text-center text-[clamp(3.6rem,15vw,13rem)] font-extrabold leading-[0.88] tracking-[-0.045em] text-slate-200/85">
              WittyMiles
            </span>
          </motion.div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-6 text-xs text-[#475569]">
            <span>© {new Date().getFullYear()} WittyMiles. All miles accounted for.</span>
            <img
              src="/strava/api_logo_pwrdBy_strava_horiz_orange.svg"
              alt="Powered by Strava"
              className="h-6 w-auto"
            />
          </div>
        </motion.div>
      </div>
    </footer>
  );
}

/* -------------------------------------------------------------------------- */
/* Root Prototype Component                                                   */
/* -------------------------------------------------------------------------- */

export function CobaltKineticPrototype({
  selectedPlan,
  onSelectPlan,
  onNavigateDashboard,
  isAuthenticated = false,
}: PrototypePageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const scrollTo = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  const navLinks = [
    { label: "Feed", id: "feed" },
    { label: "Analytics", id: "analytics" },
    { label: "Studio", id: "studio" },
    { label: "Pricing", id: "pricing" },
  ];

  return (
    <div className="min-h-screen w-full bg-[#F8FAFC] font-sans text-[#0F172A] antialiased selection:bg-[#2563EB]/15 selection:text-[#1D4ED8]">
      {/* Section 1: Sticky frosted top SaaS navbar */}
      <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => scrollTo("top")}
            className="flex cursor-pointer items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            <WittyLogoMark />
            <span className="font-jakarta text-lg font-bold tracking-tight text-[#0F172A]">
              WittyMiles
            </span>
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 md:flex"
          >
            {navLinks.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => scrollTo(link.id)}
                className="cursor-pointer rounded-full px-3.5 py-2 text-sm font-medium text-[#475569] transition-colors duration-200 hover:bg-[#EFF6FF] hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                {link.label}
              </button>
            ))}
            <button
              type="button"
              onClick={onNavigateDashboard}
              className="cursor-pointer rounded-full px-3.5 py-2 text-sm font-medium text-[#475569] transition-colors duration-200 hover:bg-[#EFF6FF] hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              {isAuthenticated ? "Dashboard" : "Sign in"}
            </button>
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            <button
              type="button"
              onClick={() => scrollTo("studio")}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-full bg-[#2563EB] px-5 text-sm font-semibold text-white shadow-[0_6px_20px_-6px_rgba(37,99,235,0.6)] transition-[background-color,transform] duration-200 hover:bg-[#1D4ED8] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
            >
              Build your stack
            </button>
          </div>

          <button
            type="button"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-[#0F172A] transition-colors duration-200 hover:bg-[#EFF6FF] md:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>

        {/* Clean mobile drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: EASE }}
              className="overflow-hidden border-t border-slate-200/80 bg-white md:hidden"
            >
              <nav
                aria-label="Mobile navigation"
                className="flex flex-col gap-1 px-4 py-4"
              >
                {navLinks.map((link) => (
                  <button
                    key={link.id}
                    type="button"
                    onClick={() => scrollTo(link.id)}
                    className="cursor-pointer rounded-xl px-4 py-3 text-left text-sm font-semibold text-[#0F172A] transition-colors duration-150 hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                  >
                    {link.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigateDashboard();
                  }}
                  className="cursor-pointer rounded-xl px-4 py-3 text-left text-sm font-semibold text-[#0F172A] transition-colors duration-150 hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                >
                  {isAuthenticated ? "Dashboard" : "Sign in"}
                </button>
                <button
                  type="button"
                  onClick={() => scrollTo("studio")}
                  className="mt-2 inline-flex h-11 cursor-pointer items-center justify-center rounded-full bg-[#2563EB] px-5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#1D4ED8]"
                >
                  Build your stack
                </button>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main>
        {/* Section 2: Hero */}
        <CobaltHero onTryPreview={() => scrollTo("studio")} />

        {/* Section 3: Opposite-scrolling marquees */}
        <FeedMarqueeSection />

        {/* Section 4: Bento analytics & module hub */}
        <BentoSection />

        {/* Section 5: Interactive Studio */}
        <section
          id="studio"
          className="relative w-full border-y border-slate-200/70 bg-[#F8FAFC] px-4 py-20 sm:px-6 sm:py-24 lg:px-8 lg:py-28"
        >
          <div className="mx-auto w-full max-w-[1400px]">
            <div className="mb-10 max-w-2xl">
              <h2 className="font-jakarta text-balance text-3xl font-bold leading-[1.08] tracking-[-0.025em] text-[#0F172A] sm:text-4xl lg:text-5xl">
                Dial in your tone before you ride.
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[#475569]">
                Switch between Free and Pro tiers, toggle individual modules,
                and preview real activity copy live.
              </p>
            </div>

            <div className="rounded-3xl border border-slate-200/90 bg-white p-4 shadow-[0_18px_48px_-24px_rgba(15,23,42,0.16)] sm:p-6 lg:p-8">
              <SprucePlayground
                plan={selectedPlan}
                onPlanChange={onSelectPlan}
                theme="cobalt"
              />
            </div>
          </div>
        </section>

        {/* Section 6: Pricing */}
        <CobaltPricing
          selectedPlan={selectedPlan}
          onSelectPlan={onSelectPlan}
          onNavigateDashboard={onNavigateDashboard}
        />
      </main>

      {/* Section 7: Footer */}
      <CobaltFooter
        onNavigateDashboard={onNavigateDashboard}
        onScrollTo={scrollTo}
      />
    </div>
  );
}

export default CobaltKineticPrototype;
