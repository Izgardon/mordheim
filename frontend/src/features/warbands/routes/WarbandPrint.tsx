import { useEffect, useRef } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import { Printer } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useCampaignQuery } from "@/features/campaigns/hooks/useCampaignQuery";

import PrintSheet from "../components/print/PrintSheet";
import "../components/print/print.css";
import { useWarbandSheet } from "../hooks/warband/useWarbandSheet";

/** Where the warband's own page is: in its campaign, or in the workshop. */
const pageOf = (pathname: string) => pathname.replace(/\/print\/?$/, "");

/**
 * The printable roster (William, 2 Dec 2026, feature idea 3): the warband's sheet, read through the
 * same query as its page, laid out for paper outside the campaign's shell. The ⋯ menu's Print opens
 * it with `?print=1`, which calls the browser's print once the sheet is in; Print here does it
 * again. The bar above the sheet never prints.
 */
export default function WarbandPrint() {
  const { id, warbandId } = useParams();
  const campaignId = Number(id);
  const { pathname } = useLocation();
  const [params, setParams] = useSearchParams();
  const sheet = useWarbandSheet({
    campaignId,
    hasCampaignId: Boolean(id),
    warbandId: Number(warbandId),
  });
  const campaign = useCampaignQuery(campaignId).data ?? null;
  const ready = Boolean(sheet.warband) && (campaign !== null || Boolean(sheet.workshop));
  const asked = params.get("print") === "1";
  const printed = useRef(false);

  useEffect(() => {
    if (!ready || !asked || printed.current) return;
    printed.current = true;
    setParams({}, { replace: true });
    // after the sheet has painted, and its fonts are in (a print before them falls back)
    const fonts = document.fonts?.ready ?? Promise.resolve();
    void fonts.then(() => requestAnimationFrame(() => window.print()));
  }, [ready, asked, setParams]);

  return (
    <div className="min-h-screen bg-white text-black">
      <div className="flex items-center justify-between gap-3 border-b border-black/20 px-4 py-2.5 print:hidden">
        <Link to={pageOf(pathname)} className="text-sm font-semibold text-black underline">
          Back to the warband
        </Link>
        <Button type="button" onClick={() => window.print()} disabled={!ready}>
          <Printer aria-hidden="true" />
          Print
        </Button>
      </div>
      <main className="print-sheet mx-auto max-w-[190mm] px-4 py-5 print:max-w-none print:p-0">
        {sheet.error ? (
          <p className="text-sm">{sheet.error}</p>
        ) : !ready ? (
          <p className="text-sm">Reading the warband…</p>
        ) : (
          <PrintSheet campaignId={campaignId} campaign={campaign} sheet={sheet} />
        )}
      </main>
    </div>
  );
}
