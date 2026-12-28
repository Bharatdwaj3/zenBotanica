// Display names for roles; the API keeps using the plain role values.
const ROLE_LABELS = {
  apprentice: 'Laerswein',
  botanist: 'Wyrtwita',
  apprentice_botanist: 'Apprentice-Botanist',
  caretaker: 'Grothward',
  curator: 'Frathiward',
  tourist: 'Gist',
  farmer: 'Yrthling',
  merchant: 'Ceapman',
};
export const roleLabel = (role) =>
  ROLE_LABELS[role] ? (role === 'apprentice_botanist' ? ROLE_LABELS[role] : `${ROLE_LABELS[role]} (${role})`) : role;
