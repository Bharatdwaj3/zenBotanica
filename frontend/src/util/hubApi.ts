import gardenersApi from './gardenersApi';

// Botanists' pages: directory, follows, essays, feed (all served by the gardeners service under /botanist/hub)
export const POSTER_ROLES = ['botanist', 'apprentice_botanist'];
export const AUTHOR_ROLES = ['botanist', 'apprentice_botanist'];
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');
export const errMsg = (err, fallback) => err?.response?.data?.message || fallback;
export const getDirectory = () => gardenersApi.get('/botanist/hub/directory');
export const getPerson = (id) => gardenersApi.get(`/botanist/hub/people/${id}`);
export const getPersonEssays = (id) => gardenersApi.get(`/botanist/hub/people/${id}/essays`);
export const getEssay = (id) => gardenersApi.get(`/botanist/hub/essays/${id}`);
export const createEssay = (data) => gardenersApi.post('/botanist/hub/essays', data);
export const updateEssay = (id, data) => gardenersApi.patch(`/botanist/hub/essays/${id}`, data);
export const deleteEssay = (id) => gardenersApi.delete(`/botanist/hub/essays/${id}`);
export const followUser = (id) => gardenersApi.post(`/botanist/hub/follow/${id}`);
export const unfollowUser = (id) => gardenersApi.delete(`/botanist/hub/follow/${id}`);
export const getFeed = () => gardenersApi.get('/botanist/hub/feed');
