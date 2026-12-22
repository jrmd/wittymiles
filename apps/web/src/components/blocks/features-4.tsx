"use client";

import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { useState, useEffect, useRef } from "react";
import { Check, Code2, Palette, Zap, Shield } from "lucide-react";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface Features4Props {
  autoPlay?: boolean;
  autoPlayDelay?: number;
}

export function Features4({
  autoPlay = true,
  autoPlayDelay = 5000,
}: Features4Props) {
  const [activeTab, setActiveTab] = useState(0);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const reduce = useReducedMotion();

  const tabs = [
    {
      icon: Code2,
      title: "Developer friendly",
      description:
        "Built with modern technologies and best practices for seamless integration.",
      features: [
        "Clean, well-documented code",
        "Comprehensive API documentation",
        "TypeScript support included",
        "Regular updates and maintenance",
      ],
    },
    {
      icon: Palette,
      title: "Fully customizable",
      description:
        "Tailor every aspect to match your brand and design requirements perfectly.",
      features: [
        "Theme customization system",
        "CSS variables for quick changes",
        "Component composition patterns",
        "Flexible styling options",
      ],
    },
    {
      icon: Zap,
      title: "Performance first",
      description:
        "Optimized for speed with lazy loading, code splitting, and efficient rendering.",
      features: [
        "Bundle size optimization",
        "Lazy loading components",
        "Server-side rendering ready",
        "Minimal runtime overhead",
      ],
    },
    {
      icon: Shield,
      title: "Enterprise ready",
      description:
        "Battle-tested security features and compliance standards for peace of mind.",
      features: [
        "SOC 2 Type II certified",
        "GDPR compliant by design",
        "Regular security audits",
        "Data encryption at rest",
      ],
    },
  ];

  useEffect(() => {
    if (!autoPlay) return;

    const startAutoPlay = () => {
      intervalRef.current = setInterval(() => {
        setActiveTab((prev) => (prev + 1) % tabs.length);
      }, autoPlayDelay);
    };

    startAutoPlay();

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [autoPlay, autoPlayDelay, tabs.length]);

  const handleTabClick = (index: number) => {
    setActiveTab(index);

    if (autoPlay && intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = setInterval(() => {
        setActiveTab((prev) => (prev + 1) % tabs.length);
      }, autoPlayDelay);
    }
  };

  return (
    <section className="relative w-full overflow-hidden bg-white px-4 py-24 sm:px-6 sm:py-28 lg:px-8 lg:py-32 dark:bg-neutral-950">
      <div className="mx-auto w-full max-w-[1400px]">
        <motion.div
          initial={{ opacity: 0, y: reduce ? 0 : 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.6, ease: EASE }}
          className="mx-auto max-w-3xl text-center"
        >
          <h2 className="text-balance text-3xl font-medium leading-[1.08] tracking-tight text-neutral-950 sm:text-4xl lg:text-5xl dark:text-white">
            Made to fit your stack
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-neutral-600 sm:text-lg dark:text-neutral-400">
            Typed, themeable components that stay fast in production.
          </p>
        </motion.div>

        <div className="mt-12 grid grid-cols-1 gap-4 sm:mt-16 lg:grid-cols-12">
          <div
            role="tablist"
            aria-label="Feature areas"
            className="flex flex-col justify-between gap-4 lg:col-span-4"
          >
            {tabs.map((tab, index) => {
              const Icon = tab.icon;
              const isActive = activeTab === index;

              return (
                <motion.button
                  key={tab.title}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  initial={{ opacity: 0, y: reduce ? 0 : 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-80px" }}
                  transition={{
                    duration: 0.6,
                    ease: EASE,
                    delay: Math.min(index, 6) * 0.06,
                  }}
                  onClick={() => handleTabClick(index)}
                  className={`flex w-full flex-1 cursor-pointer items-start rounded-2xl p-5 text-left transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 focus-visible:ring-offset-white md:p-6 dark:focus-visible:ring-white dark:focus-visible:ring-offset-neutral-950 ${
                    isActive
                      ? "bg-neutral-100 dark:bg-neutral-800"
                      : "bg-neutral-50 hover:bg-neutral-100/70 dark:bg-neutral-900 dark:hover:bg-neutral-800/60"
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors duration-200 ${
                        isActive
                          ? "bg-neutral-950 text-white dark:bg-white dark:text-neutral-950"
                          : "bg-white text-neutral-950 dark:bg-neutral-800 dark:text-white"
                      }`}
                    >
                      <Icon className="h-5 w-5" strokeWidth={1.75} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-medium tracking-tight text-neutral-950 md:text-lg dark:text-white">
                        {tab.title}
                      </h3>
                      <p
                        className={`mt-1 text-sm leading-relaxed ${
                          isActive
                            ? "text-neutral-600 dark:text-neutral-400"
                            : "text-neutral-500 dark:text-neutral-400"
                        }`}
                      >
                        {tab.description}
                      </p>
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>

          <div className="flex lg:col-span-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                role="tabpanel"
                initial={{ opacity: 0, y: reduce ? 0 : 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: reduce ? 0 : -12 }}
                transition={{ duration: 0.3, ease: EASE }}
                className="flex flex-1 flex-col justify-center rounded-2xl border border-neutral-200 bg-white p-6 md:p-8 lg:p-10 dark:border-neutral-800 dark:bg-neutral-900"
              >
                <div className="mb-8">
                  <h3 className="text-xl font-medium tracking-tight text-neutral-950 sm:text-2xl dark:text-white">
                    {tabs[activeTab].title}
                  </h3>

                  <p className="mt-3 max-w-xl text-base leading-relaxed text-neutral-600 dark:text-neutral-400">
                    {tabs[activeTab].description}
                  </p>
                </div>

                <ul className="space-y-3">
                  {tabs[activeTab].features.map((feature, index) => (
                    <motion.li
                      key={feature}
                      initial={{ opacity: 0, y: reduce ? 0 : 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.4,
                        ease: EASE,
                        delay: index * 0.06,
                      }}
                      className="flex items-center gap-3 rounded-xl bg-neutral-50 p-4 dark:bg-neutral-800/60"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-950 dark:bg-white">
                        <Check
                          className="h-3.5 w-3.5 text-white dark:text-neutral-950"
                          strokeWidth={2.5}
                        />
                      </span>
                      <span className="text-sm font-medium text-neutral-800 md:text-base dark:text-neutral-200">
                        {feature}
                      </span>
                    </motion.li>
                  ))}
                </ul>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Features4;
