// components
import { AppErrorBoundary } from "../components/errors/AppErrorBoundary";
import MedalDefs from "../features/accolades/components/MedalDefs";

// other
import AppRouter from "./router";

export default function App() {
  return (
    <AppErrorBoundary>
      {/* the filters every accolade medal shares, once on the page */}
      <MedalDefs />
      <AppRouter />
    </AppErrorBoundary>
  );
}
