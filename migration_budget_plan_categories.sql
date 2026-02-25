-- Update budget_plans table structure to support category-based allocations

-- Drop old columns if they exist
ALTER TABLE budget_plans 
DROP COLUMN IF EXISTS needs_percentage,
DROP COLUMN IF EXISTS wants_percentage,
DROP COLUMN IF EXISTS savings_percentage;

-- Create budget_plan_allocations table for category-specific allocations
CREATE TABLE IF NOT EXISTS budget_plan_allocations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  budget_plan_id INT NOT NULL,
  category_id INT NOT NULL,
  allocation_percentage DECIMAL(5, 2) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (budget_plan_id) REFERENCES budget_plans(id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE,
  UNIQUE KEY unique_plan_category (budget_plan_id, category_id),
  INDEX idx_budget_plan_id (budget_plan_id),
  INDEX idx_category_id (category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
