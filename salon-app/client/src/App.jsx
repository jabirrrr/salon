import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AppSkeleton } from "./components/Skeleton.jsx";
import { useStore } from "./store.jsx";
import { NAV } from "./components/Shell.jsx";
import { Toaster } from "./components/ui.jsx";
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
import WhatsAppDemo from "./pages/WhatsApp.jsx";   // WhatsApp demo (2026-12-02): the real bot, nothing sent
import Setup from "./pages/Setup.jsx";
import Staff from "./pages/Staff.jsx";   // 2026-12-04: people + performance
import Denied from "./pages/Denied.jsx";
import MySchedule from "./pages/stylist/MySchedule.jsx";
import Chats from "./pages/Chats.jsx";

const PAGES = {
  "/dashboard": Dashboard, "/day": DayView, "/needs-action": NeedsAction, "/stylists": Stylists, "/customers": Customers,
  "/hours": Hours, "/summary": Summary, "/setup": Setup, "/staff": Staff, "/chats": Chats, "/whatsapp-demo": WhatsAppDemo,
};

// Where each role lands after sign-in (and for an unknown address): owner and BM see the dashboard first.
export const landing = (role) => (role === "stylist" ? "/me" : ["owner", "gm", "manager"].includes(role) ? "/dashboard" : "/day");


export default function App() {
  const { user, myBranches, booting, mustChangePassword } = useStore();
  const loc = useLocation();

  let routes;
  if (booting) {
    // Checking for an existing session (GET /api/auth/me) — don't jump to sign-in yet.
    // 2026-12-04: a skeleton of the app frame and of the page at this address, instead of a plain "Loading…"
    routes = <AppSkeleton path={loc.pathname} />;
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
          return <Route key={n.to} path={n.to} element={n.roles.includes(user.role) && (!n.allowed || n.allowed(user)) ? <Page /> : <Denied />} />;
        })}
        <Route path="/whatsapp" element={<Navigate to="/chats" replace />} />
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
