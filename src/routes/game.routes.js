const router = require('express').Router();
const game = require('../controllers/review.controller');
const { requireAuth } = require('../middlewares/auth.middleware');
const { sameOrigin } = require('../middlewares/forum.middleware');

const wrap = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

router.get('/', wrap(game.index));
router.get('/topics/:slug', wrap(game.topic));
router.get('/:id', wrap(game.detail));
router.use(sameOrigin);
router.post('/:id/reviews', requireAuth, wrap(game.save));
router.post('/:id/reviews/:reviewId/delete', requireAuth, wrap(game.remove));
router.post('/:id/reviews/:reviewId/like', requireAuth, wrap(game.toggleLike));
router.post('/:id/reviews/:reviewId/comments', requireAuth, wrap(game.comment));
router.post('/:id/reviews/:reviewId/report', requireAuth, wrap(game.report));

module.exports = router;
