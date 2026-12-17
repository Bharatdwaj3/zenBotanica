import axios from 'axios';
import gardenersApi from './gardenersApi';

const tendingApi = axios.create({
  baseURL: '/api/v1',
  withCredentials: true,
  timeout: 8000,
});

tendingApi.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        await gardenersApi.post('/auth/refresh');
        return tendingApi(originalRequest);
      } catch (refreshError) {
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  }
);

export default tendingApi;
// Tending routes
export const tendSpecimen = (data) => tendingApi.post('/session', data);
export const issueTending = (data) => tendingApi.post('/session/issue', data);
export const returnSpecimen = (id) => tendingApi.put(`/session/${id}/return`);
export const getMyTendings = () => tendingApi.get('/session/mine');
export const extendSpecimen = (id) => tendingApi.put(`/session/${id}/extend`);
export const getAllTendings = () => tendingApi.get('/session');

// Penalty routes
export const getMyPenalties = () => tendingApi.get('/penalty/mine');
export const createPayOrder = (penaltyId) => tendingApi.post(`/penalty/${penaltyId}/pay-order`);
export const verifyPayment = (data) => tendingApi.post(`/penalty/verify-payment`, data);
export const createTendingPenalty = (tendingId) => tendingApi.post(`/session/${tendingId}/create-penalty`);
export const waiveTendingPenalty = (tendingId) => tendingApi.patch(`/session/${tendingId}/waive-penalty`);
