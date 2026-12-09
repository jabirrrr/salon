// One error shape for everything: { error, message, details } (PRD §38.0, architecture §8).
export class ApiError extends Error {
  constructor(status, name, message, details) {
    super(message);
    this.status = status;
    this.name = name;
    this.details = details;
  }
}

export const MESSAGES = {
  VALIDATION_FAILED: "Please check the highlighted fields.",
  START_IN_PAST: "That time has already passed.",
  BRANCH_CLOSED: "The branch is closed on that day.",
  OUTSIDE_BRANCH_HOURS: "The appointment would run outside the branch's opening hours.",
  STAFF_ABSENT: "The stylist is absent that day.",
  STAFF_NOT_ON_SHIFT_AT_BRANCH: "The stylist is not on shift at this branch for the whole appointment.",
  STAFF_CONFLICT: "The stylist already has a booking at that time.",
  CUSTOMER_CONFLICT: "This customer already has a booking at that time.",
  INVALID_STATE_TRANSITION: "This booking can't be changed any more.",
  CANCEL_AFTER_START: "The appointment has already started, so it can't be cancelled.",
  MOVE_AFTER_START: "The appointment has already started, so it can't be moved.",
  TOO_EARLY_FOR_NO_SHOW: "You can mark a no-show only after the start time.",
  TOO_EARLY_TO_COMPLETE: "You can mark it completed only after it ends.",
  STAFF_NOT_ASSIGNED_TO_BRANCH: "That stylist doesn't work at this branch.",
  DUPLICATE_PHONE: "A customer with this phone number already exists.",
  STAFF_ON_BREAK: "The stylist is on a break at that time.",
  STYLIST_CANNOT_DO_SERVICE: "That stylist doesn't do this service.",
  BREAK_OVERLAP: "You already have a break at that time.",
  PHOTO_CONSENT_REQUIRED: "Ask the client first. Consent is not recorded.",
  PHOTO_LIMIT_REACHED: "This booking already has 5 photos.",
  TOO_EARLY_FOR_PHOTO: "You can add a photo only once the appointment has started.",
  SERVICE_INACTIVE: "This service is switched off and can't be booked any more.",
  SERVICE_NAME_TAKEN: "A service with this name already exists.",
  CANNOT_SWITCH_OFF_SELF: "You can't switch off your own access.",
  LAST_ACTIVE_OWNER: "The salon needs at least one active owner.",
  UNKNOWN_BRANCH: "That branch doesn't exist in this salon.",
  SHIFT_OVERLAP: "Two shifts on the same day overlap.",
  PASSWORD_CHANGE_REQUIRED: "Please choose your own password first.",
  WRONG_PASSWORD: "Your current password is not correct.",
  PASSWORD_TOO_WEAK: "Choose a password of at least 12 characters.",
  SAME_PASSWORD: "Choose a password different from the temporary one.",
  EMAIL_TAKEN: "That email is already used by another account.",
  STAFF_NAME_TAKEN: "Someone already has this name. Choose another one.",
  SERVICE_NOT_AT_BRANCH: "This service isn't offered at this branch.",
  SHARED_STAFF_OWNER_ONLY: "This person also works at another branch. Only the owner can change this for them.",
  OTHER_BRANCH_OWNER_ONLY: "Only the owner can change other branches.",
  CHAT_WINDOW_CLOSED: "WhatsApp only allows a typed reply within 24 hours of the customer's last message. Ask them to message the salon again, or call them.",
  CHAT_NOT_ALLOWED: "This number can't receive WhatsApp replies from the salon right now.",
  CHAT_SEND_FAILED: "WhatsApp didn't accept the message. Please try again in a moment.",
  // 019 payments (PAY-1)
  PAYMENT_NOT_DUE: "Payment can be taken once the visit has started, and not for cancelled, no-show or moved bookings.",
  ALREADY_PAID: "This booking is already paid.",
  NOT_PAID: "This booking isn't marked paid.",
  NO_OPEN_LINK: "Make a payment link first.",
  CANNOT_UNDO_ONLINE: "An online payment can't be undone here. Refund it in Razorpay's dashboard if needed.",
  PAYMENTS_NOT_SET_UP: "Online payments aren't set up yet. You can still mark cash, card or UPI.",
  PAYMENTS_LIVE_LOCKED: "Real (live) payments are switched off until the owner approves them. Use Razorpay test keys.",
  PAYMENT_PROVIDER_FAILED: "Razorpay didn't answer. Please try again in a moment.",
  CUSTOMER_HAS_OPEN_BOOKINGS: "This customer still has open bookings. Cancel them, or mark them completed or no-show, first.",
  CUSTOMER_ALREADY_REMOVED: "This customer has already been removed.",
};

const STATUS = {
  VALIDATION_FAILED: 400, STAFF_CONFLICT: 409, CUSTOMER_CONFLICT: 409, INVALID_STATE_TRANSITION: 409, DUPLICATE_PHONE: 409,
  STAFF_ON_BREAK: 409, STYLIST_CANNOT_DO_SERVICE: 422, BREAK_OVERLAP: 409, PHOTO_CONSENT_REQUIRED: 403, SERVICE_NAME_TAKEN: 409, UNKNOWN_BRANCH: 400, SHIFT_OVERLAP: 400,
  PASSWORD_CHANGE_REQUIRED: 403, WRONG_PASSWORD: 400, PASSWORD_TOO_WEAK: 400, SAME_PASSWORD: 400, EMAIL_TAKEN: 409, STAFF_NAME_TAKEN: 409,
  SERVICE_NOT_AT_BRANCH: 422, SHARED_STAFF_OWNER_ONLY: 403, OTHER_BRANCH_OWNER_ONLY: 403,
  CHAT_WINDOW_CLOSED: 422, CHAT_NOT_ALLOWED: 422, CHAT_SEND_FAILED: 502,
  PAYMENT_NOT_DUE: 409, ALREADY_PAID: 409, NOT_PAID: 409, NO_OPEN_LINK: 409, CANNOT_UNDO_ONLINE: 409,
  PAYMENTS_NOT_SET_UP: 422, PAYMENTS_LIVE_LOCKED: 422, PAYMENT_PROVIDER_FAILED: 502,
  CUSTOMER_HAS_OPEN_BOOKINGS: 409, CUSTOMER_ALREADY_REMOVED: 409,
};
export const fail = (name, details) => new ApiError(STATUS[name] ?? 422, name, MESSAGES[name] ?? name, details);
export const forbidden = () => new ApiError(403, "403", "You don't have access to this.");
export const notFound = () => new ApiError(404, "404", "Not found.");
export const unauthenticated = () => new ApiError(401, "401", "Please sign in.");

/** Map database errors by constraint name (architecture §6.3, §8). */
export function fromDb(e) {
  if (e instanceof ApiError) return e;
  if (e.code === "23P01" && e.constraint === "no_stylist_overlap") return fail("STAFF_CONFLICT");
  if (e.code === "23P01" && e.constraint === "no_customer_overlap") return fail("CUSTOMER_CONFLICT");
  if (e.code === "23P01" && e.constraint === "no_break_overlap") return fail("BREAK_OVERLAP");
  if (e.code === "23505" && e.constraint === "customers_org_id_phone_e164_key") return fail("DUPLICATE_PHONE");
  if (e.code === "23505" && ["services_org_id_name_key", "services_org_lower_name"].includes(e.constraint)) return fail("SERVICE_NAME_TAKEN");
  if (e.code === "23505" && e.constraint === "appointments_rescheduled_from_id_key") return fail("INVALID_STATE_TRANSITION");
  if (e.code === "40P01" || e.code === "40001") return fail("STAFF_CONFLICT");
  return null; // anything else is a bug → 500 (logged)
}
