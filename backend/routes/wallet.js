const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const User = require('../models/User');

router.get('/balance', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ name: user.name, walletBalance: user.walletBalance, escrowBalance: user.escrowBalance, trustScore: user.trustScore });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.post('/add', authMiddleware, async (req, res) => {
  try {
    const { amount } = req.body;
    if (!amount || amount <= 0) return res.status(400).json({ message: 'Invalid amount' });
    if (amount > 500) return res.status(400).json({ message: 'Maximum 500 tokens per top-up' });

    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (user.walletBalance + Number(amount) > 1000) {
      return res.status(400).json({ message: `Cannot exceed 1000 tokens. Current balance: ${user.walletBalance}` });
    }

    user.walletBalance += Number(amount);
    user.transactions.push({ type: 'credit', amount: Number(amount), reason: 'Manual top-up' });
    await user.save();
    res.json({ message: `${amount} tokens added successfully!`, newBalance: user.walletBalance });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.post('/daily-reward', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    const now = new Date();
    const lastClaim = user.lastDailyReward ? new Date(user.lastDailyReward) : null;

    if (lastClaim) {
      const hoursSince = (now - lastClaim) / (1000 * 60 * 60);
      if (hoursSince < 24) {
        const hoursLeft = Math.ceil(24 - hoursSince);
        return res.status(400).json({ message: `Already claimed! Come back in ${hoursLeft} hours.`, hoursLeft });
      }
    }

    const reward = 50;
    user.walletBalance += reward;
    user.lastDailyReward = now;
    user.transactions.push({ type: 'credit', amount: reward, reason: 'Daily reward' });
    await user.save();
    res.json({ message: '🎁 Daily reward claimed!', reward, newBalance: user.walletBalance });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.get('/history', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    res.json({ transactions: user.transactions });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;