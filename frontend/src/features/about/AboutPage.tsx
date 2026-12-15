import { DataCredit, Disclaimer } from "@/components/ui/disclaimer";
import { GameIconsCredit } from "@/components/ui/game-icons";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import {
  AS_YOU_LIKE,
  AT_THE_TABLE,
  FEATURES,
  LEAD,
  PLATFORMS,
  ROLES,
  STORY,
  THANKS,
} from "./about-copy";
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

const TEXT = "m-0 max-w-[760px] text-lg leading-relaxed text-prose max-[960px]:text-base";

/** A section's kicker, title and paragraphs, the story's and the "as much or as little" one's. */
function Prose({
  id,
  kicker,
  title,
  paragraphs,
}: {
  id: string;
  kicker: string;
  title: string;
  paragraphs: string[];
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4 border-t border-line pt-12">
      <span className={KICKER}>{kicker}</span>
      <h2 id={id} className={H2}>
        {title}
      </h2>
      {paragraphs.map((paragraph) => (
        <p key={paragraph} className={TEXT}>
          {paragraph}
        </p>
      ))}
    </section>
  );
}

function Pairs({
  title,
  kicker,
  pairs,
}: {
  title: string;
  kicker?: string;
  pairs: [string, string][];
}) {
  return (
    <section aria-label={title} className="flex flex-col gap-6 border-t border-line pt-12">
      <div className="flex flex-col gap-3">
        {kicker ? <span className={KICKER}>{kicker}</span> : null}
        <h2 className={H2}>{title}</h2>
      </div>
      <dl className="m-0 grid grid-cols-2 gap-6 max-[600px]:grid-cols-1">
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
 * The public "What it does" page (`/about`): what Mordheim Chronicler is for, told as the
 * group's story (docs/plans/about-page.md), written out at build time as plain HTML (scripts/prerender-pages.mjs) so search engines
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
          <span className={KICKER}>Free and fan-made</span>
          <h1 className="m-0 font-display text-5xl font-semibold text-head max-[960px]:text-4xl">
            Mordheim Chronicler
          </h1>
          <p className="m-0 max-w-[720px] text-xl leading-relaxed text-prose max-[960px]:text-lg">
            {LEAD}
          </p>
          <p className={TEXT}>{PLATFORMS}</p>
          <SignIn label="Sign in or create an account" />
        </header>

        <Prose id="story-title" {...STORY} />
        <Prose id="as-you-like-title" {...AS_YOU_LIKE} />
        <Pairs title="Something for everyone in the campaign" pairs={ROLES} />

        {FEATURES.map((feature) => (
          <FeatureSection key={feature.id} feature={feature} />
        ))}

        <Pairs {...AT_THE_TABLE} />

        <section
          aria-labelledby="thanks-title"
          className="flex flex-col gap-4 border-t border-line pt-12"
        >
          <h2 id="thanks-title" className={H2}>
            {THANKS.title}
          </h2>
          <p className={TEXT}>{THANKS.text}</p>
        </section>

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
