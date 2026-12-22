"use client";

import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { useId, useState } from "react";
import { Users } from "lucide-react";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const primary =
  "inline-flex h-11 cursor-pointer items-center justify-center rounded-full bg-neutral-950 px-6 text-sm font-medium text-white transition-colors duration-200 hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 focus-visible:ring-offset-white active:scale-[0.98] dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 dark:focus-visible:ring-white dark:focus-visible:ring-offset-neutral-900";
const secondary =
  "inline-flex h-11 cursor-pointer items-center justify-center rounded-full border border-neutral-200 bg-white px-6 text-sm font-medium text-neutral-950 transition-colors duration-200 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 active:scale-[0.98] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800 dark:focus-visible:ring-white dark:focus-visible:ring-offset-neutral-900";

export default function Pricing2() {
  const id = useId();
  const reduce = useReducedMotion();
  const [isYearly, setIsYearly] = useState(true);

  const rise = (delay: number) => ({
    initial: { opacity: 0, y: reduce ? 0 : 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6, ease: EASE, delay },
  });

  return (
    <section
      aria-labelledby={id}
      className="relative w-full overflow-hidden bg-white px-4 py-24 sm:px-6 sm:py-28 lg:px-8 lg:py-32 dark:bg-neutral-950"
    >
      <div className="mx-auto w-full max-w-[1400px]">
        <motion.div {...rise(0)} className="mx-auto max-w-3xl text-center">
          <h2
            id={id}
            className="text-3xl font-medium leading-[1.08] tracking-tight text-balance text-neutral-950 sm:text-4xl lg:text-5xl dark:text-white"
          >
            A plan for every way you write
          </h2>
          <div className="mt-6 inline-flex h-8 items-center rounded-full bg-neutral-100 px-4 dark:bg-neutral-900">
            <span className="text-sm font-medium text-neutral-600 dark:text-neutral-400">
              Limited-time discount
            </span>
          </div>
        </motion.div>

        <div className="mt-12 mb-4 grid grid-cols-1 gap-4 sm:mt-16 lg:grid-cols-3">
          <motion.div
            {...rise(0.06)}
            className="flex flex-col rounded-2xl border border-neutral-200 bg-white p-8 dark:border-neutral-800 dark:bg-neutral-900"
          >
            <h3 className="text-3xl font-medium tracking-tight text-neutral-950 dark:text-white">
              Free
            </h3>
            <p className="mt-4 text-sm text-neutral-600 dark:text-neutral-400">
              Start exploring. A complete experience for occasional use.
            </p>

            <div className="mt-12">
              <p className="text-sm font-medium text-neutral-950 dark:text-white">
                Starter
              </p>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-4xl font-medium tracking-tight tabular-nums text-neutral-950 dark:text-white">
                  £0
                </span>
              </div>
              <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
                Explore all available features with a content limit.
              </p>
            </div>

            <div className="flex-1" />

            <button type="button" className={`${primary} mt-8 w-full`}>
              Sign up
            </button>
          </motion.div>

          <motion.div
            {...rise(0.12)}
            className="flex flex-col rounded-2xl border border-neutral-200 bg-white p-8 lg:col-span-2 dark:border-neutral-800 dark:bg-neutral-900"
          >
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <h3 className="inline-flex h-10 items-center rounded-full bg-neutral-950 px-4 text-2xl font-medium tracking-tight text-white dark:bg-white dark:text-neutral-950">
                Plus
              </h3>
              <div
                role="radiogroup"
                aria-label="Billing period"
                className="inline-flex h-11 items-center gap-1 rounded-full bg-neutral-100 p-1 dark:bg-neutral-800"
              >
                {[
                  { label: "Yearly", value: true },
                  { label: "Monthly", value: false },
                ].map((option) => {
                  const selected = isYearly === option.value;
                  return (
                    <button
                      key={option.label}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setIsYearly(option.value)}
                      className={`inline-flex h-9 cursor-pointer items-center rounded-full px-4 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 dark:focus-visible:ring-white ${
                        selected
                          ? "bg-white text-neutral-950 dark:bg-neutral-700 dark:text-white"
                          : "text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="mt-6 text-sm text-neutral-600 dark:text-neutral-400">
              For your daily workflow. Remove all limits and make Fernhill your
              everyday creative home.
            </p>

            <div className="mt-8 grid flex-1 grid-cols-1 gap-8 md:grid-cols-2 md:gap-6">
              {[
                {
                  name: "Plus",
                  was: "£8.00",
                  yearly: "4.80",
                  monthly: "8.00",
                  note: "One account: full-featured, no content limit. Ideal for individual creators.",
                },
                {
                  name: "Family",
                  was: "£15.00",
                  yearly: "9.00",
                  monthly: "15.00",
                  note: "Fixed-price bundle of 2 to 6 Plus accounts. Collaborate in a shared Space.",
                },
              ].map((plan) => (
                <div key={plan.name} className="flex flex-col">
                  <p className="text-sm font-medium text-neutral-950 dark:text-white">
                    {plan.name}
                  </p>
                  <p className="mt-2 text-sm text-neutral-500 line-through dark:text-neutral-400">
                    {plan.was}
                  </p>
                  <div className="relative mb-3 flex items-baseline gap-1 overflow-hidden">
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.span
                        key={`${plan.name}-${isYearly}`}
                        initial={{ y: reduce ? 0 : 16, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: reduce ? 0 : -16, opacity: 0 }}
                        transition={{ duration: 0.2, ease: EASE }}
                        className="text-4xl font-medium tracking-tight tabular-nums text-neutral-950 dark:text-white"
                      >
                        £{isYearly ? plan.yearly : plan.monthly}
                      </motion.span>
                    </AnimatePresence>
                    <span className="text-sm text-neutral-500 dark:text-neutral-400">
                      /month
                    </span>
                  </div>
                  <p className="mb-6 max-w-[30ch] text-sm text-neutral-600 dark:text-neutral-400">
                    {plan.note}
                  </p>

                  <div className="flex-1" />

                  <button type="button" className={`${secondary} w-fit`}>
                    Get started
                  </button>
                </div>
              ))}
            </div>
          </motion.div>
        </div>

        <motion.div
          {...rise(0.18)}
          className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-neutral-200 bg-white p-6 sm:flex-row sm:items-center sm:p-8 dark:border-neutral-800 dark:bg-neutral-900"
        >
          <div className="flex items-center gap-4">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-950 dark:bg-neutral-800 dark:text-white">
              <Users className="h-5 w-5" strokeWidth={1.75} />
            </span>
            <div>
              <h3 className="text-2xl font-medium tracking-tight text-neutral-950 dark:text-white">
                Big team?
              </h3>
              <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
                Discount available for groups up to 15.
              </p>
            </div>
          </div>
          <button type="button" className={`${secondary} w-full sm:w-auto`}>
            Contact us
          </button>
        </motion.div>
      </div>
    </section>
  );
}
