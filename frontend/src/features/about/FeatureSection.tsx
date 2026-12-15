import { cn } from "@/lib/utils";

import type { Feature, Shot } from "./about-copy";

function Screenshot({ shot }: { shot: Shot }) {
  const look = cn(
    "block h-auto border border-line shadow-raised",
    shot.phone ? "w-full max-w-[300px]" : "w-full"
  );
  if (shot.video) {
    // muted and inline, so phones play it without a tap; its still frame shows until it does
    return (
      <video
        src={shot.video}
        poster={shot.src}
        aria-label={shot.alt}
        width={shot.width}
        height={shot.height}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        className={look}
      />
    );
  }
  return (
    <img
      src={shot.src}
      alt={shot.alt}
      width={shot.width}
      height={shot.height}
      loading="lazy"
      decoding="async"
      className={look}
    />
  );
}

/**
 * One feature of the "What it does" page: its kicker, title and points beside its screenshots.
 * A phone's screenshot or clip stands narrow; a web one takes the row under the words.
 */
export function FeatureSection({ feature }: { feature: Feature }) {
  const wide = feature.shots.find((shot) => !shot.phone);
  const narrow = feature.shots.filter((shot) => shot.phone);
  return (
    <section
      id={feature.id}
      aria-labelledby={`${feature.id}-title`}
      className="flex flex-col gap-6 border-t border-line pt-12"
    >
      <div
        className={cn(
          "grid gap-8",
          narrow.length > 0 && "grid-cols-[minmax(0,1fr)_300px] max-[760px]:grid-cols-1"
        )}
      >
        <div className="flex flex-col gap-3">
          <span className="font-mono text-xs uppercase tracking-[0.16em] text-accent-text">
            {feature.kicker}
          </span>
          <h2
            id={`${feature.id}-title`}
            className="m-0 font-display text-3xl font-semibold text-head max-[960px]:text-2xl"
          >
            {feature.title}
          </h2>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {feature.points.map((point) => (
              <li
                key={point}
                className="flex gap-3 text-lg leading-relaxed text-prose max-[960px]:text-base"
              >
                <span aria-hidden className="mt-[0.7em] size-1.5 shrink-0 rotate-45 bg-accent" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
        {narrow.map((shot) => (
          <div key={shot.src} className="flex justify-center">
            <Screenshot shot={shot} />
          </div>
        ))}
      </div>
      {wide ? <Screenshot shot={wide} /> : null}
    </section>
  );
}
