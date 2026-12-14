import AuthCard from "../components/AuthCard";
import AuthShell from "../components/AuthShell";
import { FootageCredit } from "../components/auth-card/FootageCredit";
import { LandingVideo } from "../components/LandingVideo";

const PUBLIC_PAGE_LINK =
  "w-fit text-sm font-semibold text-accent-text underline-offset-2 hover:text-head hover:underline";

/** Sign in or create an account; on the web, beside the background video (decision 5). */
export default function Landing() {
  return (
    <AuthShell video={<LandingVideo />} credit={<FootageCredit />}>
      <AuthCard />
      {/* The public pages (prerendered HTML served by Vercel, not routes of the app): a full load. */}
      <div className="flex gap-5">
        <a href="/about" className={PUBLIC_PAGE_LINK}>
          What it does
        </a>
        <a href="/privacy" className={PUBLIC_PAGE_LINK}>
          Privacy
        </a>
      </div>
    </AuthShell>
  );
}
