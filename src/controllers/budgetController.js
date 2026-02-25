const { pool } = require('../config/database');
const currencyService = require('../utils/currencyService');

class BudgetController {
  /**
   * Create a new budget
   */
  async create(req, res) {
    try {
      const { category, amount, amount_alt, currency = 'INR', period = 'monthly', startDate, endDate } = req.body;
      const userId = req.user.id;

      if (!category || !amount || !startDate) {
        return res.status(400).json({ error: 'Category, amount, and start date are required' });
      }

      const [result] = await pool.query(
        `INSERT INTO budgets (user_id, category, amount, amount_alt, currency, period, start_date, end_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, category, amount, amount_alt || null, currency, period, startDate, endDate || null]
      );

      // Try to get budget with conversion, but return simple budget if conversion fails
      try {
        const budget = await this.getBudgetWithConversion(result.insertId, userId);
        res.status(201).json({
          message: 'Budget created successfully',
          budget
        });
      } catch (conversionError) {
        console.error('Currency conversion error:', conversionError);
        // Return budget without conversion if it fails
        const [newBudget] = await pool.query(
          'SELECT * FROM budgets WHERE id = ? AND user_id = ?',
          [result.insertId, userId]
        );
        res.status(201).json({
          message: 'Budget created successfully',
          budget: newBudget[0]
        });
      }
    } catch (error) {
      console.error('Create budget error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  /**
   * Get all budgets for a user
   */
  async getAll(req, res) {
    try {
      const userId = req.user.role === 'admin' && req.query.userId 
        ? req.query.userId 
        : req.user.id;

      const [budgets] = await pool.query(
        `SELECT * FROM budgets WHERE user_id = ? ORDER BY created_at DESC`,
        [userId]
      );

      // Debug: Check all expenses for this user
      const [allExpenses] = await pool.query(
        `SELECT id, category, amount, currency, date FROM expenses WHERE user_id = ? ORDER BY date DESC LIMIT 5`,
        [userId]
      );
      console.log('=== ALL RECENT EXPENSES ===');
      console.log(allExpenses);

      // Add currency conversion and spent amount to each budget
      const budgetsWithConversion = await Promise.all(
        budgets.map(async (budget) => {
          // Calculate spent for this budget category based on period
          let dateFilter = '';
          const now = new Date();
          
          if (budget.period === 'monthly') {
            // Current month expenses
            const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
            dateFilter = firstDay.toISOString().split('T')[0];
          } else if (budget.period === 'weekly') {
            // Last 7 days
            const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
            dateFilter = weekAgo.toISOString().split('T')[0];
          } else if (budget.period === 'yearly') {
            // Current year
            const firstDay = new Date(now.getFullYear(), 0, 1);
            dateFilter = firstDay.toISOString().split('T')[0];
          }

          // Get expenses for this category and period
          const [categoryExpenses] = await pool.query(
            `SELECT amount, amount_alt, currency, category, date 
             FROM expenses 
             WHERE user_id = ? AND category = ? AND date >= ?
             ORDER BY date DESC`,
            [userId, budget.category, dateFilter]
          );

          console.log(`=== BUDGET EXPENSE MATCHING ===`);
          console.log(`Budget category: "${budget.category}"`);
          console.log(`Budget currency: ${budget.currency}`);
          console.log(`Date filter: ${dateFilter}`);
          console.log(`Found ${categoryExpenses.length} expenses:`, categoryExpenses.map(e => ({
            category: e.category,
            amount: e.amount,
            amount_alt: e.amount_alt,
            currency: e.currency,
            date: e.date
          })));

          // Calculate total spent in budget's currency
          let totalSpent = 0;
          let totalSpentAlt = 0;
          for (const expense of categoryExpenses) {
            // Use amount (base currency) if it matches budget currency
            // Otherwise use amount_alt if it matches, or convert
            if (expense.currency === budget.currency) {
              totalSpent += parseFloat(expense.amount || 0);
              totalSpentAlt += parseFloat(expense.amount_alt || 0);
              console.log(`Matched currency ${budget.currency}: adding ${expense.amount}, alt: ${expense.amount_alt}`);
            } else if (expense.amount_alt && expense.amount_alt > 0) {
              // If expense has alternative amount, try to use it
              const altCurrency = expense.currency === 'INR' ? 'AED' : 'INR';
              if (altCurrency === budget.currency) {
                totalSpent += parseFloat(expense.amount_alt || 0);
                totalSpentAlt += parseFloat(expense.amount || 0);
                console.log(`Using amount_alt for ${budget.currency}: adding ${expense.amount_alt}, alt: ${expense.amount}`);
              }
            } else {
              // Convert if needed
              try {
                const conversion = await currencyService.convertAmount(
                  parseFloat(expense.amount || 0),
                  expense.currency,
                  budget.currency
                );
                totalSpent += conversion.convertedAmount;
                const altConversion = await currencyService.convertAmount(
                  parseFloat(expense.amount || 0),
                  expense.currency,
                  budget.currency === 'INR' ? 'AED' : 'INR'
                );
                totalSpentAlt += altConversion.convertedAmount;
                console.log(`Converted ${expense.amount} ${expense.currency} to ${conversion.convertedAmount} ${budget.currency}`);
              } catch (err) {
                console.error('Conversion error:', err);
              }
            }
          }

          console.log(`Total spent for ${budget.category}: ${totalSpent}, Alt: ${totalSpentAlt}`);
          console.log(`Budget amount: ${budget.amount}`);
          console.log(`Progress: ${(totalSpent / budget.amount * 100).toFixed(1)}%`);
          console.log('=========================');

          const targetCurrency = budget.currency === 'INR' ? 'AED' : 'INR';
          const conversion = await currencyService.convertAmount(
            budget.amount,
            budget.currency,
            targetCurrency
          );
          
          return {
            ...budget,
            spent: totalSpent,
            spent_alt: totalSpentAlt,
            amountInINR: budget.currency === 'INR' ? budget.amount : conversion.convertedAmount,
            amountInAED: budget.currency === 'AED' ? budget.amount : conversion.convertedAmount,
            conversionRate: conversion.rate
          };
        })
      );

      res.json({ budgets: budgetsWithConversion });
    } catch (error) {
      console.error('Get budgets error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  /**
   * Get a single budget by ID
   */
  async getById(req, res) {
    try {
      const budgetId = req.params.id;
      const userId = req.user.id;

      const budget = await this.getBudgetWithConversion(budgetId, userId);

      if (!budget) {
        return res.status(404).json({ error: 'Budget not found' });
      }

      res.json({ budget });
    } catch (error) {
      console.error('Get budget error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  /**
   * Update a budget
   */
  async update(req, res) {
    try {
      const budgetId = req.params.id;
      const userId = req.user.id;
      const { category, amount, amount_alt, currency, period, startDate, endDate } = req.body;

      // Check if budget exists and belongs to user
      const [existing] = await pool.query(
        'SELECT id FROM budgets WHERE id = ? AND user_id = ?',
        [budgetId, userId]
      );

      if (existing.length === 0) {
        return res.status(404).json({ error: 'Budget not found' });
      }

      const updates = [];
      const values = [];

      if (category) {
        updates.push('category = ?');
        values.push(category);
      }
      if (amount) {
        updates.push('amount = ?');
        values.push(amount);
      }
      if (amount_alt !== undefined) {
        updates.push('amount_alt = ?');
        values.push(amount_alt);
      }
      if (currency) {
        updates.push('currency = ?');
        values.push(currency);
      }
      if (period) {
        updates.push('period = ?');
        values.push(period);
      }
      if (startDate) {
        updates.push('start_date = ?');
        values.push(startDate);
      }
      if (endDate !== undefined) {
        updates.push('end_date = ?');
        values.push(endDate);
      }

      if (updates.length === 0) {
        return res.status(400).json({ error: 'No fields to update' });
      }

      values.push(budgetId, userId);

      await pool.query(
        `UPDATE budgets SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`,
        values
      );

      const budget = await this.getBudgetWithConversion(budgetId, userId);

      res.json({
        message: 'Budget updated successfully',
        budget
      });
    } catch (error) {
      console.error('Update budget error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  /**
   * Delete a budget
   */
  async delete(req, res) {
    try {
      const budgetId = req.params.id;
      const userId = req.user.id;

      const [result] = await pool.query(
        'DELETE FROM budgets WHERE id = ? AND user_id = ?',
        [budgetId, userId]
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'Budget not found' });
      }

      res.json({ message: 'Budget deleted successfully' });
    } catch (error) {
      console.error('Delete budget error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  /**
   * Get budget with spending summary
   */
  async getBudgetSummary(req, res) {
    try {
      const userId = req.user.id;
      const { period = 'monthly' } = req.query;

      // Get all budgets for the user
      const [budgets] = await pool.query(
        `SELECT * FROM budgets WHERE user_id = ? AND period = ?`,
        [userId, period]
      );

      // Get expenses grouped by category
      const [expenses] = await pool.query(
        `SELECT category, SUM(amount) as total, currency 
         FROM expenses 
         WHERE user_id = ? AND date >= DATE_SUB(NOW(), INTERVAL 1 MONTH)
         GROUP BY category, currency`,
        [userId]
      );

      // Combine budgets with spending
      const summary = await Promise.all(
        budgets.map(async (budget) => {
          const categoryExpenses = expenses.filter(e => e.category === budget.category);
          let totalSpent = 0;

          for (const expense of categoryExpenses) {
            if (expense.currency === budget.currency) {
              totalSpent += parseFloat(expense.total);
            } else {
              const conversion = await currencyService.convertAmount(
                parseFloat(expense.total),
                expense.currency,
                budget.currency
              );
              totalSpent += conversion.convertedAmount;
            }
          }

          const remaining = budget.amount - totalSpent;
          const percentage = budget.amount > 0 ? (totalSpent / budget.amount) * 100 : 0;

          return {
            ...budget,
            spent: totalSpent,
            remaining: remaining,
            percentage: parseFloat(percentage.toFixed(2)),
            isOverBudget: totalSpent > budget.amount
          };
        })
      );

      res.json({ budgets: summary });
    } catch (error) {
      console.error('Get budget summary error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  /**
   * Helper: Get budget with currency conversion
   */
  async getBudgetWithConversion(budgetId, userId) {
    const [budgets] = await pool.query(
      'SELECT * FROM budgets WHERE id = ? AND user_id = ?',
      [budgetId, userId]
    );

    if (budgets.length === 0) {
      return null;
    }

    const budget = budgets[0];
    const targetCurrency = budget.currency === 'INR' ? 'AED' : 'INR';
    const conversion = await currencyService.convertAmount(
      budget.amount,
      budget.currency,
      targetCurrency
    );

    return {
      ...budget,
      amountInINR: budget.currency === 'INR' ? budget.amount : conversion.convertedAmount,
      amountInAED: budget.currency === 'AED' ? budget.amount : conversion.convertedAmount,
      conversionRate: conversion.rate
    };
  }

  /**
   * Allocate budget from unallocated funds
   */
  async allocateBudget(req, res) {
    try {
      const { bankAccountId, mode, budgetPlanId, categories } = req.body;
      const userId = req.user.id;

      if (!bankAccountId) {
        return res.status(400).json({ error: 'Bank account is required' });
      }

      // Verify bank account ownership and get details
      const [accounts] = await pool.query(
        'SELECT unallocated_balance, unallocated_balance_alt, balance, balance_alt FROM bank_accounts WHERE id = ? AND user_id = ?',
        [bankAccountId, userId]
      );

      if (accounts.length === 0) {
        return res.status(404).json({ error: 'Bank account not found' });
      }

      const account = accounts[0];
      const unallocatedBalance = parseFloat(account.unallocated_balance);
      const unallocatedBalanceAlt = parseFloat(account.unallocated_balance_alt || 0);

      if (unallocatedBalance <= 0) {
        return res.status(400).json({ error: 'No unallocated funds available' });
      }

      let budgetAllocations = [];
      let totalAllocation = 0;
      let totalAllocationAlt = 0;

      if (mode === 'plan') {
        // Plan-based allocation
        if (!budgetPlanId) {
          return res.status(400).json({ error: 'Budget plan is required for plan-based allocation' });
        }

        // Get plan allocations
        const [allocations] = await pool.query(
          `SELECT bpa.category_id, c.name as category_name, bpa.allocation_percentage
           FROM budget_plan_allocations bpa
           JOIN categories c ON bpa.category_id = c.id
           WHERE bpa.budget_plan_id = ?`,
          [budgetPlanId]
        );

        if (allocations.length === 0) {
          return res.status(400).json({ error: 'Budget plan has no allocations' });
        }

        // Calculate amounts for each category
        budgetAllocations = allocations.map(alloc => {
          const amount = (unallocatedBalance * parseFloat(alloc.allocation_percentage)) / 100;
          const amountAlt = (unallocatedBalanceAlt * parseFloat(alloc.allocation_percentage)) / 100;
          totalAllocation += amount;
          totalAllocationAlt += amountAlt;
          return {
            category: alloc.category_name,
            amount: amount,
            amountAlt: amountAlt,
          };
        });
      } else if (mode === 'category') {
        // Category-based allocation
        if (!categories || categories.length === 0) {
          return res.status(400).json({ error: 'Categories are required for category-based allocation' });
        }

        // Get category names and prepare allocations
        for (const cat of categories) {
          const [categoryData] = await pool.query(
            'SELECT name FROM categories WHERE id = ?',
            [cat.categoryId]
          );

          if (categoryData.length === 0) {
            continue;
          }

          const amount = parseFloat(cat.amount);
          const amountAlt = unallocatedBalanceAlt > 0 ? (amount * (unallocatedBalanceAlt / unallocatedBalance)) : 0;
          totalAllocation += amount;
          totalAllocationAlt += amountAlt;

          budgetAllocations.push({
            category: categoryData[0].name,
            amount: amount,
            amountAlt: amountAlt,
          });
        }
      } else {
        return res.status(400).json({ error: 'Invalid allocation mode' });
      }

      // Validate total allocation doesn't exceed unallocated funds
      if (totalAllocation > unallocatedBalance) {
        return res.status(400).json({ error: 'Total allocation exceeds available unallocated funds' });
      }

      // Create budgets
      const startDate = new Date().toISOString().split('T')[0];
      const budgetIds = [];

      for (const allocation of budgetAllocations) {
        const [result] = await pool.query(
          `INSERT INTO budgets (user_id, category, amount, amount_alt, currency, period, start_date)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [userId, allocation.category, allocation.amount, allocation.amountAlt, 'INR', 'monthly', startDate]
        );
        budgetIds.push(result.insertId);
      }

      // Update bank account balances
      const newAllocatedBalance = parseFloat(account.balance) - parseFloat(account.unallocated_balance) + totalAllocation;
      const newAllocatedBalanceAlt = parseFloat(account.balance_alt || 0) - parseFloat(account.unallocated_balance_alt || 0) + totalAllocationAlt;
      const newUnallocatedBalance = unallocatedBalance - totalAllocation;
      const newUnallocatedBalanceAlt = unallocatedBalanceAlt - totalAllocationAlt;

      await pool.query(
        'UPDATE bank_accounts SET allocated_balance = ?, allocated_balance_alt = ?, unallocated_balance = ?, unallocated_balance_alt = ? WHERE id = ?',
        [newAllocatedBalance, newAllocatedBalanceAlt, newUnallocatedBalance, newUnallocatedBalanceAlt, bankAccountId]
      );

      res.status(201).json({
        message: 'Budget allocated successfully',
        totalAllocated: totalAllocation,
        budgets: budgetAllocations,
        budgetIds: budgetIds,
      });
    } catch (error) {
      console.error('Allocate budget error:', error);
      res.status(500).json({ error: 'Server error', message: error.message });
    }
  }
}

module.exports = new BudgetController();
