import { DEFAULT_GOALS, FREE_WATERMARK_TEXT, SPRUCE_CATALOG } from "../data/catalog";
import type {
  PlanTier,
  SpruceActivityInput,
  SpruceModuleId,
  SpruceResult,
  SpruceSection,
  WatermarkResult,
} from "../types";
import { buildSprucedTitle, MODULE_RUNNERS } from "./modules";

const MODULE_TIER_MAP = new Map<SpruceModuleId, PlanTier>(
  SPRUCE_CATALOG.map((def) => [def.id, def.tier]),
);

const FREE_SEPARATOR = "\n\n—\n";

export const MANAGED_DIVIDER = "\n\n───\n";
const LEGACY_MANAGED_DIVIDER = "\n\n—\n";
const MANAGED_DIVIDER_PREFIX = "───\n";
const LEGACY_MANAGED_DIVIDER_PREFIX = "—\n";

export function splitManagedDescription(description: string): {
  userProse: string;
  managedBlock: string | null;
} {
  if (!description) {
    return { userProse: "", managedBlock: null };
  }

  if (description.startsWith(MANAGED_DIVIDER_PREFIX)) {
    return {
      userProse: "",
      managedBlock: description.slice(MANAGED_DIVIDER_PREFIX.length),
    };
  }

  const managedIdx = description.indexOf(MANAGED_DIVIDER);
  if (managedIdx !== -1) {
    return {
      userProse: description.slice(0, managedIdx).trim(),
      managedBlock: description.slice(managedIdx + MANAGED_DIVIDER.length),
    };
  }

  if (description.startsWith(LEGACY_MANAGED_DIVIDER_PREFIX)) {
    return {
      userProse: "",
      managedBlock: description.slice(LEGACY_MANAGED_DIVIDER_PREFIX.length),
    };
  }

  const legacyIdx = description.indexOf(LEGACY_MANAGED_DIVIDER);
  if (legacyIdx !== -1) {
    return {
      userProse: description.slice(0, legacyIdx).trim(),
      managedBlock: description.slice(legacyIdx + LEGACY_MANAGED_DIVIDER.length),
    };
  }

  return {
    userProse: description.trim(),
    managedBlock: null,
  };
}

export function composeManagedDescription(
  userProse: string,
  managedBlock: string,
): string {
  const cleanProse = splitManagedDescription(userProse).userProse;
  const cleanManaged = managedBlock.trim();

  if (!cleanManaged) {
    return cleanProse;
  }
  if (!cleanProse) {
    return `${MANAGED_DIVIDER_PREFIX}${cleanManaged}`;
  }
  return `${cleanProse}${MANAGED_DIVIDER}${cleanManaged}`;
}

export function applyWatermark(
  description: string,
  plan: PlanTier,
  customFooter?: string,
  showWatermark = true,
): WatermarkResult {
  const effectiveShowWatermark = plan === "free" ? true : showWatermark;
  const footer = plan === "pro" ? customFooter?.trim() : undefined;
  const base = description.trim();

  if (effectiveShowWatermark) {
    if (base.endsWith(FREE_WATERMARK_TEXT)) {
      return {
        text: base,
        watermarkApplied: true,
        watermarkText: FREE_WATERMARK_TEXT,
      };
    }
    const withFooter =
      footer && !base.endsWith(footer)
        ? base.length > 0
          ? `${base}\n\n${footer}`
          : footer
        : base;
    const text =
      withFooter.length > 0
        ? `${withFooter}${FREE_SEPARATOR}${FREE_WATERMARK_TEXT}`
        : `${FREE_SEPARATOR}${FREE_WATERMARK_TEXT}`;
    return {
      text,
      watermarkApplied: true,
      watermarkText: FREE_WATERMARK_TEXT,
    };
  }

  // Pro plan with showWatermark = false: optionally append customFooter only
  if (!footer) {
    return {
      text: base,
      watermarkApplied: false,
      watermarkText: null,
    };
  }

  if (base.endsWith(footer)) {
    return {
      text: base,
      watermarkApplied: false,
      watermarkText: null,
    };
  }

  const text = base.length > 0 ? `${base}\n\n${footer}` : footer;
  return {
    text,
    watermarkApplied: false,
    watermarkText: null,
  };
}

function normalizeSportFilter(value: string): string {
  return value.replace(/[\s_-]+/g, "").toLowerCase();
}

function matchesSportFilters(sportType: string, sportFilters: readonly string[]): boolean {
  if (sportFilters.length === 0) {
    return true;
  }
  const normalized = normalizeSportFilter(sportType);
  return sportFilters.some((filter) => normalizeSportFilter(filter) === normalized);
}

export function spruceActivity(input: SpruceActivityInput): SpruceResult {
  const { activity, profile, plan } = input;
  const existingDescription = activity.existingDescription?.trim() ?? "";

  if (!profile.enabled || !matchesSportFilters(activity.sportType, profile.sportFilters)) {
    return {
      title: activity.name,
      description: existingDescription,
      modulesApplied: [],
      proLockedModules: [],
      watermarkApplied: false,
      watermarkText: null,
      sections: [],
    };
  }

  const modulesApplied: SpruceModuleId[] = [];
  const proLockedModules: SpruceModuleId[] = [];
  const sections: SpruceSection[] = [];

  let title = activity.name;
  let applyCustomSignoff = false;
  const seenModuleIds = new Set<SpruceModuleId>();

  for (const config of profile.modules) {
    if (seenModuleIds.has(config.id)) {
      continue;
    }
    seenModuleIds.add(config.id);
    if (!config.enabled) {
      continue;
    }

    const tier = MODULE_TIER_MAP.get(config.id) ?? "pro";
    if (plan === "free" && tier === "pro") {
      if (!proLockedModules.includes(config.id)) {
        proLockedModules.push(config.id);
      }
      continue;
    }

    if (config.id === "ai_title_sprucer") {
      const protectCustomTitles = profile.protectCustomTitles ?? true;
      title = buildSprucedTitle(
        activity,
        profile.tone,
        profile.titleMode,
        protectCustomTitles,
      );
      if (title !== activity.name) {
        modulesApplied.push(config.id);
        sections.push({
          moduleId: "ai_title_sprucer",
          label: "Title Sprucer",
          text: title,
        });
      }
      continue;
    }

    if (config.id === "custom_signoff") {
      applyCustomSignoff = true;
      const footer = profile.customFooter?.trim();
      if (footer) {
        modulesApplied.push(config.id);
        sections.push({
          moduleId: "custom_signoff",
          label: "Sign-off",
          text: footer,
        });
      }
      continue;
    }

    const runner = MODULE_RUNNERS[config.id];
    const text = runner.run({
      activity,
      tone: profile.tone,
      unitSystem: profile.unitSystem,
      options: config.options,
      goals: profile.goals ?? DEFAULT_GOALS,
    });
    modulesApplied.push(config.id);
    sections.push({
      moduleId: config.id,
      label: runner.label,
      text,
    });
  }

  const bodyLines = sections
    .filter(
      (section) =>
        section.moduleId !== "ai_title_sprucer" && section.moduleId !== "custom_signoff",
    )
    .map((section) => section.text);

  const { userProse } = splitManagedDescription(existingDescription);
  const managedBody = bodyLines.join("\n");
  const customFooter = applyCustomSignoff ? profile.customFooter : undefined;
  const watermarked = applyWatermark(
    managedBody,
    plan,
    customFooter,
    profile.showWatermark ?? true,
  );
  const cleanManaged = watermarked.text.startsWith(FREE_SEPARATOR)
    ? watermarked.text.slice(FREE_SEPARATOR.length)
    : watermarked.text;
  const description =
    profile.descriptionMode === "replace"
      ? cleanManaged.trim()
      : composeManagedDescription(userProse, cleanManaged);

  return {
    title,
    description,
    modulesApplied,
    proLockedModules,
    watermarkApplied: watermarked.watermarkApplied,
    watermarkText: watermarked.watermarkText,
    sections,
  };
}
