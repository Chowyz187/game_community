const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const userSchema = new mongoose.Schema({
  username: {
    type: String, required: true, trim: true, minlength: 3, maxlength: 30,
    unique: true, match: /^[a-zA-Z0-9_]+$/
  },
  email: { type: String, required: true, trim: true, lowercase: true, unique: true },
  pendingEmail: { type: String, trim: true, lowercase: true, default: null },
  googleId: { type: String, unique: true, sparse: true, default: undefined },
  password: { type: String, required: true, minlength: 5, select: false },
  fullName: { type: String, trim: true, maxlength: 60, default: '' },
  avatar: {
    url: { type: String, default: '' },
    publicId: { type: String, default: '' }
  },
  bio: { type: String, maxlength: 300, default: '' },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  isEmailVerified: { type: Boolean, default: false },
  siteEmailVerified: { type: Boolean, default: false },
  // true khi vừa đăng ký bằng email và chưa bấm nút xác nhận trong thư; chặn đăng nhập
  emailVerificationPending: { type: Boolean, default: false },
  verificationSentAt: { type: Date, default: null },
  status: { type: String, enum: ['active', 'disabled'], default: 'active' },
  lastLoginAt: { type: Date, default: null }
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
});

userSchema.methods.comparePassword = function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

module.exports = mongoose.model('User', userSchema);
