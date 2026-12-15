const router = require('express').Router();
const forum = require('../controllers/forum.controller');
const admin = require('../controllers/forumAdmin.controller');
const mw = require('../middlewares/forum.middleware');

const wrap = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

router.use(mw.locals, mw.sameOrigin);
router.param('id', mw.validId);
router.param('commentId', mw.validId);

router.get('/', wrap(forum.index));
router.get('/new', mw.requireLogin, forum.newForm);
router.get('/me', mw.requireLogin, wrap(forum.mine));
router.post('/', mw.requireLogin, mw.uploadImages, wrap(forum.create));

router.get('/admin', mw.requireAdmin, wrap(admin.dashboard));
router.post('/admin/posts/:id/status', mw.requireAdmin, wrap(admin.setPostStatus));
router.post('/admin/posts/:id/delete', mw.requireAdmin, wrap(admin.deletePost));
router.post('/admin/reports/:id/dismiss', mw.requireAdmin, wrap(admin.dismissReport));
router.post('/admin/comments/:id/status', mw.requireAdmin, wrap(admin.setCommentStatus));
router.post('/admin/comments/:id/delete', mw.requireAdmin, wrap(admin.deleteComment));

router.get('/:id', wrap(forum.detail));
router.post('/:id/like', mw.requireLogin, wrap(forum.toggleLike));
router.post('/:id/save', mw.requireLogin, wrap(forum.toggleSave));
router.post('/:id/comments', mw.requireLogin, wrap(forum.addComment));
router.post('/:id/comments/:commentId/replies', mw.requireLogin, wrap(forum.addReply));
router.post('/:id/report', mw.requireLogin, wrap(forum.report));

module.exports = router;
