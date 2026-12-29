import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { createInvoiceController } from './controllers/invoiceController.js';
import { createInvoiceRouter } from './routes/invoiceRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp({ invoiceModel, corsOrigin = '*', serveStatic = false }) {
  const app = express();

  const allowedOrigins =
    corsOrigin === '*'
      ? true
      : corsOrigin.split(',').map((origin) => origin.trim()).filter(Boolean);

  app.use(cors({ origin: allowedOrigins }));
  app.use(express.json());

  app.get('/api/health', async (req, res, next) => {
    try {
      await invoiceModel.ping();
      res.json({ status: 'ok', database: 'mysql' });
    } catch (err) {
      res.status(503).json({ status: 'error', database: 'disconnected' });
    }
  });

  const invoiceController = createInvoiceController(invoiceModel);
  app.use('/api/invoices', createInvoiceRouter(invoiceController));

  if (serveStatic) {
    const frontendDist = path.resolve(__dirname, '../../frontend/dist');
    app.use(express.static(frontendDist));
    app.get(/^(?!\/api(?:\/|$)).*/, (req, res) => {
      res.sendFile(path.join(frontendDist, 'index.html'));
    });
  }

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
