const express = require('express');
const router = express.Router();
const expenseController = require('../controllers/expenseController');
const { authenticateToken } = require('../middleware/auth');

// All routes require authentication
router.use(authenticateToken);

// Expense routes
router.post('/', expenseController.create);
router.get('/', expenseController.getAll);
router.get('/statistics', expenseController.getStatistics);
router.get('/:id', expenseController.getById);
router.put('/:id', expenseController.update);
router.delete('/:id', expenseController.delete);

module.exports = router;
