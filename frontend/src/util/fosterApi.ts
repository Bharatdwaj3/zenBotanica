import tendingApi from './tendingApi';

export const FOSTER_ROLES = ['tourist']; // keep in step with tending/controller/foster.controller.ts
export const FOSTER_FEE_RUPEES = 1500; // keep in step with tending/config/foster.config.ts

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
export const getMyTendings = () => tendingApi.get('/session/mine');
export const startFeePayment = (tendingId) => tendingApi.post(`/session/${tendingId}/fee/order`);
export const verifyFeePayment = (data) => tendingApi.post('/session/fee/verify', data);
export const endTending = (id) => tendingApi.put(`/session/${id}/return`);

// Visits (retainer, curator, and the foster-master reading history)
export const getCareTasks = () => tendingApi.get('/care');
export const getVisits = (taskId) => tendingApi.get(`/care/${taskId}/visits`);
export const logVisit = (taskId, condition, note, needs) =>
  tendingApi.post(`/care/${taskId}/visit`, { condition, note, needs });
export const assignRetainer = (taskId, caretakerId) =>
  tendingApi.patch(`/care/${taskId}/reassign`, { caretakerId });

// Lookups
export const getCaretakers = () => tendingApi.get('/caretaker');
export const getPlant = (id) => tendingApi.get(`/specimen/${id}`);

// Needs the caretaker can tick at a check-in (the owner can do the first three), and the owner's own care jobs
export const NEEDS = [
  { id: 'water', label: 'Water' },
  { id: 'soil', label: 'Change soil' },
  { id: 'accessory', label: 'Add accessory' },
  { id: 'light', label: 'Light change' },
  { id: 'pest', label: 'Pest treatment' },
];
export const needLabel = (id) => NEEDS.find((n) => n.id === id)?.label || id;
export const CARE_KINDS = [
  { id: 'water', label: 'Watered' },
  { id: 'soil', label: 'Changed soil' },
  { id: 'accessory', label: 'Added accessory' },
];
export const careKindLabel = (id) => CARE_KINDS.find((k) => k.id === id)?.label || id;
export const logCareAction = (tendingId, kind, note) => tendingApi.post('/care/action', { tendingId, kind, note });
export const getCareActions = (tendingId) => tendingApi.get(`/care/actions/${tendingId}`);
