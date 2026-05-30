const express = require('express');
const router = express.Router();
const { calculateTax } = require('../controllers/taxEngine');

/**
 * POST /api/calculate
 * Body: { income: number, regime: 'new' | 'old' }
 */
router.post('/', (req, res) => {
  try {
    const { income, regime = 'new' } = req.body;

    if (typeof income !== 'number' || income < 0) {
      return res.status(400).json({ error: 'income must be a non-negative number' });
    }
    if (!['new', 'old'].includes(regime)) {
      return res.status(400).json({ error: "regime must be 'new' or 'old'" });
    }

    const result = calculateTax(income, regime);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/calculate?income=800000&regime=new
 * Convenience GET for quick testing
 */
router.get('/', (req, res) => {
  try {
    const income = parseFloat(req.query.income);
    const regime = req.query.regime || 'new';

    if (isNaN(income) || income < 0) {
      return res.status(400).json({ error: 'income must be a non-negative number' });
    }

    const result = calculateTax(income, regime);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
