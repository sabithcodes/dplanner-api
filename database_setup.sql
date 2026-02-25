-- DSaver Database Setup Script
-- Run this script in your MySQL client to create the database and tables

-- Create Database
CREATE DATABASE IF NOT EXISTS dsaver_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE dsaver_db;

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
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_category (category),
  INDEX idx_date (date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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

-- Insert Default Currency Rates
INSERT INTO currency_rates (from_currency, to_currency, rate, updated_by) VALUES
('AED', 'INR', 22.50, NULL),
('INR', 'AED', 0.0444, NULL)
ON DUPLICATE KEY UPDATE rate = VALUES(rate);

-- Insert Default Admin User
-- Password: admin123 (hashed with bcrypt)
INSERT INTO users (username, email, mobile, password, role, preferred_currency) VALUES
('admin', 'admin@dsaver.com', '1234567890', '$2a$10$rQ3fYZ0vZ0vZ0vZ0vZ0vZOmK5kZJ5kZJ5kZJ5kZJ5kZJ5kZJ5kZJ5', 'admin', 'INR')
ON DUPLICATE KEY UPDATE username = username;

-- Note: The password hash above is a placeholder. It will be generated properly by the API.
-- For now, you'll need to register the admin user through the API endpoint.
