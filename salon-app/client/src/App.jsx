import { Navigate, Route, Routes } from "react-router-dom";
import { useStore } from "./store.jsx";
import { NAV } from "./components/Shell.jsx";
import { Toaster } from "./components/ui.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import SignIn from "./pages/SignIn.jsx";
import DayView from "./pages/DayView.jsx";
import NeedsAction from "./pages/NeedsAction.jsx";
import Stylists from "./pages/Stylists.jsx";
import Customers from "./pages/Customers.jsx";
import Hours from "./pages/Hours.jsx";
import Summary from "./pages/Summary.jsx";
import WhatsApp from "./pages/WhatsApp.jsx";
import Setup from "./pages/Setup.jsx";
import Denied from "./pages/Denied.jsx";
import MySchedule from "./pages/stylist/MySchedule.jsx";

const PAGES = {
  "/day": DayView, "/needs-action": NeedsAction, "/stylists": Stylists, "/customers": Customers,
  "/hours": Hours, "/summary": Summary, "/whatsapp": WhatsApp, "/setup": Setup,
};

export default function App() {
  const { user, myBranches } = useStore();

  let routes;
  if (!user) {
    routes = (
      <Routes>
        <Route path="/signin" element={<SignIn />} />
        <Route path="*" element={<Navigate to="/signin" replace />} />
      </Routes>
    );
  } else if (user.role === "stylist") {
    routes = (
      <Routes>
        <Route path="/me" element={<MySchedule />} />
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
        <Route path="*" element={<Navigate to="/day" replace />} />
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
