const mongoose = require('mongoose');
const User = require('../models/User');
const Post = require('../models/Post');
const Report = require('../models/Report');
const Comment = require('../models/Comment');
const Review = require('../models/Review');
const Game = require('../models/Game');
const Visit = require('../models/Visit');
const PostLike = require('../models/PostLike');
const SavedPost = require('../models/SavedPost');
const ReviewLike = require('../models/ReviewLike');
const ReviewComment = require('../models/ReviewComment');
const ReviewReport = require('../models/ReviewReport');
const PasswordResetRequest = require('../models/PasswordResetRequest');

function isAjax(req) {
  return req.get('x-requested-with') === 'XMLHttpRequest' ||
    req.get('accept')?.includes('application/json');
}

function ajaxJson(req, res, payload) {
  if (isAjax(req)) {
    res.json({ ok: true, ...payload });
    return true;
  }
  return false;
}

function getLastSevenDays() {
  const labels = [];
  const keys = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - offset);
    labels.push(date.toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit' }));
    keys.push(date.toISOString().slice(0, 10));
  }
  return { labels, keys };
}

async function groupVisitsByDay() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 6);
  const rows = await Visit.aggregate([
    { $match: { created_at: { $gte: start } } },
    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$created_at' } }, count: { $sum: 1 } } }
  ]);
  const counts = new Map(rows.map((row) => [row._id, row.count]));
  const { labels, keys } = getLastSevenDays();
  return { labels, values: keys.map((key) => counts.get(key) || 0) };
}

async function groupUsersByDay() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 6);
  const rows = await User.aggregate([
    { $match: { created_at: { $gte: start } } },
    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$created_at' } }, count: { $sum: 1 } } }
  ]);
  const counts = new Map(rows.map((row) => [row._id, row.count]));
  const { labels, keys } = getLastSevenDays();
  return { labels, values: keys.map((key) => counts.get(key) || 0) };
}

exports.dashboard = async (req, res, next) => {
  try {
    const [
      totalUsers,
      activeUsers,
      disabledUsers,
      adminCount,
      totalPosts,
      publishedPosts,
      hiddenPosts,
      pendingReports,
      pendingPasswordResets,
      reports,
      totalComments,
      visibleComments,
      totalReviews,
      visibleReviews,
      totalGames,
      visitStats,
      userStats
    ] = await Promise.all([
      User.countDocuments({ role: 'user' }),
      User.countDocuments({ role: 'user', status: 'active' }),
      User.countDocuments({ role: 'user', status: 'disabled' }),
      User.countDocuments({ role: 'admin', status: 'active' }),
      Post.countDocuments(),
      Post.countDocuments({ status: 'published' }),
      Post.countDocuments({ status: 'hidden' }),
      Report.countDocuments({ status: 'pending' }),
      PasswordResetRequest.countDocuments({ status: 'pending' }),
      Report.find({ status: 'pending' })
        .sort({ created_at: 1 })
        .limit(5)
        .populate('post', 'title status')
        .populate('reporter', 'username')
        .lean(),
      Comment.countDocuments(),
      Comment.countDocuments({ status: 'visible' }),
      Review.countDocuments(),
      Review.countDocuments({ status: 'visible' }),
      Game.countDocuments({ status: 'published' }),
      groupVisitsByDay(),
      groupUsersByDay()
    ]);

    res.render('admin/dashboard', {
      pageTitle: 'Trang quản trị',
      adminActive: 'dashboard',
      stats: {
        totalUsers,
        activeUsers,
        disabledUsers,
        adminCount,
        totalPosts,
        publishedPosts,
        hiddenPosts,
        pendingReports,
        pendingPasswordResets,
        totalComments,
        visibleComments,
        totalReviews,
        visibleReviews,
        totalGames
      },
      reports,
      visitStats,
      userStats
    });
  } catch (error) {
    next(error);
  }
};

exports.listUsers = async (req, res, next) => {
  try {
    const requestedPage = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = 15;
    const keyword = String(req.query.q || '').trim().slice(0, 80);
    const roleFilter = ['user', 'admin'].includes(req.query.role) ? req.query.role : '';
    const statusFilter = ['active', 'disabled'].includes(req.query.status) ? req.query.status : '';
    const dateSort = req.query.date === 'oldest' ? 1 : -1;
    const filter = {};

    if (keyword) {
      const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ username: regex }, { email: regex }, { fullName: regex }];
    }
    if (roleFilter) filter.role = roleFilter;
    if (statusFilter) filter.status = statusFilter;

    const total = await User.countDocuments(filter);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(requestedPage, totalPages);
    const users = await User.find(filter)
      .select('username email fullName avatar role status created_at lastLoginAt')
      .sort({ created_at: dateSort })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    res.render('admin/users/index', {
      pageTitle: 'Quản lý tài khoản',
      adminActive: 'users',
      users,
      keyword,
      roleFilter,
      statusFilter,
      dateSort: dateSort === 1 ? 'oldest' : 'newest',
      page,
      totalPages,
      total,
      currentAdminId: req.user._id.toString(),
      message: String(req.query.message || '')
    });
  } catch (error) {
    next(error);
  }
};

exports.updateUserRole = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!mongoose.isValidObjectId(id) || !['user', 'admin'].includes(role)) {
      return res.status(400).send('Yêu cầu không hợp lệ.');
    }
    if (id === req.user._id.toString()) {
      return res.status(400).send('Không thể tự thay đổi quyền của chính mình.');
    }

    const target = await User.findById(id);
    if (!target) return res.status(404).send('Không tìm thấy tài khoản.');

    if (target.role === 'admin' && role === 'user' && target.status === 'active') {
      const activeAdmins = await User.countDocuments({ role: 'admin', status: 'active' });
      if (activeAdmins <= 1) {
        return res.status(400).send('Không thể hạ quyền Admin đang hoạt động cuối cùng.');
      }
    }

    target.role = role;
    await target.save();
    if (ajaxJson(req, res, { action: 'role', role })) return;
    res.redirect('/admin/users?message=' + encodeURIComponent('Đã cập nhật quyền tài khoản.'));
  } catch (error) {
    next(error);
  }
};

exports.toggleUserStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).send('ID không hợp lệ.');
    if (id === req.user._id.toString()) {
      return res.status(400).send('Không thể tự khóa tài khoản đang sử dụng.');
    }

    const target = await User.findById(id);
    if (!target) return res.status(404).send('Không tìm thấy tài khoản.');

    if (target.role === 'admin' && target.status === 'active') {
      const activeAdmins = await User.countDocuments({ role: 'admin', status: 'active' });
      if (activeAdmins <= 1) {
        return res.status(400).send('Không thể khóa Admin đang hoạt động cuối cùng.');
      }
    }

    target.status = target.status === 'active' ? 'disabled' : 'active';
    await target.save();
    if (ajaxJson(req, res, { action: 'status', status: target.status })) return;
    res.redirect('/admin/users?message=' + encodeURIComponent('Đã cập nhật trạng thái tài khoản.'));
  } catch (error) {
    next(error);
  }
};

exports.updateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).send('ID tài khoản không hợp lệ.');
    if (id === req.user._id.toString()) return res.status(400).send('Không thể đổi thông tin tài khoản đang đăng nhập tại đây.');

    const username = String(req.body.username || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const fullName = String(req.body.fullName || '').trim();
    const role = ['user', 'admin'].includes(req.body.role) ? req.body.role : 'user';
    const status = ['active', 'disabled'].includes(req.body.status) ? req.body.status : 'active';
    const password = String(req.body.password || '');

    if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) {
      return res.status(400).send('Username phải dài 3–30 ký tự, chỉ gồm chữ, số và dấu gạch dưới.');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).send('Email không hợp lệ.');
    }
    if (fullName.length > 60) return res.status(400).send('Tên hiển thị tối đa 60 ký tự.');
    if (password && (password.length < 5 || password.length > 72)) {
      return res.status(400).send('Mật khẩu phải từ 5 đến 72 ký tự.');
    }

    const target = await User.findById(id);
    if (!target) return res.status(404).send('Không tìm thấy tài khoản.');

    const duplicate = await User.findOne({
      _id: { $ne: id },
      $or: [{ username }, { email }]
    }).select('_id');
    if (duplicate) return res.status(409).send('Username hoặc email đã được sử dụng.');

    target.username = username;
    target.email = email;
    target.fullName = fullName;
    target.role = role;
    target.status = status;
    if (password) target.password = password;
    await target.save();

    if (ajaxJson(req, res, { action: 'update', passwordChanged: Boolean(password) })) return;
    res.redirect('/admin/users?message=' + encodeURIComponent('Đã cập nhật tài khoản.'));
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).send('Username hoặc email đã được sử dụng.');
    }
    next(error);
  }
};

exports.deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).send('ID tài khoản không hợp lệ.');
    if (id === req.user._id.toString()) return res.status(400).send('Không thể xóa tài khoản đang đăng nhập.');

    const target = await User.findById(id);
    if (!target) return res.status(404).send('Không tìm thấy tài khoản.');

    if (target.role === 'admin' && target.status === 'active') {
      const activeAdmins = await User.countDocuments({ role: 'admin', status: 'active' });
      if (activeAdmins <= 1) return res.status(400).send('Không thể xóa Admin đang hoạt động cuối cùng.');
    }

    const posts = await Post.find({ author: target._id }).select('_id');
    const postIds = posts.map((post) => post._id);
    const reviews = await Review.find({ user: target._id }).select('_id');
    const reviewIds = reviews.map((review) => review._id);

    await Promise.all([
      Post.deleteMany({ author: target._id }),
      Comment.deleteMany({ author: target._id }),
      Comment.deleteMany({ post: { $in: postIds } }),
      PostLike.deleteMany({ $or: [{ user: target._id }, { post: { $in: postIds } }] }),
      SavedPost.deleteMany({ $or: [{ user: target._id }, { post: { $in: postIds } }] }),
      Report.deleteMany({ $or: [{ reporter: target._id }, { post: { $in: postIds } }] }),
      Review.deleteMany({ user: target._id }),
      ReviewLike.deleteMany({ $or: [{ user: target._id }, { review: { $in: reviewIds } }] }),
      ReviewComment.deleteMany({ $or: [{ user: target._id }, { review: { $in: reviewIds } }] }),
      ReviewReport.deleteMany({ $or: [{ reporter: target._id }, { review: { $in: reviewIds } }] }),
      target.deleteOne()
    ]);

    if (ajaxJson(req, res, { action: 'delete' })) return;
    res.redirect('/admin/users?message=' + encodeURIComponent('Đã xóa tài khoản vĩnh viễn.'));
  } catch (error) {
    next(error);
  }
};
