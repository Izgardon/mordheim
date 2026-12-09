import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import OfflineBar from "@/components/offline/OfflineBar";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { Wordmark } from "@/layouts/shell/SitePage";

/**
 * A shared warband's or list's public page frame, signed in or not: the wordmark, Home or Sign in
 * at the bar's right, then the page, which scrolls inside it on the stone ground.
 */
export default function ShareFrame({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const home = token ? "/campaigns" : "/";
  return (
    <div className="fixed inset-0 flex flex-col bg-page">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-iron bg-bar px-10 pt-[env(safe-area-inset-top,0px)] shadow-[0_1px_0_rgba(184,138,78,0.14)] max-[960px]:h-auto max-[960px]:px-4 max-[960px]:pb-2 max-[960px]:pt-[calc(env(safe-area-inset-top,0px)+0.5rem)]">
        <Link to={home} className="hover:text-head">
          <Wordmark />
        </Link>
        <Link
          to={home}
          className="flex min-h-11 items-center px-2.5 text-sm font-semibold text-text2 transition-colors hover:text-head"
        >
          {token ? "Home" : "Sign in"}
        </Link>
      </header>
      <OfflineBar />
      <div
        data-scroll-root=""
        className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain"
      >
        <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-10 pb-16 pt-9 max-[960px]:gap-5 max-[960px]:px-4 max-[960px]:pb-10 max-[960px]:pt-5">
          {children}
        </main>
      </div>
    </div>
  );
}

/** What a code that finds nothing says. */
export function NotShared({ kind }: { kind: "warband" | "list" }) {
  return (
    <p className="m-0 text-[15px] text-text2">
      {kind === "warband"
        ? "This warband isn't shared any more."
        : "This list isn't shared any more."}
    </p>
  );
}
