import { DataCredit, Disclaimer } from "@/components/ui/disclaimer";
import { GameIconsCredit } from "@/components/ui/game-icons";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { COUNTS, EXTRAS, FEATURES, PRINCIPLES, WHY } from "./about-copy";
import { FeatureSection } from "./FeatureSection";

const KICKER = "font-mono text-xs uppercase tracking-[0.16em] text-accent-text";
const H2 = "m-0 font-display text-3xl font-semibold text-head max-[960px]:text-2xl";

function SignIn({ label }: { label: string }) {
  return (
    <a href="/" className={cn(buttonVariants({ variant: "primary", size: "lg" }), "w-fit")}>
      {label}
    </a>
  );
}

function Pairs({ title, pairs }: { title: string; pairs: [string, string][] }) {
  return (
    <section aria-label={title} className="flex flex-col gap-6 border-t border-line pt-12">
      <h2 className={H2}>{title}</h2>
      <dl className="m-0 grid grid-cols-3 gap-6 max-[960px]:grid-cols-2 max-[600px]:grid-cols-1">
        {pairs.map(([name, text]) => (
          <div key={name} className="flex flex-col gap-1.5 border border-line bg-panel p-5">
            <dt className="text-lg font-semibold text-title">{name}</dt>
            <dd className="m-0 text-base leading-relaxed text-prose">{text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/**
 * The public "What it does" page (`/about`): what Mordheim Chronicler is for and its main
 * screens, written out at build time as plain HTML (scripts/prerender-pages.mjs) so search engines
 * and link previews read it without running the app. It uses no hooks and no router: it is never
 * mounted in the app, and its links are plain anchors.
 */
export default function AboutPage() {
  return (
    <main
      className="h-[100dvh] w-full overflow-y-auto overflow-x-hidden bg-page"
      data-scroll-root=""
    >
      <div className="mx-auto flex max-w-[1080px] flex-col gap-12 px-6 pb-16 pt-16 max-[960px]:px-4 max-[960px]:pt-10">
        <header className="flex flex-col gap-5">
          <span className={KICKER}>A campaign manager for Mordheim</span>
          <h1 className="m-0 font-display text-5xl font-semibold text-head max-[960px]:text-4xl">
            Mordheim Chronicler
          </h1>
          <p className="m-0 max-w-[720px] text-xl leading-relaxed text-prose max-[960px]:text-lg">
            Run your Mordheim campaign in one place: every warband, every battle, the post battle,
            the campaign map and the rules for every setting, on your phone at the table.
          </p>
          <SignIn label="Sign in or create an account" />
        </header>

        <section
          aria-labelledby="why-title"
          className="flex flex-col gap-4 border-t border-line pt-12"
        >
          <span className={KICKER}>Why I built this</span>
          <h2 id="why-title" className={H2}>
            Every campaign hit the same walls
          </h2>
          {WHY.map((paragraph) => (
            <p
              key={paragraph}
              className="m-0 max-w-[760px] text-lg leading-relaxed text-prose max-[960px]:text-base"
            >
              {paragraph}
            </p>
          ))}
        </section>

        {FEATURES.map((feature) => (
          <FeatureSection key={feature.id} feature={feature} />
        ))}

        <section aria-label="What it holds" className="border-t border-line pt-12">
          <ul className="m-0 grid list-none grid-cols-4 gap-4 p-0 max-[960px]:grid-cols-2">
            {COUNTS.map(([count, what]) => (
              <li key={what} className="flex flex-col gap-1 border border-line bg-panel p-4">
                <span className="font-display text-3xl font-semibold text-head">{count}</span>
                <span className="text-base text-prose">{what}</span>
              </li>
            ))}
          </ul>
        </section>

        <Pairs title="How it treats your game" pairs={PRINCIPLES} />
        <Pairs title="And a few more" pairs={EXTRAS} />

        <section className="flex flex-col items-start gap-5 border-t border-line pt-12">
          <h2 className={H2}>Start your campaign</h2>
          <SignIn label="Sign in or create an account" />
        </section>

        <footer className="flex flex-col gap-1.5 border-t border-line pt-6">
          <a
            href="/privacy"
            className="w-fit text-sm font-semibold text-accent-text underline-offset-2 hover:text-head hover:underline"
          >
            Privacy
          </a>
          <GameIconsCredit />
          <DataCredit />
          <Disclaimer />
        </footer>
      </div>
    </main>
  );
}
