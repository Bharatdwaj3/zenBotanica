import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { getBasket, addToBasket, setBasketQuantity, removeFromBasket } from '../util/shopApi';

// The "cart" slice is now the shop basket (marketplace service). Name kept so the Navbar badge keeps working.
const errorText = (err, fallback) => err.response?.data?.message || fallback;

export const fetchCart = createAsyncThunk('cart/fetchCart', async (_, { rejectWithValue }) => {
  try {
    const res = await getBasket();
    return res.data;
  } catch (err) {
    return rejectWithValue(errorText(err, 'Failed to load basket'));
  }
});

export const addProductToBasket = createAsyncThunk(
  'cart/addProductToBasket',
  async ({ productId, quantity = 1 }, { rejectWithValue }) => {
    try {
      await addToBasket(productId, quantity);
      const res = await getBasket();
      return res.data;
    } catch (err) {
      return rejectWithValue(errorText(err, 'Failed to add to basket'));
    }
  }
);

export const setProductQuantity = createAsyncThunk(
  'cart/setProductQuantity',
  async ({ productId, quantity }, { rejectWithValue }) => {
    try {
      await setBasketQuantity(productId, quantity);
      const res = await getBasket();
      return res.data;
    } catch (err) {
      return rejectWithValue(errorText(err, 'Failed to change quantity'));
    }
  }
);

export const removeProductFromBasket = createAsyncThunk(
  'cart/removeProductFromBasket',
  async (productId, { rejectWithValue }) => {
    try {
      await removeFromBasket(productId);
      const res = await getBasket();
      return res.data;
    } catch (err) {
      return rejectWithValue(errorText(err, 'Failed to remove from basket'));
    }
  }
);

const applyBasket = (state, payload) => {
  state.items = Array.isArray(payload?.items) ? payload.items : [];
  state.total = typeof payload?.total === 'number' ? payload.total : 0;
  state.error = null;
};

const cartSlice = createSlice({
  name: 'cart',
  initialState: {
    items: [],
    total: 0,
    loading: false,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchCart.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchCart.fulfilled, (state, action) => {
        state.loading = false;
        applyBasket(state, action.payload);
      })
      .addCase(fetchCart.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(addProductToBasket.fulfilled, (state, action) => applyBasket(state, action.payload))
      .addCase(addProductToBasket.rejected, (state, action) => {
        state.error = action.payload;
      })
      .addCase(setProductQuantity.fulfilled, (state, action) => applyBasket(state, action.payload))
      .addCase(setProductQuantity.rejected, (state, action) => {
        state.error = action.payload;
      })
      .addCase(removeProductFromBasket.fulfilled, (state, action) => applyBasket(state, action.payload))
      .addCase(removeProductFromBasket.rejected, (state, action) => {
        state.error = action.payload;
      });
  },
});

export default cartSlice.reducer;
