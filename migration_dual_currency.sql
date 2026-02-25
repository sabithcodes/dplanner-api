-- DSaver Dual Currency Migration Script
-- Run this script to add dual currency support to existing database

USE dsaver_db;

-- Add alternative amount columns to budgets table
ALTER TABLE budgets 
  ADD COLUMN amount_alt DECIMAL(15, 2) DEFAULT NULL AFTER amount;

-- Add alternative amount columns to income table
ALTER TABLE income 
  ADD COLUMN amount_alt DECIMAL(15, 2) DEFAULT NULL AFTER amount;

-- Add alternative amount columns to expenses table
ALTER TABLE expenses 
  ADD COLUMN amount_alt DECIMAL(15, 2) DEFAULT NULL AFTER amount;

-- Add alternative amount columns to emis table
ALTER TABLE emis 
  ADD COLUMN total_amount_alt DECIMAL(15, 2) DEFAULT NULL AFTER total_amount,
  ADD COLUMN monthly_emi_alt DECIMAL(15, 2) DEFAULT NULL AFTER monthly_emi;

-- Add alternative amount columns to bank_loans table
ALTER TABLE bank_loans 
  ADD COLUMN principal_amount_alt DECIMAL(15, 2) DEFAULT NULL AFTER principal_amount,
  ADD COLUMN monthly_payment_alt DECIMAL(15, 2) DEFAULT NULL AFTER monthly_payment;

-- Add alternative amount columns to personal_debts table
ALTER TABLE personal_debts 
  ADD COLUMN amount_alt DECIMAL(15, 2) DEFAULT NULL AFTER amount,
  ADD COLUMN paid_amount_alt DECIMAL(15, 2) DEFAULT NULL AFTER paid_amount;

-- Add base_currency and alt_currency to users table
ALTER TABLE users 
  ADD COLUMN base_currency ENUM('INR', 'AED') DEFAULT 'INR' AFTER preferred_currency,
  ADD COLUMN alt_currency ENUM('INR', 'AED') DEFAULT 'AED' AFTER base_currency;

-- Migration complete
SELECT 'Dual currency migration completed successfully!' AS status;
