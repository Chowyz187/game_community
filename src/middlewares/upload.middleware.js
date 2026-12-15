const multer = require('multer');

const uploadAvatar = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, callback) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.mimetype)) {
      return callback(new Error('Ảnh đại diện chỉ hỗ trợ JPG, PNG hoặc WEBP.'));
    }
    callback(null, true);
  }
});

exports.processAvatarUpload = (req, res, next) => {
  uploadAvatar.single('avatar')(req, res, (error) => {
    if (error) {
      error.status = 400;
      return next(error);
    }
    next();
  });
};

const uploadGameImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, callback) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowed.includes(file.mimetype)) {
      return callback(new Error('Ảnh game chỉ hỗ trợ JPG, PNG, WEBP hoặc GIF.'));
    }
    callback(null, true);
  }
});

exports.processGameCoverUpload = (req, res, next) => {
  uploadGameImage.single('coverImageFile')(req, res, (error) => {
    if (error) {
      error.status = 400;
      return next(error);
    }
    next();
  });
};
