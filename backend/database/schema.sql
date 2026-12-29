-- Standalone MySQL schema for the GST Invoice App.
-- The server also executes CREATE TABLE IF NOT EXISTS automatically on startup.
-- Money is stored as integer paise; quantity is stored in thousandths.
-- invoice_counter ensures strictly sequential INV-0001, INV-0002... numbers
-- even on distributed MySQL-compatible databases like TiDB Cloud.

CREATE DATABASE IF NOT EXISTS gst_invoices
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE gst_invoices;

CREATE TABLE IF NOT EXISTS invoice_counter (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  next_no INT UNSIGNED NOT NULL
) ENGINE=InnoDB;

INSERT IGNORE INTO invoice_counter (id, next_no) VALUES (1, 1);

CREATE TABLE IF NOT EXISTS invoices (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  invoice_no INT UNSIGNED NULL UNIQUE,
  customer VARCHAR(255) NOT NULL,
  address VARCHAR(500) NOT NULL DEFAULT '',
  pincode VARCHAR(10) NOT NULL DEFAULT '',
  phone VARCHAR(20) NOT NULL DEFAULT '',
  state VARCHAR(100) NOT NULL,
  date DATE NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS items (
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
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS payments (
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
) ENGINE=InnoDB;
