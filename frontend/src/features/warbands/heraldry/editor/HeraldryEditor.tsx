import type { ReactNode } from "react";

import { Banner } from "../Banner";
import { SIGIL_COLOURS, WARBAND_COLOURS, bannerColour, sigilColour } from "../colours";
import type { BannerShape, SigilName } from "../heraldry";

import { ShapePicker } from "./ShapePicker";
import { SigilPicker } from "./SigilPicker";
import { Swatches } from "./Swatches";

/** What the editor changes: the warband's fields as the PATCH takes them. */
export type HeraldryDraft = {
  banner: BannerShape;
  sigil: SigilName | "";
  sigil_color: string;
  dice_color: string;
};

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h3 className="m-0 text-[11px] font-bold uppercase tracking-[0.12em] text-faint">{title}</h3>
      {children}
    </section>
  );
}

/**
 * The heraldry editor (William, 6 Dec 2026), one for the page's Raise your banner and Settings
 * alike: the banner as it will fly at the top, kept in view while the rest scrolls, then its
 * field's colour (the warband's colour, its dice's too), its sigil's colour, its shape and its
 * sigil, found by theme or by name.
 */
export function HeraldryEditor({
  draft,
  onChange,
}: {
  draft: HeraldryDraft;
  onChange: (change: Partial<HeraldryDraft>) => void;
}) {
  const colour = bannerColour(draft.dice_color);
  const sigil = draft.sigil || null;
  const inked = sigilColour(draft.sigil_color);
  const banner = { shape: draft.banner, sigil, colour, sigilColour: inked };
  return (
    <div className="flex flex-col gap-5">
      <div
        data-testid="heraldry-preview"
        className="sticky top-0 z-10 -mx-1 flex items-end justify-center gap-6 bg-panel px-1 py-2 max-[960px]:justify-start"
      >
        <Banner
          {...banner}
          variant="hanging"
          className="h-40 w-auto drop-shadow-md max-[960px]:h-28"
        />
        <Banner
          {...banner}
          variant="streamer"
          className="mb-2 h-9 w-auto drop-shadow min-[961px]:hidden"
        />
      </div>
      <Part title="Field">
        <Swatches
          label="Field colour"
          swatches={WARBAND_COLOURS}
          value={draft.dice_color}
          shown={draft.dice_color}
          onPick={(hex) => onChange({ dice_color: hex })}
        />
      </Part>
      <Part title="Sigil colour">
        <Swatches
          label="Sigil colour"
          swatches={SIGIL_COLOURS}
          value={draft.sigil_color}
          shown={inked}
          onPick={(hex) => onChange({ sigil_color: hex })}
        />
      </Part>
      <Part title="Shape">
        <ShapePicker
          value={draft.banner}
          sigil={sigil}
          colour={colour}
          sigilColour={inked}
          onPick={(shape) => onChange({ banner: shape })}
        />
      </Part>
      <Part title="Sigil">
        <SigilPicker value={sigil} onPick={(picked) => onChange({ sigil: picked })} />
      </Part>
    </div>
  );
}
