const express = require('express');
const router = express.Router();
const currencyController = require('../controllers/currencyController');
const { authenticateToken, isAdmin } = require('../middleware/auth');

// Public routes (authenticated users)
router.get('/rates', authenticateToken, currencyController.getAllRates);
router.get('/convert', authenticateToken, currencyController.convertAmount);
router.get('/history', authenticateToken, currencyController.getRateHistory);

// Admin only routes
router.put('/rates', authenticateToken, isAdmin, currencyController.updateRate);
router.post('/refresh', authenticateToken, isAdmin, currencyController.refreshRates);

module.exports = router;
