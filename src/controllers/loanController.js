const { pool } = require('../config/database');
const currencyService = require('../utils/currencyService');

class LoanController {
  constructor() {
    // Bind methods to preserve `this` context
    this.createEMI = this.createEMI.bind(this);
    this.getAllEMIs = this.getAllEMIs.bind(this);
    this.updateEMIPayment = this.updateEMIPayment.bind(this);
    this.deleteEMI = this.deleteEMI.bind(this);

    this.createBankLoan = this.createBankLoan.bind(this);
    this.getAllBankLoans = this.getAllBankLoans.bind(this);
    this.updateBankLoanPayment = this.updateBankLoanPayment.bind(this);
    this.deleteBankLoan = this.deleteBankLoan.bind(this);

    this.createDebt = this.createDebt.bind(this);
    this.getAllDebts = this.getAllDebts.bind(this);
    this.updateDebtPayment = this.updateDebtPayment.bind(this);
    this.deleteDebt = this.deleteDebt.bind(this);
  }

  // ==================== EMI ENDPOINTS ====================

  async createEMI(req, res) {
    try {
      const {
        name,
        totalAmount,
        totalAmount_alt,
        currency = 'INR',
        interestRate,
        tenureMonths,
        startDate,
        paidMonths = 0
      } = req.body;
      const userId = req.user.id;

      if (!name || !totalAmount || !interestRate || !tenureMonths || !startDate) {
        return res.status(400).json({ error: 'All EMI details are required' });
      }

      const P = parseFloat(totalAmount);
      const r = parseFloat(interestRate) / 12 / 100;
      const n = parseInt(tenureMonths);
      const monthlyEMI = P * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
      
      // Calculate alt monthly EMI if totalAmount_alt is provided
      let monthlyEMI_alt = null;
      if (totalAmount_alt) {
        const P_alt = parseFloat(totalAmount_alt);
        monthlyEMI_alt = (P_alt * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1)).toFixed(2);
      }

      const [result] = await pool.query(
        `INSERT INTO emis (user_id, name, total_amount, total_amount_alt, currency, interest_rate, tenure_months, monthly_emi, monthly_emi_alt, start_date, paid_months)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, name, totalAmount, totalAmount_alt || null, currency, interestRate, tenureMonths, monthlyEMI.toFixed(2), monthlyEMI_alt, startDate, paidMonths]
      );

      try {
        const emi = await this.getEMIWithConversion(result.insertId, userId);
        res.status(201).json({ message: 'EMI created successfully', emi });
      } catch (conversionError) {
        console.error('EMI conversion error:', conversionError);
        const [newEMI] = await pool.query(
          'SELECT * FROM emis WHERE id = ? AND user_id = ?',
          [result.insertId, userId]
        );
        res.status(201).json({ message: 'EMI created successfully', emi: newEMI[0] });
      }
    } catch (error) {
      console.error('Create EMI error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  async getAllEMIs(req, res) {
    try {
      const userId = req.user.id;
      const { status } = req.query;

      let query = 'SELECT * FROM emis WHERE user_id = ?';
      const params = [userId];
      if (status) {
        query += ' AND status = ?';
        params.push(status);
      }
      query += ' ORDER BY created_at DESC';

      const [emis] = await pool.query(query, params);

      try {
        const emisWithConversion = await Promise.all(
          emis.map((emi) => this.calculateEMIDetails(emi))
        );
        res.json({ emis: emisWithConversion });
      } catch (conversionError) {
        console.error('EMI conversion error:', conversionError);
        res.json({ emis });
      }
    } catch (error) {
      console.error('Get EMIs error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  async updateEMIPayment(req, res) {
    try {
      const emiId = req.params.id;
      const userId = req.user.id;
      const { paidMonths } = req.body;

      const [existing] = await pool.query(
        'SELECT * FROM emis WHERE id = ? AND user_id = ?',
        [emiId, userId]
      );

      if (existing.length === 0) {
        return res.status(404).json({ error: 'EMI not found' });
      }

      const emi = existing[0];
      const newStatus = paidMonths >= emi.tenure_months ? 'completed' : 'active';

      await pool.query(
        'UPDATE emis SET paid_months = ?, status = ? WHERE id = ?',
        [paidMonths, newStatus, emiId]
      );

      const updatedEMI = await this.getEMIWithConversion(emiId, userId);
      res.json({ message: 'EMI payment updated successfully', emi: updatedEMI });
    } catch (error) {
      console.error('Update EMI payment error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  async deleteEMI(req, res) {
    try {
      const emiId = req.params.id;
      const userId = req.user.id;
      const [result] = await pool.query(
        'DELETE FROM emis WHERE id = ? AND user_id = ?',
        [emiId, userId]
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'EMI not found' });
      }
      res.json({ message: 'EMI deleted successfully' });
    } catch (error) {
      console.error('Delete EMI error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  // ==================== BANK LOAN ENDPOINTS ====================

  async createBankLoan(req, res) {
    try {
      const {
        bankName,
        loanType,
        principalAmount,
        principalAmount_alt,
        currency = 'INR',
        interestRate,
        tenureMonths,
        startDate,
        paidMonths = 0
      } = req.body;
      const userId = req.user.id;

      if (!bankName || !loanType || !principalAmount || !interestRate || !tenureMonths || !startDate) {
        return res.status(400).json({ error: 'All loan details are required' });
      }

      const P = parseFloat(principalAmount);
      const r = parseFloat(interestRate) / 12 / 100;
      const n = parseInt(tenureMonths);
      const monthlyPayment = P * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
      
      // Calculate alt monthly payment if principalAmount_alt is provided
      let monthlyPayment_alt = null;
      if (principalAmount_alt) {
        const P_alt = parseFloat(principalAmount_alt);
        monthlyPayment_alt = (P_alt * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1)).toFixed(2);
      }

      const [result] = await pool.query(
        `INSERT INTO bank_loans (user_id, bank_name, loan_type, principal_amount, principal_amount_alt, currency, interest_rate, tenure_months, monthly_payment, monthly_payment_alt, start_date, paid_months)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, bankName, loanType, principalAmount, principalAmount_alt || null, currency, interestRate, tenureMonths, monthlyPayment.toFixed(2), monthlyPayment_alt, startDate, paidMonths]
      );

      try {
        const loan = await this.getBankLoanWithConversion(result.insertId, userId);
        res.status(201).json({ message: 'Bank loan created successfully', loan });
      } catch (conversionError) {
        console.error('Bank loan conversion error:', conversionError);
        const [newLoan] = await pool.query(
          'SELECT * FROM bank_loans WHERE id = ? AND user_id = ?',
          [result.insertId, userId]
        );
        res.status(201).json({ message: 'Bank loan created successfully', loan: newLoan[0] });
      }
    } catch (error) {
      console.error('Create bank loan error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  async getAllBankLoans(req, res) {
    try {
      const userId = req.user.id;
      const { status, loanType } = req.query;

      let query = 'SELECT * FROM bank_loans WHERE user_id = ?';
      const params = [userId];
      if (status) {
        query += ' AND status = ?';
        params.push(status);
      }
      if (loanType) {
        query += ' AND loan_type = ?';
        params.push(loanType);
      }
      query += ' ORDER BY created_at DESC';

      const [loans] = await pool.query(query, params);

      try {
        const loansWithConversion = await Promise.all(
          loans.map((loan) => this.calculateLoanDetails(loan))
        );
        res.json({ loans: loansWithConversion });
      } catch (conversionError) {
        console.error('Bank loan conversion error:', conversionError);
        res.json({ loans });
      }
    } catch (error) {
      console.error('Get bank loans error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  async updateBankLoanPayment(req, res) {
    try {
      const loanId = req.params.id;
      const userId = req.user.id;
      const { paidMonths } = req.body;

      const [existing] = await pool.query(
        'SELECT * FROM bank_loans WHERE id = ? AND user_id = ?',
        [loanId, userId]
      );

      if (existing.length === 0) {
        return res.status(404).json({ error: 'Loan not found' });
      }

      const loan = existing[0];
      const newStatus = paidMonths >= loan.tenure_months ? 'completed' : 'active';

      await pool.query(
        'UPDATE bank_loans SET paid_months = ?, status = ? WHERE id = ?',
        [paidMonths, newStatus, loanId]
      );

      const updatedLoan = await this.getBankLoanWithConversion(loanId, userId);
      res.json({ message: 'Loan payment updated successfully', loan: updatedLoan });
    } catch (error) {
      console.error('Update bank loan payment error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  async deleteBankLoan(req, res) {
    try {
      const loanId = req.params.id;
      const userId = req.user.id;
      const [result] = await pool.query(
        'DELETE FROM bank_loans WHERE id = ? AND user_id = ?',
        [loanId, userId]
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'Loan not found' });
      }
      res.json({ message: 'Bank loan deleted successfully' });
    } catch (error) {
      console.error('Delete bank loan error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  // ==================== PERSONAL DEBT ENDPOINTS ====================

  async createDebt(req, res) {
    try {
      const {
        creditorName,
        amount,
        amount_alt,
        currency = 'INR',
        dueDate,
        priority = 'medium',
        notes,
        paidAmount = 0,
        paidAmount_alt
      } = req.body;
      const userId = req.user.id;

      if (!creditorName || !amount) {
        return res.status(400).json({ error: 'Creditor name and amount are required' });
      }

      const status = paidAmount >= amount ? 'paid' : paidAmount > 0 ? 'partial' : 'pending';

      const [result] = await pool.query(
        `INSERT INTO personal_debts (user_id, creditor_name, amount, amount_alt, currency, due_date, priority, notes, paid_amount, paid_amount_alt, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, creditorName, amount, amount_alt || null, currency, dueDate || null, priority, notes || null, paidAmount, paidAmount_alt || null, status]
      );

      try {
        const debt = await this.getDebtWithConversion(result.insertId, userId);
        res.status(201).json({ message: 'Debt created successfully', debt });
      } catch (conversionError) {
        console.error('Debt conversion error:', conversionError);
        const [newDebt] = await pool.query(
          'SELECT * FROM personal_debts WHERE id = ? AND user_id = ?',
          [result.insertId, userId]
        );
        res.status(201).json({ message: 'Debt created successfully', debt: newDebt[0] });
      }
    } catch (error) {
      console.error('Create debt error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  async getAllDebts(req, res) {
    try {
      const userId = req.user.id;
      const { status, priority } = req.query;

      let query = 'SELECT * FROM personal_debts WHERE user_id = ?';
      const params = [userId];
      if (status) {
        query += ' AND status = ?';
        params.push(status);
      }
      if (priority) {
        query += ' AND priority = ?';
        params.push(priority);
      }
      query += ' ORDER BY priority DESC, due_date ASC';

      const [debts] = await pool.query(query, params);

      try {
        const debtsWithConversion = await Promise.all(
          debts.map(async (debt) => {
            const targetCurrency = debt.currency === 'INR' ? 'AED' : 'INR';
            const amountConversion = await currencyService.convertAmount(
              debt.amount,
              debt.currency,
              targetCurrency
            );
            const paidConversion = await currencyService.convertAmount(
              debt.paid_amount,
              debt.currency,
              targetCurrency
            );

            return {
              ...debt,
              amountInINR: debt.currency === 'INR' ? debt.amount : amountConversion.convertedAmount,
              amountInAED: debt.currency === 'AED' ? debt.amount : amountConversion.convertedAmount,
              paidAmountInINR: debt.currency === 'INR' ? debt.paid_amount : paidConversion.convertedAmount,
              paidAmountInAED: debt.currency === 'AED' ? debt.paid_amount : paidConversion.convertedAmount,
              remaining: debt.amount - debt.paid_amount,
              percentage: debt.amount > 0 ? (debt.paid_amount / debt.amount * 100).toFixed(2) : 0
            };
          })
        );
        res.json({ debts: debtsWithConversion });
      } catch (conversionError) {
        console.error('Debt conversion error:', conversionError);
        res.json({ debts });
      }
    } catch (error) {
      console.error('Get debts error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  async updateDebtPayment(req, res) {
    try {
      const debtId = req.params.id;
      const userId = req.user.id;
      const { paidAmount } = req.body;

      const [existing] = await pool.query(
        'SELECT * FROM personal_debts WHERE id = ? AND user_id = ?',
        [debtId, userId]
      );

      if (existing.length === 0) {
        return res.status(404).json({ error: 'Debt not found' });
      }

      const debt = existing[0];
      const newStatus = paidAmount >= debt.amount ? 'paid' : paidAmount > 0 ? 'partial' : 'pending';

      await pool.query(
        'UPDATE personal_debts SET paid_amount = ?, status = ? WHERE id = ?',
        [paidAmount, newStatus, debtId]
      );

      const updatedDebt = await this.getDebtWithConversion(debtId, userId);
      res.json({ message: 'Debt payment updated successfully', debt: updatedDebt });
    } catch (error) {
      console.error('Update debt payment error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  async deleteDebt(req, res) {
    try {
      const debtId = req.params.id;
      const userId = req.user.id;
      const [result] = await pool.query(
        'DELETE FROM personal_debts WHERE id = ? AND user_id = ?',
        [debtId, userId]
      );

      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'Debt not found' });
      }
      res.json({ message: 'Debt deleted successfully' });
    } catch (error) {
      console.error('Delete debt error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  // ==================== HELPER METHODS ====================

  async getEMIWithConversion(emiId, userId) {
    const [emis] = await pool.query(
      'SELECT * FROM emis WHERE id = ? AND user_id = ?',
      [emiId, userId]
    );
    if (emis.length === 0) return null;
    return this.calculateEMIDetails(emis[0]);
  }

  async calculateEMIDetails(emi) {
    const targetCurrency = emi.currency === 'INR' ? 'AED' : 'INR';
    const totalConversion = await currencyService.convertAmount(
      emi.total_amount,
      emi.currency,
      targetCurrency
    );
    const emiConversion = await currencyService.convertAmount(
      emi.monthly_emi,
      emi.currency,
      targetCurrency
    );

    const totalPaid = emi.paid_months * emi.monthly_emi;
    const remaining = emi.total_amount - totalPaid;
    const percentage = (emi.paid_months / emi.tenure_months * 100).toFixed(2);

    return {
      ...emi,
      totalAmountInINR: emi.currency === 'INR' ? emi.total_amount : totalConversion.convertedAmount,
      totalAmountInAED: emi.currency === 'AED' ? emi.total_amount : totalConversion.convertedAmount,
      monthlyEMIInINR: emi.currency === 'INR' ? emi.monthly_emi : emiConversion.convertedAmount,
      monthlyEMIInAED: emi.currency === 'AED' ? emi.monthly_emi : emiConversion.convertedAmount,
      totalPaid,
      remaining,
      percentage
    };
  }

  async getBankLoanWithConversion(loanId, userId) {
    const [loans] = await pool.query(
      'SELECT * FROM bank_loans WHERE id = ? AND user_id = ?',
      [loanId, userId]
    );
    if (loans.length === 0) return null;
    return this.calculateLoanDetails(loans[0]);
  }

  async calculateLoanDetails(loan) {
    const targetCurrency = loan.currency === 'INR' ? 'AED' : 'INR';
    const principalConversion = await currencyService.convertAmount(
      loan.principal_amount,
      loan.currency,
      targetCurrency
    );
    const paymentConversion = await currencyService.convertAmount(
      loan.monthly_payment,
      loan.currency,
      targetCurrency
    );

    const totalPaid = loan.paid_months * loan.monthly_payment;
    const remaining = loan.principal_amount - totalPaid;
    const percentage = (loan.paid_months / loan.tenure_months * 100).toFixed(2);

    return {
      id: loan.id,
      userId: loan.user_id,
      bankName: loan.bank_name,
      loanType: loan.loan_type,
      principalAmount: parseFloat(loan.principal_amount),
      principalAmount_alt: loan.principal_amount_alt ? parseFloat(loan.principal_amount_alt) : null,
      currentBalance: parseFloat(remaining),
      currentBalance_alt: loan.principal_amount_alt ? parseFloat(loan.principal_amount_alt - (loan.paid_months * (loan.monthly_payment_alt || 0))) : null,
      interestRate: parseFloat(loan.interest_rate),
      tenure: loan.tenure_months,
      monthlyEMI: parseFloat(loan.monthly_payment),
      monthlyEMI_alt: loan.monthly_payment_alt ? parseFloat(loan.monthly_payment_alt) : null,
      startDate: loan.start_date,
      endDate: loan.end_date,
      accountNumber: loan.account_number,
      paidMonths: loan.paid_months,
      status: loan.status,
      currency: loan.currency,
      createdAt: loan.created_at,
      updatedAt: loan.updated_at,
      principalAmountInINR: loan.currency === 'INR' ? loan.principal_amount : principalConversion.convertedAmount,
      principalAmountInAED: loan.currency === 'AED' ? loan.principal_amount : principalConversion.convertedAmount,
      monthlyPaymentInINR: loan.currency === 'INR' ? loan.monthly_payment : paymentConversion.convertedAmount,
      monthlyPaymentInAED: loan.currency === 'AED' ? loan.monthly_payment : paymentConversion.convertedAmount,
      totalPaid,
      remaining,
      percentage
    };
  }

  async getDebtWithConversion(debtId, userId) {
    const [debts] = await pool.query(
      'SELECT * FROM personal_debts WHERE id = ? AND user_id = ?',
      [debtId, userId]
    );
    if (debts.length === 0) return null;

    const debt = debts[0];
    const targetCurrency = debt.currency === 'INR' ? 'AED' : 'INR';
    const amountConversion = await currencyService.convertAmount(
      debt.amount,
      debt.currency,
      targetCurrency
    );
    const paidConversion = await currencyService.convertAmount(
      debt.paid_amount,
      debt.currency,
      targetCurrency
    );

    return {
      ...debt,
      amountInINR: debt.currency === 'INR' ? debt.amount : amountConversion.convertedAmount,
      amountInAED: debt.currency === 'AED' ? debt.amount : amountConversion.convertedAmount,
      paidAmountInINR: debt.currency === 'INR' ? debt.paid_amount : paidConversion.convertedAmount,
      paidAmountInAED: debt.currency === 'AED' ? debt.paid_amount : paidConversion.convertedAmount,
      remaining: debt.amount - debt.paid_amount,
      percentage: debt.amount > 0 ? (debt.paid_amount / debt.amount * 100).toFixed(2) : 0
    };
  }
}

module.exports = new LoanController();
