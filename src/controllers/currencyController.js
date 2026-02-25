const currencyService = require('../utils/currencyService');
const { pool } = require('../config/database');

class CurrencyController {
  /**
   * Get all currency rates
   */
  async getAllRates(req, res) {
    try {
      const rates = await currencyService.getAllRates();
      res.json({ rates });
    } catch (error) {
      console.error('Get currency rates error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  /**
   * Convert amount between currencies
   */
  async convertAmount(req, res) {
    try {
      const { amount, fromCurrency, toCurrency } = req.query;

      if (!amount || !fromCurrency || !toCurrency) {
        return res.status(400).json({ error: 'Amount, fromCurrency, and toCurrency are required' });
      }

      const result = await currencyService.convertAmount(
        parseFloat(amount),
        fromCurrency,
        toCurrency
      );

      res.json(result);
    } catch (error) {
      console.error('Convert amount error:', error);
      res.status(500).json({ error: error.message || 'Server error' });
    }
  }

  /**
   * Update currency rate (Admin only)
   */
  async updateRate(req, res) {
    try {
      const { fromCurrency, toCurrency, rate } = req.body;

      if (!fromCurrency || !toCurrency || !rate) {
        return res.status(400).json({ error: 'fromCurrency, toCurrency, and rate are required' });
      }

      const updatedBy = req.user.id;
      const success = await currencyService.updateRateInDB(
        fromCurrency,
        toCurrency,
        parseFloat(rate),
        updatedBy
      );

      if (!success) {
        return res.status(500).json({ error: 'Failed to update rate' });
      }

      // Also update the reverse rate
      const reverseRate = 1 / parseFloat(rate);
      await currencyService.updateRateInDB(
        toCurrency,
        fromCurrency,
        reverseRate,
        updatedBy
      );

      res.json({
        message: 'Currency rate updated successfully',
        rate: {
          fromCurrency,
          toCurrency,
          rate: parseFloat(rate),
          reverseRate: reverseRate
        }
      });
    } catch (error) {
      console.error('Update currency rate error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  /**
   * Get rate history
   */
  async getRateHistory(req, res) {
    try {
      const { fromCurrency, toCurrency } = req.query;

      if (!fromCurrency || !toCurrency) {
        return res.status(400).json({ error: 'fromCurrency and toCurrency are required' });
      }

      const [history] = await pool.query(
        `SELECT cr.*, u.username as updated_by_name
         FROM currency_rates cr
         LEFT JOIN users u ON cr.updated_by = u.id
         WHERE from_currency = ? AND to_currency = ?
         ORDER BY updated_at DESC
         LIMIT 10`,
        [fromCurrency, toCurrency]
      );

      res.json({ history });
    } catch (error) {
      console.error('Get rate history error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }

  /**
   * Refresh rates from live API
   */
  async refreshRates(req, res) {
    try {
      const liveRates = await currencyService.fetchLiveRates();

      if (!liveRates) {
        return res.status(503).json({ error: 'Failed to fetch live rates' });
      }

      // Update database with live rates
      if (liveRates.AED_TO_INR) {
        await currencyService.updateRateInDB('AED', 'INR', liveRates.AED_TO_INR, req.user.id);
      }
      if (liveRates.INR_TO_AED) {
        await currencyService.updateRateInDB('INR', 'AED', liveRates.INR_TO_AED, req.user.id);
      }

      res.json({
        message: 'Currency rates refreshed successfully',
        rates: liveRates
      });
    } catch (error) {
      console.error('Refresh rates error:', error);
      res.status(500).json({ error: 'Server error' });
    }
  }
}

module.exports = new CurrencyController();
