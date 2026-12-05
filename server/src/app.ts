import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import mongoSanitize from 'express-mongo-sanitize';
import { clientOrigins, isProd } from './config/env';
import { csrfGuard, requireAdmin } from './middleware/auth';
import { apiLimiter } from './middleware/limits';
import { errorHandler, notFound } from './middleware/error';
import authRoutes from './routes/auth';
import productRoutes, { categoryRouter } from './routes/catalog';
import { homeRouter, newsletterRouter, settingsRouter } from './routes/content';
import { cartRouter, wishlistRouter } from './routes/shop';
import orderRoutes from './routes/orders';
import adminCatalog from './routes/admin/catalog';
import adminMedia from './routes/admin/media';
import adminContent from './routes/admin/content';
import adminSales from './routes/admin/sales';
import { stripeWebhook } from './services/payments';

export function createApp() {
  const app = express();
  if (isProd) app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: clientOrigins, credentials: true, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'] }));

  // Stripe needs the raw body for signature verification, so this precedes express.json().
  app.post('/api/payments/stripe/webhook', express.raw({ type: 'application/json' }), (req, res, next) => {
    stripeWebhook(req, res).catch(next);
  });

  app.use(express.json({ limit: '200kb' }));
  app.use(cookieParser());
  app.use(mongoSanitize());
  app.use('/api', apiLimiter, csrfGuard);

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRoutes);
  app.use('/api/categories', categoryRouter);
  app.use('/api/products', productRoutes);
  app.use('/api/home', homeRouter);
  app.use('/api/settings', settingsRouter);
  app.use('/api/newsletter', newsletterRouter);
  app.use('/api/cart', cartRouter);
  app.use('/api/wishlist', wishlistRouter);
  app.use('/api/orders', orderRoutes);

  app.use('/api/admin', requireAdmin);
  app.use('/api/admin/media', adminMedia);
  app.use('/api/admin', adminCatalog, adminContent, adminSales);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
