import mysql from 'mysql2/promise';

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS invoice_counter (
    id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
    next_no INT UNSIGNED NOT NULL
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS invoices (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    invoice_no INT UNSIGNED NULL UNIQUE,
    customer VARCHAR(255) NOT NULL,
    address VARCHAR(500) NOT NULL DEFAULT '',
    pincode VARCHAR(10) NOT NULL DEFAULT '',
    phone VARCHAR(20) NOT NULL DEFAULT '',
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

function buildTlsOptions(sslEnabled) {
  return sslEnabled
    ? { ssl: { rejectUnauthorized: false } }
    : { allowPublicKeyRetrieval: true };
}

function buildPoolOptions(dbConfig) {
  const tls = buildTlsOptions(dbConfig.ssl);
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
      ...tls,
    };
  }

  return {
    ...common,
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password,
    database: dbConfig.database,
    ...tls,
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
    ...buildTlsOptions(dbConfig.ssl),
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

  // Upgrade existing databases created before invoice_no existed.
  const [cols] = await pool.query(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'invoices'`
  );
  const existingCols = new Set(cols.map((c) => c.COLUMN_NAME));
  if (!existingCols.has('invoice_no')) {
    await pool.query('ALTER TABLE invoices ADD COLUMN invoice_no INT UNSIGNED NULL');
  }
  if (!existingCols.has('address')) {
    await pool.query("ALTER TABLE invoices ADD COLUMN address VARCHAR(500) NOT NULL DEFAULT ''");
  }
  if (!existingCols.has('pincode')) {
    await pool.query("ALTER TABLE invoices ADD COLUMN pincode VARCHAR(10) NOT NULL DEFAULT ''");
  }
  if (!existingCols.has('phone')) {
    await pool.query("ALTER TABLE invoices ADD COLUMN phone VARCHAR(20) NOT NULL DEFAULT ''");
  }

  const [indexes] = await pool.query(
    `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'invoices' AND INDEX_NAME = 'uq_invoices_invoice_no'`
  );
  if (indexes.length === 0) {
    await pool.query('CREATE UNIQUE INDEX uq_invoices_invoice_no ON invoices (invoice_no)');
  }

  // Backfill any invoices missing invoice_no in creation order (fixes TiDB 30001 jumps).
  const [missingRows] = await pool.query(
    'SELECT id FROM invoices WHERE invoice_no IS NULL ORDER BY id ASC'
  );
  const [[maxRow]] = await pool.query(
    'SELECT COALESCE(MAX(invoice_no), 0) AS max_no FROM invoices'
  );
  let nextNo = Number(maxRow.max_no) + 1;
  for (const row of missingRows) {
    await pool.query('UPDATE invoices SET invoice_no = ? WHERE id = ?', [nextNo, row.id]);
    nextNo += 1;
  }

  // Ensure the atomic sequence counter exists and stays ahead of existing invoice numbers.
  await pool.query('INSERT IGNORE INTO invoice_counter (id, next_no) VALUES (1, ?)', [nextNo]);
  await pool.query('UPDATE invoice_counter SET next_no = GREATEST(next_no, ?) WHERE id = 1', [
    nextNo,
  ]);
}
