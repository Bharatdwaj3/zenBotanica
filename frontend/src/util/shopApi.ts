import axios from 'axios';
import gardenersApi from './gardenersApi';

const shopApi = axios.create({
  baseURL: '/api/v1',
  withCredentials: true,
  timeout: 8000,
});

shopApi.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        await gardenersApi.post('/auth/refresh');
        return shopApi(originalRequest);
      } catch (refreshError) {
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  }
);

export default shopApi;

// Shop categories (must match the marketplace service)
export const SHOP_CATEGORIES = [
  { id: 'seeds', label: 'Seeds' },
  { id: 'soil-feed', label: 'Soil & feed' },
  { id: 'tools', label: 'Tools' },
  { id: 'irrigation', label: 'Irrigation' },
  { id: 'planters', label: 'Planters & trays' },
  { id: 'protection', label: 'Plant protection' },
  { id: 'general', label: 'Other' },
];

// Products (public)
export const getProducts = (params = {}) => shopApi.get('/product', { params });
export const getProductById = (id) => shopApi.get(`/product/${id}`);

// Basket
export const getBasket = () => shopApi.get('/basket');
export const addToBasket = (productId, quantity = 1) => shopApi.post('/basket', { productId, quantity });
export const setBasketQuantity = (productId, quantity) => shopApi.patch(`/basket/${productId}`, { quantity });
export const removeFromBasket = (productId) => shopApi.delete(`/basket/${productId}`);

// Orders and payment
export const startCheckout = (shipping) => shopApi.post('/order/checkout', shipping);
export const verifyShopPayment = (data) => shopApi.post('/order/verify', data);
export const getMyOrders = () => shopApi.get('/order');

// Staff (curator, admin)
export const getAllOrders = (params = {}) => shopApi.get('/order/all', { params });
export const setOrderFulfilment = (id, fulfilment, trackingNote) =>
  shopApi.patch(`/order/${id}/fulfilment`, { fulfilment, trackingNote });

// Staff (curator / admin)
export const getAllProducts = () => shopApi.get('/product/all');
export const createProduct = (data) => shopApi.post('/product', data);
export const updateProduct = (id, data) => shopApi.patch(`/product/${id}`, data);

// Supply requests (caretaker asks, merchant accepts and delivers, curator oversees)
export const getSupplyRequests = () => shopApi.get('/listing/supply');
export const requestSupply = (data) => shopApi.post('/listing/supply', data);
export const acceptSupply = (id) => shopApi.patch(`/listing/supply/${id}/accept`);
export const deliverSupply = (id) => shopApi.patch(`/listing/supply/${id}/deliver`);
export const cancelSupply = (id) => shopApi.patch(`/listing/supply/${id}/cancel`);

// Ask the instructor (buyers) and the instructor queue (caretakers)
export const getPlantQuestions = (specimenId) => shopApi.get(`/listing/questions/plant/${specimenId}`);
export const askInstructor = (specimenId, question) => shopApi.post('/listing/questions', { specimenId, question });
export const getQuestionQueue = () => shopApi.get('/listing/questions');
export const answerQuestion = (id, answer) => shopApi.patch(`/listing/questions/${id}/answer`, { answer });
