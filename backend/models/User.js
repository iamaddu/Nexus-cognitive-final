const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true
  },
  learningSkills: {
    type: [String],
    default: []
  },
  teachingSkills: {
    type: [String],
    default: []
  },
  walletBalance: {
    type: Number,
    default: 0
  },
  escrowBalance: {
    type: Number,
    default: 0
  },
  trustScore: {
    type: Number,
    default: 100
  },
  isMentor: {
    type: Boolean,
    default: false
  },
  lastDailyReward: {
    type: Date,
    default: null
  },
  notifications: [
    {
      message:   { type: String },
      type:      { type: String, default: 'info' }, // info | success | warning | error
      read:      { type: Boolean, default: false },
      createdAt: { type: Date, default: Date.now }
    }
  ],
  transactions: [
    {
      type:      { type: String, enum: ['credit', 'debit'] },
      amount:    { type: Number },
      reason:    { type: String },
      timestamp: { type: Date, default: Date.now }
    }
  ],
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('User', UserSchema);