import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { scrollPageToTop } from "@/components/ScrollToTop";
import { Input } from "@/components/ui/input";
import { TitleRule } from "@/components/ui/section-title";
import { Field } from "@/features/campaigns/components/settings/settings-ui";
import { getErrorMessage } from "@/lib/get-error-message";
import { useMediaQuery } from "@/lib/use-media-query";
import { cn } from "@/lib/utils";

import { useRaiseOutline } from "../../api/warband-template-queries";
import { createWarband } from "../../api/warbands-api";
import type { Warband, WarbandTypeBrief } from "../../types/warband-types";
import PlotSelect from "../plot/PlotSelect";
import WarbandTypePicker from "../type-picker/WarbandTypePicker";
import { linkAfterPick } from "../type-picker/warband-type-picker";
import RaiseOutline from "./RaiseOutline";
import ImportWarbandButton from "@/features/workshop/components/ImportWarbandButton";

/**
 * No warband in this campaign yet (design E): name one, pick its warband type (which fills the
 * warband link, the player's to replace, and shows its template in outline, with a variant to
 * pick where the type presets none), pick the plot it follows where the campaign plays with any
 * (changed for nothing later), then raise it. Browse warbands opens the Warbands reference to
 * choose from (William, 23 Nov 2026), at the picked type's own row once its template is read.
 * Import a warband brings in one of my workshop's warbands, or a shared one by its code, instead.
 */
export default function CreateWarband({
  campaignId,
  onCreated,
  showPlot = false,
}: {
  campaignId: number;
  onCreated: (warband: Warband) => Promise<void>;
  /** The campaign has Plots and CP on: it picks one of its plots (apps/plots). */
  showPlot?: boolean;
}) {
  const isMobile = useMediaQuery("(max-width: 960px)");
  const [name, setName] = useState("");
  const [warbandType, setWarbandType] = useState<WarbandTypeBrief | null>(null);
  const [link, setLink] = useState("");
  // the template's variant, for a type that presets none (the templates plan, phase 2): none is
  // picked at first, and Raise waits for one (William, 5 Nov: the one block on raising), also while
  // the outline that says whether one is needed is still being read
  const [variant, setVariant] = useState("");
  const [plotId, setPlotId] = useState<number | null>(null);
  const read = useRaiseOutline(campaignId, warbandType?.id ?? null, variant);
  const outline = read.data?.template;
  const needsVariant =
    (warbandType !== null && read.isPending) ||
    Boolean(outline?.variants.length && !outline.preset_variant && !variant);
  const [saving, setSaving] = useState(false);
  const browse = `/campaigns/${campaignId}/warband-templates${
    outline && warbandType ? `?open=${outline.id}-${warbandType.id}` : ""
  }`;

  return (
    <div
      className={cn(
        "flex flex-col",
        isMobile ? "gap-4 pb-6" : "mx-auto w-full max-w-[640px] gap-6 pb-14"
      )}
    >
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="flex flex-col gap-1.5">
          {/* The phone's top bar already says where this is. */}
          {isMobile ? null : (
            <span className="text-[11px] font-semibold uppercase tracking-[0.28em] text-brass">
              My warband
            </span>
          )}
          <h1 className="m-0 font-display text-[40px] font-bold leading-tight text-head max-[960px]:text-[30px]">
            Raise a warband
          </h1>
          <TitleRule />
        </div>
        <div className="flex flex-wrap gap-2">
          <ImportWarbandButton campaignId={campaignId} />
          <Button asChild variant="secondary">
            <Link to={browse}>Browse warbands</Link>
          </Button>
        </div>
      </header>
      <Card className="p-5 max-[960px]:p-4">
        <form
          className="flex flex-col gap-4"
          onSubmit={async (event) => {
            event.preventDefault();
            setSaving(true);
            try {
              if (!warbandType) return;
              await onCreated(
                await createWarband(campaignId, {
                  name: name.trim(),
                  warband_type_id: warbandType.id,
                  warband_link: link.trim() || null,
                  ...(variant ? { template_variant: variant } : {}),
                  ...(plotId === null ? {} : { plot_id: plotId }),
                })
              );
              // the sheet replaces this form at the same address: start it at its top
              scrollPageToTop();
            } catch (error) {
              toast.error("Couldn't raise the warband.", { description: getErrorMessage(error) });
            } finally {
              setSaving(false);
            }
          }}
        >
          <Field label="Name" htmlFor="new-warband-name">
            <Input
              id="new-warband-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Warband name"
              maxLength={120}
              required
              className="h-11 text-base md:h-11"
            />
          </Field>
          <Field label="Warband type" htmlFor="new-warband-type">
            <WarbandTypePicker
              id="new-warband-type"
              campaignId={campaignId}
              value={warbandType}
              onPick={(picked) => {
                setLink((current) => linkAfterPick(current, warbandType, picked));
                setWarbandType(picked);
                setVariant("");
              }}
            />
          </Field>
          <Field label="Warband link" htmlFor="new-warband-link">
            <Input
              id="new-warband-link"
              type="url"
              value={link}
              onChange={(event) => setLink(event.target.value)}
              placeholder="https://"
              maxLength={500}
              className="h-11 text-base md:h-11"
            />
          </Field>
          {showPlot ? (
            <Field label="Plot" htmlFor="new-warband-plot">
              <PlotSelect
                id="new-warband-plot"
                campaignId={campaignId}
                value={plotId}
                onChange={setPlotId}
              />
            </Field>
          ) : null}
          {warbandType ? (
            <RaiseOutline
              campaignId={campaignId}
              typeId={warbandType.id}
              typeName={warbandType.name}
              variant={variant}
              onVariant={setVariant}
            />
          ) : null}
          <Button
            type="submit"
            className={cn("min-h-12", isMobile ? "w-full" : "self-start")}
            disabled={saving || !name.trim() || !warbandType || needsVariant}
          >
            {saving ? "Raising..." : "Raise the warband"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
