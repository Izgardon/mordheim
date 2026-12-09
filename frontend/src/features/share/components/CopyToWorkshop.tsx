import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { signInRedirectState } from "@/features/auth/utils/sign-in-redirect";
import { toastServerWarnings } from "@/features/warbands/utils/server-warnings";
import { useImportIntoWorkshop } from "@/features/workshop/api/workshop-queries";
import { madePath } from "@/features/workshop/paths";
import { getErrorMessage } from "@/lib/get-error-message";

/**
 * Copy to my workshop: signed in, the shared warband or list is copied into my workshop and
 * opened there; signed out, Sign in to copy it, which comes back here after.
 */
export default function CopyToWorkshop({ code }: { code: string }) {
  const { token } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const importing = useImportIntoWorkshop();

  if (!token) {
    return (
      <Button asChild size="lg" className="max-[960px]:w-full">
        <Link to="/" state={signInRedirectState(location, null)}>
          Sign in to copy it
        </Link>
      </Button>
    );
  }
  const copy = async () => {
    try {
      const made = await importing.mutateAsync(code);
      toastServerWarnings(made.warnings);
      navigate(madePath(made));
    } catch (refused) {
      toast.error(getErrorMessage(refused));
    }
  };
  return (
    <Button
      size="lg"
      className="max-[960px]:w-full"
      disabled={importing.isPending}
      onClick={() => void copy()}
    >
      {importing.isPending ? "Copying…" : "Copy to my workshop"}
    </Button>
  );
}
