// Central list of which routes need auth, and which roles are allowed.
// requiredRole: 'any' = just needs to be logged in, no specific role.
//               array e.g. ['curator', 'masters'] = only these roles allowed.
export const protectedRoutes = {
  '/profile': 'any',
  '/complete-profile': 'any',
  '/read/:id': 'any',
  '/wishlist': 'any',
  '/cart': 'any',
  // obsolete for nam-bonsai lane: 'masters' and 'admin' are retired roles, still listed below for the other lanes.
  '/staff/new': ['curator', 'masters'],
  '/staff/shop': ['curator', 'admin'],
  '/my-plants': ['apprentice', 'botanist', 'apprentice_botanist', 'tourist'],
  '/visits': ['caretaker', 'curator'],
  '/supplies': ['caretaker', 'merchant', 'curator'],
  '/questions': ['caretaker', 'curator'],
  '/orders': 'any',
  '/profile/edit': 'any',
  '/botanists': 'any',
  '/botanists/:id': 'any',
  '/botanists/:id/essays/:essayId': 'any',
  '/essays/new': ['botanist', 'apprentice_botanist'],
  '/essays/:id/edit': ['botanist', 'apprentice_botanist'],
  '/staff/orders': ['curator', 'admin'],
};
