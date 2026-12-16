const jwt = require('jsonwebtoken');
const User = require('../models/User');

exports.verifyChangedEmail = async (req, res, next) => {
  try {
    const payload = jwt.verify(String(req.query.token || ''), process.env.JWT_SECRET);
    if (payload.purpose !== 'change-email' || !payload.sub || !payload.email) throw new Error('Invalid token');
    const user = await User.findById(payload.sub);
    if (!user || user.pendingEmail !== payload.email) {
      return res.status(400).render('pages/auth/verify-result', {
        pageTitle: 'Xác minh email', success: false,
        message: 'Yêu cầu đổi email hết hiệu lực. Hãy gửi lại từ hồ sơ.'
      });
    }
    if (await User.exists({ email: payload.email, _id: { $ne: user._id } })) {
      return res.status(409).render('pages/auth/verify-result', {
        pageTitle: 'Xác minh email', success: false, message: 'Email đã được tài khoản khác sử dụng.'
      });
    }
    user.email = payload.email;
    user.pendingEmail = null;
    user.isEmailVerified = true;
    user.siteEmailVerified = true;
    await user.save();
    res.render('pages/auth/verify-result', {
      pageTitle: 'Xác minh email', success: true, message: 'Email mới đã được xác minh và cập nhật.'
    });
  } catch (error) {
    if (['TokenExpiredError', 'JsonWebTokenError'].includes(error.name) || error.message === 'Invalid token') {
      return res.status(400).render('pages/auth/verify-result', {
        pageTitle: 'Xác minh email', success: false, message: 'Liên kết xác minh không hợp lệ hoặc đã hết hạn.'
      });
    }
    next(error);
  }
};
