import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { getCart, addToCart, removeFromCart, tendCart } from '../util/groveApi';

export const fetchCart = createAsyncThunk(
  'cart/fetchCart',
  async (_, { rejectWithValue }) => {
    try {
      const res = await getCart();
      return res.data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || 'Failed to load cart');
    }
  }
);

export const addSpecimenToCart = createAsyncThunk(
  'cart/addSpecimenToCart',
  async (specimenId, { rejectWithValue }) => {
    try {
      await addToCart(specimenId);
      const res = await getCart();
      return res.data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || 'Failed to add to cart');
    }
  }
);

export const removeSpecimenFromCart = createAsyncThunk(
  'cart/removeSpecimenFromCart',
  async (specimenId, { rejectWithValue }) => {
    try {
      await removeFromCart(specimenId);
      const res = await getCart();
      return res.data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || 'Failed to remove from cart');
    }
  }
);

export const tendAll = createAsyncThunk(
  'cart/tendAll',
  async (_, { rejectWithValue }) => {
    try {
      const res = await tendCart();
      return res.data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || 'Checkout failed');
    }
  }
);

const cartSlice = createSlice({
  name: 'cart',
  initialState: {
    items: [],
    loading: false,
    error: null,
    tendResults: null,
    tendingAll: false,
  },
  reducers: {
    clearTendResults: (state) => {
      state.tendResults = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCart.pending, (state) => { state.loading = true; })
      .addCase(fetchCart.fulfilled, (state, action) => {
        state.loading = false;
        state.items = Array.isArray(action.payload) ? action.payload : [];
      })
      .addCase(fetchCart.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(addSpecimenToCart.fulfilled, (state, action) => { state.items = Array.isArray(action.payload) ? action.payload : []; })
      .addCase(addSpecimenToCart.rejected, (state, action) => { state.error = action.payload; })
      .addCase(removeSpecimenFromCart.fulfilled, (state, action) => { state.items = Array.isArray(action.payload) ? action.payload : []; })
      .addCase(removeSpecimenFromCart.rejected, (state, action) => { state.error = action.payload; })
      .addCase(tendAll.pending, (state) => { state.tendingAll = true; })
      .addCase(tendAll.fulfilled, (state, action) => {
        state.tendingAll = false;
        state.tendResults = action.payload.results;
      })
      .addCase(tendAll.rejected, (state, action) => {
        state.tendingAll = false;
        state.error = action.payload;
      });
  },
});

export const { clearTendResults } = cartSlice.actions;
export default cartSlice.reducer;
