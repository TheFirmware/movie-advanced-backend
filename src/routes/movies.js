const express = require('express');
const router = express.Router();
const { readData } = require('../db');

router.get('/', (req, res) => {
  const data = readData();
  res.json(data.movies);
});

router.get('/:movieId', (req, res) => {
  const movieId = parseInt(req.params.movieId, 10);

  if (isNaN(movieId)) {
    return res.status(400).json({ message: 'Invalid movie ID' });
  }

  const data = readData();
  const movie = data.movies.find(m => m.id === movieId);

  if (!movie) {
    return res.status(404).json({ message: 'Movie not found' });
  }

  res.json(movie);
});

router.get('/:movieId/shows', (req, res) => {
  const movieId = parseInt(req.params.movieId, 10);

  if (isNaN(movieId)) {
    return res.status(400).json({ message: 'Invalid movie ID' });
  }

  const data = readData();
  const movie = data.movies.find(m => m.id === movieId);

  if (!movie) {
    return res.status(404).json({ message: 'Movie not found' });
  }

  res.json(movie.shows);
});

module.exports = router;
