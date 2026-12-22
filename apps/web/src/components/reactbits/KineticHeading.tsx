import type { FC } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export interface KineticHeadingProps {
  text: string;
  className?: string;
  as?: "h1" | "h2";
}

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const KineticHeading: FC<KineticHeadingProps> = ({
  text,
  className,
  as = "h1",
}) => {
  const prefersReducedMotion = useReducedMotion();
  const words = text.split(" ");
  const Tag = as;

  return (
    <Tag
      className={cn(
        "font-display tracking-[-0.025em] text-[#0F172A]",
        className,
      )}
    >
      {words.map((word, index) => (
        <span
          key={`${word}-${index}`}
          className="inline-block overflow-visible align-baseline"
        >
          <motion.span
            className="inline-block"
            initial={prefersReducedMotion ? false : { opacity: 1, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.45,
              ease: EASE,
              delay: prefersReducedMotion ? 0 : Math.min(index * 0.045, 0.32),
            }}
          >
            {word}
          </motion.span>
          {index < words.length - 1 ? "\u00A0" : null}
        </span>
      ))}
    </Tag>
  );
};
