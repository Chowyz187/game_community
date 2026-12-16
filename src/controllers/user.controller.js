const User = require('../models/User');
const jwt = require('jsonwebtoken');
const { sendMail } = require('../services/mail.service');
const cloudinary = require('../config/cloudinary');

function uploadBuffer(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'game-community/avatars',
        resource_type: 'image',
        transformation: [{ width: 500, height: 500, crop: 'fill', gravity: 'face' }]
      },
      (error, result) => error ? reject(error) : resolve(result)
    );
    stream.end(buffer);
  });
}

async function findProfile(userId) {
  return User.findById(userId).select('username email pendingEmail fullName avatar bio role created_at');
}

function isAjax(req) {
  return req.get('x-requested-with') === 'XMLHttpRequest' ||
    req.get('accept')?.includes('application/json');
}

function sendJsonSuccess(req, res, payload) {
  if (isAjax(req)) {
    res.json({ ok: true, ...payload });
    return true;
  }
  return false;
}

exports.showProfile = async (req, res, next) => {
  try {
    const profile = await findProfile(req.user._id);
    if (!profile) return res.redirect('/auth/logout');

    res.render('user/profile', {
      pageTitle: 'Chỉnh sửa hồ sơ',
      profile,
      error: null,
      success: null
    });
  } catch (error) {
    next(error);
  }
};

exports.updateProfile = async (req, res, next) => {
  try {
    const fullName = String(req.body.fullName || '').trim();
    const bio = String(req.body.bio || '').trim();
    const username = String(req.body.username || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const showError = async (status, message) => {
      if (isAjax(req)) return res.status(status).json({ ok: false, message });
      return res.status(status).render('user/profile', {
        pageTitle: 'Chỉnh sửa hồ sơ',
        profile: await findProfile(req.user._id),
        error: message,
        success: null
      });
    };

    if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) return showError(400, 'Username phải dài 3–30 ký tự, chỉ gồm chữ, số và dấu gạch dưới.');
    if (fullName.length > 60 || bio.length > 300) return showError(400, 'Tên hiển thị tối đa 60 ký tự, giới thiệu tối đa 300 ký tự.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showError(400, 'Email không hợp lệ.');

    const duplicateUsername = await User.findOne({ _id: { $ne: req.user._id }, username }).select('_id');
    if (duplicateUsername) return showError(409, 'Username đã được sử dụng.');
    const emailChanged = email !== req.user.email;
    if (emailChanged && await User.exists({ _id: { $ne: req.user._id }, email })) return showError(409, 'Email đã được sử dụng.');

    const user = await User.findById(req.user._id);
    if (!user) return res.redirect('/auth/logout');
    user.username = username;
    user.fullName = fullName;
    user.bio = bio;
    if (emailChanged) user.pendingEmail = email;
    await user.save();

    let message = 'Đã cập nhật thông tin cá nhân.';
    if (emailChanged) {
      const token = jwt.sign({ sub: user._id.toString(), email, purpose: 'change-email' }, process.env.JWT_SECRET, { expiresIn: '24h' });
      const baseUrl = (process.env.APP_BASE_URL || req.protocol + '://' + req.get('host')).replace(/\/$/, '');
      const verifyUrl = baseUrl + '/auth/verify-email-change?token=' + encodeURIComponent(token);
      try {
        await sendMail({
          to: email,
          subject: 'Xác minh email mới cho tài khoản NEWGAME',
          text: 'Bạn vừa yêu cầu đổi email NEWGAME. Mở liên kết sau trong 24 giờ để xác minh và hoàn tất: ' + verifyUrl
        });
      } catch (mailError) {
        user.pendingEmail = null;
        await user.save();
        return showError(503, 'Không gửi được email xác minh. Hãy kiểm tra cấu hình email rồi thử lại.');
      }
      message = 'Đã gửi thư xác minh đến ' + email + '. Email tài khoản chỉ đổi sau khi bấm liên kết xác minh.';
    }

    if (sendJsonSuccess(req, res, { action: 'profile', username, email: user.email, fullName, message })) return;
    return res.render('user/profile', {
      pageTitle: 'Chỉnh sửa hồ sơ',
      profile: await findProfile(req.user._id),
      error: null,
      success: message
    });
  } catch (error) {
    next(error);
  }
};
exports.updateAvatar = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).render('user/profile', {
        pageTitle: 'Chỉnh sửa hồ sơ',
        profile: await findProfile(req.user._id),
        error: 'Vui lòng chọn ảnh JPG, PNG hoặc WEBP.',
        success: null
      });
    }

    if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY ||
        !process.env.CLOUDINARY_API_SECRET) {
      return res.status(503).render('user/profile', {
        pageTitle: 'Chỉnh sửa hồ sơ',
        profile: await findProfile(req.user._id),
        error: 'Chức năng tải ảnh chưa được cấu hình. Vui lòng liên hệ quản trị viên.',
        success: null
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) return res.redirect('/auth/logout');

    const uploaded = await uploadBuffer(req.file.buffer);
    const oldPublicId = user.avatar?.publicId;
    user.avatar = {
      url: uploaded.secure_url,
      publicId: uploaded.public_id
    };
    await user.save();

    if (oldPublicId && oldPublicId !== uploaded.public_id) {
      cloudinary.uploader.destroy(oldPublicId).catch((error) => {
        console.error('[CLOUDINARY] Không xóa được avatar cũ:', error.message);
      });
    }

    if (sendJsonSuccess(req, res, {
      action: 'avatar',
      avatarUrl: user.avatar.url
    })) return;
    res.render('user/profile', {
      pageTitle: 'Chỉnh sửa hồ sơ',
      profile: await findProfile(req.user._id),
      error: null,
      success: 'Đã cập nhật ảnh đại diện.'
    });
  } catch (error) {
    next(error);
  }
};

exports.updatePassword = async (req, res, next) => {
  try {
    const currentPassword = String(req.body.currentPassword || '');
    const newPassword = String(req.body.newPassword || '');
    const confirmPassword = String(req.body.confirmPassword || '');
    const profile = await findProfile(req.user._id);
    const user = await User.findById(req.user._id).select('+password');

    if (!user) return res.redirect('/auth/logout');
    if (!(await user.comparePassword(currentPassword))) {
      return res.status(401).render('user/profile', {
        pageTitle: 'Chỉnh sửa hồ sơ',
        profile,
        error: 'Mật khẩu hiện tại không chính xác.',
        success: null
      });
    }
    if (newPassword.length < 8 || newPassword.length > 72) {
      return res.status(400).render('user/profile', {
        pageTitle: 'Chỉnh sửa hồ sơ',
        profile,
        error: 'Mật khẩu mới phải từ 8 đến 72 ký tự.',
        success: null
      });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).render('user/profile', {
        pageTitle: 'Chỉnh sửa hồ sơ',
        profile,
        error: 'Mật khẩu xác nhận không khớp.',
        success: null
      });
    }

    user.password = newPassword;
    await user.save();
    if (sendJsonSuccess(req, res, { action: 'password' })) return;
    res.render('user/profile', {
      pageTitle: 'Chỉnh sửa hồ sơ',
      profile: await findProfile(req.user._id),
      error: null,
      success: 'Đã đổi mật khẩu thành công.'
    });
  } catch (error) {
    next(error);
  }
};
