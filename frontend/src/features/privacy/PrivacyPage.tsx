import type { ReactNode } from "react";

import { Disclaimer } from "@/components/ui/disclaimer";

/** Where privacy requests go: the support address on the Google sign-in consent screen too. */
export const PRIVACY_CONTACT = "williamsessions23@gmail.com";
/** The date the text below last changed in substance. */
export const PRIVACY_UPDATED = "14 December 2026";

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
            Mordheim Chronicler is a fan-made campaign manager run by one person, William Sessions.
            This page says what it keeps about you, why, and how to have it removed. Last updated{" "}
            {PRIVACY_UPDATED}.
          </p>
        </header>

        <Section title="What it keeps">
          <List
            items={[
              "Your account: your email address, your name, and your password, stored only as a one-way hash.",
              "If you sign in with Google or Discord: the name and email address they give, and their ID for your account. Nothing else from them: no contacts, files, servers or messages.",
              "What you put in: your campaigns, warbands, battles, chat messages, house rules and map pictures. The other members of a campaign see what you put in it.",
              "If you turn on phone notifications: the address your browser gives for that device, and a label such as “Chrome on Android”.",
            ]}
          />
        </Section>

        <Section title="What it's used for">
          <p className={TEXT}>
            Only to run the app: signing you in, showing your campaigns to you and the people in
            them, and sending the emails and notifications you ask for. There are no adverts, no
            analytics and no tracking, and your information is never sold or shared for marketing.
          </p>
        </Section>

        <Section title="Who else handles it">
          <p className={TEXT}>These services run parts of the app and handle your data for it:</p>
          <List
            items={[
              "Render runs the server and Neon the database, both in Frankfurt.",
              "Vercel serves the website.",
              "Pusher carries live updates between players’ screens.",
              "Resend sends password-reset emails.",
              "Google and Discord, only when you choose to sign in with them.",
              "Your browser’s push service (from Google, Apple or Mozilla), only if you turn on notifications.",
              "The sign-in page’s background video plays in YouTube’s privacy-enhanced player.",
            ]}
          />
          <p className={TEXT}>
            A bug report or feedback you send from the app reaches me by email, with your name, your
            email address and the campaign you sent it from, so I can reply.
          </p>
        </Section>

        <Section title="On your device">
          <p className={TEXT}>
            The app keeps your sign-in and a copy of your recent campaign data in your browser’s
            storage, so it opens quickly and works with a poor signal. It sets no cookies of its
            own.
          </p>
        </Section>

        <Section title="Deleting your account">
          <p className={TEXT}>
            Your data stays while your account exists. To delete it, use Delete account on your
            Account page, or email <Mail /> and I’ll do it. Deleting removes your name and email
            address, unlinks Google and Discord, signs out every device and deletes your
            notifications, devices and Workshop creations. Your warbands stay in their campaigns as
            retired records under the name “Former player”, so the other players’ history still adds
            up.
          </p>
        </Section>

        <Section title="Your rights">
          <p className={TEXT}>
            You can ask for a copy of what the app holds about you, for it to be corrected, or for
            it to be deleted: email <Mail />. If you’re in the UK you can also complain to the{" "}
            <a href="https://ico.org.uk" className={LINK}>
              Information Commissioner’s Office
            </a>
            , or in the EU to your country’s data protection authority.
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
