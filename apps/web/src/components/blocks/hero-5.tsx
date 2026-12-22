"use client";

import {
  ArrowRight,
  Globe,
  LayoutGrid,
  Rocket,
  ScrollText,
  Settings,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const nav = [
  { label: "Overview", icon: LayoutGrid },
  { label: "Deployments", icon: Rocket, active: true },
  { label: "Logs", icon: ScrollText },
  { label: "Domains", icon: Globe },
  { label: "Settings", icon: Settings },
];

const stats = [
  { label: "Build time", value: "28s" },
  { label: "Regions", value: "12" },
  { label: "Uptime", value: "99.99%" },
];

const deployments = [
  {
    message: "Add edge caching to product pages",
    branch: "main",
    commit: "8f3a2c1",
    status: "Building",
    duration: "0:41",
    age: "Just now",
    author: "MK",
  },
  {
    message: "Fix checkout redirect on Safari",
    branch: "main",
    commit: "41bd9e0",
    status: "Ready",
    duration: "0:27",
    age: "18m ago",
    author: "LS",
  },
  {
    message: "Resize product images at the edge",
    branch: "images",
    commit: "c72e115",
    status: "Ready",
    duration: "0:33",
    age: "1h ago",
    author: "AR",
  },
  {
    message: "Tune database pool size",
    branch: "main",
    commit: "9a0d4f7",
    status: "Ready",
    duration: "0:24",
    age: "3h ago",
    author: "MK",
  },
];

function StratusMark() {
  return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-950 dark:bg-white">
      <svg
        viewBox="0 0 16 16"
        aria-hidden="true"
        className="h-3.5 w-3.5 text-white dark:text-neutral-950"
      >
        <rect x="2" y="4" width="12" height="2.2" rx="1.1" fill="currentColor" />
        <rect
          x="4"
          y="7.4"
          width="10"
          height="2.2"
          rx="1.1"
          fill="currentColor"
          opacity="0.7"
        />
        <rect
          x="6"
          y="10.8"
          width="8"
          height="2.2"
          rx="1.1"
          fill="currentColor"
          opacity="0.45"
        />
      </svg>
    </span>
  );
}

function DeployWindow() {
  return (
    <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white text-left shadow-[0_1px_2px_rgba(0,0,0,0.04),0_12px_32px_-12px_rgba(0,0,0,0.18)] dark:border-neutral-800 dark:bg-neutral-950 dark:shadow-none">
      <div className="flex h-11 items-center gap-2 border-b border-neutral-200 px-4 dark:border-neutral-800">
        <span className="h-2.5 w-2.5 rounded-full bg-neutral-200 dark:bg-neutral-800" />
        <span className="h-2.5 w-2.5 rounded-full bg-neutral-200 dark:bg-neutral-800" />
        <span className="h-2.5 w-2.5 rounded-full bg-neutral-200 dark:bg-neutral-800" />
        <span className="ml-3 flex h-7 min-w-0 flex-1 items-center rounded-full bg-neutral-100 px-3 text-[13px] text-neutral-500 sm:max-w-sm dark:bg-neutral-900 dark:text-neutral-400">
          <span className="truncate">stratus.example/acme/storefront</span>
        </span>
      </div>

      <div className="flex">
        <aside className="hidden w-52 shrink-0 flex-col border-r border-neutral-200 p-3 md:flex dark:border-neutral-800">
          <div className="flex items-center gap-2.5 px-2 py-2">
            <StratusMark />
            <span className="text-sm font-medium text-neutral-950 dark:text-white">
              Stratus
            </span>
          </div>
          <ul className="mt-3 space-y-0.5">
            {nav.map(({ label, icon: Icon, active }) => (
              <li
                key={label}
                className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm ${
                  active
                    ? "bg-neutral-100 font-medium text-neutral-950 dark:bg-neutral-900 dark:text-white"
                    : "text-neutral-600 dark:text-neutral-400"
                }`}
              >
                <Icon className="h-4 w-4" strokeWidth={1.75} />
                {label}
              </li>
            ))}
          </ul>
        </aside>

        <div className="min-w-0 flex-1 px-5 pb-4 pt-6 sm:px-8 sm:pb-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xl font-medium tracking-tight text-neutral-950 dark:text-white">
                Deployments
              </p>
              <p className="mt-1 truncate text-[13px] text-neutral-500 dark:text-neutral-400">
                storefront, production
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-neutral-950 px-3 py-1.5 text-[13px] font-medium text-white dark:bg-white dark:text-neutral-950">
              Deploy
            </span>
          </div>

          <dl className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
            {stats.map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl bg-neutral-50 px-3 py-3 sm:px-4 dark:bg-neutral-900"
              >
                <dt className="text-[13px] leading-snug text-neutral-500 dark:text-neutral-400">
                  {stat.label}
                </dt>
                <dd className="mt-1 text-lg font-medium tabular-nums tracking-tight text-neutral-950 dark:text-white">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>

          <table className="mt-6 w-full table-fixed text-[13px]">
            <thead>
              <tr className="text-left text-neutral-500 dark:text-neutral-400">
                <th className="pb-2 pr-4 font-normal">Commit</th>
                <th className="w-24 pb-2 pr-4 font-normal sm:w-28">Status</th>
                <th className="hidden w-16 pb-2 pr-4 font-normal sm:table-cell">
                  Build
                </th>
                <th className="hidden w-24 pb-2 text-right font-normal sm:table-cell">
                  Age
                </th>
              </tr>
            </thead>
            <tbody>
              {deployments.map((row) => (
                <tr
                  key={row.commit}
                  className="border-t border-neutral-100 dark:border-neutral-900"
                >
                  <td className="py-2.5 pr-4">
                    <div className="flex items-center gap-2.5">
                      <span className="hidden h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[11px] font-medium text-neutral-600 sm:flex dark:bg-neutral-800 dark:text-neutral-300">
                        {row.author}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-neutral-950 dark:text-white">
                          {row.message}
                        </p>
                        <p className="truncate font-mono text-[12px] text-neutral-500 dark:text-neutral-400">
                          {row.branch} {row.commit}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap py-2.5 pr-4">
                    <span className="flex items-center gap-2 text-neutral-600 dark:text-neutral-400">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          row.status === "Ready"
                            ? "bg-emerald-500"
                            : "border border-neutral-400 dark:border-neutral-500"
                        }`}
                      />
                      {row.status}
                    </span>
                  </td>
                  <td className="hidden py-2.5 pr-4 tabular-nums text-neutral-600 sm:table-cell dark:text-neutral-400">
                    {row.duration}
                  </td>
                  <td className="hidden whitespace-nowrap py-2.5 text-right tabular-nums text-neutral-600 sm:table-cell dark:text-neutral-400">
                    {row.age}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function Hero5() {
  const reduce = useReducedMotion();

  const rise = (delay: number) => ({
    initial: { opacity: 0, y: reduce ? 0 : 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6, ease: EASE, delay },
  });

  return (
    <section className="relative min-h-screen w-full overflow-hidden bg-white dark:bg-neutral-950">
      <div className="relative flex min-h-screen w-full items-center justify-center px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="mx-auto w-full max-w-[1400px]">
          <div className="relative flex flex-col items-start justify-center text-left sm:items-center sm:text-center">
            <motion.h1
              {...rise(0.05)}
              className="w-full max-w-4xl text-balance text-4xl font-medium leading-[1.04] tracking-tight text-neutral-950 sm:text-5xl lg:text-6xl dark:text-white"
            >
              Deploy from git in 30 seconds.
            </motion.h1>

            <motion.p
              {...rise(0.12)}
              className="mt-6 w-full max-w-xl text-base leading-relaxed text-neutral-600 sm:text-lg dark:text-neutral-400"
            >
              Containers, databases and edge caching on one platform that
              scales with your traffic.
            </motion.p>

            <motion.div
              {...rise(0.18)}
              className="mt-8 flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:items-center"
            >
              <button
                type="button"
                className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-full border border-neutral-200 bg-white px-6 text-sm font-medium text-neutral-950 transition-[background-color,transform] duration-200 hover:bg-neutral-50 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 focus-visible:ring-offset-white sm:w-auto dark:border-neutral-800 dark:bg-neutral-950 dark:text-white dark:hover:bg-neutral-900 dark:focus-visible:ring-white dark:focus-visible:ring-offset-neutral-950"
              >
                View pricing
              </button>

              <button
                type="button"
                className="group inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full bg-neutral-950 px-6 text-sm font-medium text-white transition-[background-color,transform] duration-200 hover:bg-neutral-800 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 focus-visible:ring-offset-white sm:w-auto dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 dark:focus-visible:ring-white dark:focus-visible:ring-offset-neutral-950"
              >
                Deploy now
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                  strokeWidth={1.75}
                />
              </button>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: reduce ? 0 : 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: EASE, delay: 0.3 }}
              className="mx-auto mt-12 w-full max-w-5xl sm:mt-14"
            >
              <DeployWindow />
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Hero5;
