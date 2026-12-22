"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Box, Orbit, Workflow, Circle, ArrowRight } from "lucide-react";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const vehicles = [
  {
    title: "Client retainers",
    desc: "Lock in recurring revenue, streamline onboarding, and let us handle invoicing while you focus on the work.",
    photo:
      "https://images.unsplash.com/photo-1630673470267-417e4d361129?w=800&h=800&q=80&auto=format&fit=crop",
    alt: "Four people around a wooden table reviewing work on a laptop",
  },
  {
    title: "Project sprints",
    desc: "Scope tight, ship fast. Run fixed-fee engagements with milestones, approvals, and timelines all in one place.",
    photo:
      "https://images.unsplash.com/photo-1630673489068-d329fa4e2767?w=800&h=800&q=80&auto=format&fit=crop",
    alt: "A woman adds sticky notes to a whiteboard while a colleague looks on",
  },
  {
    title: "Collaborator pods",
    desc: "Assemble freelance crews in days, pay them on time, and keep every contract, NDA, and deliverable organized.",
    photo:
      "https://images.unsplash.com/photo-1630673287511-4d477913d7a0?w=800&h=800&q=80&auto=format&fit=crop",
    alt: "Three colleagues talking around a table by a window full of plants",
  },
  {
    title: "One-off gigs",
    desc: "Say yes to the walk-in job without the paperwork. Send a quote, collect payment, and close the loop in minutes.",
    photo:
      "https://images.unsplash.com/photo-1630673215780-c30a75dd8a6e?w=800&h=800&q=80&auto=format&fit=crop",
    alt: "Two men talking through a plan on a laptop at a wooden table",
  },
];

const icons = [Box, Orbit, Workflow, Circle];

export default function Features6() {
  const reduce = useReducedMotion();

  return (
    <section className="relative flex min-h-[var(--rb-section-min-h,100vh)] w-full items-start overflow-hidden bg-white px-4 py-24 sm:px-6 sm:py-28 lg:px-8 lg:py-32 dark:bg-neutral-950">
      <div className="mx-auto w-full max-w-[1400px]">
        <motion.h2
          initial={{ opacity: 0, y: reduce ? 0 : 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.6, ease: EASE }}
          className="max-w-2xl text-balance text-3xl font-medium leading-[1.08] tracking-tight text-neutral-950 sm:text-4xl lg:text-5xl dark:text-white"
        >
          Back-office built for every way your studio takes on work
        </motion.h2>

        <div className="mt-12 grid grid-cols-1 gap-4 sm:mt-16 sm:grid-cols-2 lg:grid-cols-4">
          {vehicles.map((v, i) => (
            <Card key={v.title} vehicle={v} index={i} Icon={icons[i]} />
          ))}
        </div>
      </div>
    </section>
  );
}

type Vehicle = (typeof vehicles)[number];

function Card({
  vehicle,
  index,
  Icon,
}: {
  vehicle: Vehicle;
  index: number;
  Icon: (typeof icons)[number];
}) {
  const [hovered, setHovered] = useState(false);
  const reduce = useReducedMotion();
  const words = vehicle.desc.split(" ");

  return (
    <motion.a
      href="#"
      initial={{ opacity: 0, y: reduce ? 0 : 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.6, ease: EASE, delay: Math.min(index, 6) * 0.06 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      className="group relative flex cursor-pointer flex-col rounded-[20px] bg-neutral-100 p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:bg-neutral-900 dark:focus-visible:ring-white dark:focus-visible:ring-offset-neutral-950"
    >
      <div className="relative aspect-square overflow-hidden rounded-[12px] bg-white dark:bg-neutral-950">
        <img
          src={vehicle.photo}
          alt={vehicle.alt}
          width={800}
          height={800}
          loading="lazy"
          decoding="async"
          className={`absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-500 ease-out dark:brightness-[0.85] ${
            hovered ? "scale-[1.03] opacity-0" : "scale-100 opacity-100"
          }`}
        />

        <div className="relative flex h-full flex-col p-4">
          <Icon
            className={`h-5 w-5 text-neutral-950 transition-opacity duration-300 dark:text-white ${
              hovered ? "opacity-100" : "opacity-0"
            }`}
            strokeWidth={1.75}
          />

          <p className="mt-3 max-w-[240px] text-pretty text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
            {words.map((w, wi) => (
              <motion.span
                key={wi}
                initial={false}
                animate={{
                  opacity: hovered ? 1 : 0,
                  y: hovered || reduce ? 0 : 4,
                  filter: hovered || reduce ? "blur(0px)" : "blur(3px)",
                }}
                transition={{
                  duration: 0.3,
                  delay: hovered && !reduce ? wi * 0.03 : 0,
                  ease: EASE,
                }}
                className="mr-[0.25em] inline-block"
              >
                {w}
              </motion.span>
            ))}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 px-3 pb-2 pt-4">
        <span className="text-base font-medium tracking-tight text-neutral-950 sm:text-lg dark:text-white">
          {vehicle.title}
        </span>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-neutral-700 transition-colors duration-300 group-hover:bg-neutral-950 group-hover:text-white group-focus-visible:bg-neutral-950 group-focus-visible:text-white dark:bg-neutral-800 dark:text-neutral-300 dark:group-hover:bg-white dark:group-hover:text-neutral-950 dark:group-focus-visible:bg-white dark:group-focus-visible:text-neutral-950">
          <ArrowRight
            className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5"
            strokeWidth={1.75}
          />
        </span>
      </div>
    </motion.a>
  );
}
