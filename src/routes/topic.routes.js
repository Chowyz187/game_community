const router = require('express').Router();
const game = require('../controllers/review.controller');

const wrap = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

router.get('/:slug', wrap(game.topic));

module.exports = router;
