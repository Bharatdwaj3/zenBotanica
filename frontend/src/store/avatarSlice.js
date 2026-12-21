import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { getProfile } from '../util/gardenersApi';

export const fetchUser = createAsyncThunk(
  'avatar/fetchUser',
  async (_, { rejectWithValue }) => {
    try {
      const res = await getProfile();
      return res.data.user ?? res.data; // the profile route returns the user itself; older shape was { user }
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || 'Failed to load user');
    }
  }
);

const avatarSlice = createSlice({
  name: 'avatar',
  initialState: {
    user: null,
    loading: false,
    error: null,
    checked: false, // true once the server has answered "who is logged in" (yes or no)
  },
  reducers: {
    clearUser: (state) => {
      state.user = null;
      state.error = null;
      state.checked = true;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchUser.pending, (state) => { state.loading = true; })
      .addCase(fetchUser.fulfilled, (state, action) => {
        state.loading = false;
        state.checked = true;
        state.user = action.payload;
      })
      .addCase(fetchUser.rejected, (state, action) => {
        state.loading = false;
        state.checked = true;
        state.error = action.payload;
        state.user = null;
      });
  },
});

export const { clearUser } = avatarSlice.actions;
export default avatarSlice.reducer;