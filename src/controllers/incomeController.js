const { pool } = require('../config/database');
const bankAccountController = require('./bankAccountController');

// Budget plan configurations
const BUDGET_PLANS = {
  '50-30-20': { needs: 50, wants: 30, savings: 20 },
  '70-20-10': { needs: 70, wants: 20, savings: 10 },
  '80-20': { needs: 80, wants: 0, savings: 20 },
  '60-30-10': { needs: 60, wants: 30, savings: 10 },
  '50-20-30': { needs: 50, wants: 20, savings: 30 },
};

// Budget category mappings
const BUDGET_CATEGORIES = {
  needs: ['Housing', 'Utilities', 'Groceries', 'Transportation', 'Insurance', 'Healthcare', 'Debt Payments'],
  wants: ['Entertainment', 'Dining Out', 'Shopping', 'Hobbies', 'Subscriptions', 'Travel', 'Personal Care'],
  savings: ['Emergency Fund', 'Retirement', 'Investments', 'Savings Goals'],
};

// Add new income
exports.addIncome = async (req, res) => {
  try {
    const { source, amount, amount_alt, currency, category, type, isRecurring, description, bankAccountId } = req.body;
    const userId = req.user.id;

    // Validate input
    if (!source || !amount || amount <= 0) {
      return res.status(400).json({ message: 'Invalid income details' });
    }

    // Determine bank account (use provided or get default)
    let finalBankAccountId = bankAccountId;
    if (!finalBankAccountId) {
      const [defaultAccount] = await pool.query(
        'SELECT id FROM bank_accounts WHERE user_id = ? AND is_default = TRUE AND is_active = TRUE LIMIT 1',
        [userId]
      );
      if (defaultAccount.length > 0) {
        finalBankAccountId = defaultAccount[0].id;
      }
    }

    // Insert income
    const [result] = await pool.query(
      `INSERT INTO income (user_id, source, amount, amount_alt, currency, category, type, is_recurring, description, bank_account_id, date, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      [userId, source, amount, amount_alt || null, currency || 'INR', category, type, isRecurring ? 1 : 0, description, finalBankAccountId]
    );

    // Update bank account balances
    if (finalBankAccountId) {
      // Add income to total balance and unallocated balance
      await bankAccountController.updateAccountBalance(finalBankAccountId, amount, 0, amount_alt, 0);
      
      // Update unallocated balance
      const [account] = await pool.query(
        'SELECT unallocated_balance, unallocated_balance_alt FROM bank_accounts WHERE id = ?',
        [finalBankAccountId]
      );

      if (account.length > 0) {
        const newUnallocated = parseFloat(account[0].unallocated_balance) + parseFloat(amount);
        const newUnallocated_alt = parseFloat(account[0].unallocated_balance_alt || 0) + parseFloat(amount_alt || 0);

        await pool.query(
          'UPDATE bank_accounts SET unallocated_balance = ?, unallocated_balance_alt = ? WHERE id = ?',
          [newUnallocated, newUnallocated_alt, finalBankAccountId]
        );
      }
    }

    res.status(201).json({
      message: 'Income added successfully',
      incomeId: result.insertId,
      bankAccountId: finalBankAccountId,
    });
  } catch (error) {
    console.error('Error adding income:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Get all income for user
exports.getIncome = async (req, res) => {
  try {
    const userId = req.user.id;
    const { startDate, endDate, type } = req.query;

    let query = 'SELECT * FROM income WHERE user_id = ?';
    const params = [userId];

    if (startDate && endDate) {
      query += ' AND date BETWEEN ? AND ?';
      params.push(startDate, endDate);
    }

    if (type) {
      query += ' AND type = ?';
      params.push(type);
    }

    query += ' ORDER BY date DESC';

    const [incomes] = await pool.query(query, params);
    res.json(incomes);
  } catch (error) {
    console.error('Error fetching income:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Get income by ID
exports.getIncomeById = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const [incomes] = await pool.query(
      'SELECT * FROM income WHERE id = ? AND user_id = ?',
      [id, userId]
    );

    if (incomes.length === 0) {
      return res.status(404).json({ message: 'Income not found' });
    }

    res.json(incomes[0]);
  } catch (error) {
    console.error('Error fetching income:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Update income
exports.updateIncome = async (req, res) => {
  try {
    const { id } = req.params;
    const { source, amount, amount_alt, currency, category, type, isRecurring, budgetPlan, description } = req.body;
    const userId = req.user.id;

    // Check if income exists and belongs to user
    const [existing] = await pool.query(
      'SELECT * FROM income WHERE id = ? AND user_id = ?',
      [id, userId]
    );

    if (existing.length === 0) {
      return res.status(404).json({ message: 'Income not found' });
    }

    // Update income
    await pool.query(
      `UPDATE income 
       SET source = ?, amount = ?, amount_alt = ?, currency = ?, category = ?, type = ?, is_recurring = ?, budget_plan = ?, description = ?, updated_at = NOW()
       WHERE id = ? AND user_id = ?`,
      [source, amount, amount_alt || null, currency || 'INR', category, type, isRecurring ? 1 : 0, budgetPlan, description, id, userId]
    );

    // Regenerate budgets if budget plan changed
    if (budgetPlan && budgetPlan !== existing[0].budget_plan) {
      await deleteAutoBudgets(userId, existing[0].id);
      await generateAutoBudgets(userId, amount, budgetPlan, id);
    }

    res.json({ message: 'Income updated successfully' });
  } catch (error) {
    console.error('Error updating income:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Delete income
exports.deleteIncome = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Check if income exists
    const [existing] = await pool.query(
      'SELECT * FROM income WHERE id = ? AND user_id = ?',
      [id, userId]
    );

    if (existing.length === 0) {
      return res.status(404).json({ message: 'Income not found' });
    }

    // Delete auto-generated budgets
    await deleteAutoBudgets(userId, id);

    // Delete income
    await pool.query('DELETE FROM income WHERE id = ? AND user_id = ?', [id, userId]);

    res.json({ message: 'Income deleted successfully' });
  } catch (error) {
    console.error('Error deleting income:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Get income summary
exports.getIncomeSummary = async (req, res) => {
  try {
    const userId = req.user.id;
    const { period = 'month' } = req.query;

    let dateCondition = '';
    if (period === 'month') {
      dateCondition = 'AND MONTH(date) = MONTH(CURRENT_DATE()) AND YEAR(date) = YEAR(CURRENT_DATE())';
    } else if (period === 'year') {
      dateCondition = 'AND YEAR(date) = YEAR(CURRENT_DATE())';
    }

    const [summary] = await pool.query(
      `SELECT 
        SUM(amount) as total,
        COUNT(*) as count,
        AVG(amount) as average,
        type,
        COUNT(*) as type_count
       FROM income 
       WHERE user_id = ? ${dateCondition}
       GROUP BY type`,
      [userId]
    );

    const [totalIncome] = await pool.query(
      `SELECT SUM(amount) as total FROM income WHERE user_id = ? ${dateCondition}`,
      [userId]
    );

    res.json({
      total: totalIncome[0]?.total || 0,
      byType: summary,
      period
    });
  } catch (error) {
    console.error('Error fetching income summary:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Helper function to calculate distribution
function calculateDistribution(amount, planId) {
  const plan = BUDGET_PLANS[planId];
  if (!plan) return null;

  return {
    needs: (amount * plan.needs) / 100,
    wants: (amount * plan.wants) / 100,
    savings: (amount * plan.savings) / 100,
  };
}

// Helper function to generate auto budgets
async function generateAutoBudgets(userId, amount, planId, incomeId = null) {
  const plan = BUDGET_PLANS[planId];
  if (!plan) return null;

  const distribution = calculateDistribution(amount, planId);
  const startDate = new Date();
  const endDate = new Date(startDate);
  endDate.setMonth(endDate.getMonth() + 1);

  // Create budgets for each category
  const budgets = [];

  // Needs budgets
  if (plan.needs > 0) {
    const needsPerCategory = distribution.needs / BUDGET_CATEGORIES.needs.length;
    for (const category of BUDGET_CATEGORIES.needs) {
      budgets.push([
        userId,
        category,
        needsPerCategory,
        'monthly',
        startDate,
        endDate,
        'needs',
        1,
        incomeId
      ]);
    }
  }

  // Wants budgets
  if (plan.wants > 0) {
    const wantsPerCategory = distribution.wants / BUDGET_CATEGORIES.wants.length;
    for (const category of BUDGET_CATEGORIES.wants) {
      budgets.push([
        userId,
        category,
        wantsPerCategory,
        'monthly',
        startDate,
        endDate,
        'wants',
        1,
        incomeId
      ]);
    }
  }

  // Savings budgets
  if (plan.savings > 0) {
    const savingsPerCategory = distribution.savings / BUDGET_CATEGORIES.savings.length;
    for (const category of BUDGET_CATEGORIES.savings) {
      budgets.push([
        userId,
        category,
        savingsPerCategory,
        'monthly',
        startDate,
        endDate,
        'savings',
        1,
        incomeId
      ]);
    }
  }

  // Batch insert budgets
  if (budgets.length > 0) {
    await pool.query(
      `INSERT INTO budgets (user_id, category, amount, period, start_date, end_date, budget_type, is_auto_generated, income_id)
       VALUES ?`,
      [budgets]
    );
  }
  
  return distribution;
}

// Helper function to delete auto-generated budgets
async function deleteAutoBudgets(userId, incomeId) {
  await pool.query(
    'DELETE FROM budgets WHERE user_id = ? AND income_id = ? AND is_auto_generated = 1',
    [userId, incomeId]
  );
}

module.exports = exports;
