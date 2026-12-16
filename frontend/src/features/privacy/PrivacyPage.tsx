import type { ReactNode } from "react";

import { Disclaimer } from "@/components/ui/disclaimer";

/** Where privacy requests and help go: the address on the Google sign-in consent screen too. */
export const PRIVACY_CONTACT = "hello@thechronicler.co.uk";
/** The date the text below last changed in substance. */
export const PRIVACY_UPDATED = "16 December 2026";

const KICKER = "font-mono text-xs uppercase tracking-[0.16em] text-accent-text";
const H2 = "m-0 font-display text-2xl font-semibold text-head";
const TEXT = "m-0 text-base leading-relaxed text-prose";
const LINK = "font-semibold text-accent-text underline-offset-2 hover:text-head hover:underline";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3 border-t border-line pt-8">
      <h2 className={H2}>{title}</h2>
      {children}
    </section>
  );
}

function List({ items }: { items: ReactNode[] }) {
  return (
    <ul className="m-0 flex list-disc flex-col gap-2 pl-5">
      {items.map((item, index) => (
        <li key={index} className={TEXT}>
          {item}
        </li>
      ))}
    </ul>
  );
}

function Mail() {
  return (
    <a href={`mailto:${PRIVACY_CONTACT}`} className={LINK}>
      {PRIVACY_CONTACT}
    </a>
  );
}

/**
 * The public privacy policy (`/privacy`), the page Google's consent screen links to: what the app
 * keeps about a player, who else handles it and how to have it removed. Written out at build time
 * as plain HTML (scripts/prerender-pages.mjs) like the What it does page, so it uses no hooks and
 * no router and its links are plain anchors. Keep it true to the code: a new kind of personal data,
 * a new service that receives it, or a change to account deletion changes this page and its date.
 */
export default function PrivacyPage() {
  return (
    <main
      className="h-[100dvh] w-full overflow-y-auto overflow-x-hidden bg-page"
      data-scroll-root=""
    >
      <div className="mx-auto flex max-w-[760px] flex-col gap-8 px-6 pb-16 pt-16 max-[960px]:px-4 max-[960px]:pt-10">
        <header className="flex flex-col gap-4">
          <span className={KICKER}>Mordheim Chronicler</span>
          <h1 className="m-0 font-display text-5xl font-semibold text-head max-[960px]:text-4xl">
            Privacy
          </h1>
          <p className={TEXT}>
            Mordheim Chronicler is a hobby project. I&apos;m William Sessions, I built it for my own
            Mordheim campaigns, and I run it myself. Here&apos;s what it stores about you and what
            happens to it.
          </p>
          <p className="m-0 text-sm text-muted-foreground">Last updated {PRIVACY_UPDATED}</p>
        </header>

        <Section title="What I store">
          <List
            items={[
              "Your email address, your display name and your password. The password is hashed, so nobody can read it, me included.",
              "If you sign in with Google or Discord, they send me your name, your email address and an ID for your account. I don't ask them for anything else.",
              "Whatever you add to the app: campaigns, warbands, battles, chat, house rules and map pictures. Everyone in a campaign can see what's in it.",
              "If you switch on notifications, the address your browser uses to deliver them to that device, plus a label like “Chrome on Android” so you can tell your devices apart.",
            ]}
          />
        </Section>

        <Section title="What I use it for">
          <p className={TEXT}>
            Running the app, and nothing else. It&apos;s how you sign in, how the rest of your
            campaign sees your warband, and how password resets and notifications reach you. There
            are no ads, and I don&apos;t sell or pass on anyone&apos;s details.
          </p>
        </Section>

        <Section title="The services it runs on">
          <p className={TEXT}>
            The app is built on a few outside services, and your data passes through them so the app
            can work:
          </p>
          <List
            items={[
              "Render (the server) and Neon (the database), both in Frankfurt",
              "Vercel, which serves the website",
              "Pusher, for live updates during a game",
              "Resend, for password-reset emails",
              "Google or Discord, if you sign in with them",
              "Google, Apple or Mozilla, who deliver notifications for their browsers, if you switch them on",
              "YouTube, for the background video on the sign-in page, played in its privacy-enhanced mode",
              "PostHog, in the EU, for error reports and counting page visits",
            ]}
          />
          <p className={TEXT}>
            PostHog tells me when something in the app breaks and which pages get used. It
            doesn&apos;t know who you are: it gets no name, email address or account, the app gives
            it no cookie or ID to remember you by, and web addresses reach it without anything after
            the question mark.
          </p>
          <p className={TEXT}>
            If you send a bug report or feedback from the app, it comes to me by email with your
            name, your email address and the campaign you sent it from, so I can get back to you.
          </p>
        </Section>

        <Section title="On your device">
          <p className={TEXT}>
            Your browser keeps you signed in and holds a copy of your recent campaign data, so the
            app opens quickly and still works when the signal&apos;s bad. The app itself
            doesn&apos;t set any cookies.
          </p>
        </Section>

        <Section title="Deleting your account">
          <p className={TEXT}>
            You can delete your account whenever you like from the Account page. If your account has
            a password you&apos;ll be asked for it. If you sign in with Google or Discord instead,
            you type DELETE to confirm. Or email me at <Mail /> and I&apos;ll do it for you.
          </p>
          <p className={TEXT}>
            Deleting removes your name and email address, unlinks Google and Discord, signs you out
            everywhere, and clears your notifications, your devices and anything you made in the
            Workshop. Your warbands stay in the campaigns they played in, under the name
            &ldquo;Former player&rdquo;, so everyone else&apos;s campaign history still makes sense.
          </p>
        </Section>

        <Section title="Your rights">
          <p className={TEXT}>
            You can ask me for a copy of everything the app holds about you, to fix anything
            that&apos;s wrong, or to delete it. Just email <Mail />. If you&apos;re in the UK and
            unhappy with how I&apos;ve handled something, you can complain to the{" "}
            <a href="https://ico.org.uk" className={LINK}>
              Information Commissioner&apos;s Office
            </a>
            . In the EU, it&apos;s your country&apos;s data protection authority.
          </p>
        </Section>

        <footer className="flex flex-col gap-3 border-t border-line pt-6">
          <p className="m-0 text-sm">
            <a href="/" className={LINK}>
              Sign in
            </a>
            {" · "}
            <a href="/about" className={LINK}>
              What it does
            </a>
          </p>
          <Disclaimer />
        </footer>
      </div>
    </main>
  );
}
