import { Button } from "@/components/ui/button";

import { useWarbandTemplate } from "../api/template-queries";
import TemplateBody from "./TemplateBody";

/** A campaign's template says whose it is: its own ("Custom"), or its house version of the book's. */
const sourceLabel = (template: { campaign_id: number | null; replaces?: number | null }) =>
  template.campaign_id === null ? "" : template.replaces ? "House version" : "Custom";

type TemplateDetailProps = {
  campaignId: number;
  templateId: number;
  /** The variant the row's warband type always is; "" when the player picks one. */
  preset: string;
  /** The row's warband type: its own rules show here only (null: a template serving none). */
  typeId: number | null;
  isMobile: boolean;
  /** Opens the template editor (those who edit the catalogue). */
  onEdit?: () => void;
  /** Copy to my lists: offered on a campaign's own list (or its house version of the book's). */
  onCopy?: () => void;
  /** Its page already names it (a workshop's list): the detail leaves its name out. */
  untitled?: boolean;
};

/**
 * An open row of the Warbands page (and a workshop's list): the template, read when it opens, as
 * `TemplateBody` shows it, with Edit list and Copy to my lists where they are offered.
 */
export default function TemplateDetail({
  campaignId,
  templateId,
  preset,
  typeId,
  isMobile,
  onEdit,
  onCopy,
  untitled = false,
}: TemplateDetailProps) {
  const query = useWarbandTemplate(campaignId, templateId);
  const template = query.data;

  if (!template) {
    return (
      <p className="m-0 px-4 py-4 text-sm text-text2">
        {query.isError ? "Unable to load this warband." : "Loading…"}
      </p>
    );
  }

  const copy = onCopy && template.campaign_id === campaignId ? onCopy : undefined;
  const actions =
    onEdit || copy ? (
      <div className="flex flex-wrap gap-2">
        {onEdit ? (
          <Button variant="secondary" className="min-h-10" onClick={onEdit}>
            Edit list
          </Button>
        ) : null}
        {copy ? (
          <Button variant="secondary" className="min-h-10" onClick={copy}>
            Copy to my lists
          </Button>
        ) : null}
      </div>
    ) : null;

  return (
    <TemplateBody
      template={template}
      preset={preset}
      typeId={typeId}
      isMobile={isMobile}
      title={untitled ? "" : template.name}
      kind={[sourceLabel(template), template.source].filter(Boolean).join(" · ")}
      actions={actions}
    />
  );
}
