"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowDown01Icon,
  HelpCircleIcon,
  Message01Icon,
  Search01Icon,
  Settings01Icon,
  SquircleIcon,
} from "@hugeicons/core-free-icons";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import { Tabs, TabsList, TabsTab } from "@ui-sdk/react/tabs";

const cx = (...c: (string | false | null | undefined)[]) =>
  c.filter(Boolean).join(" ");

const EASE: [number, number, number, number] = [0.2, 0, 0, 1];

const canvas = "bg-white dark:bg-neutral-950";
const paper = "bg-white dark:bg-neutral-900";
const greyFrame = "bg-neutral-50 dark:bg-neutral-900";
const text1 = "text-neutral-900 dark:text-neutral-100";
const text3 = "text-neutral-900/66 dark:text-neutral-100/66";
const typeHeadingXs = "text-[16px]/[20px] font-[450] tracking-[-0.015em]";
const typeLabel = "text-[14px]/[16px] font-[450]";
const ruleBottom = "border-b border-neutral-900/8 dark:border-neutral-100/8";
const ruleEnd = "border-e border-neutral-900/8 dark:border-neutral-100/8";
const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rb-accent,oklch(20.5%_0_0))] dark:focus-visible:outline-[var(--rb-accent,oklch(100%_0_0))]";
const secondaryButton =
  "relative inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap select-none transition-[color,background-color,border-color,box-shadow,outline-color,scale,filter] duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] active:scale-[0.98] active:duration-[60ms] motion-reduce:active:scale-100 disabled:cursor-not-allowed aria-busy:cursor-progress focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rb-accent,oklch(20.5%_0_0))] dark:focus-visible:outline-[var(--rb-accent,oklch(100%_0_0))] border border-neutral-900/12 bg-white text-neutral-900 shadow-[0_1px_2px_-1px_rgb(0_0_0/0.12)] hover:not-disabled:border-neutral-900/32 hover:not-disabled:bg-linear-to-b hover:not-disabled:from-neutral-900/3 hover:not-disabled:to-neutral-900/3 active:shadow-[inset_0_1px_2px_rgb(0_0_0/0.12)] disabled:border-neutral-900/8 disabled:text-neutral-900/40 disabled:shadow-none dark:border-neutral-100/14 dark:bg-neutral-900 dark:text-neutral-100 dark:shadow-[0_1px_2px_-1px_rgb(0_0_0/0.36)] dark:hover:not-disabled:border-neutral-100/32 dark:hover:not-disabled:from-neutral-100/3 dark:hover:not-disabled:to-neutral-100/3 dark:active:shadow-[inset_0_1px_2px_rgb(0_0_0/0.4)] dark:disabled:border-neutral-100/8 dark:disabled:text-neutral-100/40";
const ghostButton =
  "relative inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap select-none transition-[color,background-color,border-color,box-shadow,outline-color,scale,filter] duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] active:scale-[0.98] active:duration-[60ms] motion-reduce:active:scale-100 disabled:cursor-not-allowed aria-busy:cursor-progress focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rb-accent,oklch(20.5%_0_0))] dark:focus-visible:outline-[var(--rb-accent,oklch(100%_0_0))] bg-transparent text-neutral-900 hover:not-disabled:bg-neutral-900/5 active:bg-neutral-900/8 aria-pressed:bg-neutral-900/9 disabled:text-neutral-900/40 dark:text-neutral-100 dark:hover:not-disabled:bg-neutral-100/5 dark:active:bg-neutral-100/8 dark:aria-pressed:bg-neutral-100/9 dark:disabled:text-neutral-100/40";
const ghostButtonMuted =
  "relative inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap select-none transition-[color,background-color,border-color,box-shadow,outline-color,scale,filter] duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] active:scale-[0.98] active:duration-[60ms] motion-reduce:active:scale-100 disabled:cursor-not-allowed aria-busy:cursor-progress focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rb-accent,oklch(20.5%_0_0))] dark:focus-visible:outline-[var(--rb-accent,oklch(100%_0_0))] bg-transparent text-neutral-900/80 hover:not-disabled:bg-neutral-900/5 hover:not-disabled:text-neutral-900 active:bg-neutral-900/8 aria-expanded:bg-neutral-900/5 aria-expanded:text-neutral-900 disabled:text-neutral-900/40 dark:text-neutral-100/80 dark:hover:not-disabled:bg-neutral-100/5 dark:hover:not-disabled:text-neutral-100 dark:active:bg-neutral-100/8 dark:aria-expanded:bg-neutral-100/5 dark:aria-expanded:text-neutral-100 dark:disabled:text-neutral-100/40";
const buttonMd =
  "h-8 gap-2 rounded-[var(--rb-r-sm,6px)] px-4 text-[14px]/[16px] font-[450]";
const iconButtonMd = "size-8 rounded-[var(--rb-r-sm,6px)]";
const lineTab =
  "relative inline-flex min-h-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[var(--rb-r-sm,6px)] px-2 text-[14px]/[16px] font-[450] whitespace-nowrap text-neutral-900/80 select-none transition-[color] duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] hover:text-neutral-900 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-transparent aria-selected:text-neutral-900 aria-selected:after:bg-neutral-900 disabled:cursor-not-allowed disabled:text-neutral-900/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--rb-accent,oklch(20.5%_0_0))] dark:focus-visible:outline-[var(--rb-accent,oklch(100%_0_0))] dark:text-neutral-100/80 dark:hover:text-neutral-100 dark:aria-selected:text-neutral-100 dark:aria-selected:after:bg-neutral-100 dark:disabled:text-neutral-100/40";
const segment =
  "relative inline-flex min-w-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap [&_svg]:shrink-0 rounded-[var(--rb-r-xs,4px)] px-3 text-[14px]/[16px] font-[450] text-neutral-900/80 select-none transition-[background-color,color,outline-color] duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] hover:not-aria-checked:bg-neutral-900/5 hover:not-aria-checked:text-neutral-900 active:not-aria-checked:bg-neutral-900/8 aria-checked:bg-white aria-checked:text-neutral-900 aria-checked:shadow-[0_1px_2px_rgb(0_0_0/0.1)] disabled:cursor-not-allowed disabled:text-neutral-900/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--rb-accent,oklch(20.5%_0_0))] dark:focus-visible:outline-[var(--rb-accent,oklch(100%_0_0))] dark:text-neutral-100/80 dark:hover:not-aria-checked:bg-neutral-100/5 dark:hover:not-aria-checked:text-neutral-100 dark:active:not-aria-checked:bg-neutral-100/8 dark:aria-checked:bg-neutral-700 dark:aria-checked:text-neutral-100 dark:aria-checked:shadow-[0_0_0_1px_rgb(255_255_255/0.16),0_1px_2px_rgb(0_0_0/0.3)] dark:disabled:text-neutral-100/40";
const fadeStartOnPaper =
  "bg-linear-to-r rtl:bg-linear-to-l [[dir=ltr]_&]:bg-linear-to-r from-white to-transparent transition-opacity duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] dark:from-neutral-900";
const fadeEndOnPaper =
  "bg-linear-to-l rtl:bg-linear-to-r [[dir=ltr]_&]:bg-linear-to-l from-white to-transparent transition-opacity duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] dark:from-neutral-900";
const avatar =
  "relative inline-flex size-8 shrink-0 overflow-hidden rounded-full select-none";
const avatarFallback =
  "flex size-full items-center justify-center rounded-[inherit] border border-neutral-900/12 dark:border-neutral-100/14 bg-white dark:bg-neutral-900 text-[12px]/[16px] font-[450] tabular-nums text-neutral-900 dark:text-neutral-100";
const brandMark =
  "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[var(--rb-r-sm,6px)] bg-[var(--rb-accent,oklch(20.5%_0_0))] text-[var(--rb-accent-fg,oklch(100%_0_0))] select-none dark:bg-[var(--rb-accent,oklch(100%_0_0))] dark:text-[var(--rb-accent-fg,oklch(20.5%_0_0))]";
const statGroup =
  "@container rounded-[var(--rb-r-lg,10px)] border border-neutral-900/10 dark:border-neutral-100/14 bg-white dark:bg-neutral-900";
const statGrid =
  "grid grid-cols-2 overflow-hidden [&>:last-child:nth-child(odd)]:col-span-full *:-mt-px *:-ms-px *:border-t *:border-s *:border-neutral-900/8 @md:grid-flow-col @md:grid-cols-none @md:auto-cols-fr @md:[&>:last-child:nth-child(odd)]:col-auto dark:*:border-neutral-100/8";
const statCell = "flex min-w-0 flex-col gap-2 px-4 py-3";
const statLabel =
  "text-[14px]/[16px] font-[450] text-neutral-900/80 dark:text-neutral-100/80";
const statValue =
  "flex min-w-0 flex-wrap items-baseline gap-x-1 text-[32px]/[36px] font-[450] tabular-nums text-neutral-900 dark:text-neutral-100";
const statDescription =
  "text-[13px]/[18px] text-neutral-900/66 dark:text-neutral-100/66";
const skeleton =
  "rounded-[var(--rb-r-sm,6px)] bg-neutral-900/8 dark:bg-neutral-100/8";

const SECTIONS = [
  { id: "overview", label: "Overview", sub: ["Summary", "Activity", "Goals"] },
  { id: "revenue", label: "Revenue", sub: ["MRR", "Expansion", "Churn"] },
  {
    id: "customers",
    label: "Customers",
    sub: ["Accounts", "Segments", "Health"],
  },
  { id: "usage", label: "Usage", sub: ["Requests", "Storage", "Seats"] },
  { id: "reports", label: "Reports", sub: ["Saved", "Scheduled", "Exports"] },
];

const FIGURES: Record<
  string,
  { label: string; value: string; note: string }[]
> = {
  overview: [
    { label: "Active accounts", value: "1,284", note: "+38 this week" },
    { label: "Open tasks", value: "62", note: "9 overdue" },
    { label: "Weekly sessions", value: "18.4k", note: "+6.1%" },
  ],
  revenue: [
    { label: "MRR", value: "$248k", note: "+4.2% MoM" },
    { label: "Expansion", value: "$31k", note: "22 upgrades" },
    { label: "Net churn", value: "-1.1%", note: "Best this year" },
  ],
  customers: [
    { label: "Accounts", value: "1,284", note: "412 on Scale" },
    { label: "At risk", value: "17", note: "Health below 40" },
    { label: "Renewals", value: "38", note: "Next 30 days" },
  ],
  usage: [
    { label: "Requests", value: "94.2M", note: "Rolling 30 days" },
    { label: "Storage", value: "8.1 TB", note: "+240 GB" },
    { label: "Seats used", value: "3,910", note: "of 4,500" },
  ],
  reports: [
    { label: "Saved reports", value: "46", note: "12 shared" },
    { label: "Scheduled", value: "9", note: "Next run 06:00" },
    { label: "Exports", value: "214", note: "Last 90 days" },
  ],
};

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

export default function Navbar7() {
  const reduce = useReducedMotion();
  const [section, setSection] = useState("revenue");
  const [sub, setSub] = useState("MRR");
  const {
    ref: tabsRef,
    edges: tabEdges,
    onScroll: onTabsScroll,
  } = useScrollEdges<HTMLDivElement>();

  const current = SECTIONS.find((s) => s.id === section) ?? SECTIONS[0];
  const figures = FIGURES[section];

  const pickSection = (id: string) => {
    const next = SECTIONS.find((s) => s.id === id);
    if (!next) return;
    setSection(next.id);
    setSub(next.sub[0]);
  };

  return (
    <div
      className={cx(
        canvas,
        text1,
        "relative flex h-full min-h-[480px] w-full flex-col overflow-hidden",
      )}
    >
      <div className={cx(paper, "sticky top-0 z-20 shrink-0")}>
        <div className="flex h-14 items-center gap-2 px-3 sm:px-4">
          <a
            href="#"
            className={cx(focusRing, "inline-flex shrink-0 items-center gap-2")}
          >
            <span aria-hidden="true" className={cx(brandMark, "size-7")}>
              <HugeiconsIcon icon={SquircleIcon} size={14} strokeWidth={1.8} />
            </span>
            <span dir="auto" className={typeLabel}>
              Cedar Labs
            </span>
          </a>

          <button
            type="button"
            className={cx(ghostButtonMuted, buttonMd, "ms-1 max-sm:hidden")}
          >
            Growth workspace
            <HugeiconsIcon
              icon={ArrowDown01Icon}
              size={14}
              strokeWidth={1.8}
              aria-hidden="true"
            />
          </button>

          <div className="ms-auto flex shrink-0 items-center gap-1">
            <button
              type="button"
              aria-label="Search"
              className={cx(ghostButton, iconButtonMd)}
            >
              <HugeiconsIcon
                icon={Search01Icon}
                size={16}
                strokeWidth={1.8}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              aria-label="Help"
              className={cx(ghostButton, iconButtonMd)}
            >
              <HugeiconsIcon
                icon={HelpCircleIcon}
                size={16}
                strokeWidth={1.8}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              aria-label="Settings"
              className={cx(ghostButton, iconButtonMd)}
            >
              <HugeiconsIcon
                icon={Settings01Icon}
                size={16}
                strokeWidth={1.8}
                aria-hidden="true"
              />
            </button>
            <span aria-hidden="true" className={cx(ruleEnd, "mx-1 h-5 w-px")} />
            <button
              type="button"
              aria-label="Account menu"
              className={cx(avatar, focusRing, "cursor-pointer")}
            >
              <span className={avatarFallback}>RK</span>
            </button>
          </div>
        </div>

        <div
          className={cx(
            ruleBottom,
            "flex items-end justify-between gap-3 px-3 sm:px-4",
          )}
        >
          <div className="relative -mb-px min-w-0">
            <Tabs
              value={section}
              onValueChange={(next) => next && pickSection(next)}
            >
              <TabsList
                ref={tabsRef}
                onScroll={onTabsScroll}
                aria-label="Workspace sections"
                className="flex h-10 items-stretch gap-1 overflow-x-auto"
              >
                {SECTIONS.map((s) => (
                  <TabsTab
                    key={s.id}
                    value={s.id}
                    data-section={s.id}
                    className={lineTab}
                  >
                    {s.label}
                  </TabsTab>
                ))}
              </TabsList>
            </Tabs>
            <div
              aria-hidden="true"
              className={cx(
                fadeStartOnPaper,
                "pointer-events-none absolute start-0 top-0 bottom-px w-8",
                tabEdges.start ? "opacity-100" : "opacity-0",
              )}
            />
            <div
              aria-hidden="true"
              className={cx(
                fadeEndOnPaper,
                "pointer-events-none absolute end-0 top-0 bottom-px w-8",
                tabEdges.end ? "opacity-100" : "opacity-0",
              )}
            />
          </div>

          <button
            type="button"
            className={cx(secondaryButton, buttonMd, "mb-1 max-md:hidden")}
          >
            <HugeiconsIcon
              icon={Message01Icon}
              size={16}
              strokeWidth={1.8}
              aria-hidden="true"
            />
            Feedback
          </button>
        </div>

        <div
          className={cx(
            greyFrame,
            ruleBottom,
            "overflow-x-auto py-1.5 ps-2 pe-3 sm:ps-3 sm:pe-4",
          )}
        >
          <SegmentedControl
            aria-label={`${current.label} views`}
            value={sub}
            onValueChange={(next) => next && setSub(next)}
            className="flex h-7 w-fit items-stretch gap-0.5"
          >
            {current.sub.map((s) => (
              <SegmentedControlItem
                key={s}
                value={s}
                className={cx(segment, "shrink-0")}
              >
                {s}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
        <h2 className={cx(typeHeadingXs, "flex flex-wrap gap-x-2")}>
          <span dir="auto">{current.label}</span>
          <span dir="auto" className={text3}>
            {sub}
          </span>
        </h2>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={section}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.12, ease: EASE } }}
            transition={{ duration: reduce ? 0 : 0.16, ease: EASE }}
            className={cx(statGroup, "mt-3")}
          >
            <div className={statGrid}>
              {figures.map((f) => (
                <div key={f.label} className={statCell}>
                  <p className={statLabel}>{f.label}</p>
                  <p className={statValue}>
                    <bdi>{f.value}</bdi>
                  </p>
                  <p className={statDescription}>
                    <bdi>{f.note}</bdi>
                  </p>
                </div>
              ))}
            </div>
          </motion.div>
        </AnimatePresence>
        <div className={cx(skeleton, "mt-3 h-[140px]")} />
      </div>
    </div>
  );
}
