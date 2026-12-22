"use client";

import { motion, useReducedMotion } from "motion/react";
import { ArrowRight } from "lucide-react";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const cards = [
  {
    rotate: -12,
    translateY: 40,
    src: "https://images.unsplash.com/photo-1518770660439-4636190af475?w=640&h=640&q=80&auto=format&fit=crop",
    alt: "Close-up of a green circuit board with chips",
  },
  {
    rotate: 0,
    translateY: 0,
    src: "https://images.unsplash.com/photo-1461749280684-dccba630e2f6?w=640&h=640&q=80&auto=format&fit=crop",
    alt: "Colorful lines of code on a dark editor screen",
  },
  {
    rotate: 12,
    translateY: 40,
    src: "https://images.unsplash.com/photo-1504868584819-f8e8b4b6d7e3?w=640&h=640&q=80&auto=format&fit=crop",
    alt: "A laptop showing charts next to a notebook",
  },
];

export function Hero10() {
  const reduce = useReducedMotion();

  const rise = (delay: number) => ({
    initial: { opacity: 0, y: reduce ? 0 : 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6, ease: EASE, delay },
  });

  return (
    <section className="relative flex min-h-screen w-full items-center overflow-hidden bg-white px-4 py-12 sm:px-6 lg:px-8 dark:bg-neutral-950">
      <div className="relative z-10 mx-auto w-full max-w-[1400px]">
        <div className="mb-12 flex flex-col items-start text-left sm:mb-20 sm:items-center sm:text-center lg:mb-24">
          <motion.h1
            {...rise(0.05)}
            className="max-w-3xl text-balance text-4xl font-medium leading-[1.04] tracking-tight text-neutral-950 sm:text-5xl lg:text-6xl xl:text-7xl dark:text-white"
          >
            Ship your first app this weekend
          </motion.h1>

          <motion.p
            {...rise(0.12)}
            className="mt-6 max-w-xl text-base leading-relaxed text-neutral-600 sm:text-lg dark:text-neutral-400"
          >
            Hosting, auth and a database in one place, set up in minutes for
            founders and solo builders.
          </motion.p>

          <motion.button
            type="button"
            {...rise(0.18)}
            className="group mt-8 inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-neutral-950 px-6 text-sm font-medium text-white transition-[background-color,transform] duration-200 hover:bg-neutral-800 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 dark:focus-visible:ring-white dark:focus-visible:ring-offset-neutral-950"
          >
            Get started now
            <ArrowRight
              className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
              strokeWidth={1.75}
            />
          </motion.button>
        </div>

        <div className="relative">
          <div className="pointer-events-none absolute left-1/2 top-[80%] z-10 aspect-square w-[250%] -translate-x-1/2 rounded-full bg-white ring-1 ring-neutral-200 sm:top-[40%] sm:w-[200%] dark:bg-neutral-950 dark:ring-neutral-800" />

          <div className="relative flex flex-row items-end justify-center -space-x-6 sm:-space-x-12 lg:-space-x-16">
            {cards.map((card, index) => (
              <motion.div
                key={card.src}
                className="relative h-28 w-28 origin-bottom overflow-hidden rounded-2xl bg-neutral-100 sm:h-64 sm:w-72 sm:rounded-3xl lg:h-72 lg:w-80 dark:bg-neutral-900"
                initial={{
                  opacity: 0,
                  y: reduce ? card.translateY : 80,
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
                        y: card.translateY - 12,
                        transition: {
                          type: "spring",
                          stiffness: 400,
                          damping: 25,
                        },
                      }
                }
                transition={{
                  duration: 0.7,
                  delay: 0.3 + index * 0.1,
                  ease: EASE,
                }}
              >
                <img
                  src={card.src}
                  alt={card.alt}
                  width={640}
                  height={640}
                  loading="eager"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default Hero10;
