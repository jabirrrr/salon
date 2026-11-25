import { Navigate, Route, Routes } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import { useStore } from "./store.jsx";
import { NAV } from "./components/Shell.jsx";
import Shell from "./components/Shell.jsx";
import { Empty, Toaster } from "./components/ui.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import SignIn from "./pages/SignIn.jsx";
import ChangePassword from "./pages/ChangePassword.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import DayView from "./pages/DayView.jsx";
import NeedsAction from "./pages/NeedsAction.jsx";
import Stylists from "./pages/Stylists.jsx";
import Customers from "./pages/Customers.jsx";
import Hours from "./pages/Hours.jsx";
import Summary from "./pages/Summary.jsx";
// pages/WhatsApp.jsx (the simulator) is kept for later; it is cut from today's MVP (decision SCH-1).
import Setup from "./pages/Setup.jsx";
import Denied from "./pages/Denied.jsx";
import MySchedule from "./pages/stylist/MySchedule.jsx";

const PAGES = {
  "/dashboard": Dashboard, "/day": DayView, "/needs-action": NeedsAction, "/stylists": Stylists, "/customers": Customers,
  "/hours": Hours, "/summary": Summary, "/setup": Setup,
};

// Where each role lands after sign-in (and for an unknown address): owner and BM see the dashboard first.
export const landing = (role) => (role === "stylist" ? "/me" : role === "owner" || role === "manager" ? "/dashboard" : "/day");

function NotInMvp() {
  return (
    <Shell title="WhatsApp simulator" subtitle="Not in today's MVP" showBranch={false}>
      <Empty icon={MessageCircle} title="Not in today's MVP">
        The WhatsApp booking door is planned for a later version. Bookings are made at the front desk for now.
      </Empty>
    </Shell>
  );
}

export default function App() {
  const { user, myBranches, booting, mustChangePassword } = useStore();

  let routes;
  if (booting) {
    // Checking for an existing session (GET /api/auth/me) — don't jump to sign-in yet.
    routes = <div className="grid min-h-full place-items-center p-8 text-sm text-muted">Loading…</div>;
  } else if (!user) {
    routes = (
      <Routes>
        <Route path="/signin" element={<SignIn />} />
        <Route path="*" element={<Navigate to="/signin" replace />} />
      </Routes>
    );
  } else if (mustChangePassword) {
    // M10: first sign-in with a temporary password — this is the only page until they choose their own
    routes = (
      <Routes>
        <Route path="*" element={<ChangePassword />} />
      </Routes>
    );
  } else if (user.role === "stylist") {
    routes = (
      <Routes>
        <Route path="/me" element={<MySchedule />} />
        {/* the dashboard is for owner and branch managers: typing its address shows "no access" */}
        <Route path="/dashboard" element={<Denied />} />
        <Route path="*" element={<Navigate to="/me" replace />} />
      </Routes>
    );
  } else if (myBranches.length === 0) {
    // Deny by default (PRD §6): a staff member with no branch sees nothing else.
    routes = (
      <Routes>
        <Route path="*" element={<Denied noBranch />} />
      </Routes>
    );
  } else {
    routes = (
      <Routes>
        {NAV.map((n) => {
          const Page = PAGES[n.to];
          return <Route key={n.to} path={n.to} element={n.roles.includes(user.role) ? <Page /> : <Denied />} />;
        })}
        <Route path="/whatsapp" element={<NotInMvp />} />
        <Route path="*" element={<Navigate to={landing(user.role)} replace />} />
      </Routes>
    );
  }
  return (
    <ErrorBoundary>
      {routes}
      <Toaster />
    </ErrorBoundary>
  );
}
