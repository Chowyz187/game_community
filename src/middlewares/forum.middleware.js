const mongoose = require('mongoose');
const multer = require('multer');

exports.locals = (req, res, next) => {
  res.locals.me = req.user || null;
  res.locals.isAdmin = req.user?.role === 'admin';
  next();
};

exports.requireLogin = (req, res, next) => {
  if (!req.user) return res.redirect('/auth/login');
  next();
};

exports.requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).render('errors/403', { pageTitle: '403 - Forbidden' });
  }
  next();
};

exports.sameOrigin = (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();

  const site = req.get('sec-fetch-site');
  if (site && !['same-origin', 'none'].includes(site)) {
    return res.status(403).send('Yêu cầu không hợp lệ.');
  }

  const origin = req.get('origin');
  if (origin && origin !== 'null') {
    let originHost;
    try {
      originHost = new URL(origin).host;
    } catch {
      return res.status(403).send('Yêu cầu không hợp lệ.');
    }
    if (originHost !== req.get('host')) {
      return res.status(403).send('Yêu cầu không hợp lệ.');
    }
  }

  next();
};

exports.validId = (req, res, next, value) => {
  if (!mongoose.isValidObjectId(value)) return res.status(404).send('Không tìm thấy.');
  next();
};

const uploadImages = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 4 },
  fileFilter: (req, file, callback) => {
    if (/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) return callback(null, true);
    callback(new Error('Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF.'));
  }
}).array('images', 4);

exports.uploadImages = (req, res, next) => {
  uploadImages(req, res, (error) => {
    if (error) {
      req.uploadError = error instanceof multer.MulterError
        ? 'Tối đa 4 ảnh, mỗi ảnh không quá 5 MB.'
        : error.message;
    }
    next();
  });
};
