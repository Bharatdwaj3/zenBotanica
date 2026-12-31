import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import productRoutes from './routes/product.routes.ts';
import listingRoutes from './routes/listing.routes.ts';
import basketRoutes from './routes/basket.routes.ts';
import orderRoutes from './routes/order.routes.ts';
import supplyRoutes from './routes/supply.routes.ts';
import questionRoutes from './routes/question.routes.ts';
import { PORT, FRONTEND_ORIGIN } from './config/env.config.ts';

const app = express();

app.use(cors({ origin: FRONTEND_ORIGIN, credentials: true }));
app.use(express.json());
app.use(cookieParser());

app.use('/api/v1/product', productRoutes);
// supply requests ride under /listing, which the ingress already sends here; this must come before the listing router
app.use('/api/v1/listing/supply', supplyRoutes);
app.use('/api/v1/listing/questions', questionRoutes);
app.use('/api/v1/listing', listingRoutes);
app.use('/api/v1/basket', basketRoutes);
app.use('/api/v1/order', orderRoutes);


app.listen(PORT, () => {
  console.log(`Marketplace service running on port ${PORT}`);
});
