const express = require('express');
const authRoutes = require('./routes/auth');
const movieRoutes = require('./routes/movies');
const bookingRoutes = require('./routes/bookings');
const summaryRoutes = require('./routes/summary');

const app = express();
app.use(express.json());

app.use(authRoutes);
app.use('/movies', movieRoutes);
app.use('/bookings', bookingRoutes);
app.use('/summary', summaryRoutes);

app.use((err, req, res, next) => {
  res.status(500).json({ message: 'Internal server error' });
});

module.exports = app;
