-- Bank Accounts Migration
-- This migration adds bank account management functionality
-- Run this after the main database setup

USE dsaver_db;

-- Create bank_accounts table
CREATE TABLE IF NOT EXISTS bank_accounts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  account_name VARCHAR(100) NOT NULL,
  account_number VARCHAR(50),
  bank_name VARCHAR(100) NOT NULL,
  account_type ENUM('savings', 'current', 'wallet', 'cash', 'other') DEFAULT 'savings',
  balance DECIMAL(15, 2) DEFAULT 0.00,
  balance_alt DECIMAL(15, 2) DEFAULT 0.00,
  allocated_balance DECIMAL(15, 2) DEFAULT 0.00,
  allocated_balance_alt DECIMAL(15, 2) DEFAULT 0.00,
  unallocated_balance DECIMAL(15, 2) DEFAULT 0.00,
  unallocated_balance_alt DECIMAL(15, 2) DEFAULT 0.00,
  currency VARCHAR(3) DEFAULT 'INR',
  is_default BOOLEAN DEFAULT FALSE,
  is_active BOOLEAN DEFAULT TRUE,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_is_default (is_default),
  INDEX idx_is_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add bank_account_id to income table
ALTER TABLE income 
  ADD COLUMN bank_account_id INT NULL AFTER budget_plan,
  ADD INDEX idx_bank_account_id (bank_account_id),
  ADD FOREIGN KEY (bank_account_id) REFERENCES bank_accounts(id) ON DELETE SET NULL;

-- Add bank_account_id to expenses table
ALTER TABLE expenses 
  ADD COLUMN bank_account_id INT NULL AFTER group_expense_id,
  ADD INDEX idx_bank_account_expenses (bank_account_id),
  ADD FOREIGN KEY (bank_account_id) REFERENCES bank_accounts(id) ON DELETE SET NULL;

-- Verification
SELECT 'Bank accounts migration completed successfully!' AS status;
SHOW TABLES LIKE 'bank_accounts';
DESCRIBE bank_accounts;
