const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Expense = require('../models/Expense');
const auth = require('../middleware/auth');

// Helper to check DB connection
function ensureDbConnected(req, res, next) {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: 'Database not connected. Set MONGODB_URI in .env to enable DB-backed routes.' });
  }
  next();
}

// GET /api/expenses - list
router.get('/', ensureDbConnected, auth, async (req, res) => {
  try {
    // Filters and pagination
    const page = Math.max(1, parseInt(req.query.page || '1'));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '20')));
    const skip = (page - 1) * limit;

    const filter = { user: req.user.id };
    if (req.query.category) filter.category = req.query.category;
    if (req.query.from || req.query.to) filter.date = {};
    if (req.query.from) filter.date.$gte = new Date(req.query.from);
    if (req.query.to) filter.date.$lte = new Date(req.query.to);

    const [total, items] = await Promise.all([
      Expense.countDocuments(filter),
      Expense.find(filter).sort({ date: -1 }).skip(skip).limit(limit)
    ]);

    res.json({ meta: { total, page, limit, pages: Math.ceil(total / limit) }, data: items });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch expenses', details: err.message });
  }
});

// GET /api/expenses/:id
router.get('/:id', ensureDbConnected, auth, async (req, res) => {
  try {
    const e = await Expense.findOne({ _id: req.params.id, user: req.user.id });
    if (!e) return res.status(404).json({ error: 'Expense not found' });
    res.json(e);
  } catch (err) {
    res.status(400).json({ error: 'Invalid id or failed to fetch', details: err.message });
  }
});

// POST /api/expenses
router.post('/', ensureDbConnected, auth, async (req, res) => {
  try {
    const { title, amount, date, category, notes } = req.body;
    if (!title || amount == null) return res.status(400).json({ error: 'title and amount are required' });
    const expense = new Expense({ user: req.user.id, title, amount, date, category, notes });
    await expense.save();
    res.status(201).json(expense);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create expense', details: err.message });
  }
});

// PUT /api/expenses/:id
router.put('/:id', ensureDbConnected, auth, async (req, res) => {
  try {
    const update = req.body;
    const updated = await Expense.findOneAndUpdate({ _id: req.params.id, user: req.user.id }, update, { new: true, runValidators: true });
    if (!updated) return res.status(404).json({ error: 'Expense not found' });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: 'Failed to update', details: err.message });
  }
});

// DELETE /api/expenses/:id
router.delete('/:id', ensureDbConnected, auth, async (req, res) => {
  try {
    const deleted = await Expense.findOneAndDelete({ _id: req.params.id, user: req.user.id });
    if (!deleted) return res.status(404).json({ error: 'Expense not found' });
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: 'Failed to delete', details: err.message });
  }
});

module.exports = router;
