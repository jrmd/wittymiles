"use client";

import { motion, useReducedMotion } from "motion/react";
import { Globe, TrendingUp, BarChart3, Zap } from "lucide-react";
import { useEffect, useRef } from "react";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function Features3() {
  const marquee1Ref = useRef<HTMLDivElement>(null);
  const marquee2Ref = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);
  const reduce = useReducedMotion();

  const features = [
    {
      icon: Globe,
      description: "Curated selection of premium properties",
    },
    {
      icon: TrendingUp,
      description: "Over 200 luxury properties available",
    },
    {
      icon: BarChart3,
      description: "Detailed listings with market analysis",
    },
    {
      icon: Zap,
      description: "New properties added every week",
    },
  ];

  const images = [
    {
      name: "Open-plan living room with a pale sofa and a timber wall",
      url: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=640&h=640&q=80&auto=format&fit=crop",
    },
    {
      name: "Two-story house with timber cladding and a gravel drive",
      url: "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?w=640&h=640&q=80&auto=format&fit=crop",
    },
    {
      name: "House with a glass corner beside a tall gum tree at dusk",
      url: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=640&h=640&q=80&auto=format&fit=crop",
    },
    {
      name: "Bedroom with floor-to-ceiling windows onto a balcony",
      url: "https://images.unsplash.com/photo-1600573472591-ee6b68d14c68?w=640&h=640&q=80&auto=format&fit=crop",
    },
    {
      name: "House with a cedar-clad wing and a stepping-stone lawn",
      url: "https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?w=640&h=640&q=80&auto=format&fit=crop",
    },
    {
      name: "White concrete house set among trees",
      url: "https://images.unsplash.com/photo-1523217582562-09d0def993a6?w=640&h=640&q=80&auto=format&fit=crop",
    },
  ];

  const secondColumn = [...images.slice(3), ...images.slice(0, 3)];

  useEffect(() => {
    const marquee1 = marquee1Ref.current;
    const marquee2 = marquee2Ref.current;

    if (!marquee1 || !marquee2 || reduce) return;

    let frame: number;
    let progress1 = 0;
    let progress2 = 50;

    const animate = () => {
      if (!pausedRef.current) {
        progress1 += 0.03;
        if (progress1 >= 50) {
          progress1 = 0;
        }
        progress2 -= 0.03;
        if (progress2 <= 0) {
          progress2 = 50;
        }
      }
      marquee1.style.transform = `translateY(-${progress1}%)`;
      marquee2.style.transform = `translateY(-${progress2}%)`;

      frame = requestAnimationFrame(animate);
    };

    frame = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(frame);
    };
  }, [reduce]);

  const tile = (image: (typeof images)[number], key: string) => (
    <div key={key} className="pb-4">
      <div className="aspect-square w-full overflow-hidden rounded-2xl bg-neutral-100 dark:bg-neutral-900">
        <img
          src={image.url}
          alt={image.name}
          width={640}
          height={640}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover grayscale transition-[filter] duration-500 hover:grayscale-0 dark:brightness-[0.85]"
        />
      </div>
    </div>
  );

  return (
    <section className="relative w-full overflow-hidden bg-white px-4 py-24 sm:px-6 sm:py-28 lg:px-8 lg:py-32 dark:bg-neutral-950">
      <div className="mx-auto w-full max-w-[1400px]">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-3">
          <div className="flex flex-col lg:col-span-2">
            <motion.div
              initial={{ opacity: 0, y: reduce ? 0 : 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.6, ease: EASE }}
              className="max-w-3xl"
            >
              <h2 className="text-balance text-3xl font-medium leading-[1.08] tracking-tight text-neutral-950 sm:text-4xl lg:text-5xl dark:text-white">
                Invest in luxury real estate
              </h2>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-neutral-600 sm:text-lg dark:text-neutral-400">
                Access exclusive investment opportunities in high-value
                properties across major cities, focusing on prime locations with
                proven returns.
              </p>
            </motion.div>

            <ul className="mt-10 grid max-w-2xl grid-cols-1 gap-x-8 gap-y-6 sm:mt-12 sm:grid-cols-2">
              {features.map((feature, index) => {
                const Icon = feature.icon;
                return (
                  <motion.li
                    key={feature.description}
                    initial={{ opacity: 0, y: reduce ? 0 : 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-80px" }}
                    transition={{
                      duration: 0.6,
                      ease: EASE,
                      delay: 0.1 + Math.min(index, 6) * 0.06,
                    }}
                    className="flex items-center gap-4"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
                      <Icon
                        className="h-5 w-5 text-neutral-950 dark:text-white"
                        strokeWidth={1.75}
                      />
                    </span>

                    <p className="max-w-[22ch] text-balance text-sm leading-relaxed text-neutral-600 sm:text-base dark:text-neutral-400">
                      {feature.description}
                    </p>
                  </motion.li>
                );
              })}
            </ul>
          </div>

          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.6, ease: EASE }}
            onMouseEnter={() => {
              pausedRef.current = true;
            }}
            onMouseLeave={() => {
              pausedRef.current = false;
            }}
            className="relative h-[420px] lg:col-span-1 lg:h-[700px]"
          >
            <div className="relative grid h-full grid-cols-2 gap-4 overflow-hidden">
              <div className="pointer-events-none absolute inset-0 z-10">
                <div className="absolute inset-x-0 top-0 h-24 bg-linear-to-b from-white to-transparent dark:from-neutral-950" />
                <div className="absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-white to-transparent dark:from-neutral-950" />
              </div>

              <div className="relative overflow-hidden">
                <div ref={marquee1Ref} className="flex flex-col">
                  {[...images, ...images].map((image, index) =>
                    tile(image, `marquee1-${index}`),
                  )}
                </div>
              </div>

              <div className="relative overflow-hidden">
                <div
                  ref={marquee2Ref}
                  className="flex flex-col"
                  style={{ transform: "translateY(-50%)" }}
                >
                  {[...secondColumn, ...secondColumn].map((image, index) =>
                    tile(image, `marquee2-${index}`),
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

export default Features3;
