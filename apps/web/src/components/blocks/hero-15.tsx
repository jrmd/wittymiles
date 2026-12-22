"use client";

import { ArrowRight, ArrowUp } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useState, type FormEvent } from "react";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function Hero15() {
  const [query, setQuery] = useState("");
  const reduce = useReducedMotion();

  const rise = (delay: number) => ({
    initial: { opacity: 0, y: reduce ? 0 : 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6, ease: EASE, delay },
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
  };

  return (
    <section className="relative flex min-h-screen w-full items-center overflow-hidden bg-white px-4 py-12 sm:px-6 lg:px-8 dark:bg-neutral-950">
      <div className="mx-auto w-full max-w-[1400px]">
        <div className="flex flex-col items-center text-center">
          <motion.div {...rise(0.05)}>
            <a
              href="#"
              className="group inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-neutral-100 px-4 py-2 text-sm font-medium text-neutral-700 transition-colors duration-200 hover:bg-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:focus-visible:ring-white dark:focus-visible:ring-offset-neutral-950"
            >
              Free for 30 days: limited offer
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                strokeWidth={1.75}
              />
            </a>
          </motion.div>

          <motion.h1
            {...rise(0.12)}
            className="mt-8 text-5xl font-normal italic leading-none tracking-[-0.02em] text-neutral-950 sm:mt-12 sm:text-7xl md:text-8xl lg:text-[7rem] xl:text-[8.5rem] dark:text-white"
            style={{ fontFamily: "Georgia, 'Times New Roman', Times, serif" }}
          >
            Know your numbers
          </motion.h1>

          <motion.div {...rise(0.2)} className="mt-8 max-w-xl sm:mt-10">
            <p className="text-base font-medium leading-relaxed text-neutral-950 sm:text-lg dark:text-white">
              Acme is your personal AI business advisor.
            </p>
            <p className="mt-1 text-balance text-base leading-relaxed text-neutral-600 sm:text-lg dark:text-neutral-400">
              Monitor metrics, forecasts and revenue, and tune your growth
              strategy, all in one place.
            </p>
          </motion.div>

          <motion.div {...rise(0.28)} className="mt-8 w-full sm:mt-10 sm:w-auto">
            <a
              href="#"
              className="group inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-neutral-950 px-6 text-sm font-medium text-white transition-[background-color,transform] duration-200 hover:bg-neutral-800 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 focus-visible:ring-offset-white sm:w-auto dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 dark:focus-visible:ring-white dark:focus-visible:ring-offset-neutral-950"
            >
              Get started
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                strokeWidth={1.75}
              />
            </a>
          </motion.div>

          <motion.form
            {...rise(0.36)}
            onSubmit={onSubmit}
            className="mt-12 w-full max-w-2xl sm:mt-16"
          >
            <label htmlFor="hero-15-ask" className="sr-only">
              Ask Acme a question
            </label>
            <div className="flex items-center gap-2 rounded-full bg-neutral-100 p-2 transition-shadow duration-200 focus-within:ring-2 focus-within:ring-neutral-950 focus-within:ring-offset-2 focus-within:ring-offset-white dark:bg-neutral-900 dark:focus-within:ring-white dark:focus-within:ring-offset-neutral-950">
              <input
                id="hero-15-ask"
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Ask me anything..."
                className="h-11 min-w-0 flex-1 bg-transparent px-4 text-sm text-neutral-950 placeholder:text-neutral-500 focus:outline-none sm:text-base dark:text-white dark:placeholder:text-neutral-400"
              />
              <button
                type="submit"
                aria-label="Send question"
                className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-neutral-200 text-neutral-950 transition-[background-color,transform] duration-200 hover:bg-neutral-300 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 dark:bg-neutral-800 dark:text-white dark:hover:bg-neutral-700 dark:focus-visible:ring-white"
              >
                <ArrowUp className="h-5 w-5" strokeWidth={1.75} />
              </button>
            </div>
          </motion.form>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, ease: EASE, delay: 0.45 }}
            className="mt-6 text-sm text-neutral-500 sm:mt-8 dark:text-neutral-400"
          >
            Track everything. Ask anything.
          </motion.p>
        </div>
      </div>
    </section>
  );
}

export default Hero15;
