const User = require('../models/User');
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
  return User.findById(userId).select('username email fullName avatar bio role created_at');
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

    if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) {
      const profile = await findProfile(req.user._id);
      return res.status(400).render('user/profile', {
        pageTitle: 'Chỉnh sửa hồ sơ',
        profile,
        error: 'Username phải dài 3–30 ký tự, chỉ gồm chữ, số và dấu gạch dưới.',
        success: null
      });
    }
    if (fullName.length > 60 || bio.length > 300) {
      const profile = await findProfile(req.user._id);
      return res.status(400).render('user/profile', {
        pageTitle: 'Chỉnh sửa hồ sơ',
        profile,
        error: 'Tên hiển thị tối đa 60 ký tự, giới thiệu tối đa 300 ký tự.',
        success: null
      });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      const profile = await findProfile(req.user._id);
      return res.status(400).render('user/profile', {
        pageTitle: 'Chỉnh sửa hồ sơ',
        profile,
        error: 'Email không hợp lệ.',
        success: null
      });
    }

    const duplicate = await User.findOne({
      _id: { $ne: req.user._id },
      $or: [{ username }, { email }]
    }).select('_id');
    if (duplicate) {
      const profile = await findProfile(req.user._id);
      return res.status(409).render('user/profile', {
        pageTitle: 'Chỉnh sửa hồ sơ',
        profile,
        error: 'Username hoặc email đã được sử dụng.',
        success: null
      });
    }

    await User.findByIdAndUpdate(req.user._id, { $set: { username, email, fullName, bio } }, {
      runValidators: true
    });

    if (sendJsonSuccess(req, res, {
      action: 'profile',
      username,
      email,
      fullName
    })) return;
    res.render('user/profile', {
      pageTitle: 'Chỉnh sửa hồ sơ',
      profile: await findProfile(req.user._id),
      error: null,
      success: 'Đã cập nhật thông tin cá nhân.'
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
