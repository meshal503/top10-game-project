// gameRoutes.js - Game-related routes
const express = require('express');
const router = express.Router();
router.get('/game', (req, res) => {
  res.send('Game data');
});
module.exports = router;
