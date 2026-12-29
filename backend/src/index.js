import { getConfig } from './config/env.js';
import { createPool, ensureDatabaseExists, initSchema } from './config/database.js';
import { createInvoiceModel } from './models/invoiceModel.js';
import { createApp } from './app.js';

async function start() {
  const config = getConfig();

  await ensureDatabaseExists(config.db);
  const pool = createPool(config.db);
  await initSchema(pool);

  const invoiceModel = createInvoiceModel(pool);
  const app = createApp({
    invoiceModel,
    corsOrigin: config.corsOrigin,
    serveStatic: config.serveStatic,
  });

  const server = app.listen(config.port, () => {
    console.log(`API running on http://localhost:${config.port} (MySQL connected)`);
  });

  const shutdown = () => {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
