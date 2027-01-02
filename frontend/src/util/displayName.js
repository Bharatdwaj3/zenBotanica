// Display helpers for the folio: tidy names and a clean guild title per role (the API keeps using plain role values).
const ROLE_TITLES = {
  apprentice: 'Apprentice',
  botanist: 'Botanist',
  apprentice_botanist: 'Apprentice Botanist',
  caretaker: 'Caretaker',
  curator: 'Curator',
  tourist: 'Tourist',
  farmer: 'Farmer',
  merchant: 'Merchant',
};
export const roleTitle = (role) => ROLE_TITLES[role] || 'Member';

// "roSAQWAN" -> "Rosaqwan". Words already written as Title Case (McDonald, Halla) are left alone.
const tidy = (s) =>
  String(s || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w === w.toLowerCase() || w === w.toUpperCase() || w[0] === w[0].toLowerCase() ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w))
    .join(' ');

// A username or email becomes a readable handle: "rosaqwan$56@yu.com" -> "Rosaqwan 56".
const handle = (s) => String(s || '').split('@')[0].replace(/[^A-Za-z0-9 ._-]/g, ' ').replace(/[._-]+/g, ' ').replace(/\s+/g, ' ').trim();

const profileOf = (user) => user?.botanist || user?.masters || user?.apprentice || null;

export const prettyName = (user) => {
  const p = profileOf(user);
  if (p?.Fname) return tidy(`${p.Fname} ${p.Lname || ''}`);
  if (user?.role === 'curator') return 'System Administrator';
  return tidy(handle(user?.username) || handle(user?.email)) || 'Member';
};
export const firstName = (user) => prettyName(user).split(' ')[0];
