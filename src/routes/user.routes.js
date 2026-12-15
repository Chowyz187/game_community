const router = require('express').Router();
const userController = require('../controllers/user.controller');
const { requireAuth } = require('../middlewares/auth.middleware');
const { processAvatarUpload } = require('../middlewares/upload.middleware');

router.get('/profile', requireAuth, userController.showProfile);
router.post('/profile', requireAuth, userController.updateProfile);
router.post('/profile/avatar', requireAuth, processAvatarUpload, userController.updateAvatar);
router.post('/profile/password', requireAuth, userController.updatePassword);

module.exports = router;
