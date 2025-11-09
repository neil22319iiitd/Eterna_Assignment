-- SQL script to create the dex_orders database
-- Run this using psql or pgAdmin

CREATE DATABASE dex_orders;

-- Connect to the database and create the orders table
\c dex_orders

CREATE TABLE IF NOT EXISTS orders (
  id VARCHAR(255) PRIMARY KEY,
  user_id VARCHAR(255),
  type VARCHAR(50) NOT NULL,
  token_in VARCHAR(255) NOT NULL,
  token_out VARCHAR(255) NOT NULL,
  amount_in DECIMAL(20, 8) NOT NULL,
  amount_out DECIMAL(20, 8),
  slippage_tolerance DECIMAL(5, 4) NOT NULL,
  status VARCHAR(50) NOT NULL,
  selected_dex VARCHAR(50),
  quote_price DECIMAL(20, 8),
  executed_price DECIMAL(20, 8),
  tx_hash VARCHAR(255),
  error TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);

