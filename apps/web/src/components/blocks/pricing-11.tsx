"use client";

import { useId } from "react";
import { motion, useReducedMotion } from "motion/react";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const steps = [
  { n: 1, label: "Create your account" },
  { n: 2, label: "Invite your team" },
  { n: 3, label: "Start shipping" },
];

export default function Pricing11() {
  const id = useId();
  const reduce = useReducedMotion();

  return (
    <section
      aria-labelledby={id}
      className="relative flex min-h-[var(--rb-section-min-h,100vh)] w-full items-center overflow-hidden bg-white px-4 py-24 sm:px-6 sm:py-32 lg:px-8 dark:bg-neutral-950"
    >
      <div className="relative mx-auto w-full max-w-[1400px]">
        <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 md:gap-0">
          <motion.article
            initial={{ opacity: 0, x: reduce ? 0 : -16 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.6, ease: EASE }}
            className="relative flex h-[380px] flex-col justify-center rounded-3xl bg-neutral-100 p-6 sm:p-8 md:h-[440px] md:p-10 md:pr-40 lg:h-[480px] lg:p-14 lg:pr-48 xl:pr-56 dark:bg-neutral-900"
          >
            <h3 className="font-serif text-3xl leading-[1.1] tracking-tight text-neutral-950 sm:text-4xl lg:text-5xl dark:text-white">
              Up and running
              <br />
              in minutes
            </h3>

            <ol className="mt-6 max-w-sm space-y-2 sm:mt-8">
              {steps.map((s) => (
                <li
                  key={s.n}
                  className="flex items-center gap-4 rounded-xl bg-white px-4 py-3 dark:bg-neutral-800"
                >
                  <span className="w-4 text-sm tabular-nums text-neutral-500 dark:text-neutral-400">
                    {s.n}
                  </span>
                  <span className="text-sm text-neutral-950 dark:text-white">
                    {s.label}
                  </span>
                </li>
              ))}
            </ol>
          </motion.article>

          <motion.article
            initial={{ opacity: 0, x: reduce ? 0 : 16 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.6, ease: EASE }}
            className="relative flex h-[380px] flex-col justify-center rounded-3xl bg-neutral-950 p-6 sm:p-8 md:h-[440px] md:p-10 md:pl-40 lg:h-[480px] lg:p-14 lg:pl-48 xl:pl-56 dark:bg-neutral-900"
          >
            <h2
              id={id}
              className="font-serif text-3xl leading-[1.1] tracking-tight text-white sm:text-4xl lg:text-5xl"
            >
              Simple, flat
              <br />
              pricing.
            </h2>

            <div className="mt-6">
              <p className="font-serif text-6xl leading-none tabular-nums text-white sm:text-7xl">
                $49
              </p>
              <p className="mt-2 text-sm text-neutral-400">
                Per month, per seat
              </p>
            </div>

            <button
              type="button"
              className="mt-8 inline-flex h-11 w-fit cursor-pointer items-center justify-center rounded-full bg-white px-6 text-sm font-medium text-neutral-950 transition-colors duration-200 hover:bg-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-neutral-950 active:scale-[0.98] dark:focus-visible:ring-offset-neutral-900"
            >
              Start free trial
            </button>
          </motion.article>
        </div>

        <motion.div
          initial={{ opacity: 0, y: reduce ? 0 : 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.7, ease: EASE, delay: 0.1 }}
          className="absolute left-1/2 top-1/2 z-10 hidden aspect-9/19 w-[200px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[40px] border-8 border-neutral-950 bg-neutral-200 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_12px_32px_-12px_rgba(0,0,0,0.18)] md:block md:w-[220px] lg:w-[270px] lg:rounded-[48px] lg:border-10 xl:w-[300px] dark:border-neutral-800 dark:bg-neutral-800 dark:shadow-none dark:ring-1 dark:ring-white/10"
        >
          <img
            src="https://images.unsplash.com/photo-1657757996603-acec063f1d9b?w=600&h=1266&q=80&auto=format&fit=crop"
            alt="A white desk with a monitor and an office chair in a bright, minimal room"
            width={600}
            height={1266}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        </motion.div>
      </div>
    </section>
  );
}
