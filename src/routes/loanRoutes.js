const express = require('express');
const router = express.Router();
const loanController = require('../controllers/loanController');
const { authenticateToken } = require('../middleware/auth');

// All routes require authentication
router.use(authenticateToken);

// EMI routes
router.post('/emis', loanController.createEMI);
router.get('/emis', loanController.getAllEMIs);
router.put('/emis/:id/payment', loanController.updateEMIPayment);
router.delete('/emis/:id', loanController.deleteEMI);

// Bank Loan routes
router.post('/bank-loans', loanController.createBankLoan);
router.get('/bank-loans', loanController.getAllBankLoans);
router.put('/bank-loans/:id/payment', loanController.updateBankLoanPayment);
router.delete('/bank-loans/:id', loanController.deleteBankLoan);

// Personal Debt routes
router.post('/debts', loanController.createDebt);
router.get('/debts', loanController.getAllDebts);
router.put('/debts/:id/payment', loanController.updateDebtPayment);
router.delete('/debts/:id', loanController.deleteDebt);

module.exports = router;
