const mongoose = require('mongoose');

const SessionSchema = new mongoose.Schema({
  mentor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  learner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  skill: {
    type: String,
    required: true
  },
  tokenAmount: {
    type: Number,
    required: true
  },
  status: {
    type: String,
    enum: ['booked', 'active', 'completed', 'cancelled'],
    default: 'booked'
  },
  scheduledAt: {
    type: Date,
    required: true
  },
  startedAt: {
    type: Date,
    default: null
  },
  endedAt: {
    type: Date,
    default: null
  },
  transcript: {
    type: String,
    default: ''
  },
  quizPassed: {
    type: Boolean,
    default: null   // null = not taken yet, true = passed, false = failed
  },
  quizScore: {
    type: Number,
    default: null
  },
  // Cancel fields
  cancelReason: {
    type: String,
    default: ''
  },
  cancelledBy: {
    type: String,
    enum: ['mentor', 'learner', ''],
    default: ''
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Session', SessionSchema);