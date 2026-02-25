const axios = require('axios');
const { pool } = require('../config/database');
require('dotenv').config();

class CurrencyService {
  constructor() {
    this.cachedRates = null;
    this.lastFetch = null;
    this.CACHE_DURATION = 3600000; // 1 hour in milliseconds
  }

  /**
   * Get currency conversion rate from database
   */
  async getRateFromDB(fromCurrency, toCurrency) {
    try {
      const [rows] = await pool.query(
        'SELECT rate FROM currency_rates WHERE from_currency = ? AND to_currency = ?',
        [fromCurrency, toCurrency]
      );
      return rows.length > 0 ? parseFloat(rows[0].rate) : null;
    } catch (error) {
      console.error('Error fetching rate from database:', error);
      return null;
    }
  }

  /**
   * Update currency rate in database
   */
  async updateRateInDB(fromCurrency, toCurrency, rate, updatedBy = null) {
    try {
      await pool.query(
        `INSERT INTO currency_rates (from_currency, to_currency, rate, updated_by)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE rate = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP`,
        [fromCurrency, toCurrency, rate, updatedBy, rate, updatedBy]
      );
      return true;
    } catch (error) {
      console.error('Error updating rate in database:', error);
      return false;
    }
  }

  /**
   * Fetch live rates from external API
   */
  async fetchLiveRates() {
    try {
      const apiUrl = process.env.CURRENCY_API_URL || 'https://api.exchangerate-api.com/v4/latest/AED';
      const response = await axios.get(apiUrl, { timeout: 5000 });
      
      if (response.data && response.data.rates) {
        const rates = response.data.rates;
        return {
          AED_TO_INR: rates.INR || null,
          INR_TO_AED: rates.INR ? (1 / rates.INR) : null
        };
      }
      return null;
    } catch (error) {
      console.warn('Failed to fetch live currency rates:', error.message);
      return null;
    }
  }

  /**
   * Get conversion rate with fallback mechanism
   * Priority: Live API → Database → Default env variable
   */
  async getConversionRate(fromCurrency, toCurrency) {
    // Return 1 if same currency
    if (fromCurrency === toCurrency) {
      return 1;
    }

    // Try to fetch from database first
    let rate = await this.getRateFromDB(fromCurrency, toCurrency);
    
    if (rate) {
      return rate;
    }

    // Try to fetch live rates if cache is stale
    const now = Date.now();
    if (!this.lastFetch || (now - this.lastFetch) > this.CACHE_DURATION) {
      const liveRates = await this.fetchLiveRates();
      
      if (liveRates) {
        this.cachedRates = liveRates;
        this.lastFetch = now;

        // Update database with live rates
        if (liveRates.AED_TO_INR) {
          await this.updateRateInDB('AED', 'INR', liveRates.AED_TO_INR);
        }
        if (liveRates.INR_TO_AED) {
          await this.updateRateInDB('INR', 'AED', liveRates.INR_TO_AED);
        }

        // Return appropriate rate
        if (fromCurrency === 'AED' && toCurrency === 'INR') {
          return liveRates.AED_TO_INR;
        } else if (fromCurrency === 'INR' && toCurrency === 'AED') {
          return liveRates.INR_TO_AED;
        }
      }
    }

    // Fall back to cached rates
    if (this.cachedRates) {
      if (fromCurrency === 'AED' && toCurrency === 'INR') {
        return this.cachedRates.AED_TO_INR;
      } else if (fromCurrency === 'INR' && toCurrency === 'AED') {
        return this.cachedRates.INR_TO_AED;
      }
    }

    // Final fallback to environment variable
    const defaultRate = parseFloat(process.env.DEFAULT_AED_TO_INR) || 22.5;
    if (fromCurrency === 'AED' && toCurrency === 'INR') {
      return defaultRate;
    } else if (fromCurrency === 'INR' && toCurrency === 'AED') {
      return 1 / defaultRate;
    }

    throw new Error(`Unsupported currency pair: ${fromCurrency} to ${toCurrency}`);
  }

  /**
   * Convert amount from one currency to another
   */
  async convertAmount(amount, fromCurrency, toCurrency) {
    const rate = await this.getConversionRate(fromCurrency, toCurrency);
    return {
      originalAmount: amount,
      originalCurrency: fromCurrency,
      convertedAmount: parseFloat((amount * rate).toFixed(2)),
      convertedCurrency: toCurrency,
      rate: rate
    };
  }

  /**
   * Get all supported currency pairs and their rates
   */
  async getAllRates() {
    try {
      const [rows] = await pool.query('SELECT * FROM currency_rates ORDER BY from_currency, to_currency');
      return rows;
    } catch (error) {
      console.error('Error fetching all rates:', error);
      return [];
    }
  }
}

module.exports = new CurrencyService();
