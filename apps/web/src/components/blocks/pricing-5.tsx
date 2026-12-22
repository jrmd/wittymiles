"use client";

import { useId } from "react";
import { Check } from "lucide-react";
import { motion, useReducedMotion, type Variants } from "motion/react";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const plans = [
  {
    name: "Hobby",
    price: "$0",
    label: "forever",
    features: [
      "5,000 monthly API calls",
      "Basic analytics",
      "Community support",
      "1 project",
    ],
  },
  {
    name: "Pro",
    price: "$49",
    label: "per month",
    features: [
      "100,000 monthly API calls",
      "Advanced analytics",
      "Priority email support",
      "Unlimited projects",
    ],
  },
  {
    name: "Enterprise",
    price: "$499+",
    label: "per month",
    features: [
      "Unlimited API calls",
      "Dedicated success manager",
      "99.99% Uptime SLA",
      "Custom contracts",
    ],
  },
];

export function Pricing5() {
  const id = useId();
  const reduce = useReducedMotion();

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.06,
        delayChildren: 0.1,
      },
    },
  };

  const gridVariants: Variants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.06,
      },
    },
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: reduce ? 0 : 16 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
  };

  return (
    <section
      aria-labelledby={id}
      className="relative flex w-full items-start overflow-hidden bg-white px-4 py-24 sm:px-6 sm:py-28 lg:items-center lg:px-8 lg:py-32 dark:bg-neutral-950"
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
            id={id}
            variants={itemVariants}
            className="mx-auto max-w-2xl text-4xl font-medium leading-[1.1] tracking-tight text-balance text-neutral-950 sm:text-5xl dark:text-white"
          >
            Infrastructure that scales,{" "}
            <span className="text-neutral-500 dark:text-neutral-400">
              from prototype to production.
            </span>
          </motion.h2>
        </div>

        <motion.div
          variants={gridVariants}
          className="mx-auto mt-12 grid w-full max-w-6xl grid-cols-1 gap-4 sm:mt-16 lg:grid-cols-3 lg:gap-0"
        >
          {plans.map((plan) => (
            <motion.div
              key={plan.name}
              variants={itemVariants}
              className="relative flex flex-col rounded-2xl border border-neutral-200 bg-transparent p-8 transition-colors duration-300 hover:bg-neutral-50 sm:p-10 lg:mb-0 lg:rounded-none lg:border-y lg:border-l lg:border-r-0 lg:first:rounded-l-2xl lg:last:rounded-r-2xl lg:last:border-r dark:border-neutral-800 dark:hover:bg-neutral-900/60"
            >
              <div className="mb-8">
                <h3 className="mb-2 text-xl font-medium tracking-tight text-neutral-950 dark:text-white">
                  {plan.name}
                </h3>
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-medium tracking-tight tabular-nums text-neutral-950 sm:text-5xl dark:text-white">
                    {plan.price}
                  </span>
                  <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-sm font-medium text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400">
                    {plan.label}
                  </span>
                </div>
              </div>

              <ul className="space-y-4">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-3">
                    <Check
                      className="mt-1 h-4 w-4 shrink-0 text-neutral-950 dark:text-white"
                      strokeWidth={2}
                    />
                    <span className="text-base text-neutral-600 sm:text-lg dark:text-neutral-300">
                      {feature}
                    </span>
                  </li>
                ))}
              </ul>
            </motion.div>
          ))}
        </motion.div>

        <motion.div variants={itemVariants} className="mt-12 sm:mt-16">
          <button
            type="button"
            className="inline-flex h-11 cursor-pointer items-center justify-center rounded-full bg-neutral-950 px-6 text-sm font-medium text-white transition-colors duration-200 hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 focus-visible:ring-offset-white active:scale-[0.98] dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 dark:focus-visible:ring-white dark:focus-visible:ring-offset-neutral-950"
          >
            Get started
          </button>
        </motion.div>
      </motion.div>
    </section>
  );
}

export default Pricing5;
