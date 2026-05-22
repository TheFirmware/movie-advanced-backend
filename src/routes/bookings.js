const express = require('express');
const router = express.Router();
const { readData, writeData } = require('../db');

function generateBookingId(data) {
  let maxId = 1000;
  for (const user of data.users) {
    for (const booking of user.bookings) {
      if (booking.bookingId > maxId) maxId = booking.bookingId;
    }
  }
  return maxId + 1;
}

function getToday() {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

function findShow(movie, showId) {
  return movie.shows.find(s => s.showId === showId);
}

router.post('/:userId', (req, res) => {
  const userId = parseInt(req.params.userId, 10);
  const { movieId, showId, seats } = req.body;

  if (isNaN(userId)) {
    return res.status(400).json({ message: 'Invalid user ID' });
  }

  if (!movieId || !showId || seats === undefined) {
    return res.status(400).json({ message: 'movieId, showId, and seats are required' });
  }

  if (!Number.isInteger(seats) || seats < 1) {
    return res.status(400).json({ message: 'Seats must be a positive integer' });
  }

  const data = readData();

  const user = data.users.find(u => u.id === userId);
  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }

  const movie = data.movies.find(m => m.id === movieId);
  if (!movie) {
    return res.status(404).json({ message: 'Movie not found' });
  }

  const show = findShow(movie, showId);
  if (!show) {
    return res.status(404).json({ message: 'Show not found' });
  }

  if (show.availableSeats < seats) {
    return res.status(400).json({ message: 'Not enough seats available' });
  }

  const totalAmount = seats * show.pricePerSeat;
  const bookingId = generateBookingId(data);

  const booking = {
    bookingId,
    movieId,
    showId,
    seats,
    totalAmount,
    status: 'confirmed',
    bookingDate: getToday()
  };

  show.availableSeats -= seats;
  user.bookings.push(booking);
  writeData(data);

  res.status(201).json({
    message: 'Booking successful',
    bookingId: booking.bookingId,
    movieTitle: movie.title,
    showTime: show.time,
    seats: booking.seats,
    totalAmount: booking.totalAmount
  });
});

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

  res.json(user.bookings);
});

router.get('/:userId/:bookingId', (req, res) => {
  const userId = parseInt(req.params.userId, 10);
  const bookingId = parseInt(req.params.bookingId, 10);

  if (isNaN(userId) || isNaN(bookingId)) {
    return res.status(400).json({ message: 'Invalid user ID or booking ID' });
  }

  const data = readData();
  const user = data.users.find(u => u.id === userId);

  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }

  const booking = user.bookings.find(b => b.bookingId === bookingId);

  if (!booking) {
    return res.status(404).json({ message: 'Booking not found' });
  }

  res.json(booking);
});

router.put('/:userId/:bookingId', (req, res) => {
  const userId = parseInt(req.params.userId, 10);
  const bookingId = parseInt(req.params.bookingId, 10);
  const { seats: newSeats } = req.body;

  if (isNaN(userId) || isNaN(bookingId)) {
    return res.status(400).json({ message: 'Invalid user ID or booking ID' });
  }

  if (newSeats === undefined || !Number.isInteger(newSeats) || newSeats < 1) {
    return res.status(400).json({ message: 'Seats must be a positive integer' });
  }

  const data = readData();

  const user = data.users.find(u => u.id === userId);
  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }

  const booking = user.bookings.find(b => b.bookingId === bookingId);
  if (!booking) {
    return res.status(404).json({ message: 'Booking not found' });
  }

  if (booking.status === 'cancelled') {
    return res.status(400).json({ message: 'Cannot update a cancelled booking' });
  }

  if (newSeats <= booking.seats) {
    return res.status(400).json({ message: 'New seat count must be greater than current seats' });
  }

  const movie = data.movies.find(m => m.id === booking.movieId);
  const show = findShow(movie, booking.showId);

  const additionalSeats = newSeats - booking.seats;

  if (show.availableSeats < additionalSeats) {
    return res.status(400).json({ message: 'Not enough seats available' });
  }

  show.availableSeats -= additionalSeats;
  booking.seats = newSeats;
  booking.totalAmount = newSeats * show.pricePerSeat;
  writeData(data);

  res.json({
    message: 'Booking updated successfully',
    bookingId: booking.bookingId,
    seats: booking.seats,
    totalAmount: booking.totalAmount
  });
});

router.delete('/:userId/:bookingId', (req, res) => {
  const userId = parseInt(req.params.userId, 10);
  const bookingId = parseInt(req.params.bookingId, 10);

  if (isNaN(userId) || isNaN(bookingId)) {
    return res.status(400).json({ message: 'Invalid user ID or booking ID' });
  }

  const data = readData();

  const user = data.users.find(u => u.id === userId);
  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }

  const booking = user.bookings.find(b => b.bookingId === bookingId);
  if (!booking) {
    return res.status(404).json({ message: 'Booking not found' });
  }

  if (booking.status === 'cancelled') {
    return res.status(400).json({ message: 'Booking is already cancelled' });
  }

  booking.status = 'cancelled';

  const movie = data.movies.find(m => m.id === booking.movieId);
  const show = findShow(movie, booking.showId);
  show.availableSeats += booking.seats;

  writeData(data);

  res.json({ message: 'Booking cancelled successfully' });
});

module.exports = router;
