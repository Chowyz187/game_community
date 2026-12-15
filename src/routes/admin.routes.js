const router = require('express').Router();
const adminController = require('../controllers/admin.controller');
const { requireAdmin } = require('../middlewares/auth.middleware');

router.get('/', requireAdmin, adminController.dashboard);
router.get('/users', requireAdmin, adminController.listUsers);
router.post('/users/:id/role', requireAdmin, adminController.updateUserRole);
router.post('/users/:id/status', requireAdmin, adminController.toggleUserStatus);
router.post('/users/:id/update', requireAdmin, adminController.updateUser);
router.post('/users/:id/delete', requireAdmin, adminController.deleteUser);

module.exports = router;
