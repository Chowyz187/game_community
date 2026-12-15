const mongoose = require('mongoose');
const Review = require('../models/Review');
const ReviewLike = require('../models/ReviewLike');
const ReviewComment = require('../models/ReviewComment');
const ReviewReport = require('../models/ReviewReport');
const Game = require('../models/Game');

function isAjax(req) {
  return req.get('x-requested-with') === 'XMLHttpRequest' ||
    req.get('accept')?.includes('application/json');
}

async function refreshGameRating(gameId) {
  const aggregate = await Review.aggregate([
    { $match: { game: gameId, status: 'visible' } },
    { $group: { _id: '$game', average: { $avg: '$rating' }, count: { $sum: 1 } } }
  ]);
  const stats = aggregate[0] || { average: 0, count: 0 };
  await Game.updateOne({ _id: gameId }, {
    $set: {
      averageRating: Math.round(stats.average * 10) / 10,
      reviewCount: stats.count
    }
  });
}

exports.index = async (req, res, next) => {
  try {
    const keyword = String(req.query.q || '').trim().slice(0, 80);
    const statusFilter = ['visible', 'hidden'].includes(req.query.status) ? req.query.status : '';
    const ratingFilter = ['high', 'medium', 'low'].includes(req.query.rating) ? req.query.rating : '';
    const dateSort = req.query.date === 'oldest' ? 1 : -1;
    const filter = {};
    if (statusFilter) filter.status = statusFilter;
    if (ratingFilter === 'high') filter.rating = { $gte: 8 };
    if (ratingFilter === 'medium') filter.rating = { $gte: 5, $lt: 8 };
    if (ratingFilter === 'low') filter.rating = { $lt: 5 };

    if (keyword) {
      const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const [games, users] = await Promise.all([
        Game.find({ title: new RegExp(escaped, 'i') }).distinct('_id'),
        require('../models/User').find({
          $or: [{ username: new RegExp(escaped, 'i') }, { fullName: new RegExp(escaped, 'i') }]
        }).distinct('_id')
      ]);
      filter.$or = [
        { content: new RegExp(escaped, 'i') },
        { game: { $in: games } },
        { user: { $in: users } }
      ];
    }

    const reportStatus = ['pending', 'resolved', 'dismissed', 'all'].includes(req.query.reportStatus)
      ? req.query.reportStatus : 'pending';
    const reportFilter = reportStatus === 'all' ? {} : { status: reportStatus };
    const [reviews, reports, total] = await Promise.all([
      Review.find(filter).sort({ created_at: dateSort }).limit(100)
        .populate('game', 'title slug').populate('user', 'username').lean(),
      ReviewReport.find(reportFilter).sort({ created_at: -1 }).limit(100)
        .populate({ path: 'review', populate: [
          { path: 'game', select: 'title slug' }, { path: 'user', select: 'username' }
        ] })
        .populate('reporter', 'username').populate('handledBy', 'username').lean(),
      Review.countDocuments(filter)
    ]);
    res.render('admin/reviews/index', {
      pageTitle: 'Quản lý đánh giá game', adminActive: 'reviews',
      reviews, reports, total, keyword, statusFilter, ratingFilter,
      dateSort: dateSort === 1 ? 'oldest' : 'newest', reportStatus
    });
  } catch (error) { next(error); }
};

exports.setStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const status = req.body?.status;
    if (!mongoose.isValidObjectId(id) || !['visible', 'hidden'].includes(status)) {
      return res.status(400).send('Yêu cầu không hợp lệ.');
    }

    const review = await Review.findByIdAndUpdate(id, { status }, { new: true });
    if (!review) return res.status(404).send('Không tìm thấy đánh giá.');
    await refreshGameRating(review.game);
    if (isAjax(req)) return res.json({ ok: true, action: 'review-status', status });
    res.redirect('/admin/reviews');
  } catch (error) {
    next(error);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const review = await Review.findByIdAndDelete(req.params.id);
    if (review) {
      await Promise.all([
        ReviewLike.deleteMany({ review: review._id }),
        ReviewComment.deleteMany({ review: review._id }),
        ReviewReport.deleteMany({ review: review._id })
      ]);
      await refreshGameRating(review.game);
    }
    if (isAjax(req)) return res.json({ ok: true, action: 'review-delete' });
    res.redirect('/admin/reviews');
  } catch (error) {
    next(error);
  }
};

exports.resolveReport = async (req, res, next) => {
  try {
    const status = req.body?.status;
    if (!['resolved', 'dismissed'].includes(status)) {
      return res.status(400).send('Trạng thái báo cáo không hợp lệ.');
    }
    await ReviewReport.updateOne(
      { _id: req.params.reportId, status: 'pending' },
      { $set: { status, handledBy: req.user._id, handledAt: new Date() } }
    );
    if (isAjax(req)) return res.json({ ok: true, action: 'review-report-status', status });
    res.redirect('/admin/reviews');
  } catch (error) {
    next(error);
  }
};
