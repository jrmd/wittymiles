import { useRef, useState, type FC, type MouseEvent, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export interface SpotlightFeatureCardProps {
  children: ReactNode;
  className?: string;
}

export const SpotlightFeatureCard: FC<SpotlightFeatureCardProps> = ({
  children,
  className,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const [position, setPosition] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [active, setActive] = useState(false);

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    setPosition({
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    });
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setActive(true)}
      onMouseLeave={() => setActive(false)}
      className={cn(
        "relative overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white p-7 transition-[border-color,box-shadow] duration-200 hover:border-slate-300 hover:shadow-sm",
        className,
      )}
    >
      {!prefersReducedMotion ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: active ? 1 : 0,
            background: `radial-gradient(360px circle at ${position.x}px ${position.y}px, rgba(252, 76, 2, 0.08), rgba(15, 23, 42, 0.03) 42%, transparent 72%)`,
          }}
        />
      ) : null}
      <div className="relative z-10">{children}</div>
    </div>
  );
};
