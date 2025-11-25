const mongoose = require('mongoose');

const ExpenseSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true },
  amount: { type: Number, required: true },
  date: { type: Date, default: Date.now },
  category: { type: String, trim: true },
  notes: { type: String, trim: true }
}, {
  timestamps: true
});

module.exports = mongoose.model('Expense', ExpenseSchema);
