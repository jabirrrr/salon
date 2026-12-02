// The WhatsApp demo's reserved fake customer numbers (developer decision 2026-12-02). Its own small file so the sender,
// the webhook and the chats code can check it without importing the demo service. Nothing is ever sent to these numbers.
export const DEMO_CUSTOMERS = [
  { n: 1, phone: "+919000000901", label: "Demo customer 1" },
  { n: 2, phone: "+919000000902", label: "Demo customer 2" },
  { n: 3, phone: "+919000000903", label: "Demo customer 3" },
];
export const DEMO_PHONES = DEMO_CUSTOMERS.map((c) => c.phone);
export const isDemoNumber = (e164) => DEMO_PHONES.includes("+" + String(e164 ?? "").replace(/\D/g, ""));
