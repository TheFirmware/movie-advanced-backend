const express = require('express');
const router = express.Router();
const { readData } = require('../db');

router.get('/:userId', (req, res) => {
  const userId = parseInt(req.params.userId, 10);

  if (isNaN(userId)) {
    return res.status(400).json({ message: 'Invalid user ID' });
  }

  const data = readData();
  const user = data.users.find(u => u.id === userId);

  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }

  const confirmed = user.bookings.filter(b => b.status === 'confirmed');
  const cancelled = user.bookings.filter(b => b.status === 'cancelled');

  res.json({
    userId: user.id,
    username: user.username,
    totalBookings: user.bookings.length,
    totalAmountSpent: confirmed.reduce((sum, b) => sum + b.totalAmount, 0),
    confirmedBookings: confirmed.length,
    cancelledBookings: cancelled.length,
    totalSeatsBooked: confirmed.reduce((sum, b) => sum + b.seats, 0)
  });
});

module.exports = router;
