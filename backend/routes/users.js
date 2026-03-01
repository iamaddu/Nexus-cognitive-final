const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const User = require('../models/User');

router.patch('/become-mentor', authMiddleware, async (req, res) => {
  try {
    const { teachingSkills } = req.body;
    const user = await User.findById(req.user.userId);
    user.isMentor = true;
    if (teachingSkills) user.teachingSkills = teachingSkills;
    await user.save();
    res.json({ message: 'You are now a mentor!', isMentor: user.isMentor, teachingSkills: user.teachingSkills });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.get('/mentors', authMiddleware, async (req, res) => {
  try {
    const mentors = await User.find({ isMentor: true, _id: { $ne: req.user.userId } }).select('-password');
    res.json(mentors);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.get('/me', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('-password');
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

router.patch('/update-skills', authMiddleware, async (req, res) => {
  try {
    const { teachingSkills } = req.body;
    const user = await User.findById(req.user.userId);
    if (teachingSkills !== undefined) {
      user.teachingSkills = teachingSkills;
      user.isMentor = teachingSkills.length > 0;
    }
    await user.save();
    res.json({ message: 'Skills updated!', teachingSkills: user.teachingSkills, isMentor: user.isMentor });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;