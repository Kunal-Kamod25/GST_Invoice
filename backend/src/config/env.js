export function getConfig() {
  return {
    port: Number(process.env.PORT) || 4000,
    corsOrigin: process.env.CORS_ORIGIN || '*',
    serveStatic: process.env.SERVE_STATIC === 'true',
    db: {
      url: process.env.DATABASE_URL || '',
      host: process.env.DB_HOST || '127.0.0.1',
      port: Number(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'gst_invoices',
      ssl: process.env.DB_SSL === 'true',
    },
  };
}
