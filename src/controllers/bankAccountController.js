const { pool } = require('../config/database');
const currencyService = require('../utils/currencyService');

class BankAccountController {
  constructor() {
    this.createAccount = this.createAccount.bind(this);
    this.getAllAccounts = this.getAllAccounts.bind(this);
    this.getAccountById = this.getAccountById.bind(this);
    this.updateAccount = this.updateAccount.bind(this);
    this.deleteAccount = this.deleteAccount.bind(this);
    this.setDefaultAccount = this.setDefaultAccount.bind(this);
    this.getAccountSummary = this.getAccountSummary.bind(this);
    this.getTransactions = this.getTransactions.bind(this);
  }

  // Create a new bank account
  async createAccount(req, res) {
    try {
      const {
        accountName,
        accountNumber,
        bankName,
        accountType = 'savings',
        initialBalance = 0,
        initialBalance_alt,
        currency = 'INR',
        isDefault = false,
        notes
      } = req.body;
      const userId = req.user.id;

      if (!accountName || !bankName) {
        return res.status(400).json({ error: 'Account name and bank name are required' });
      }

      // If setting as default, unset other default accounts
      if (isDefault) {
        await pool.query(
          'UPDATE bank_accounts SET is_default = FALSE WHERE user_id = ?',
          [userId]
        );
      }

      const [result] = await pool.query(
        `INSERT INTO bank_accounts (
          user_id, account_name, account_number, bank_name, account_type,
          balance, balance_alt, allocated_balance, allocated_balance_alt,
          unallocated_balance, unallocated_balance_alt, currency, is_default, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?)`,
        [
          userId, accountName, accountNumber, bankName, accountType,
          initialBalance, initialBalance_alt || null, 
          initialBalance, initialBalance_alt || null,
          currency, isDefault, notes
        ]
      );

      const account = await this.getAccountWithConversion(result.insertId, userId);
      res.status(201).json({ 
        message: 'Bank account created successfully', 
        account 
      });
    } catch (error) {
      console.error('Create bank account error:', error);
      res.status(500).json({ error: 'Failed to create bank account' });
    }
  }

  // Get all bank accounts for user
  async getAllAccounts(req, res) {
    try {
      const userId = req.user.id;
      const { isActive } = req.query;

      let query = 'SELECT * FROM bank_accounts WHERE user_id = ?';
      const params = [userId];

      if (isActive !== undefined) {
        query += ' AND is_active = ?';
        params.push(isActive === 'true');
      }

      query += ' ORDER BY is_default DESC, created_at DESC';

      const [accounts] = await pool.query(query, params);

      // Get balances with conversion
      const accountsWithConversion = await Promise.all(
        accounts.map(account => this.calculateAccountBalances(account))
      );

      res.json({ accounts: accountsWithConversion });
    } catch (error) {
      console.error('Get bank accounts error:', error);
      res.status(500).json({ error: 'Failed to get bank accounts' });
    }
  }

  // Get single bank account
  async getAccountById(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      const account = await this.getAccountWithConversion(id, userId);
      
      if (!account) {
        return res.status(404).json({ error: 'Bank account not found' });
      }

      res.json({ account });
    } catch (error) {
      console.error('Get bank account error:', error);
      res.status(500).json({ error: 'Failed to get bank account' });
    }
  }

  // Update bank account
  async updateAccount(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;
      const {
        accountName,
        accountNumber,
        bankName,
        accountType,
        isDefault,
        isActive,
        notes
      } = req.body;

      const [existing] = await pool.query(
        'SELECT * FROM bank_accounts WHERE id = ? AND user_id = ?',
        [id, userId]
      );

      if (existing.length === 0) {
        return res.status(404).json({ error: 'Bank account not found' });
      }

      // If setting as default, unset other default accounts
      if (isDefault === true) {
        await pool.query(
          'UPDATE bank_accounts SET is_default = FALSE WHERE user_id = ? AND id != ?',
          [userId, id]
        );
      }

      await pool.query(
        `UPDATE bank_accounts SET 
          account_name = COALESCE(?, account_name),
          account_number = COALESCE(?, account_number),
          bank_name = COALESCE(?, bank_name),
          account_type = COALESCE(?, account_type),
          is_default = COALESCE(?, is_default),
          is_active = COALESCE(?, is_active),
          notes = COALESCE(?, notes)
        WHERE id = ? AND user_id = ?`,
        [accountName, accountNumber, bankName, accountType, isDefault, isActive, notes, id, userId]
      );

      const account = await this.getAccountWithConversion(id, userId);
      res.json({ message: 'Bank account updated successfully', account });
    } catch (error) {
      console.error('Update bank account error:', error);
      res.status(500).json({ error: 'Failed to update bank account' });
    }
  }

  // Delete bank account
  async deleteAccount(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      // Check if account has balance
      const [account] = await pool.query(
        'SELECT balance FROM bank_accounts WHERE id = ? AND user_id = ?',
        [id, userId]
      );

      if (account.length === 0) {
        return res.status(404).json({ error: 'Bank account not found' });
      }

      if (parseFloat(account[0].balance) !== 0) {
        return res.status(400).json({ 
          error: 'Cannot delete account with balance. Please transfer funds first.' 
        });
      }

      const [result] = await pool.query(
        'DELETE FROM bank_accounts WHERE id = ? AND user_id = ?',
        [id, userId]
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'Bank account not found' });
      }

      res.json({ message: 'Bank account deleted successfully' });
    } catch (error) {
      console.error('Delete bank account error:', error);
      res.status(500).json({ error: 'Failed to delete bank account' });
    }
  }

  // Set account as default
  async setDefaultAccount(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      // Unset all default accounts
      await pool.query(
        'UPDATE bank_accounts SET is_default = FALSE WHERE user_id = ?',
        [userId]
      );

      // Set this account as default
      const [result] = await pool.query(
        'UPDATE bank_accounts SET is_default = TRUE WHERE id = ? AND user_id = ?',
        [id, userId]
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'Bank account not found' });
      }

      res.json({ message: 'Default account set successfully' });
    } catch (error) {
      console.error('Set default account error:', error);
      res.status(500).json({ error: 'Failed to set default account' });
    }
  }

  // Get account transactions
  async getTransactions(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      // Verify account ownership
      const [account] = await pool.query(
        'SELECT id FROM bank_accounts WHERE id = ? AND user_id = ?',
        [id, userId]
      );

      if (account.length === 0) {
        return res.status(404).json({ error: 'Bank account not found' });
      }

      // Get income transactions
      const [incomeTransactions] = await pool.query(
        `SELECT 
          id,
          source as description,
          amount,
          amount_alt,
          date,
          category,
          'income' as type
        FROM income 
        WHERE bank_account_id = ? AND user_id = ?
        ORDER BY date DESC`,
        [id, userId]
      );

      // Get expense transactions
      const [expenseTransactions] = await pool.query(
        `SELECT 
          id,
          title as description,
          amount,
          amount_alt,
          date,
          category,
          'expense' as type
        FROM expenses 
        WHERE bank_account_id = ? AND user_id = ?
        ORDER BY date DESC`,
        [id, userId]
      );

      // Combine and sort all transactions
      const allTransactions = [...incomeTransactions, ...expenseTransactions]
        .sort((a, b) => new Date(b.date) - new Date(a.date));

      res.json({ transactions: allTransactions });
    } catch (error) {
      console.error('Get account transactions error:', error);
      res.status(500).json({ error: 'Failed to get account transactions' });
    }
  }

  // Get account summary with income/expense breakdown
  async getAccountSummary(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      const account = await this.getAccountWithConversion(id, userId);
      
      if (!account) {
        return res.status(404).json({ error: 'Bank account not found' });
      }

      // Get total income allocated to this account
      const [incomeStats] = await pool.query(
        `SELECT 
          COUNT(*) as income_count,
          COALESCE(SUM(amount), 0) as total_income,
          COALESCE(SUM(amount_alt), 0) as total_income_alt
        FROM income 
        WHERE bank_account_id = ? AND user_id = ?`,
        [id, userId]
      );

      // Get total expenses from this account
      const [expenseStats] = await pool.query(
        `SELECT 
          COUNT(*) as expense_count,
          COALESCE(SUM(amount), 0) as total_expenses,
          COALESCE(SUM(amount_alt), 0) as total_expenses_alt
        FROM expenses 
        WHERE bank_account_id = ? AND user_id = ?`,
        [id, userId]
      );

      // Get recent transactions
      const [recentIncome] = await pool.query(
        `SELECT id, source as title, amount, amount_alt, date, 'income' as type
        FROM income WHERE bank_account_id = ? AND user_id = ?
        ORDER BY date DESC LIMIT 5`,
        [id, userId]
      );

      const [recentExpenses] = await pool.query(
        `SELECT id, title, amount, amount_alt, date, 'expense' as type
        FROM expenses WHERE bank_account_id = ? AND user_id = ?
        ORDER BY date DESC LIMIT 5`,
        [id, userId]
      );

      const recentTransactions = [...recentIncome, ...recentExpenses]
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .slice(0, 10);

      res.json({
        account,
        summary: {
          ...incomeStats[0],
          ...expenseStats[0]
        },
        recentTransactions
      });
    } catch (error) {
      console.error('Get account summary error:', error);
      res.status(500).json({ error: 'Failed to get account summary' });
    }
  }

  // Helper: Get account with currency conversion
  async getAccountWithConversion(accountId, userId) {
    const [accounts] = await pool.query(
      'SELECT * FROM bank_accounts WHERE id = ? AND user_id = ?',
      [accountId, userId]
    );

    if (accounts.length === 0) return null;
    return this.calculateAccountBalances(accounts[0]);
  }

  // Helper: Calculate account balances with conversion
  async calculateAccountBalances(account) {
    const targetCurrency = account.currency === 'INR' ? 'AED' : 'INR';

    try {
      const balanceConversion = await currencyService.convertAmount(
        account.balance,
        account.currency,
        targetCurrency
      );

      const allocatedConversion = await currencyService.convertAmount(
        account.allocated_balance,
        account.currency,
        targetCurrency
      );

      const unallocatedConversion = await currencyService.convertAmount(
        account.unallocated_balance,
        account.currency,
        targetCurrency
      );

      return {
        id: account.id,
        userId: account.user_id,
        accountName: account.account_name,
        accountNumber: account.account_number,
        bankName: account.bank_name,
        accountType: account.account_type,
        balance: parseFloat(account.balance),
        balance_alt: account.balance_alt ? parseFloat(account.balance_alt) : null,
        allocatedBalance: parseFloat(account.allocated_balance),
        allocatedBalance_alt: account.allocated_balance_alt ? parseFloat(account.allocated_balance_alt) : null,
        unallocatedBalance: parseFloat(account.unallocated_balance),
        unallocatedBalance_alt: account.unallocated_balance_alt ? parseFloat(account.unallocated_balance_alt) : null,
        currency: account.currency,
        isDefault: Boolean(account.is_default),
        isActive: Boolean(account.is_active),
        notes: account.notes,
        createdAt: account.created_at,
        updatedAt: account.updated_at,
        balanceInINR: account.currency === 'INR' ? account.balance : balanceConversion.convertedAmount,
        balanceInAED: account.currency === 'AED' ? account.balance : balanceConversion.convertedAmount,
        allocatedInINR: account.currency === 'INR' ? account.allocated_balance : allocatedConversion.convertedAmount,
        allocatedInAED: account.currency === 'AED' ? account.allocated_balance : allocatedConversion.convertedAmount,
        unallocatedInINR: account.currency === 'INR' ? account.unallocated_balance : unallocatedConversion.convertedAmount,
        unallocatedInAED: account.currency === 'AED' ? account.unallocated_balance : unallocatedConversion.convertedAmount
      };
    } catch (error) {
      console.error('Currency conversion error:', error);
      // Return without conversion if fails
      return {
        id: account.id,
        userId: account.user_id,
        accountName: account.account_name,
        accountNumber: account.account_number,
        bankName: account.bank_name,
        accountType: account.account_type,
        balance: parseFloat(account.balance),
        balance_alt: account.balance_alt ? parseFloat(account.balance_alt) : null,
        allocatedBalance: parseFloat(account.allocated_balance),
        allocatedBalance_alt: account.allocated_balance_alt ? parseFloat(account.allocated_balance_alt) : null,
        unallocatedBalance: parseFloat(account.unallocated_balance),
        unallocatedBalance_alt: account.unallocated_balance_alt ? parseFloat(account.unallocated_balance_alt) : null,
        currency: account.currency,
        isDefault: Boolean(account.is_default),
        isActive: Boolean(account.is_active),
        notes: account.notes,
        createdAt: account.created_at,
        updatedAt: account.updated_at
      };
    }
  }

  // Helper: Update account balance (called from income/expense controllers)
  async updateAccountBalance(accountId, incomeAmount, expenseAmount, incomeAmount_alt = null, expenseAmount_alt = null) {
    const [account] = await pool.query(
      'SELECT * FROM bank_accounts WHERE id = ?',
      [accountId]
    );

    if (account.length === 0) return false;

    const currentBalance = parseFloat(account[0].balance);
    const currentBalance_alt = account[0].balance_alt ? parseFloat(account[0].balance_alt) : 0;
    
    const newBalance = currentBalance + parseFloat(incomeAmount || 0) - parseFloat(expenseAmount || 0);
    const newBalance_alt = currentBalance_alt + parseFloat(incomeAmount_alt || 0) - parseFloat(expenseAmount_alt || 0);

    await pool.query(
      'UPDATE bank_accounts SET balance = ?, balance_alt = ? WHERE id = ?',
      [newBalance, newBalance_alt, accountId]
    );

    return true;
  }

  // Helper: Allocate funds after budgeting
  async allocateFunds(accountId, allocatedAmount, allocatedAmount_alt = null) {
    const [account] = await pool.query(
      'SELECT * FROM bank_accounts WHERE id = ?',
      [accountId]
    );

    if (account.length === 0) return false;

    const currentAllocated = parseFloat(account[0].allocated_balance);
    const currentAllocated_alt = account[0].allocated_balance_alt ? parseFloat(account[0].allocated_balance_alt) : 0;
    const currentUnallocated = parseFloat(account[0].unallocated_balance);
    const currentUnallocated_alt = account[0].unallocated_balance_alt ? parseFloat(account[0].unallocated_balance_alt) : 0;

    const newAllocated = currentAllocated + parseFloat(allocatedAmount || 0);
    const newAllocated_alt = currentAllocated_alt + parseFloat(allocatedAmount_alt || 0);
    const newUnallocated = currentUnallocated - parseFloat(allocatedAmount || 0);
    const newUnallocated_alt = currentUnallocated_alt - parseFloat(allocatedAmount_alt || 0);

    await pool.query(
      `UPDATE bank_accounts SET 
        allocated_balance = ?, 
        allocated_balance_alt = ?,
        unallocated_balance = ?,
        unallocated_balance_alt = ?
      WHERE id = ?`,
      [newAllocated, newAllocated_alt, newUnallocated, newUnallocated_alt, accountId]
    );

    return true;
  }
}

module.exports = new BankAccountController();
