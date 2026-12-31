export const logTranslations = {
  logs: {
    personnel: {
      new_henchman: "Recruited {name} into {group}.",
    },
    loadout: {
      // the server names the hero or hired sword `hero` (apps/warbands/units: the loadout log rows)
      hero_skill: "{hero} learned {skill} ({skill_type}).",
      hero_special: "{hero} gained {special} ({special_type}).",
      hero_spell: "{hero} learned the spell {spell}.",
      hireling_skill: "{hero} learned {skill} ({skill_type}).",
      hireling_special: "{hero} gained {special} ({special_type}).",
      hireling_spell: "{hero} learned the spell {spell}.",
    },
  },
} as const;

type LogPayload = Record<string, unknown> | null | undefined;

type LogTranslations = typeof logTranslations;

type LogFeature = keyof LogTranslations["logs"];

const templateRegex = /\{(\w+)\}/g;

export function getLogTemplate(feature: string, entryType: string) {
  const byFeature = logTranslations.logs[feature as LogFeature] as
    | Record<string, string>
    | undefined;
  if (!byFeature) {
    return null;
  }
  const template = byFeature[entryType];
  return typeof template === "string" ? template : null;
}

export function formatLogMessage(feature: string, entryType: string, payload: LogPayload) {
  const template = getLogTemplate(feature, entryType);
  if (!template) {
    return null;
  }

  const values = payload && typeof payload === "object" ? payload : {};

  const line = template.replace(templateRegex, (_, key) => {
    const value = values[key];
    if (value === null || value === undefined) {
      return "";
    }
    if (typeof value === "string" || typeof value === "number") {
      return String(value);
    }
    return "";
  });
  // a value left out leaves no empty brackets: "gained Fear ()." reads "gained Fear."
  return line.replace(/ \(\)/g, "");
}
