import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import healthRoutes from './routes/health.js';
import authRoutes from './routes/auth.js';
import catalogRoutes from './routes/catalog.js';
import shopRoutes from './routes/shop.js';
import adminRoutes from './routes/admin.js';
import { razorpayWebhook } from './controllers/orderController.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

const app = express();
app.set('trust proxy', 1); 

app.use(helmet());
app.use(cors({ origin: env.clientUrls, credentials: true }));
app.post('/api/webhooks/razorpay', express.raw({ type: 'application/json' }), razorpayWebhook);
app.use(express.json());
if (env.nodeEnv !== 'test') app.use(morgan('dev'));

app.get('/', (_req, res) => res.json({ name: 'Gearoom API', status: 'running' }));
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', catalogRoutes); 
app.use('/api', shopRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;