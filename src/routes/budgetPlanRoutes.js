const express = require('express');
const router = express.Router();
const budgetPlanController = require('../controllers/budgetPlanController');
const { authenticateToken } = require('../middleware/auth');

// All routes require authentication
router.use(authenticateToken);

// Create custom budget plan
router.post('/', budgetPlanController.create);

// Get all budget plans (default + custom)
router.get('/', budgetPlanController.getAll);

// Get single budget plan
router.get('/:id', budgetPlanController.getById);

// Delete custom budget plan
router.delete('/:id', budgetPlanController.delete);

module.exports = router;
