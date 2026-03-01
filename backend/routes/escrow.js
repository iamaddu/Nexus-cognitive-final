const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const User = require('../models/User');

// LOCK tokens into escrow (when learner books a session)
router.post('/lock', authMiddleware, async (req, res) => {
  try {
    const { amount } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ message: 'Invalid amount' });
    }

    // Find the learner
    const user = await User.findById(req.user.userId);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Check if learner has enough tokens
    if (user.walletBalance < amount) {
      return res.status(400).json({ 
        message: 'Insufficient tokens',
        yourBalance: user.walletBalance,
        required: amount
      });
    }

    // Move tokens from wallet to escrow
    // Wallet goes DOWN, escrow goes UP
    user.walletBalance = user.walletBalance - Number(amount);
    user.escrowBalance = user.escrowBalance + Number(amount);
    await user.save();

    res.json({
      message: `${amount} tokens locked in escrow!`,
      walletBalance: user.walletBalance,
      escrowBalance: user.escrowBalance
    });

  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// RELEASE escrow (when learner PASSES quiz)
// 90% to mentor, 8% platform, 2% heritage
router.post('/release', authMiddleware, async (req, res) => {
  try {
    const { mentorId, amount } = req.body;

    if (!mentorId || !amount) {
      return res.status(400).json({ message: 'mentorId and amount required' });
    }

    // Find learner and mentor
    const learner = await User.findById(req.user.userId);
    const mentor = await User.findById(mentorId);

    if (!learner || !mentor) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Check learner has enough in escrow
    if (learner.escrowBalance < amount) {
      return res.status(400).json({ message: 'Insufficient escrow balance' });
    }

    // Calculate the split
    const mentorShare = Math.floor(amount * 0.90);   // 90%
    const platformShare = Math.floor(amount * 0.08); // 8%
    const heritageShare = amount - mentorShare - platformShare; // 2%

    // Remove from learner escrow
    learner.escrowBalance = learner.escrowBalance - Number(amount);
    await learner.save();

    // Add 90% to mentor wallet
    mentor.walletBalance = mentor.walletBalance + mentorShare;
    await mentor.save();

    res.json({
      message: 'Payment released successfully!',
      split: {
        mentorReceived: mentorShare,
        platformFee: platformShare,
        heritageAmount: heritageShare
      },
      learnerEscrow: learner.escrowBalance,
      mentorNewBalance: mentor.walletBalance
    });

  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// REFUND escrow (when learner FAILS quiz)
// 98% back to learner, 2% platform keeps
router.post('/refund', authMiddleware, async (req, res) => {
  try {
    const { amount } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ message: 'Invalid amount' });
    }

    const user = await User.findById(req.user.userId);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.escrowBalance < amount) {
      return res.status(400).json({ message: 'Insufficient escrow balance' });
    }

    // Calculate refund (98% back, 2% platform fee)
    const refundAmount = Math.floor(amount * 0.98);
    const platformFee = amount - refundAmount;

    // Move 98% back to wallet
    user.escrowBalance = user.escrowBalance - Number(amount);
    user.walletBalance = user.walletBalance + refundAmount;
    await user.save();

    res.json({
      message: 'Tokens refunded!',
      refunded: refundAmount,
      platformFee: platformFee,
      walletBalance: user.walletBalance,
      escrowBalance: user.escrowBalance
    });

  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;