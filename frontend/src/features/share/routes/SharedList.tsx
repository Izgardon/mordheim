import { useParams } from "react-router-dom";

import { TitleRule } from "@/components/ui/section-title";
import TemplateBody from "@/features/warband-templates/components/TemplateBody";
import { useMediaQuery } from "@/lib/use-media-query";

import { notShared, usePublicList } from "../api/share-queries";
import CopyToWorkshop from "../components/CopyToWorkshop";
import ShareFrame, { NotShared } from "../components/ShareFrame";
import type { PublicList } from "../types";

function ListPage({ list }: { list: PublicList }) {
  const isMobile = useMediaQuery("(max-width: 960px)");
  const type = list.types[0];
  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div className="flex min-w-0 flex-col gap-1.5 max-[960px]:w-full">
          <span className="text-[11px] font-semibold uppercase tracking-[0.28em] text-brass max-[960px]:text-[10px] max-[960px]:tracking-[0.16em]">
            Warband list
          </span>
          <h1 className="m-0 break-words font-display text-[26px] font-bold leading-tight text-head min-[960px]:text-[40px]">
            {list.name}
          </h1>
          <TitleRule />
        </div>
        <CopyToWorkshop code={list.share_code} />
      </header>
      <div className={isMobile ? undefined : "border border-line"}>
        <TemplateBody
          template={list}
          preset={type?.variant ?? ""}
          typeId={type?.id ?? null}
          isMobile={isMobile}
          title=""
        />
      </div>
    </>
  );
}

/**
 * A shared warband list's public page (`/l/<code>`), read by anyone with the link, signed in or
 * not: its name, Copy to my workshop, then the list as Reference → Warband lists shows it.
 */
export default function SharedList() {
  const code = useParams().code ?? "";
  const query = usePublicList(code);
  return (
    <ShareFrame>
      {query.data ? (
        <ListPage list={query.data} />
      ) : query.isError ? (
        notShared(query.error) ? (
          <NotShared kind="list" />
        ) : (
          <p className="m-0 text-[15px] text-text2">Couldn't read this list. Try again.</p>
        )
      ) : (
        <p className="m-0 text-[15px] text-text2">Loading…</p>
      )}
    </ShareFrame>
  );
}
