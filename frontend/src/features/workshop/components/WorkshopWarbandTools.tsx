import { CopyCode } from "@/components/ui/copy-code";
import { shareLink } from "@/features/share/share-links";

import { workshopWarbandPath } from "../paths";
import ReferenceMenu from "./ReferenceMenu";

/** A workshop warband's header tools before its Store and Stash: its share code and link, then Reference. */
export default function WorkshopWarbandTools({
  warband,
  workshop,
}: {
  warband: { id: number; name: string; campaign_id: number };
  workshop: { share_code: string };
}) {
  return (
    <div className="flex flex-1 items-center justify-between gap-3">
      {/* its copy key as tall as Reference, Store and Stash beside it */}
      <CopyCode
        code={workshop.share_code}
        label="share code"
        link={shareLink("warband", workshop.share_code)}
        buttonClassName="h-11 w-11"
      />
      <ReferenceMenu
        workshopId={warband.campaign_id}
        from={{
          path: workshopWarbandPath(warband.campaign_id, warband.id),
          label: warband.name,
        }}
      />
    </div>
  );
}
