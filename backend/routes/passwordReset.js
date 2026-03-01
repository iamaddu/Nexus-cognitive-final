const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../models/User');

// In-memory store for reset tokens (works without email/Redis)
// { token: { userId, expiresAt } }
const resetTokens = {};

// ─── STEP 1: Request reset — returns token directly (no email needed for demo) ──
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'Email is required' });

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      // Don't reveal if email exists — security best practice
      return res.json({ message: 'If this email exists, a reset token has been generated.' });
    }

    // Generate a 6-digit reset code (easy for demo)
    const resetCode = crypto.randomInt(100000, 999999).toString();
    const expiresAt = Date.now() + 15 * 60 * 1000; // 15 minutes

    // Store it
    resetTokens[resetCode] = { userId: user._id.toString(), expiresAt };

    // In production you'd email this. For demo/localhost, return it directly.
    res.json({
      message: 'Reset code generated!',
      resetCode,   // <-- In production, REMOVE this and send via email instead
      note: 'This code expires in 15 minutes. In production this would be sent via email.',
      expiresIn: '15 minutes'
    });

  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ─── STEP 2: Verify reset code ────────────────────────────────────
router.post('/verify-reset-code', async (req, res) => {
  try {
    const { resetCode } = req.body;
    if (!resetCode) return res.status(400).json({ message: 'Reset code is required' });

    const tokenData = resetTokens[resetCode];
    if (!tokenData) return res.status(400).json({ message: 'Invalid reset code' });
    if (Date.now() > tokenData.expiresAt) {
      delete resetTokens[resetCode];
      return res.status(400).json({ message: 'Reset code has expired. Please request a new one.' });
    }

    res.json({ message: 'Code verified!', valid: true });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ─── STEP 3: Reset password using code ───────────────────────────
router.post('/reset-password', async (req, res) => {
  try {
    const { resetCode, newPassword } = req.body;

    if (!resetCode || !newPassword) {
      return res.status(400).json({ message: 'Reset code and new password are required' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const tokenData = resetTokens[resetCode];
    if (!tokenData) return res.status(400).json({ message: 'Invalid reset code' });
    if (Date.now() > tokenData.expiresAt) {
      delete resetTokens[resetCode];
      return res.status(400).json({ message: 'Reset code has expired. Please request a new one.' });
    }

    // Update password
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await User.findByIdAndUpdate(tokenData.userId, { password: hashedPassword });

    // Invalidate token immediately after use
    delete resetTokens[resetCode];

    res.json({ message: '✅ Password reset successfully! You can now log in.' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;