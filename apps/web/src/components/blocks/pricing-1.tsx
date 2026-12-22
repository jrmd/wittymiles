"use client";

import { Check, Info } from "lucide-react";
import {
  motion,
  useAnimationFrame,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import { useId, useRef, useState } from "react";

const MovingBorder = ({
  children,
  duration = 3000,
  rx,
  ry,
}: {
  children: React.ReactNode;
  duration?: number;
  rx?: string;
  ry?: string;
}) => {
  const pathRef = useRef<SVGRectElement | null>(null);
  const progress = useMotionValue<number>(0);
  const reduce = useReducedMotion();

  useAnimationFrame((time: number) => {
    if (reduce) return;
    const length = pathRef.current?.getTotalLength();
    if (length) {
      const pxPerMillisecond = length / duration;
      progress.set((time * pxPerMillisecond) % length);
    }
  });

  const x = useTransform(
    progress,
    (val) => pathRef.current?.getPointAtLength(val).x,
  );
  const y = useTransform(
    progress,
    (val) => pathRef.current?.getPointAtLength(val).y,
  );

  const transform = useMotionTemplate`translateX(${x}px) translateY(${y}px) translateX(-50%) translateY(-50%)`;

  return (
    <>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
        className="absolute h-full w-full"
        width="100%"
        height="100%"
      >
        <rect
          fill="none"
          width="100%"
          height="100%"
          rx={rx}
          ry={ry}
          ref={pathRef}
        />
      </svg>
      <motion.div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          display: "inline-block",
          transform,
        }}
      >
        {children}
      </motion.div>
    </>
  );
};

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const primary =
  "inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-full bg-neutral-950 px-5 text-sm font-medium text-white transition-colors duration-200 hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 focus-visible:ring-offset-white active:scale-[0.98] dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 dark:focus-visible:ring-white dark:focus-visible:ring-offset-neutral-950";
const inverted =
  "inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-full bg-white px-5 text-sm font-medium text-neutral-950 transition-colors duration-200 hover:bg-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-neutral-950 active:scale-[0.98] dark:bg-neutral-950 dark:text-white dark:hover:bg-neutral-800 dark:focus-visible:ring-neutral-950 dark:focus-visible:ring-offset-white";

function BillingSwitch({
  yearly,
  onToggle,
  label,
  invert = false,
}: {
  yearly: boolean;
  onToggle: () => void;
  label: string;
  invert?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <span
        className={`text-sm font-medium ${
          invert
            ? "text-neutral-300 dark:text-neutral-600"
            : "text-neutral-600 dark:text-neutral-400"
        }`}
      >
        {yearly ? "Yearly" : "Monthly"}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={yearly}
        aria-label={label}
        onClick={onToggle}
        className={`relative h-6 w-11 cursor-pointer rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
          invert
            ? `focus-visible:ring-white focus-visible:ring-offset-neutral-950 dark:focus-visible:ring-neutral-950 dark:focus-visible:ring-offset-white ${
                yearly
                  ? "bg-white dark:bg-neutral-950"
                  : "bg-neutral-700 dark:bg-neutral-300"
              }`
            : `focus-visible:ring-neutral-950 focus-visible:ring-offset-white dark:focus-visible:ring-white dark:focus-visible:ring-offset-neutral-900 ${
                yearly
                  ? "bg-neutral-950 dark:bg-white"
                  : "bg-neutral-300 dark:bg-neutral-700"
              }`
        }`}
      >
        <span
          className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full transition-transform duration-200 ${
            invert
              ? "bg-neutral-950 dark:bg-white"
              : "bg-white dark:bg-neutral-950"
          } ${yearly ? "translate-x-5" : "translate-x-0"}`}
        />
      </button>
    </div>
  );
}

function Feature({ children, invert = false }: { children: string; invert?: boolean }) {
  return (
    <li className="flex items-start gap-3">
      <Check
        className={`mt-0.5 h-4 w-4 shrink-0 ${
          invert
            ? "text-white dark:text-neutral-950"
            : "text-neutral-950 dark:text-white"
        }`}
        strokeWidth={2}
      />
      <span
        className={`text-sm sm:text-base ${
          invert
            ? "text-neutral-200 dark:text-neutral-700"
            : "text-neutral-700 dark:text-neutral-300"
        }`}
      >
        {children}
      </span>
    </li>
  );
}

export default function Pricing1() {
  const id = useId();
  const reduce = useReducedMotion();
  const [proIsYearly, setProIsYearly] = useState(true);
  const [agencyIsYearly, setAgencyIsYearly] = useState(true);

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
            className="text-3xl font-medium leading-[1.08] tracking-tight text-neutral-950 sm:text-4xl lg:text-5xl dark:text-white"
          >
            Secure cloud storage
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-neutral-600 sm:text-lg dark:text-neutral-400">
            Store, sync, and share files securely.
          </p>
        </motion.div>

        <motion.div {...rise(0.06)} className="mx-auto mt-12 max-w-xl sm:mt-16">
          <div className="relative overflow-hidden rounded-3xl p-0.5">
            <div className="absolute inset-0 rounded-3xl">
              <MovingBorder duration={5000} rx="30%" ry="30%">
                <div className="h-48 w-48 bg-[radial-gradient(#0a0a0a_15%,transparent_70%)] opacity-40 dark:bg-[radial-gradient(#ffffff_15%,transparent_70%)] dark:opacity-50" />
              </MovingBorder>
            </div>
            <div className="relative flex flex-col items-start justify-between gap-4 rounded-[22px] border border-neutral-200 bg-neutral-50 py-4 pl-6 pr-4 sm:flex-row sm:items-center dark:border-neutral-800 dark:bg-neutral-900">
              <div>
                <h3 className="text-lg font-medium tracking-tight text-neutral-950 sm:text-xl dark:text-white">
                  Start free
                </h3>
                <div className="mt-1 flex items-center gap-1.5 text-neutral-600 dark:text-neutral-400">
                  <span className="text-sm">10 GB storage included</span>
                  <button
                    type="button"
                    aria-label="About the free storage"
                    className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-neutral-500 transition-colors hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 dark:text-neutral-400 dark:hover:text-white dark:focus-visible:ring-white"
                  >
                    <Info className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
              <button type="button" className={`${primary} sm:w-auto sm:px-6`}>
                Get started
              </button>
            </div>
          </div>
        </motion.div>

        <div className="mt-12 grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6">
          <motion.div
            {...rise(0.12)}
            className="flex flex-col rounded-2xl border border-neutral-200 bg-neutral-50 p-6 dark:border-neutral-800 dark:bg-neutral-900"
          >
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-xl font-medium tracking-tight text-neutral-950 sm:text-2xl dark:text-white">
                Pro
              </h3>
              <BillingSwitch
                yearly={proIsYearly}
                onToggle={() => setProIsYearly(!proIsYearly)}
                label="Bill Pro yearly"
              />
            </div>

            <p className="mt-6 text-sm text-neutral-600 sm:text-base dark:text-neutral-400">
              Individual storage for
            </p>
            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-3xl font-medium tracking-tight tabular-nums text-neutral-950 sm:text-4xl dark:text-white">
                ${proIsYearly ? "16" : "20"}
              </span>
              <span className="text-sm text-neutral-500 dark:text-neutral-400">
                per seat / month
              </span>
            </div>

            <div className="flex-1" />

            <ul className="mb-6 mt-12 space-y-3">
              <Feature>100 GB secure storage</Feature>
              <Feature>File versioning</Feature>
              <Feature>2FA security</Feature>
            </ul>

            <button type="button" className={primary}>
              Get Pro
            </button>
          </motion.div>

          <motion.div
            {...rise(0.18)}
            className="flex flex-col rounded-2xl bg-neutral-950 p-6 dark:bg-white"
          >
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-xl font-medium tracking-tight text-white sm:text-2xl dark:text-neutral-950">
                Team
              </h3>
              <BillingSwitch
                yearly={agencyIsYearly}
                onToggle={() => setAgencyIsYearly(!agencyIsYearly)}
                label="Bill Team yearly"
                invert
              />
            </div>

            <p className="mt-6 text-sm text-neutral-300 sm:text-base dark:text-neutral-600">
              Team collaboration for
            </p>
            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-3xl font-medium tracking-tight tabular-nums text-white sm:text-4xl dark:text-neutral-950">
                ${agencyIsYearly ? "48" : "60"}
              </span>
              <span className="text-sm text-neutral-400 dark:text-neutral-500">
                per seat / month
              </span>
            </div>

            <div className="flex-1" />

            <div className="mb-6 mt-12">
              <p className="mb-3 text-sm font-medium text-neutral-300 dark:text-neutral-600">
                Everything in Pro, plus:
              </p>
              <ul>
                <Feature invert>1 TB team storage</Feature>
              </ul>
            </div>

            <button type="button" className={inverted}>
              Get Team plan
            </button>
          </motion.div>

          <motion.div
            {...rise(0.24)}
            className="flex flex-col rounded-2xl border border-neutral-200 bg-neutral-50 p-6 dark:border-neutral-800 dark:bg-neutral-900"
          >
            <h3 className="text-xl font-medium tracking-tight text-neutral-950 sm:text-2xl dark:text-white">
              Enterprise
            </h3>
            <p className="mt-6 text-sm text-neutral-600 sm:text-base dark:text-neutral-400">
              Unlimited storage with advanced admin controls
            </p>

            <div className="flex-1" />

            <ul className="mb-6 mt-12 space-y-3">
              <Feature>Unlimited storage</Feature>
              <Feature>Advanced permissions</Feature>
              <Feature>24/7 priority support</Feature>
            </ul>

            <button type="button" className={primary}>
              Schedule a call
            </button>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
