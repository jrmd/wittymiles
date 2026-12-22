import type { PlanTier } from "@wittymiles/shared";

export type PrototypeId = "emerald" | "cobalt" | "midnight";

export interface PrototypePageProps {
  selectedPlan: PlanTier;
  onSelectPlan: (plan: PlanTier) => void;
  onNavigateDashboard: () => void;
  isAuthenticated?: boolean;
  athleteName?: string;
}
