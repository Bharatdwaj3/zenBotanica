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
  '/staff/orders': ['curator', 'admin'],
};
