import gardenersApi from './gardenersApi';

// A member edits their own username and photo link (empty string clears a field).
export const updateMyProfile = (data: { username?: string; avatar?: string }) => gardenersApi.patch('/auth/profile', data);
