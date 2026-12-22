"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Alert02Icon, ArrowUpRight01Icon } from "@hugeicons/core-free-icons";

const cx = (...c: (string | false | null | undefined)[]) =>
  c.filter(Boolean).join(" ");

const canvas = "bg-white dark:bg-neutral-950";
const text1 = "text-neutral-900 dark:text-neutral-100";
const text2 = "text-neutral-900/80 dark:text-neutral-100/80";
const text3 = "text-neutral-900/66 dark:text-neutral-100/66";
const ruleBottom = "border-b border-neutral-900/8 dark:border-neutral-100/8";
const warnText = "text-[oklch(49%_0.1_68)] dark:text-[oklch(80%_0.13_68)]";
const warnMark = "bg-[oklch(80%_0.152_68)] dark:bg-[oklch(80%_0.152_68)]";
const failMark = "bg-[oklch(65.2%_0.219_26)] dark:bg-[oklch(65.2%_0.219_26)]";
const typeHeadingSm = "text-[20px]/[24px] font-[450] tracking-[-0.015em]";
const typeBodySm = "text-[13px]/[18px] font-normal";
const typeCaption = "text-[12px]/[16px] font-normal tabular-nums";
const primaryButton =
  "relative inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap select-none transition-[color,background-color,border-color,box-shadow,outline-color,scale,filter] duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] active:scale-[0.98] active:duration-[60ms] motion-reduce:active:scale-100 disabled:cursor-not-allowed aria-busy:cursor-progress focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rb-accent,oklch(20.5%_0_0))] dark:focus-visible:outline-[var(--rb-accent,oklch(100%_0_0))] bg-[linear-gradient(180deg,color-mix(in_oklab,var(--rb-accent,oklch(20.5%_0_0))_84%,white),color-mix(in_oklab,var(--rb-accent,oklch(20.5%_0_0))_94%,black))] text-[var(--rb-accent-fg,oklch(100%_0_0))] shadow-[inset_0_2px_0_-1px_rgb(255_255_255/0.2),inset_0_-2px_0_-1px_rgb(0_0_0/0.3),inset_0_0_0_1px_color-mix(in_oklab,var(--rb-accent,oklch(20.5%_0_0))_88%,black),0_1px_1px_rgb(0_0_0/0.22),0_2px_5px_-2px_rgb(0_0_0/0.3)] hover:not-disabled:brightness-110 active:shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--rb-accent,oklch(20.5%_0_0))_88%,black),inset_0_1px_2px_rgb(0_0_0/0.42)] disabled:opacity-40 disabled:shadow-none dark:bg-[linear-gradient(180deg,color-mix(in_oklab,var(--rb-accent,oklch(100%_0_0))_84%,white),color-mix(in_oklab,var(--rb-accent,oklch(100%_0_0))_94%,black))] dark:text-[var(--rb-accent-fg,oklch(20.5%_0_0))] dark:shadow-[inset_0_2px_0_-1px_rgb(255_255_255/0.2),inset_0_-2px_0_-1px_rgb(0_0_0/0.3),inset_0_0_0_1px_color-mix(in_oklab,var(--rb-accent,oklch(100%_0_0))_88%,black),0_1px_1px_rgb(0_0_0/0.66),0_2px_5px_-2px_rgb(0_0_0/0.9)] dark:active:shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--rb-accent,oklch(100%_0_0))_88%,black),inset_0_1px_2px_rgb(0_0_0/0.42)] dark:disabled:shadow-none";
const buttonMd =
  "h-8 gap-2 rounded-[var(--rb-r-sm,6px)] px-4 text-[14px]/[16px] font-[450]";
const frame =
  "relative flex min-w-0 flex-col overflow-hidden rounded-[var(--rb-r-lg,10px)] border border-neutral-900/10 dark:border-neutral-100/14 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100";
const frameTitle =
  "min-w-0 truncate text-[14px]/[16px] font-[450] text-neutral-900 dark:text-neutral-100";
const frameDescription =
  "text-[13px]/[18px] text-neutral-900/80 dark:text-neutral-100/80";
const progressTrack =
  "relative block h-1 w-full overflow-hidden bg-neutral-900/7 dark:bg-neutral-100/7";
const progressFill =
  "block h-full bg-neutral-900 transition-[width] duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none dark:bg-neutral-100";
const chartGrid = "stroke-neutral-900/5 dark:stroke-neutral-100/5";
const chartZero = "stroke-neutral-900/8 dark:stroke-neutral-100/8";
const chartInk = "stroke-neutral-900 dark:stroke-neutral-100";
const chartInk2 = "stroke-neutral-900/66 dark:stroke-neutral-100/66";

type Meter = { label: string; used: string; limit: string; pct: number };

const METERS: Meter[] = [
  { label: "API requests", used: "1.24M", limit: "2M", pct: 62 },
  { label: "Seats", used: "18", limit: "20", pct: 90 },
  { label: "Storage", used: "41.2 GB", limit: "50 GB", pct: 82 },
  { label: "Build minutes", used: "4,820", limit: "5,000", pct: 96 },
  { label: "Bandwidth", used: "320 GB", limit: "1 TB", pct: 31 },
];

const Y_MAX = 9000;
const Y_TICKS = [9000, 6000, 3000, 0];
const ALLOWANCE = 5000;

const ACTUAL: [number, number][] = [
  [1, 0],
  [4, 900],
  [7, 1750],
  [10, 2600],
  [13, 3450],
  [16, 4300],
  [18, 4820],
];

const PROJECTED: [number, number][] = [
  [18, 4820],
  [22, 5900],
  [26, 6980],
  [31, 8330],
];

const X_LABELS = ["Mar 1", "Mar 11", "Mar 21", "Mar 31"];

function meterFill(pct: number) {
  if (pct >= 95) return failMark;
  if (pct >= 90) return warnMark;
  return progressFill;
}

function path(points: [number, number][]) {
  return points
    .map(([day, val], i) => {
      const x = ((day - 1) / 30) * 100;
      const y = 100 - (val / Y_MAX) * 100;
      return `${i === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(" ");
}

export default function Dashboard5() {
  const allowanceY = 100 - (ALLOWANCE / Y_MAX) * 100;

  return (
    <div
      className={cx(
        canvas,
        text1,
        "relative flex h-full min-h-[720px] w-full flex-col overflow-hidden",
      )}
    >
      <header
        className={cx(
          ruleBottom,
          "flex h-14 shrink-0 items-center justify-between gap-3 px-4 sm:px-6",
        )}
      >
        <h1 className={cx(typeHeadingSm, text1, "truncate")}>Usage</h1>
        <bdi className={cx(typeBodySm, text3, "shrink-0")}>Mar 1 – Mar 31</bdi>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 sm:p-6">
        <div className={cx(frame, "p-4 sm:p-5")}>
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className={frameTitle}>Team plan</p>
              <p
                className={cx(
                  frameDescription,
                  "mt-0.5 flex flex-wrap gap-x-2",
                )}
              >
                <bdi>$99 / month</bdi>
                <span>Renews Mar 31</span>
              </p>
            </div>
            <button type="button" className={cx(primaryButton, buttonMd)}>
              Upgrade plan
              <HugeiconsIcon
                icon={ArrowUpRight01Icon}
                size={16}
                strokeWidth={1.8}
                aria-hidden="true"
                className="rtl:-scale-x-100"
              />
            </button>
          </div>
        </div>

        <div className={cx(frame, "p-4 sm:p-5")}>
          <h2 className={frameTitle}>Included this month</h2>
          <ul className="mt-4 grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
            {METERS.map((m) => (
              <li key={m.label}>
                <div
                  className={cx(
                    typeBodySm,
                    "flex items-baseline justify-between gap-3",
                  )}
                >
                  <span className={text2}>{m.label}</span>
                  <bdi className={cx(text3, "tabular-nums")}>
                    <span className={text1}>{m.used}</span> / {m.limit}
                  </bdi>
                </div>
                <div className={cx(progressTrack, "mt-1.5 h-1.5")}>
                  <div
                    className={cx(meterFill(m.pct), "block h-full")}
                    style={{ width: `${m.pct}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className={cx(frame, "min-h-0 flex-1 p-4 sm:p-5")}>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className={frameTitle}>Build minutes burn-down</h2>
              <p
                className={cx(
                  frameDescription,
                  "mt-1 flex items-start gap-1.5",
                )}
              >
                <HugeiconsIcon
                  icon={Alert02Icon}
                  size={16}
                  strokeWidth={1.8}
                  aria-hidden="true"
                  className={cx(warnText, "mt-px shrink-0")}
                />
                <span dir="auto" className="rtl:text-right">
                  Projected to exceed the 5,000 minute allowance on Mar 19
                </span>
              </p>
            </div>
            <div
              className={cx(
                typeCaption,
                text3,
                "hidden shrink-0 items-center gap-4 pt-1 sm:flex",
              )}
            >
              <span className="inline-flex items-center gap-1.5">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 2"
                  className="h-0.5 w-4 shrink-0 overflow-visible"
                >
                  <line
                    x1="0"
                    x2="16"
                    y1="1"
                    y2="1"
                    strokeWidth={2}
                    className={chartInk}
                  />
                </svg>
                Used
              </span>
              <span className="inline-flex items-center gap-1.5">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 2"
                  className="h-0.5 w-4 shrink-0 overflow-visible"
                >
                  <line
                    x1="0"
                    x2="16"
                    y1="1"
                    y2="1"
                    strokeWidth={2}
                    strokeDasharray="6 4"
                    className={chartInk}
                  />
                </svg>
                Projected
              </span>
              <span className="inline-flex items-center gap-1.5">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 2"
                  className="h-0.5 w-4 shrink-0 overflow-visible"
                >
                  <line
                    x1="0"
                    x2="16"
                    y1="1"
                    y2="1"
                    strokeWidth={1}
                    strokeDasharray="3 3"
                    className={chartInk2}
                  />
                </svg>
                Allowance
              </span>
            </div>
          </div>

          <div dir="ltr" className="mt-4 flex min-h-0 flex-1 gap-3">
            <div
              className={cx(
                typeCaption,
                text3,
                "-my-2 flex w-10 shrink-0 flex-col justify-between text-end",
              )}
            >
              {Y_TICKS.map((t) => (
                <span key={t}>{t === 0 ? "0" : `${t / 1000}k`}</span>
              ))}
            </div>
            <div className="relative min-h-0 flex-1">
              <svg
                aria-hidden
                preserveAspectRatio="none"
                viewBox="0 0 100 100"
                className="absolute inset-0 h-full w-full"
              >
                {Y_TICKS.map((t) => {
                  const y = 100 - (t / Y_MAX) * 100;
                  return (
                    <line
                      key={t}
                      x1="0"
                      x2="100"
                      y1={y}
                      y2={y}
                      vectorEffect="non-scaling-stroke"
                      shapeRendering="crispEdges"
                      className={t === 0 ? chartZero : chartGrid}
                      strokeWidth={1}
                    />
                  );
                })}
                <line
                  x1="0"
                  x2="100"
                  y1={allowanceY}
                  y2={allowanceY}
                  strokeDasharray="3 3"
                  vectorEffect="non-scaling-stroke"
                  className={chartInk2}
                  strokeWidth={1}
                />
                <path
                  d={path(PROJECTED)}
                  fill="none"
                  strokeDasharray="6 4"
                  vectorEffect="non-scaling-stroke"
                  className={chartInk}
                  strokeWidth={2}
                  strokeLinecap="round"
                />
                <path
                  d={path(ACTUAL)}
                  fill="none"
                  vectorEffect="non-scaling-stroke"
                  className={chartInk}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>
          <div dir="ltr" className="mt-2 flex gap-3">
            <div className="w-10 shrink-0" aria-hidden />
            <div
              className={cx(
                typeCaption,
                text3,
                "flex min-w-0 flex-1 justify-between",
              )}
            >
              {X_LABELS.map((l) => (
                <span key={l}>{l}</span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
