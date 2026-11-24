import { Link } from "react-router-dom";
import { Lock, LogOut } from "lucide-react";
import { useStore } from "../store.jsx";
import { Button } from "../components/ui.jsx";

// W12 Access denied (403 inside the same salon). Records of other salons show "Not found" instead (D3).
export default function Denied({ noBranch }) {
  const { api, user } = useStore();
  return (
    <div className="grid min-h-full place-items-center p-4">
      <div className="rise card w-full max-w-sm p-8 text-center">
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-[#ffe0ec] to-[#e9e4ff] text-[#9b3569]">
          <Lock size={22} />
        </div>
        <h1 className="text-lg font-semibold">{noBranch ? "You don't have access to any branch yet" : "You don't have access to this page"}</h1>
        <p className="mt-2 text-sm text-muted">Ask the owner if you need it. This refusal is logged.</p>
        <p className="mt-1 font-mono text-[10px] text-muted">403 · signed in as {user.id}</p>
        <div className="mt-6 flex justify-center gap-2">
          {!noBranch && <Link to={user.role === "stylist" ? "/me" : "/day"} className="focus-ring rounded-full bg-brand px-4 py-2 text-sm font-medium text-white">{user.role === "stylist" ? "Back to my schedule" : "Back to day view"}</Link>}
          <Button variant="soft" icon={LogOut} onClick={api.logout}>Sign out</Button>
        </div>
      </div>
    </div>
  );
}
