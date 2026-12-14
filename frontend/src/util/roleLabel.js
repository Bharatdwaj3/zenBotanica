// Display names for roles; the API keeps using the plain role values.
const ROLE_LABELS = {
  apprentice: 'Laer-swein',
  botanist: 'Wyrt-wita',
  caretaker: 'Groth-ward',
  curator: 'Frathi-ward',
};
export const roleLabel = (role) => (ROLE_LABELS[role] ? `${ROLE_LABELS[role]} (${role})` : role);
