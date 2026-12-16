const router = require('express').Router();
const adminController = require('../controllers/admin.controller');
const resetController = require('../controllers/passwordReset.controller');
const { requireAdmin } = require('../middlewares/auth.middleware');

router.get('/', requireAdmin, adminController.dashboard);
router.get('/users', requireAdmin, adminController.listUsers);
router.get('/password-resets', requireAdmin, resetController.listPasswordResetRequests);
router.post('/password-resets/:requestId', requireAdmin, resetController.setPasswordAndNotify);
router.post('/users/:id/role', requireAdmin, adminController.updateUserRole);
router.post('/users/:id/status', requireAdmin, adminController.toggleUserStatus);
router.post('/users/:id/update', requireAdmin, adminController.updateUser);
router.post('/users/:id/delete', requireAdmin, adminController.deleteUser);

module.exports = router;
