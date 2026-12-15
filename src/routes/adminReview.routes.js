const router = require('express').Router();
const controller = require('../controllers/adminReview.controller');
const { requireAdmin } = require('../middlewares/auth.middleware');
const { sameOrigin } = require('../middlewares/forum.middleware');

const wrap = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

router.get('/', requireAdmin, wrap(controller.index));
router.use(sameOrigin);
router.post('/:id/status', requireAdmin, wrap(controller.setStatus));
router.post('/:id/delete', requireAdmin, wrap(controller.remove));
router.post('/reports/:reportId/status', requireAdmin, wrap(controller.resolveReport));

module.exports = router;
