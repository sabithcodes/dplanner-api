const { pool } = require('../config/database');
const currencyService = require('../utils/currencyService');
const bankAccountController = require('./bankAccountController');

class ExpenseController {
  /**
   * Create a new expense
   */
  async create(req, res) {
    try {
      const {
        title,
        description,
        amount,
        amount_alt,
        currency = 'INR',
        category,
        paymentMethod,
        date,
        isRecurring = false,
        bankAccountId
      } = req.body;
      const userId = req.user.id;

      if (!title || !amount || !category || !date) {
        return res.status(400).json({ error: 'Title, amount, category, and date are required' });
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

      const [result] = await pool.query(
        `INSERT INTO expenses (user_id, title, description, amount, amount_alt, currency, category, payment_method, date, is_recurring, bank_account_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, title, description || null, amount, amount_alt || null, currency, category, paymentMethod || null, date, isRecurring, finalBankAccountId]
      );

      // Update bank account balance if account is selected
      if (finalBankAccountId) {
        // Deduct from both total balance and allocated balance
        await bankAccountController.updateAccountBalance(finalBankAccountId, 0, amount, 0, amount_alt);
        
        // Deduct from allocated balance
        const [account] = await pool.query(
          'SELECT allocated_balance, allocated_balance_alt FROM bank_accounts WHERE id = ?',
          [finalBankAccountId]
        );
        
        if (account.length > 0) {
          const newAllocated = parseFloat(account[0].allocated_balance) - parseFloat(amount);
          const newAllocated_alt = parseFloat(account[0].allocated_balance_alt || 0) - parseFloat(amount_alt || 0);
          
          await pool.query(
            'UPDATE bank_accounts SET allocated_balance = ?, allocated_balance_alt = ? WHERE id = ?',
            [Math.max(0, newAllocated), Math.max(0, newAllocated_alt), finalBankAccountId]
          );
        }
      }

      // Try to get expense with conversion, but return simple expense if conversion fails
      try {
        const expense = await this.getExpenseWithConversion(result.insertId, userId);
        res.status(201).json({
          message: 'Expense created successfully',
          expense,
          bankAccountId: finalBankAccountId
        });
      } catch (conversionError) {
        console.error('Currency conversion error:', conversionError);
        // Return expense without conversion if it fails
        const [newExpense] = await pool.query(
          'SELECT * FROM expenses WHERE id = ? AND user_id = ?',
          [result.insertId, userId]
        );
        res.status(201).json({
          message: 'Expense created successfully',
          expense: newExpense[0],
          bankAccountId: finalBankAccountId
        });
      }
    } catch (error) {
      console.error('Create expense error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  /**
   * Get all expenses for a user
   */
  async getAll(req, res) {
    try {
      const userId = req.user.role === 'admin' && req.query.userId 
        ? req.query.userId 
        : req.user.id;
      
      const { category, startDate, endDate, limit = 100 } = req.query;

      let query = 'SELECT * FROM expenses WHERE user_id = ?';
      const params = [userId];

      if (category) {
        query += ' AND category = ?';
        params.push(category);
      }

      if (startDate) {
        query += ' AND date >= ?';
        params.push(startDate);
      }

      if (endDate) {
        query += ' AND date <= ?';
        params.push(endDate);
      }

      query += ' ORDER BY date DESC, created_at DESC LIMIT ?';
      params.push(parseInt(limit));

      const [expenses] = await pool.query(query, params);

      // Add currency conversion
      const expensesWithConversion = await Promise.all(
        expenses.map(async (expense) => {
          const targetCurrency = expense.currency === 'INR' ? 'AED' : 'INR';
          const conversion = await currencyService.convertAmount(
            expense.amount,
            expense.currency,
            targetCurrency
          );
          
          return {
            ...expense,
            amountInINR: expense.currency === 'INR' ? expense.amount : conversion.convertedAmount,
            amountInAED: expense.currency === 'AED' ? expense.amount : conversion.convertedAmount,
            conversionRate: conversion.rate
          };
        })
      );

      res.json({ expenses: expensesWithConversion });
    } catch (error) {
      console.error('Get expenses error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  /**
   * Get a single expense by ID
   */
  async getById(req, res) {
    try {
      const expenseId = req.params.id;
      const userId = req.user.id;

      const expense = await this.getExpenseWithConversion(expenseId, userId);

      if (!expense) {
        return res.status(404).json({ error: 'Expense not found' });
      }

      res.json({ expense });
    } catch (error) {
      console.error('Get expense error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  /**
   * Update an expense
   */
  async update(req, res) {
    try {
      const expenseId = req.params.id;
      const userId = req.user.id;
      const {
        title,
        description,
        amount,
        amount_alt,
        currency,
        category,
        paymentMethod,
        date,
        isRecurring
      } = req.body;

      // Check if expense exists and belongs to user
      const [existing] = await pool.query(
        'SELECT id FROM expenses WHERE id = ? AND user_id = ?',
        [expenseId, userId]
      );

      if (existing.length === 0) {
        return res.status(404).json({ error: 'Expense not found' });
      }

      const updates = [];
      const values = [];

      if (title) {
        updates.push('title = ?');
        values.push(title);
      }
      if (description !== undefined) {
        updates.push('description = ?');
        values.push(description);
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
      if (category) {
        updates.push('category = ?');
        values.push(category);
      }
      if (paymentMethod !== undefined) {
        updates.push('payment_method = ?');
        values.push(paymentMethod);
      }
      if (date) {
        updates.push('date = ?');
        values.push(date);
      }
      if (isRecurring !== undefined) {
        updates.push('is_recurring = ?');
        values.push(isRecurring);
      }

      if (updates.length === 0) {
        return res.status(400).json({ error: 'No fields to update' });
      }

      values.push(expenseId, userId);

      await pool.query(
        `UPDATE expenses SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`,
        values
      );

      const expense = await this.getExpenseWithConversion(expenseId, userId);

      res.json({
        message: 'Expense updated successfully',
        expense
      });
    } catch (error) {
      console.error('Update expense error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  /**
   * Delete an expense
   */
  async delete(req, res) {
    try {
      const expenseId = req.params.id;
      const userId = req.user.id;

      const [result] = await pool.query(
        'DELETE FROM expenses WHERE id = ? AND user_id = ?',
        [expenseId, userId]
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'Expense not found' });
      }

      res.json({ message: 'Expense deleted successfully' });
    } catch (error) {
      console.error('Delete expense error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  /**
   * Get expense statistics
   */
  async getStatistics(req, res) {
    try {
      const userId = req.user.id;
      const { period = 'month' } = req.query;

      let dateFilter = 'DATE_SUB(NOW(), INTERVAL 1 MONTH)';
      if (period === 'week') dateFilter = 'DATE_SUB(NOW(), INTERVAL 1 WEEK)';
      if (period === 'year') dateFilter = 'DATE_SUB(NOW(), INTERVAL 1 YEAR)';

      // Total expenses by currency
      const [totals] = await pool.query(
        `SELECT currency, SUM(amount) as total, COUNT(*) as count
         FROM expenses
         WHERE user_id = ? AND date >= ${dateFilter}
         GROUP BY currency`,
        [userId]
      );

      // Expenses by category
      const [byCategory] = await pool.query(
        `SELECT category, currency, SUM(amount) as total, COUNT(*) as count
         FROM expenses
         WHERE user_id = ? AND date >= ${dateFilter}
         GROUP BY category, currency
         ORDER BY total DESC`,
        [userId]
      );

      // Convert all to INR for total calculation
      let totalInINR = 0;
      for (const item of totals) {
        if (item.currency === 'INR') {
          totalInINR += parseFloat(item.total);
        } else {
          const conversion = await currencyService.convertAmount(
            parseFloat(item.total),
            item.currency,
            'INR'
          );
          totalInINR += conversion.convertedAmount;
        }
      }

      res.json({
        period,
        totalInINR: parseFloat(totalInINR.toFixed(2)),
        totals,
        byCategory
      });
    } catch (error) {
      console.error('Get expense statistics error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  /**
   * Helper: Get expense with currency conversion
   */
  async getExpenseWithConversion(expenseId, userId) {
    const [expenses] = await pool.query(
      'SELECT * FROM expenses WHERE id = ? AND user_id = ?',
      [expenseId, userId]
    );

    if (expenses.length === 0) {
      return null;
    }

    const expense = expenses[0];
    const targetCurrency = expense.currency === 'INR' ? 'AED' : 'INR';
    const conversion = await currencyService.convertAmount(
      expense.amount,
      expense.currency,
      targetCurrency
    );

    return {
      ...expense,
      amountInINR: expense.currency === 'INR' ? expense.amount : conversion.convertedAmount,
      amountInAED: expense.currency === 'AED' ? expense.amount : conversion.convertedAmount,
      conversionRate: conversion.rate
    };
  }
}

module.exports = new ExpenseController();
