const express = require('express');
const router = express.Router();
const { readData, writeData } = require('../db');

router.post('/signup', (req, res) => {
  const { username, password, email } = req.body;

  if (!username || !password || !email) {
    return res.status(400).json({ message: 'Username, password, and email are required' });
  }

  const data = readData();

  const duplicate = data.users.find(u => u.username === username || u.email === email);
  if (duplicate) {
    const field = duplicate.username === username ? 'Username' : 'Email';
    return res.status(409).json({ message: `${field} already exists` });
  }

  const maxId = data.users.reduce((max, u) => Math.max(max, u.id), 0);

  const user = {
    id: maxId + 1,
    username,
    password,
    email,
    bookings: []
  };

  data.users.push(user);
  writeData(data);

  res.status(201).json({ message: 'User created successfully', userId: user.id });
});

module.exports = router;
