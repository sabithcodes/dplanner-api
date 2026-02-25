const express = require('express');
const router = express.Router();
const bankAccountController = require('../controllers/bankAccountController');
const { authenticateToken } = require('../middleware/auth');

// All routes require authentication
router.use(authenticateToken);

// Bank account CRUD operations
router.post('/accounts', bankAccountController.createAccount);
router.get('/accounts', bankAccountController.getAllAccounts);
router.get('/accounts/:id', bankAccountController.getAccountById);
router.put('/accounts/:id', bankAccountController.updateAccount);
router.delete('/accounts/:id', bankAccountController.deleteAccount);

// Set default account
router.put('/accounts/:id/set-default', bankAccountController.setDefaultAccount);

// Get account summary with transactions
router.get('/accounts/:id/summary', bankAccountController.getAccountSummary);

// Get account transactions
router.get('/accounts/:id/transactions', bankAccountController.getTransactions);

module.exports = router;
