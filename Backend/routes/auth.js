const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const crypto = require('crypto');
const mongoose = require('mongoose');
const auth = require('../middleware/auth');

const User = require('../models/User');

const JWT_SECRET = process.env.JWT_SECRET || 'please_change_me';

// Helper: require DB connection for routes that need it
function ensureDbConnected(req, res, next) {
  if (mongoose.connection.readyState !== 1) return res.status(503).json({ error: 'Database not connected. Set MONGODB_URI in .env to enable auth and user registration.' });
  next();
}

// POST /api/auth/register
router.post(
  '/register',
  ensureDbConnected,
  body('name').isLength({ min: 1 }).withMessage('name required'),
  body('email').isEmail().withMessage('invalid email'),
  body('password').isLength({ min: 6 }).withMessage('password min 6 chars'),
  async (req, res) => {
    console.log('auth register attempt', { url: req.originalUrl, body: req.body });
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { name, email, password } = req.body;
    try {
      let existing = await User.findOne({ email });
      if (existing) return res.status(409).json({ error: 'Email already in use' });

      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(password, salt);

      const user = new User({ name, email, passwordHash });
      await user.save();

      const token = jwt.sign({ id: user._id.toString(), email: user.email }, JWT_SECRET, { expiresIn: '7d' });
      res.status(201).json({ token, user: { id: user._id, name: user.name, email: user.email } });
    } catch (err) {
      console.error('auth register error', err && err.stack ? err.stack : err);
      res.status(500).json({ error: 'Registration failed' });
    }
  }
);

// POST /api/auth/login
router.post(
  '/login',
  ensureDbConnected,
  body('email').isEmail().withMessage('invalid email'),
  body('password').isLength({ min: 1 }).withMessage('password required'),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { email, password } = req.body;
    try {
      const user = await User.findOne({ email });
      if (!user) return res.status(401).json({ error: 'Invalid credentials' });

      const ok = await bcrypt.compare(password, user.passwordHash);
      if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

      const token = jwt.sign({ id: user._id.toString(), email: user.email }, JWT_SECRET, { expiresIn: '7d' });
      res.json({ token, user: { id: user._id, name: user.name, email: user.email } });
    } catch (err) {
      console.error('auth login error', err);
      res.status(500).json({ error: 'Login failed' });
    }
  }
);

// GET /api/auth/me - profile
router.get('/me', ensureDbConnected, auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-passwordHash -passwordResetToken -passwordResetExpires');
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

// PUT /api/auth/me - update profile (name, email, password)
router.put('/me', ensureDbConnected, auth, async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (email && email !== user.email) {
      const existing = await User.findOne({ email });
      if (existing) return res.status(409).json({ error: 'Email already in use' });
      user.email = email;
    }
    if (name) user.name = name;
    if (password) {
      if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
      const salt = await bcrypt.genSalt(10);
      user.passwordHash = await bcrypt.hash(password, salt);
    }
    await user.save();
    res.json({ user: { id: user._id, name: user.name, email: user.email } });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// POST /api/auth/forgot - request password reset
router.post('/forgot', ensureDbConnected, body('email').isEmail().withMessage('invalid email'), async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { email } = req.body;
  try {
    const user = await User.findOne({ email });
    if (!user) return res.status(200).json({ message: 'If a user exists with that email, a reset token was sent' });

    // create reset token and store its hash in db
    const token = crypto.randomBytes(32).toString('hex');
    const hashed = crypto.createHash('sha256').update(token).digest('hex');
    user.passwordResetToken = hashed;
    user.passwordResetExpires = Date.now() + 3600 * 1000; // 1 hour
    await user.save();

    // In production, send token link via email. For demo - log to console and return a message.
    const resetUrl = `${req.protocol}://${req.get('host')}/api/auth/reset?token=${token}`;
    console.log(`Password reset requested for ${email} — token (send via email): ${resetUrl}`);
    res.json({ message: 'If a user exists with that email, a reset link has been sent (check server logs for demo).' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to request reset' });
  }
});

// POST /api/auth/reset - perform reset using token
router.post('/reset', ensureDbConnected, body('token').isLength({ min: 1 }), body('password').isLength({ min: 6 }), async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { token, password } = req.body;
  try {
    const hashed = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({ passwordResetToken: hashed, passwordResetExpires: { $gt: Date.now() } });
    if (!user) return res.status(400).json({ error: 'Token invalid or expired' });
    const salt = await bcrypt.genSalt(10);
    user.passwordHash = await bcrypt.hash(password, salt);
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save();
    res.json({ message: 'Password has been reset — you can now login' });
  } catch (err) {
    console.error('reset error', err);
    res.status(500).json({ error: 'Reset failed' });
  }
});

module.exports = router;

