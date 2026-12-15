const router = require('express').Router();
const controller = require('../controllers/adminGame.controller');
const { requireAdmin } = require('../middlewares/auth.middleware');
const { sameOrigin } = require('../middlewares/forum.middleware');
const { processGameCoverUpload } = require('../middlewares/upload.middleware');

const wrap = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

router.get('/games', requireAdmin, wrap(controller.index));
router.get('/topics', requireAdmin, wrap(controller.topicsIndex));
router.use(sameOrigin);
router.post('/games', requireAdmin, processGameCoverUpload, wrap(controller.saveGame));
router.post('/games/:id/delete', requireAdmin, wrap(controller.deleteGame));
router.post('/topics', requireAdmin, processGameCoverUpload, wrap(controller.saveTopic));
router.post('/topics/:id/delete', requireAdmin, wrap(controller.deleteTopic));

module.exports = router;
