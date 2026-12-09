import { useState } from "react";

import { Button } from "@/components/ui/button";
import { shareLink } from "@/features/share/share-links";

import { useDeleteWorkshopList, useWorkshop } from "../api/workshop-queries";
import { workshopListPath, WORKSHOP_ICONS } from "../paths";
import HomeSection, { SECTION_BUTTON, workshopState } from "./HomeSection";
import ImportIntoWorkshop from "./ImportIntoWorkshop";
import NewListDialog from "./NewListDialog";
import WorkshopCard from "./WorkshopCard";

/**
 * My workshop's warband lists (a part of Home's Workshop at level 3):
 * each with its code; New, Import by code.
 */
export default function ListsSection({ level }: { level?: 2 | 3 }) {
  const workshop = useWorkshop();
  const remove = useDeleteWorkshopList();
  const [making, setMaking] = useState(false);
  const lists = workshop.data?.lists ?? [];
  return (
    <HomeSection
      level={level}
      id="your-lists"
      title="Warband lists"
      icon={WORKSHOP_ICONS.lists}
      state={workshopState(workshop)}
      count={lists.length}
      empty="No custom warband lists yet."
      actions={
        <>
          <ImportIntoWorkshop />
          {/* the workshop page's one main action; iron on Home, where Create a campaign is */}
          <Button
            variant={level === 3 ? "secondary" : "primary"}
            className={SECTION_BUTTON}
            onClick={() => setMaking(true)}
          >
            New list
          </Button>
          <NewListDialog open={making} onOpenChange={setMaking} />
        </>
      }
    >
      {lists.map((row) => (
        <WorkshopCard
          key={row.id}
          to={workshopListPath(row.campaign_id, row.id)}
          name={row.name}
          shareCode={row.share_code}
          link={shareLink("list", row.share_code)}
          onDelete={() => remove.mutateAsync(row)}
        />
      ))}
    </HomeSection>
  );
}
