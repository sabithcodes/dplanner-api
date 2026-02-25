-- Migration script to add income table and update budgets table
-- Run this if you already have an existing database

USE dsaver_db;

-- Add new columns to budgets table
ALTER TABLE budgets 
ADD COLUMN IF NOT EXISTS budget_type ENUM('needs', 'wants', 'savings') DEFAULT NULL AFTER end_date,
ADD COLUMN IF NOT EXISTS is_auto_generated BOOLEAN DEFAULT FALSE AFTER budget_type,
ADD COLUMN IF NOT EXISTS income_id INT DEFAULT NULL AFTER is_auto_generated,
ADD INDEX IF NOT EXISTS idx_budget_type (budget_type);

-- Create income table
CREATE TABLE IF NOT EXISTS income (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  source VARCHAR(100) NOT NULL,
  amount DECIMAL(15, 2) NOT NULL,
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

SELECT 'Migration completed successfully!' as Status;
