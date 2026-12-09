import AuthCard from "../components/AuthCard";
import AuthShell from "../components/AuthShell";
import { FootageCredit } from "../components/auth-card/FootageCredit";
import { LandingVideo } from "../components/LandingVideo";

/** Sign in or create an account; on the web, beside the background video (decision 5). */
export default function Landing() {
  return (
    <AuthShell video={<LandingVideo />} credit={<FootageCredit />}>
      <AuthCard />
      {/* The public page (prerendered HTML served by Vercel, not a route of the app): a full load. */}
      <a
        href="/about"
        className="w-fit text-sm font-semibold text-accent-text underline-offset-2 hover:text-head hover:underline"
      >
        What it does
      </a>
    </AuthShell>
  );
}
