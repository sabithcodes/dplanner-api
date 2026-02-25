-- =====================================================
-- DSaver Complete Database Migration Script for VPS
-- =====================================================
-- This script creates the complete database structure
-- Run this in your MySQL terminal on Coolify VPS
-- =====================================================

-- Create Database
CREATE DATABASE IF NOT EXISTS dsaver_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE dsaver_db;

-- =====================================================
-- CORE TABLES
-- =====================================================

-- Users Table
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  mobile VARCHAR(20) NOT NULL,
  password VARCHAR(255) NOT NULL,
  role ENUM('user', 'admin') DEFAULT 'user',
  preferred_currency ENUM('INR', 'AED') DEFAULT 'INR',
  base_currency ENUM('INR', 'AED') DEFAULT 'INR',
  alt_currency ENUM('INR', 'AED') DEFAULT 'AED',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_username (username),
  INDEX idx_email (email),
  INDEX idx_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Currency Rates Table (for manual override)
CREATE TABLE IF NOT EXISTS currency_rates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  from_currency VARCHAR(3) NOT NULL,
  to_currency VARCHAR(3) NOT NULL,
  rate DECIMAL(10, 4) NOT NULL,
  updated_by INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY unique_currency_pair (from_currency, to_currency),
  FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- BUDGET & INCOME TABLES
-- =====================================================

-- Budget Plans Table (Custom budget allocation plans)
CREATE TABLE IF NOT EXISTS budget_plans (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  name VARCHAR(100) NOT NULL,
  needs_percentage DECIMAL(5, 2) NOT NULL,
  wants_percentage DECIMAL(5, 2) NOT NULL,
  savings_percentage DECIMAL(5, 2) NOT NULL,
  is_custom BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_is_custom (is_custom)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Income Table
CREATE TABLE IF NOT EXISTS income (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  source VARCHAR(100) NOT NULL,
  amount DECIMAL(15, 2) NOT NULL,
  amount_alt DECIMAL(15, 2) DEFAULT NULL,
  currency VARCHAR(3) DEFAULT 'INR',
  category VARCHAR(50) NOT NULL,
  type ENUM('salary', 'bonus', 'freelance', 'investment', 'rental', 'business', 'other') NOT NULL,
  is_recurring BOOLEAN DEFAULT FALSE,
  budget_plan VARCHAR(20),
  description TEXT,
  date DATE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_type (type),
  INDEX idx_date (date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Budgets Table
CREATE TABLE IF NOT EXISTS budgets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  category VARCHAR(50) NOT NULL,
  amount DECIMAL(15, 2) NOT NULL,
  amount_alt DECIMAL(15, 2) DEFAULT NULL,
  currency VARCHAR(3) DEFAULT 'INR',
  period ENUM('daily', 'weekly', 'monthly', 'yearly') DEFAULT 'monthly',
  start_date DATE NOT NULL,
  end_date DATE,
  budget_type ENUM('needs', 'wants', 'savings') DEFAULT NULL,
  is_auto_generated BOOLEAN DEFAULT FALSE,
  income_id INT DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_category (category),
  INDEX idx_period (period),
  INDEX idx_budget_type (budget_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- EXPENSE TABLES
-- =====================================================

-- Expenses Table
CREATE TABLE IF NOT EXISTS expenses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  title VARCHAR(100) NOT NULL,
  description TEXT,
  amount DECIMAL(15, 2) NOT NULL,
  amount_alt DECIMAL(15, 2) DEFAULT NULL,
  currency VARCHAR(3) DEFAULT 'INR',
  category VARCHAR(50) NOT NULL,
  payment_method VARCHAR(50),
  date DATE NOT NULL,
  is_recurring BOOLEAN DEFAULT FALSE,
  is_group_expense BOOLEAN DEFAULT FALSE,
  group_expense_id INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_category (category),
  INDEX idx_date (date),
  INDEX idx_is_group_expense (is_group_expense),
  INDEX idx_group_expense_id (group_expense_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Categories Table (Custom user categories)
CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  name VARCHAR(100) NOT NULL,
  type ENUM('expense', 'income') NOT NULL,
  icon VARCHAR(50) NOT NULL,
  color VARCHAR(7) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_type (user_id, type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- LOANS & DEBTS TABLES
-- =====================================================

-- EMIs Table
CREATE TABLE IF NOT EXISTS emis (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  name VARCHAR(100) NOT NULL,
  total_amount DECIMAL(15, 2) NOT NULL,
  total_amount_alt DECIMAL(15, 2) DEFAULT NULL,
  currency VARCHAR(3) DEFAULT 'INR',
  interest_rate DECIMAL(5, 2) NOT NULL,
  tenure_months INT NOT NULL,
  monthly_emi DECIMAL(15, 2) NOT NULL,
  monthly_emi_alt DECIMAL(15, 2) DEFAULT NULL,
  start_date DATE NOT NULL,
  paid_months INT DEFAULT 0,
  status ENUM('active', 'completed', 'closed') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Bank Loans Table
CREATE TABLE IF NOT EXISTS bank_loans (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  bank_name VARCHAR(100) NOT NULL,
  loan_type VARCHAR(50) NOT NULL,
  principal_amount DECIMAL(15, 2) NOT NULL,
  principal_amount_alt DECIMAL(15, 2) DEFAULT NULL,
  currency VARCHAR(3) DEFAULT 'INR',
  interest_rate DECIMAL(5, 2) NOT NULL,
  tenure_months INT NOT NULL,
  monthly_payment DECIMAL(15, 2) NOT NULL,
  monthly_payment_alt DECIMAL(15, 2) DEFAULT NULL,
  start_date DATE NOT NULL,
  paid_months INT DEFAULT 0,
  status ENUM('active', 'completed', 'closed') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_loan_type (loan_type),
  INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Personal Debts Table
CREATE TABLE IF NOT EXISTS personal_debts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  creditor_name VARCHAR(100) NOT NULL,
  amount DECIMAL(15, 2) NOT NULL,
  amount_alt DECIMAL(15, 2) DEFAULT NULL,
  currency VARCHAR(3) DEFAULT 'INR',
  due_date DATE,
  priority ENUM('low', 'medium', 'high') DEFAULT 'medium',
  paid_amount DECIMAL(15, 2) DEFAULT 0.00,
  paid_amount_alt DECIMAL(15, 2) DEFAULT NULL,
  notes TEXT,
  status ENUM('pending', 'partial', 'paid') DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_priority (priority),
  INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- GROUP EXPENSE SPLITTING TABLES
-- =====================================================

-- Groups Table
CREATE TABLE IF NOT EXISTS groups_table (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  created_by INT NOT NULL,
  currency VARCHAR(3) DEFAULT 'INR',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_created_by (created_by)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Group Members Table
CREATE TABLE IF NOT EXISTS group_members (
  id INT AUTO_INCREMENT PRIMARY KEY,
  group_id INT NOT NULL,
  user_id INT NOT NULL,
  role ENUM('admin', 'member') DEFAULT 'member',
  joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (group_id) REFERENCES groups_table(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY unique_group_member (group_id, user_id),
  INDEX idx_group_id (group_id),
  INDEX idx_user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Group Invitations Table
CREATE TABLE IF NOT EXISTS group_invitations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  group_id INT NOT NULL,
  invited_by INT NOT NULL,
  invited_user_email VARCHAR(255) NOT NULL,
  invited_user_id INT,
  status ENUM('pending', 'accepted', 'rejected') DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  responded_at TIMESTAMP NULL,
  FOREIGN KEY (group_id) REFERENCES groups_table(id) ON DELETE CASCADE,
  FOREIGN KEY (invited_by) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (invited_user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_group_id (group_id),
  INDEX idx_invited_user_email (invited_user_email),
  INDEX idx_invited_user_id (invited_user_id),
  INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Group Expenses Table
CREATE TABLE IF NOT EXISTS group_expenses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  group_id INT NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  total_amount DECIMAL(15, 2) NOT NULL,
  total_amount_alt DECIMAL(15, 2) DEFAULT 0,
  currency VARCHAR(3) NOT NULL,
  category VARCHAR(100),
  payment_method VARCHAR(50),
  paid_by INT NOT NULL,
  date DATE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (group_id) REFERENCES groups_table(id) ON DELETE CASCADE,
  FOREIGN KEY (paid_by) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_group_id (group_id),
  INDEX idx_paid_by (paid_by),
  INDEX idx_date (date),
  INDEX idx_category (category),
  INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Expense Splits Table (tracks how expense is split among members)
CREATE TABLE IF NOT EXISTS expense_splits (
  id INT AUTO_INCREMENT PRIMARY KEY,
  group_expense_id INT NOT NULL,
  user_id INT NOT NULL,
  split_amount DECIMAL(15, 2) NOT NULL,
  split_amount_alt DECIMAL(15, 2) DEFAULT 0,
  is_settled BOOLEAN DEFAULT FALSE,
  settled_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (group_expense_id) REFERENCES group_expenses(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_group_expense_id (group_expense_id),
  INDEX idx_user_id (user_id),
  INDEX idx_is_settled (is_settled)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- DEFAULT DATA INSERTS
-- =====================================================

-- Insert Default Currency Rates
INSERT INTO currency_rates (from_currency, to_currency, rate, updated_by) VALUES
('AED', 'INR', 22.50, NULL),
('INR', 'AED', 0.0444, NULL)
ON DUPLICATE KEY UPDATE rate = VALUES(rate);

-- =====================================================
-- VERIFICATION QUERIES
-- =====================================================

-- Show all created tables
SELECT 
  'Database migration completed successfully!' AS Status,
  COUNT(*) AS Total_Tables 
FROM information_schema.tables 
WHERE table_schema = 'dsaver_db';

-- List all tables
SELECT 
  table_name AS 'Table Name',
  table_rows AS 'Estimated Rows'
FROM information_schema.tables 
WHERE table_schema = 'dsaver_db'
ORDER BY table_name;

-- =====================================================
-- NOTES
-- =====================================================
-- 1. Run this script in MySQL terminal: mysql -u root -p < complete_db_migration.sql
-- 2. Or copy-paste into MySQL command line after logging in
-- 3. Create admin user using the API endpoint: POST /auth/register
-- 4. Update .env file with correct database credentials:
--    DB_HOST=localhost (or your DB host)
--    DB_USER=your_db_user
--    DB_PASSWORD=your_db_password
--    DB_NAME=dsaver_db
-- 5. Default currency rates are set (AED ↔ INR)
-- 6. All tables use utf8mb4 charset for emoji support
-- =====================================================
