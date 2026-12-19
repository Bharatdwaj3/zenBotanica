// Display names for roles; the API keeps using the plain role values.
const ROLE_LABELS = {
  apprentice: 'Laerswein',
  botanist: 'Wyrtwita',
  caretaker: 'Grothward',
  curator: 'Frathiward',
};
export const roleLabel = (role) => (ROLE_LABELS[role] ? `${ROLE_LABELS[role]} (${role})` : role);
