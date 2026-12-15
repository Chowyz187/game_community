const router = require('express').Router();
const authController = require('../controllers/auth.controller');
const { requireAuth } = require('../middlewares/auth.middleware');

router.get('/register', authController.showRegister);
router.post('/register', authController.register);
router.get('/login', authController.showLogin);
router.post('/login', authController.login);
router.get('/google', authController.googleStart);
router.get('/google/callback', authController.googleCallback);
router.get('/verify-email', authController.verifyEmail);
router.post('/resend-verification', requireAuth, authController.resendVerification);
router.post('/logout', authController.logout);
router.get('/logout', authController.logout);

module.exports = router;
