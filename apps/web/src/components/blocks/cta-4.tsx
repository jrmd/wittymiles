"use client";

import { useId, useRef } from "react";
import { ArrowRight } from "lucide-react";
import {
  motion,
  useAnimationFrame,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export default function Cta4() {
  const id = useId();
  const reduce = useReducedMotion();
  const paused = useRef(false);
  const progress = useMotionValue(0);
  const x = useTransform(progress, (v) => `${-v}%`);

  useAnimationFrame((_, delta) => {
    if (reduce || paused.current) return;
    const next = progress.get() + (50 / 40) * (Math.min(delta, 64) / 1000);
    progress.set(next >= 50 ? next - 50 : next);
  });

  const images = [
    {
      id: 1,
      url: "https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=400&h=600&fit=crop",
      alt: "Developer coding security systems",
    },
    {
      id: 2,
      url: "https://images.unsplash.com/photo-1555949963-ff9fe0c870eb?w=400&h=600&fit=crop",
      alt: "Modern data center",
    },
    {
      id: 3,
      url: "https://images.unsplash.com/photo-1763128516808-785e80c1dd68?w=400&h=600&fit=crop",
      alt: "Analyst typing in front of several monitors in a dark room",
    },
    {
      id: 4,
      url: "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=400&h=600&fit=crop",
      alt: "Tech workspace planning",
    },
    {
      id: 5,
      url: "https://images.unsplash.com/photo-1784652852605-6945598f2af3?w=400&h=600&fit=crop",
      alt: "Rows of white server cabinets in a bright data center",
    },
    {
      id: 6,
      url: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=400&h=600&fit=crop",
      alt: "Developer at workstation",
    },
    {
      id: 7,
      url: "https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=400&h=600&fit=crop",
      alt: "Tech team meeting",
    },
    {
      id: 8,
      url: "https://images.unsplash.com/photo-1531482615713-2afd69097998?w=400&h=600&fit=crop",
      alt: "Engineers collaborating",
    },
  ];

  const duplicatedImages = [...images, ...images];

  const reveal = (delay: number) => ({
    initial: { opacity: 0, y: reduce ? 0 : 16 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: "-80px" },
    transition: { duration: 0.6, ease: EASE, delay },
  });

  return (
    <section
      aria-labelledby={id}
      className="relative flex min-h-[var(--rb-section-min-h,100vh)] w-full flex-col items-center justify-center overflow-hidden bg-white px-4 py-24 sm:px-6 sm:py-28 lg:px-8 lg:py-32 dark:bg-neutral-950"
    >
      <div className="mx-auto flex w-full max-w-[1400px] items-center justify-center">
        <div className="text-center">
          <motion.h2
            id={id}
            {...reveal(0)}
            className="text-4xl font-medium leading-[1.04] tracking-tight text-neutral-950 sm:text-5xl lg:text-6xl xl:text-7xl dark:text-white"
          >
            Protect the digital world
          </motion.h2>

          <motion.p
            {...reveal(0.06)}
            className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-neutral-600 sm:text-lg dark:text-neutral-400"
          >
            Join a 40-person security team that defends hospitals, banks and
            city networks around the clock.
          </motion.p>

          <motion.div {...reveal(0.12)} className="mt-10 flex justify-center">
            <a
              href="#"
              className="group inline-flex h-12 cursor-pointer items-center gap-3 rounded-full bg-neutral-950 pl-6 pr-1.5 text-sm font-medium text-white transition-[background-color,transform] duration-200 hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 focus-visible:ring-offset-white active:scale-[0.98] sm:text-base dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 dark:focus-visible:ring-white dark:focus-visible:ring-offset-neutral-950"
            >
              Join our team
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-neutral-950 transition-transform duration-200 group-hover:translate-x-0.5 dark:bg-neutral-950 dark:text-white">
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </span>
            </a>
          </motion.div>
        </div>
      </div>

      <div
        className="-mx-4 mt-16 w-[calc(100%+2rem)] overflow-x-clip pt-12 sm:-mx-6 sm:mt-20 sm:w-[calc(100%+3rem)] lg:-mx-8 lg:w-[calc(100%+4rem)]"
        onPointerEnter={() => {
          paused.current = true;
        }}
        onPointerLeave={() => {
          paused.current = false;
        }}
      >
        <motion.ul
          className="flex w-max"
          style={{ x, willChange: "transform" }}
        >
          {duplicatedImages.map((image, index) => (
            <li
              key={`${image.id}-${index}`}
              aria-hidden={index >= images.length || undefined}
              className={`shrink-0 pr-4 sm:pr-6 md:pr-8 ${
                index % 2 === 1 ? "-mt-8 sm:-mt-10 md:-mt-12 lg:-mt-16" : ""
              }`}
            >
              <div className="h-44 w-32 overflow-hidden rounded-2xl bg-neutral-100 sm:h-48 sm:w-36 md:h-56 md:w-44 lg:h-64 lg:w-48 dark:bg-neutral-800">
                <img
                  src={image.url}
                  alt={index < images.length ? image.alt : ""}
                  width={400}
                  height={600}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              </div>
            </li>
          ))}
        </motion.ul>
      </div>
    </section>
  );
}
