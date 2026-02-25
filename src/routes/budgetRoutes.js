const express = require('express');
const router = express.Router();
const budgetController = require('../controllers/budgetController');
const { authenticateToken } = require('../middleware/auth');

// All routes require authentication
router.use(authenticateToken);

// Budget routes
router.post('/', budgetController.create);
router.post('/allocate', budgetController.allocateBudget);
router.get('/', budgetController.getAll);
router.get('/summary', budgetController.getBudgetSummary);
router.get('/:id', budgetController.getById);
router.put('/:id', budgetController.update);
router.delete('/:id', budgetController.delete);

module.exports = router;
