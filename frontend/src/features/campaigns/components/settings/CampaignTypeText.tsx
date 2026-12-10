import { campaignTypeText, type CampaignTypeOn } from "./campaign-type";

/** Under the campaign type: what the type picked means, and the warning when both are on. */
export default function CampaignTypeText({ on }: { on: CampaignTypeOn }) {
  const { lines, warning } = campaignTypeText(on);
  return (
    <div className="flex flex-col gap-1">
      {lines.map((line) => (
        <p key={line} className="m-0 text-[13px] text-text2">
          {line}
        </p>
      ))}
      {warning ? (
        <p role="note" className="m-0 text-[13px] font-semibold text-accent-text">
          {warning}
        </p>
      ) : null}
    </div>
  );
}
