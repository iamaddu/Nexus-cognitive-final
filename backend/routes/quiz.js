const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const Session = require('../models/Session');
const User = require('../models/User');
const Groq = require('groq-sdk');
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// GENERATE QUIZ from session transcript
router.post('/generate/:sessionId', authMiddleware, async (req, res) => {
  try {
    const session = await Session.findById(req.params.sessionId);

    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }

    // Only generate if session is completed
    if (session.status !== 'completed') {
      return res.status(400).json({ 
        message: 'Session must be completed before generating quiz' 
      });
    }

    // Only learner can take quiz
    if (session.learner.toString() !== req.user.userId) {
      return res.status(403).json({ 
        message: 'Only the learner can take this quiz' 
      });
    }

    if (!session.transcript) {
      return res.status(400).json({ message: 'No transcript found' });
    }

  const prompt = `
  Based on this tutoring session transcript, generate exactly 5 multiple choice questions.
  
  Transcript: "${session.transcript}"
  
  Rules:
  - Questions must be based ONLY on what was discussed in the transcript
  - Each question has exactly 4 options (A, B, C, D)
  - Only one correct answer per question
  - Questions should test understanding, not memorization
  
  Return ONLY a JSON array in this exact format, nothing else:
  [
    {
      "question": "question text here",
      "options": {
        "A": "option A",
        "B": "option B",
        "C": "option C",
        "D": "option D"
      },
      "correct": "A"
    }
  ]
`;

const completion = await groq.chat.completions.create({
  messages: [{ role: 'user', content: prompt }],
  model: 'llama-3.3-70b-versatile',
  temperature: 0.7,
});

const text = completion.choices[0]?.message?.content || '';
const cleanText = text.replace(/```json|```/g, '').trim();
const questions = JSON.parse(cleanText);

    res.json({
      message: 'Quiz generated successfully!',
      sessionId: session._id,
      skill: session.skill,
      questions
    });

  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// SUBMIT QUIZ answers and trigger payment
router.post('/submit/:sessionId', authMiddleware, async (req, res) => {
  try {
    const { answers, questions } = req.body;
    // answers format: { "0": "A", "1": "C", "2": "B", "3": "D", "4": "A" }

    const session = await Session.findById(req.params.sessionId);

    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }

    if (session.learner.toString() !== req.user.userId) {
      return res.status(403).json({ message: 'Only learner can submit quiz' });
    }

    // Calculate score
    let correct = 0;
    questions.forEach((q, index) => {
      if (answers[index] === q.correct) {
        correct++;
      }
    });

    const score = (correct / questions.length) * 100;
    const passed = score >= 80; // 80% to pass = 4/5 correct

    // Find learner and mentor
    const learner = await User.findById(session.learner);
    const mentor = await User.findById(session.mentor);
    const amount = session.tokenAmount;

    if (passed) {
      // PASS — pay mentor
      const mentorShare = Math.floor(amount * 0.90);
      const platformShare = Math.floor(amount * 0.08);
      const heritageShare = amount - mentorShare - platformShare;

      // Remove from escrow
      learner.escrowBalance -= amount;
      
      // Pay mentor
      mentor.walletBalance += mentorShare;

      // Update trust scores
      learner.trustScore = Math.min(100, learner.trustScore + 1);
      mentor.trustScore = Math.min(100, mentor.trustScore + 2);

      await learner.save();
      await mentor.save();

      // Update session
      session.quizPassed = true;
      session.status = 'completed';
      await session.save();

      res.json({
        message: '🎉 Congratulations! You passed!',
        score: `${correct}/5 (${score}%)`,
        passed: true,
        payment: {
          mentorReceived: mentorShare,
          platformFee: platformShare,
          heritageAmount: heritageShare
        },
        learnerEscrow: learner.escrowBalance,
        mentorNewBalance: mentor.walletBalance
      });

    } else {
      // FAIL — refund learner 98%
      const refundAmount = Math.floor(amount * 0.98);
      const platformFee = amount - refundAmount;

      learner.escrowBalance -= amount;
      learner.walletBalance += refundAmount;
      learner.trustScore = Math.max(0, learner.trustScore - 5);

      await learner.save();

      session.quizPassed = false;
      await session.save();

      res.json({
        message: 'You did not pass. Keep practicing!',
        score: `${correct}/5 (${score}%)`,
        passed: false,
        refund: {
          refunded: refundAmount,
          platformFee: platformFee
        },
        walletBalance: learner.walletBalance
      });
    }

  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;