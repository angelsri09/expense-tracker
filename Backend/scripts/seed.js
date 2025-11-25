require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Expense = require('../models/Expense');
const User = require('../models/User');

const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
if (!uri) {
  console.error('MONGODB_URI or MONGO_URI not set. Create a .env with your connection string.');
  process.exit(1);
}

mongoose
  .connect(uri)
  .then(async () => {
    console.log('Connected to DB — seeding sample expenses...');
    const sample = [
      { title: 'Groceries', amount: 45.2, category: 'Food', notes: 'Weekly groceries' },
      { title: 'Taxi', amount: 12.35, category: 'Transport' },
      { title: 'Lunch', amount: 8.5, category: 'Food', notes: 'Office lunch' }
    ];
    await Expense.deleteMany({});
    // ensure a seed user exists (creates user if not)
    const seedEmail = process.env.SEED_EMAIL || 'seed@example.com';
    const seedPassword = process.env.SEED_PASSWORD || 'password';
    let user = await User.findOne({ email: seedEmail });
    if (!user) {
      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(seedPassword, salt);
      user = await User.create({ name: 'Seed User', email: seedEmail, passwordHash });
      console.log('Created seed user:', seedEmail);
    }

    // attach user to sample expenses
    const sampleWithUser = sample.map(s => ({ ...s, user: user._id }));
    const created = await Expense.insertMany(sampleWithUser);
    console.log(`Inserted ${created.length} sample expenses`);
    mongoose.connection.close();
    process.exit(0);
  })
  .catch((err) => {
    console.error('Failed to connect for seeding:', err.message || err);
    process.exit(1);
  });
