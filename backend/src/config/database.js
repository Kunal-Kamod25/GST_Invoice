import mysql from 'mysql2/promise';

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS invoices (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    customer VARCHAR(255) NOT NULL,
    state VARCHAR(100) NOT NULL,
    date DATE NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS items (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    invoice_id BIGINT UNSIGNED NOT NULL,
    description VARCHAR(255) NOT NULL,
    qty INT UNSIGNED NOT NULL,
    price BIGINT UNSIGNED NOT NULL,
    rate TINYINT UNSIGNED NOT NULL,
    CONSTRAINT fk_items_invoice
      FOREIGN KEY (invoice_id) REFERENCES invoices(id)
      ON DELETE CASCADE,
    CONSTRAINT chk_items_qty CHECK (qty > 0),
    CONSTRAINT chk_items_price CHECK (price > 0),
    CONSTRAINT chk_items_rate CHECK (rate IN (0, 5, 18, 40)),
    INDEX idx_items_invoice (invoice_id)
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS payments (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    invoice_id BIGINT UNSIGNED NOT NULL,
    amount BIGINT UNSIGNED NOT NULL,
    paid_on DATE NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_payments_invoice
      FOREIGN KEY (invoice_id) REFERENCES invoices(id)
      ON DELETE CASCADE,
    CONSTRAINT chk_payments_amount CHECK (amount > 0),
    INDEX idx_payments_invoice (invoice_id)
  ) ENGINE=InnoDB`,
];

function buildPoolOptions(dbConfig) {
  const ssl = dbConfig.ssl ? { rejectUnauthorized: false } : undefined;
  const common = {
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    dateStrings: true,
    decimalNumbers: false,
  };

  if (dbConfig.url) {
    const parsed = new URL(dbConfig.url);
    return {
      ...common,
      host: parsed.hostname,
      port: Number(parsed.port) || 3306,
      user: decodeURIComponent(parsed.username),
      password: decodeURIComponent(parsed.password),
      database: parsed.pathname.replace(/^\//, ''),
      ...(ssl ? { ssl } : {}),
    };
  }

  return {
    ...common,
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password,
    database: dbConfig.database,
    ...(ssl ? { ssl } : {}),
  };
}

export async function ensureDatabaseExists(dbConfig) {
  // Managed cloud MySQL URLs already provision the database and often disallow CREATE DATABASE.
  if (dbConfig.url) return;

  const conn = await mysql.createConnection({
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password,
    ...(dbConfig.ssl ? { ssl: { rejectUnauthorized: false } } : {}),
  });
  try {
    const safeName = `\`${String(dbConfig.database).replaceAll('`', '``')}\``;
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS ${safeName} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
  } finally {
    await conn.end();
  }
}

export function createPool(dbConfig) {
  return mysql.createPool(buildPoolOptions(dbConfig));
}

export async function initSchema(pool) {
  for (const sql of SCHEMA_STATEMENTS) {
    await pool.query(sql);
  }
}
