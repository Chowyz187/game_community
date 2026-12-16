const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const PasswordResetRequest = require('../models/PasswordResetRequest');
const { sendMail, isMailConfigured } = require('../services/mail.service');

exports.showForgotPassword = (req, res) => res.render('pages/auth/forgot-password', {
  pageTitle: 'Quên mật khẩu', error: null,
  success: req.query.sent ? 'Nếu email hợp lệ, yêu cầu đã được gửi đến quản trị viên.' : null,
  values: {}
});

exports.requestPasswordReset = async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      const user = await User.findOne({ email, status: 'active' }).select('_id email');
      if (user) await PasswordResetRequest.findOneAndUpdate(
        { user: user._id, status: 'pending' },
        { $set: { email: user.email }, $setOnInsert: { user: user._id, status: 'pending' } },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    }
    res.redirect('/auth/forgot-password?sent=1');
  } catch (error) {
    if (error.code === 11000) return res.redirect('/auth/forgot-password?sent=1');
    next(error);
  }
};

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

exports.listPasswordResetRequests = async (req, res, next) => {
  try {
    const requests = await PasswordResetRequest.find({ status: 'pending' })
      .sort({ created_at: 1 }).populate('user', 'username email status').lean();
    res.render('admin/password-resets/index', {
      pageTitle: 'Yêu cầu đặt lại mật khẩu', adminActive: 'password-resets',
      requests, message: String(req.query.message || ''), error: String(req.query.error || '')
    });
  } catch (error) { next(error); }
};

exports.setPasswordAndNotify = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.requestId)) return res.status(400).send('Yêu cầu không hợp lệ.');
    const password = String(req.body.password || '');
    if (password.length < 8 || password.length > 72) {
      return res.redirect('/admin/password-resets?error=' + encodeURIComponent('Mật khẩu phải dài từ 8 đến 72 ký tự.'));
    }
    const request = await PasswordResetRequest.findById(req.params.requestId);
    if (!request) return res.json({ action: 'reset-stale', message: 'Yêu cầu đã được xử lý hoặc không còn tồn tại. Danh sách đã được làm mới.' });
    if (request.status !== 'pending') return res.json({ action: 'reset-stale', message: 'Yêu cầu đã được xử lý. Danh sách đã được làm mới.' });
    const user = await User.findById(request.user).select('+password username email status');
    if (!user || user.status !== 'active') {
      return res.redirect('/admin/password-resets?error=' + encodeURIComponent('Tài khoản không còn hoạt động.'));
    }
    if (!isMailConfigured()) return res.redirect('/admin/password-resets?error=' + encodeURIComponent('SMTP chưa cấu hình; mật khẩu chưa được thay đổi.'));
    user.password = password;
    await user.save();
    await sendMail({
      to: user.email, subject: 'Mật khẩu mới cho tài khoản NEWGAME',
      text: 'Xin chào ' + user.username + ', mật khẩu mới của bạn là: ' + password + '. Hãy đăng nhập và đổi mật khẩu trong hồ sơ cá nhân.'
    });
    request.status = 'completed';
    request.completedAt = new Date();
    request.completedBy = req.user._id;
    await request.save();
    res.redirect('/admin/password-resets?message=' + encodeURIComponent('Đã gửi mật khẩu mới đến ' + user.email + '.'));
  } catch (error) {
    if (error.code === 'MAIL_NOT_CONFIGURED') {
      return res.redirect('/admin/password-resets?error=' + encodeURIComponent('SMTP chưa cấu hình; hãy cấu hình mail rồi thử lại.'));
    }
    next(error);
  }
};