// other
import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// The theme's fills and shadows (tailwind.config.cjs): a `bg-fill-*` is a background image, so it
// layers over a `bg-*` colour instead of replacing it, and a `shadow-*` name is a shadow, not a
// shadow colour.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "bg-image": [{ bg: [(value: string) => value.startsWith("fill-")] }],
      shadow: [
        {
          shadow: [
            "bevel",
            "lift",
            "plate",
            "key",
            "forged",
            "forged-press",
            "forged-cold",
            "ember-key",
            "ember-press",
            "well",
            "float",
          ],
        },
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
