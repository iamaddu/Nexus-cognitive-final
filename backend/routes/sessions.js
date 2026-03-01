const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const Session = require('../models/Session');
const User = require('../models/User');

// ─── BOOK A SESSION ───────────────────────────────────────────────
router.post('/book', authMiddleware, async (req, res) => {
  try {
    const { mentorId, skill, tokenAmount, scheduledAt } = req.body;

    if (!mentorId || !skill || !tokenAmount || !scheduledAt) {
      return res.status(400).json({
        message: 'mentorId, skill, tokenAmount and scheduledAt are required'
      });
    }

    const learner = await User.findById(req.user.userId);
    const mentor  = await User.findById(mentorId);

    if (!mentor) return res.status(404).json({ message: 'Mentor not found' });

    if (learner._id.toString() === mentorId) {
      return res.status(400).json({ message: 'You cannot book yourself!' });
    }

    if (learner.walletBalance < tokenAmount) {
      return res.status(400).json({
        message: 'Insufficient tokens',
        yourBalance: learner.walletBalance,
        required: tokenAmount
      });
    }

    // Lock tokens in escrow
    learner.walletBalance -= Number(tokenAmount);
    learner.escrowBalance  = (learner.escrowBalance || 0) + Number(tokenAmount);
    await learner.save();

    const session = new Session({
      learner: req.user.userId,
      mentor: mentorId,
      skill,
      tokenAmount,
      scheduledAt: new Date(scheduledAt)
    });
    await session.save();

    res.status(201).json({
      message: 'Session booked successfully!',
      session: {
        sessionId:   session._id,
        skill:       session.skill,
        tokenAmount: session.tokenAmount,
        status:      session.status,
        scheduledAt: session.scheduledAt
      },
      learnerWallet: learner.walletBalance,
      learnerEscrow: learner.escrowBalance
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ─── GET ALL SESSIONS FOR LOGGED IN USER ─────────────────────────
router.get('/my-sessions', authMiddleware, async (req, res) => {
  try {
    const sessions = await Session.find({
      $or: [
        { learner: req.user.userId },
        { mentor:  req.user.userId }
      ]
    })
      .populate('learner', 'name email')
      .populate('mentor',  'name email')
      .sort({ createdAt: -1 });

    res.json({ totalSessions: sessions.length, sessions });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ─── START A SESSION (mentor only) ───────────────────────────────
router.patch('/start/:id', authMiddleware, async (req, res) => {
  try {
    const session = await Session.findById(req.params.id);
    if (!session) return res.status(404).json({ message: 'Session not found' });

    if (session.mentor.toString() !== req.user.userId) {
      return res.status(403).json({ message: 'Only mentor can start session' });
    }
    if (session.status !== 'booked') {
      return res.status(400).json({ message: `Session is already ${session.status}` });
    }

    session.status    = 'active';
    session.startedAt = new Date();
    await session.save();

    res.json({
      message:   'Session started!',
      sessionId: session._id,
      status:    session.status,
      startedAt: session.startedAt
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ─── END A SESSION (mentor only, saves transcript) ────────────────
router.patch('/end/:id', authMiddleware, async (req, res) => {
  try {
    const { transcript } = req.body;
    const session = await Session.findById(req.params.id);
    if (!session) return res.status(404).json({ message: 'Session not found' });

    if (session.status !== 'active') {
      return res.status(400).json({ message: 'Session is not active' });
    }
    if (session.mentor.toString() !== req.user.userId) {
      return res.status(403).json({ message: 'Only mentor can end session' });
    }

    session.status     = 'completed';
    session.endedAt    = new Date();
    session.transcript = transcript || '';
    await session.save();

    res.json({
      message:   'Session ended! Quiz will be generated.',
      sessionId: session._id,
      status:    session.status,
      endedAt:   session.endedAt
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ─── CANCEL A SESSION (learner or mentor, booked only) ────────────
router.patch('/cancel/:id', authMiddleware, async (req, res) => {
  try {
    const { reason, cancelledBy } = req.body;
    const session = await Session.findById(req.params.id);
    if (!session) return res.status(404).json({ message: 'Session not found' });

    const isLearner = session.learner.toString() === req.user.userId;
    const isMentor  = session.mentor.toString()  === req.user.userId;
    if (!isLearner && !isMentor) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    if (session.status !== 'booked') {
      return res.status(400).json({ message: 'Only booked sessions can be cancelled' });
    }

    // Refund 98% to learner wallet
    const refundAmount = Math.floor(session.tokenAmount * 0.98);
    const learner = await User.findById(session.learner);
    if (learner) {
      learner.walletBalance = (learner.walletBalance || 0) + refundAmount;
      learner.escrowBalance = Math.max((learner.escrowBalance || 0) - session.tokenAmount, 0);
      // Add cancellation notice to learner transactions
      if (isMentor && reason) {
        learner.transactions = learner.transactions || [];
        learner.transactions.push({
          type: 'credit',
          amount: refundAmount,
          reason: `Session cancelled by mentor: "${reason}". Tokens refunded.`
        });
      }
      await learner.save();
    }

    // If mentor cancels, reduce their trust score
    if (isMentor) {
      const mentor = await User.findById(session.mentor);
      if (mentor) {
        mentor.trustScore = Math.max((mentor.trustScore || 100) - 5, 0);
        await mentor.save();
      }
    }

    session.status          = 'cancelled';
    session.cancelReason    = reason || '';
    session.cancelledBy     = cancelledBy || (isMentor ? 'mentor' : 'learner');
    await session.save();

    res.json({ message: 'Session cancelled', refundAmount, newBalance: learner?.walletBalance });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ─── RESCHEDULE A SESSION (booked only) ──────────────────────────
router.patch('/reschedule/:id', authMiddleware, async (req, res) => {
  try {
    const { scheduledAt } = req.body;
    if (!scheduledAt) return res.status(400).json({ message: 'New date required' });

    const session = await Session.findById(req.params.id);
    if (!session) return res.status(404).json({ message: 'Session not found' });

    const isLearner = session.learner.toString() === req.user.userId;
    const isMentor  = session.mentor.toString()  === req.user.userId;
    if (!isLearner && !isMentor) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    if (session.status !== 'booked') {
      return res.status(400).json({ message: 'Only booked sessions can be rescheduled' });
    }

    session.scheduledAt = new Date(scheduledAt);
    await session.save();

    res.json({ message: 'Session rescheduled successfully', session });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;