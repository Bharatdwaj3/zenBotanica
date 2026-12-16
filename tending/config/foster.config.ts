// Fostering rules in one place. The text in the frontend (util/fosterApi.ts) repeats the fee amount.
export const FOSTER_FEE_RUPEES = 1500; // per plant, per billing cycle
export const FOSTER_CYCLE_DAYS = 30;   // a cycle; the first one is included, the first fee falls due at its end
export const FEE_WINDOW_DAYS = 5;      // the fee can be paid this many days before it falls due
export const GRACE_DAYS = 7;           // after the due date visits pause; after this many days the plant is recalled
