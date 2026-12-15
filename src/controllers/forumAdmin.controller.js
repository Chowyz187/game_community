const Post = require('../models/Post');
const User = require('../models/User');
const Comment = require('../models/Comment');
const PostLike = require('../models/PostLike');
const SavedPost = require('../models/SavedPost');
const Report = require('../models/Report');
const media = require('../services/media.service');
const realtime = require('../services/realtime');

const PAGE_SIZE = 20;
const REPORT_PAGE_SIZE = 20;
const COMMENT_PAGE_SIZE = 20;

async function closeReports(postId, status, adminId) {
  return Report.updateMany(
    { post: postId, status: 'pending' },
    { status, handledBy: adminId, handledAt: new Date() }
  );
}

function isAjax(req) {
  return req.get('x-requested-with') === 'XMLHttpRequest' ||
    req.get('accept')?.includes('application/json');
}

exports.dashboard = async (req, res) => {
  const requestedPage = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const requestedReportPage = Math.max(1, Number.parseInt(req.query.reportPage, 10) || 1);
  const requestedCommentPage = Math.max(1, Number.parseInt(req.query.commentPage, 10) || 1);
  const status = ['published', 'hidden'].includes(req.query.status) ? req.query.status : '';
  const keyword = String(req.query.q || '').trim().slice(0, 80);
  const dateSort = req.query.date === 'oldest' ? 1 : -1;
  const filter = status ? { status } : {};
  if (keyword) {
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    const authors = await User.find({
      $or: [{ username: regex }, { fullName: regex }]
    }).distinct('_id');
    filter.$or = [{ title: regex }, { content: regex }, { author: { $in: authors } }];
  }
  const reportStatus = ['pending', 'resolved', 'dismissed', 'all'].includes(req.query.reportStatus)
    ? req.query.reportStatus
    : 'pending';
  const reportFilter = reportStatus === 'all' ? {} : { status: reportStatus };
  const commentStatus = ['visible', 'hidden', 'all'].includes(req.query.commentStatus)
    ? req.query.commentStatus
    : 'all';
  const commentFilter = commentStatus === 'all' ? {} : { status: commentStatus };

  const [reportTotal, postTotal, commentTotal] = await Promise.all([
    Report.countDocuments(reportFilter),
    Post.countDocuments(filter),
    Comment.countDocuments(commentFilter)
  ]);
  const reportPages = Math.ceil(reportTotal / REPORT_PAGE_SIZE);
  const postPages = Math.ceil(postTotal / PAGE_SIZE);
  const commentPages = Math.ceil(commentTotal / COMMENT_PAGE_SIZE);
  const reportPage = reportPages ? Math.min(requestedReportPage, reportPages) : 1;
  const page = postPages ? Math.min(requestedPage, postPages) : 1;
  const commentPage = commentPages ? Math.min(requestedCommentPage, commentPages) : 1;

  const [reports, posts, comments] = await Promise.all([
    Report.find(reportFilter)
      .sort({ created_at: reportStatus === 'pending' ? 1 : -1 })
      .skip((reportPage - 1) * REPORT_PAGE_SIZE)
      .limit(REPORT_PAGE_SIZE)
      .populate('post', 'title status')
      .populate('reporter', 'username')
      .lean(),
    Post.find(filter)
      .sort({ created_at: dateSort })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .populate('author', 'username fullName avatar')
      .lean(),
    Comment.find(commentFilter)
      .sort({ created_at: -1 })
      .skip((commentPage - 1) * COMMENT_PAGE_SIZE)
      .limit(COMMENT_PAGE_SIZE)
      .populate('author', 'username role')
      .populate('post', 'title')
      .populate('parentComment', 'content')
      .lean()
  ]);
  const postIds = posts.map((post) => post._id);
  const [likeCounts, commentCounts] = await Promise.all([
    PostLike.aggregate([
      { $match: { post: { $in: postIds } } },
      { $group: { _id: '$post', count: { $sum: 1 } } }
    ]),
    Comment.aggregate([
      { $match: { post: { $in: postIds }, status: 'visible' } },
      { $group: { _id: '$post', count: { $sum: 1 } } }
    ])
  ]);
  const likeCountByPost = new Map(likeCounts.map((item) => [String(item._id), item.count]));
  const commentCountByPost = new Map(commentCounts.map((item) => [String(item._id), item.count]));
  for (const post of posts) {
    post.likeCount = likeCountByPost.get(String(post._id)) || 0;
    post.commentCount = commentCountByPost.get(String(post._id)) || 0;
  }

  res.render('pages/forum/admin', {
    pageTitle: 'Quản lý diễn đàn',
    adminActive: 'forum',
    reports,
    posts,
    comments,
    status,
    keyword,
    dateSort: dateSort === 1 ? 'oldest' : 'newest',
    reportStatus,
    commentStatus,
    page,
    pages: postPages,
    reportPage,
    reportPages,
    reportTotal,
    commentPage,
    commentPages,
    commentTotal
  });
};

exports.setPostStatus = async (req, res) => {
  const status = req.body?.status;
  if (!['published', 'hidden'].includes(status)) {
    return res.status(400).send('Trạng thái bài viết không hợp lệ.');
  }

  const post = await Post.findByIdAndUpdate(req.params.id, { status });
  if (!post) return res.status(404).send('Không tìm thấy bài viết.');
  if (status === 'hidden') await closeReports(post._id, 'resolved', req.user._id);
  realtime.changed(post._id);
  if (isAjax(req)) return res.json({ ok: true, action: 'post-status', status });
  res.redirect('/forum/admin');
};

exports.deletePost = async (req, res) => {
  const post = await Post.findByIdAndDelete(req.params.id);
  if (post) {
    const filter = { post: post._id };
    await Promise.all([
      Comment.deleteMany(filter),
      PostLike.deleteMany(filter),
      SavedPost.deleteMany(filter),
      Report.deleteMany(filter),
      media.deleteImages(post.images)
    ]);
    realtime.changed(post._id);
  }
  if (isAjax(req)) return res.json({ ok: true, action: 'post-delete' });
  res.redirect('/forum/admin');
};

exports.dismissReport = async (req, res) => {
  await Report.updateOne(
    { _id: req.params.id, status: 'pending' },
    { status: 'dismissed', handledBy: req.user._id, handledAt: new Date() }
  );
  realtime.listChanged();
  if (isAjax(req)) return res.json({ ok: true, action: 'report-dismiss' });
  res.redirect('/forum/admin');
};

exports.setCommentStatus = async (req, res) => {
  const status = req.body?.status;
  if (!['visible', 'hidden'].includes(status)) {
    return res.status(400).send('Trạng thái bình luận không hợp lệ.');
  }

  const comment = await Comment.findByIdAndUpdate(req.params.id, { status });
  if (comment) realtime.changed(comment.post);
  if (isAjax(req)) return res.json({ ok: true, action: 'comment-status', status });
  res.redirect(comment ? `/forum/admin?commentStatus=${status}` : '/forum/admin');
};

exports.deleteComment = async (req, res) => {
  const comment = await Comment.findByIdAndDelete(req.params.id);
  if (comment) {
    if (!comment.parentComment) {
      await Comment.deleteMany({ parentComment: comment._id });
    }
    realtime.changed(comment.post);
  }
  if (isAjax(req)) return res.json({ ok: true, action: 'comment-delete' });
  res.redirect('/forum/admin?commentStatus=all');
};
