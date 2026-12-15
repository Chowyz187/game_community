const Post = require('../models/Post');
const Comment = require('../models/Comment');
const PostLike = require('../models/PostLike');
const SavedPost = require('../models/SavedPost');
const Report = require('../models/Report');
const media = require('../services/media.service');
const realtime = require('../services/realtime');

const PAGE_SIZE = 20;
const AUTHOR_FIELDS = 'username fullName avatar role';

function canView(post, user) {
  if (post.status === 'published' || user?.role === 'admin') return true;
  const authorId = post.author?._id || post.author;
  return Boolean(user && authorId && String(authorId) === String(user._id));
}

function notFound(res) {
  return res.status(404).send('Không tìm thấy bài viết.');
}

function redirectToPost(res, postId, hash = '') {
  return res.redirect(`/forum/${postId}${hash}`);
}

function isDuplicateKey(error) {
  return error && error.code === 11000;
}

function isAjax(req) {
  return req.get('x-requested-with') === 'XMLHttpRequest' ||
    req.get('accept')?.includes('application/json');
}

function ajaxSuccess(req, res, payload = {}) {
  if (isAjax(req)) return res.json({ ok: true, ...payload });
  return null;
}

exports.index = async (req, res) => {
  const requestedPage = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const filter = { status: 'published' };
  const search = String(req.query.q || '').trim().slice(0, 100);
  const sort = ['newest', 'oldest', 'likes', 'hot'].includes(req.query.sort)
    ? req.query.sort
    : 'newest';
  const sortMode = String(req.query.sortMode || '').trim();

  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const smartWords = escaped
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => `(?=.*${word})`)
      .join('');
    const smartRegex = new RegExp(smartWords, 'i');
    filter.$or = [
      { title: smartRegex },
      { content: smartRegex }
    ];
  }

  let posts = await Post.find(filter)
    .populate('author', AUTHOR_FIELDS)
    .lean();
  const postIds = posts.map((post) => post._id);
  const [commentCounts, likeCounts, likedPostIds, savedPostIds] = await Promise.all([
    Comment.aggregate([
      { $match: { post: { $in: postIds }, status: 'visible' } },
      { $group: { _id: '$post', count: { $sum: 1 } } }
    ]),
    PostLike.aggregate([
      { $match: { post: { $in: postIds } } },
      { $group: { _id: '$post', count: { $sum: 1 } } }
    ]),
    req.user ? PostLike.find({ post: { $in: postIds }, user: req.user._id }).select('post').lean() : [],
    req.user ? SavedPost.find({ post: { $in: postIds }, user: req.user._id }).select('post').lean() : []
  ]);
  const commentCountByPost = new Map(commentCounts.map((item) => [String(item._id), item.count]));
  const likeCountByPost = new Map(likeCounts.map((item) => [String(item._id), item.count]));
  const likedSet = new Set(likedPostIds.map((item) => String(item.post)));
  const savedSet = new Set(savedPostIds.map((item) => String(item.post)));

  for (const post of posts) {
    post.commentCount = commentCountByPost.get(String(post._id)) || 0;
    post.likeCount = likeCountByPost.get(String(post._id)) || 0;
    post.liked = likedSet.has(String(post._id));
    post.saved = savedSet.has(String(post._id));
  }

  posts.sort((a, b) => {
    if (sort === 'oldest') return new Date(a.created_at) - new Date(b.created_at);
    if (sort === 'likes') return b.likeCount - a.likeCount || new Date(b.created_at) - new Date(a.created_at);
    if (sort === 'hot') return b.commentCount - a.commentCount || b.likeCount - a.likeCount || new Date(b.created_at) - new Date(a.created_at);
    return new Date(b.created_at) - new Date(a.created_at);
  });

  const total = posts.length;
  const pages = Math.ceil(total / PAGE_SIZE);
  const page = pages ? Math.min(requestedPage, pages) : 1;
  posts = posts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  res.render('pages/forum/index', {
    pageTitle: 'Diễn đàn',
    posts,
    page,
    pages,
    total,
    search,
    sort,
    sortMode
  });
};

exports.newForm = (req, res) => {
  res.render('pages/forum/new', { pageTitle: 'Đăng bài mới', values: {}, error: null });
};

exports.create = async (req, res) => {
  const title = String(req.body?.title || '').trim();
  const content = String(req.body?.content || '').trim();
  const fail = (message) => res.status(400).render('pages/forum/new', {
    pageTitle: 'Đăng bài mới',
    error: message,
    values: { title, content }
  });

  if (req.uploadError) return fail(req.uploadError);
  if (!title || !content) return fail('Vui lòng nhập tiêu đề và nội dung.');
  if (title.length > 150 || content.length > 10000) {
    return fail('Tiêu đề tối đa 150 ký tự, nội dung tối đa 10.000 ký tự.');
  }

  let images;
  try {
    images = await media.uploadImages(req.files);
  } catch (error) {
    console.error('[FORUM UPLOAD]', error);
    return fail('Tải ảnh lên thất bại. Vui lòng kiểm tra cấu hình Cloudinary và thử lại.');
  }

  try {
    const post = await Post.create({
      author: req.user._id,
      title,
      content,
      images
    });
    realtime.changed(post._id);
    redirectToPost(res, post._id);
  } catch (error) {
    await media.deleteImages(images);
    throw error;
  }
};

exports.detail = async (req, res) => {
  const post = await Post.findById(req.params.id)
    .populate('author', AUTHOR_FIELDS)
    .lean();
  if (!post || !canView(post, req.user)) return notFound(res);

  const commentFilter = { post: post._id };
  if (req.user?.role !== 'admin') commentFilter.status = 'visible';

  const [commentDocuments, liked, saved, adminLiked] = await Promise.all([
    Comment.find(commentFilter)
      .sort({ created_at: 1 })
      .populate('author', AUTHOR_FIELDS)
      .lean(),
    req.user ? PostLike.exists({ post: post._id, user: req.user._id }) : null,
    req.user ? SavedPost.exists({ post: post._id, user: req.user._id }) : null,
    PostLike.exists({ post: post._id, byAdmin: true })
  ]);

  const commentsById = new Map();
  for (const comment of commentDocuments) {
    comment.replies = [];
    commentsById.set(String(comment._id), comment);
  }

  const comments = [];
  for (const comment of commentDocuments) {
    if (comment.parentComment) {
      const parent = commentsById.get(String(comment.parentComment));
      if (parent) parent.replies.push(comment);
    } else {
      comments.push(comment);
    }
  }
  const commentCount = comments.reduce((total, comment) => total + 1 + comment.replies.length, 0);

  res.render('pages/forum/detail', {
    pageTitle: post.title,
    post,
    comments,
    commentCount,
    liked: Boolean(liked),
    saved: Boolean(saved),
    adminLiked: Boolean(adminLiked),
    reported: req.query.reported === '1',
    shareUrl: `${req.protocol}://${req.get('host')}/forum/${post._id}`
  });
};

exports.toggleLike = async (req, res) => {
  const post = await Post.findOne({ _id: req.params.id, status: 'published' });
  if (!post) return notFound(res);

  const key = { post: post._id, user: req.user._id };
  const removed = await PostLike.findOneAndDelete(key);
  if (!removed) {
    try {
      await PostLike.updateOne(
        key,
        { $setOnInsert: { byAdmin: req.user.role === 'admin' } },
        { upsert: true }
      );
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
    }
  }

  const likeCount = await PostLike.countDocuments({ post: post._id });
  await Post.updateOne({ _id: post._id }, { likeCount }, { timestamps: false });
  realtime.changed(post._id);
  if (ajaxSuccess(req, res, {
    action: 'like',
    liked: !removed,
    likeCount
  })) return;
  redirectToPost(res, post._id);
};

exports.toggleSave = async (req, res) => {
  const key = { post: req.params.id, user: req.user._id };
  if (await SavedPost.findOneAndDelete(key)) {
    realtime.changed(req.params.id);
    if (ajaxSuccess(req, res, { action: 'save', saved: false })) return;
    return redirectToPost(res, req.params.id);
  }
  if (!await Post.exists({ _id: req.params.id, status: 'published' })) return notFound(res);

  try {
    await SavedPost.updateOne(key, { $setOnInsert: key }, { upsert: true });
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
  }
  realtime.changed(req.params.id);
  if (ajaxSuccess(req, res, { action: 'save', saved: true })) return;
  redirectToPost(res, req.params.id);
};

async function createComment(req, res, replyToId = null) {
  const post = await Post.findOne({ _id: req.params.id, status: 'published' });
  if (!post) return notFound(res);

  const content = String(req.body?.content || '').trim();
  if (content.length > 2000) return res.status(400).send('Bình luận tối đa 2.000 ký tự.');
  let parentComment = null;
  if (replyToId) {
    const target = await Comment.findOne({
      _id: replyToId,
      post: post._id,
      status: 'visible'
    }).select('_id parentComment');
    if (!target) return res.status(404).send('Không tìm thấy bình luận cần trả lời.');

    parentComment = target.parentComment || target._id;
    if (target.parentComment && !await Comment.exists({
      _id: parentComment,
      post: post._id,
      status: 'visible'
    })) {
      return res.status(404).send('Không tìm thấy bình luận cần trả lời.');
    }
  }

  if (content) {
    const comment = await Comment.create({
      post: post._id,
      author: req.user._id,
      parentComment,
      content
    });
    realtime.changed(post._id);
    if (ajaxSuccess(req, res, {
      action: 'comment',
      replyTo: parentComment ? String(parentComment) : null
    })) return;
    return redirectToPost(res, post._id, `#comment-${parentComment || comment._id}`);
  }
  if (ajaxSuccess(req, res, { action: 'comment', content: '' })) return;
  redirectToPost(res, post._id, parentComment ? `#comment-${parentComment}` : '#comments');
}

exports.addComment = (req, res) => createComment(req, res);
exports.addReply = (req, res) => createComment(req, res, req.params.commentId);

exports.report = async (req, res) => {
  const post = await Post.findOne({ _id: req.params.id, status: 'published' });
  if (!post) return notFound(res);

  const reason = String(req.body?.reason || '').trim();
  if (!reason || reason.length > 500) {
    return res.status(400).send('Lý do báo cáo phải có từ 1 đến 500 ký tự.');
  }

  const reportKey = { post: post._id, reporter: req.user._id, status: 'pending' };
  try {
    await Report.updateOne(reportKey, { $set: { reason } }, { upsert: true });
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
    await Report.updateOne(reportKey, { $set: { reason } });
  }
  realtime.listChanged();
  if (ajaxSuccess(req, res, { action: 'report', reported: true })) return;
  res.redirect(`/forum/${post._id}?reported=1`);
};

exports.mine = async (req, res) => {
  const [posts, likedPosts, saved] = await Promise.all([
    Post.find({ author: req.user._id })
      .sort({ created_at: -1 })
      .populate('author', AUTHOR_FIELDS)
      .lean(),
    PostLike.find({ user: req.user._id })
      .sort({ created_at: -1 })
      .populate({ path: 'post', populate: { path: 'author', select: AUTHOR_FIELDS } })
      .lean(),
    SavedPost.find({ user: req.user._id })
      .sort({ created_at: -1 })
      .populate({ path: 'post', populate: { path: 'author', select: AUTHOR_FIELDS } })
      .lean()
  ]);

  const liked = likedPosts.map((item) => item.post)
    .filter((post) => post && canView(post, req.user));
  const favorites = saved.map((item) => item.post)
    .filter((post) => post && canView(post, req.user));
  res.render('pages/forum/me', {
    pageTitle: 'Cá nhân',
    posts,
    liked,
    favorites
  });
};
