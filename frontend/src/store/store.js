import {configureStore} from "@reduxjs/toolkit";
import avatarReducer from './avatarSlice';
import contentReducer from './contentSlice';
import cartReducer from './cartSlice';
import wishlistReducer from './wishlistSlice';

export const store=configureStore({
    reducer:{
        avatar: avatarReducer,
        content: contentReducer,
        cart: cartReducer,
        wishlist: wishlistReducer,
    },
});

