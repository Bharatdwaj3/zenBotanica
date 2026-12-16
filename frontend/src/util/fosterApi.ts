import tendingApi from './tendingApi';

export const FOSTER_ROLES = ['apprentice', 'botanist'];

export const CONDITIONS = [
  { id: 'healthy', label: 'Healthy' },
  { id: 'thirsty', label: 'Was thirsty' },
  { id: 'pests', label: 'Pests found' },
  { id: 'declining', label: 'Declining' },
  { id: 'dead', label: 'Dead' },
];

export const conditionLabel = (id) => CONDITIONS.find((c) => c.id === id)?.label || id;

export const errorText = (err, fallback) => err?.response?.data?.message || fallback;

export const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '-';

// Foster-master
export const fosterPlant = (specimenId, visitAddress) =>
  tendingApi.post('/session/foster', { specimenId, visitAddress });
export const getMyLoans = () => tendingApi.get('/session/mine');
export const returnLoan = (id) => tendingApi.put(`/session/${id}/return`);

// Visits (retainer, curator, and the foster-master reading history)
export const getCareTasks = () => tendingApi.get('/care');
export const getVisits = (taskId) => tendingApi.get(`/care/${taskId}/visits`);
export const logVisit = (taskId, condition, note) =>
  tendingApi.post(`/care/${taskId}/visit`, { condition, note });
export const assignRetainer = (taskId, caretakerId) =>
  tendingApi.patch(`/care/${taskId}/reassign`, { caretakerId });

// Lookups
export const getCaretakers = () => tendingApi.get('/caretaker');
export const getPlant = (id) => tendingApi.get(`/specimen/${id}`);
