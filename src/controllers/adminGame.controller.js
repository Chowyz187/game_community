const mongoose = require('mongoose');
const Game = require('../models/Game');
const GameTopic = require('../models/GameTopic');
const Review = require('../models/Review');
const ReviewLike = require('../models/ReviewLike');
const ReviewComment = require('../models/ReviewComment');
const ReviewReport = require('../models/ReviewReport');
const cloudinary = require('../config/cloudinary');

function isAjax(req) {
  return req.get('x-requested-with') === 'XMLHttpRequest' ||
    req.get('accept')?.includes('application/json');
}

function slugify(value) {
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

function uploadImage(buffer, folder) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'image', allowed_formats: ['jpg', 'png', 'webp', 'gif'] },
      (error, result) => error
        ? reject(error)
        : resolve({ url: result.secure_url, publicId: result.public_id })
    );
    stream.end(buffer);
  });
}

async function destroyImage(image) {
  if (image?.publicId) {
    await cloudinary.uploader.destroy(image.publicId).catch((error) => {
      console.error('[CLOUDINARY] Không xóa được ảnh:', error.message);
    });
  }
}

function parseGenres(value) {
  return [...new Set(String(value || '').split(',')
    .map((item) => item.trim())
    .filter(Boolean))].slice(0, 12);
}

exports.index = async (req, res, next) => {
  try {
    const keyword = String(req.query.q || '').trim().slice(0, 80);
    const statusFilter = ['published', 'hidden'].includes(req.query.status) ? req.query.status : '';
    const genreFilter = String(req.query.genre || '').trim().slice(0, 50);
    const dateSort = req.query.date === 'oldest' ? 1 : -1;
    const filter = {};
    if (keyword) {
      const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [{ title: new RegExp(escaped, 'i') }, { description: new RegExp(escaped, 'i') }];
    }
    if (statusFilter) filter.status = statusFilter;
    if (genreFilter) filter.genres = genreFilter;

    const [games, topics, genreRows] = await Promise.all([
      Game.find(filter).sort({ created_at: dateSort, title: 1 }).populate('topics', 'title slug').lean(),
      GameTopic.find().sort({ year: -1, title: 1 }).lean(),
      Game.distinct('genres')
    ]);
    res.render('admin/games/index', {
      pageTitle: 'Quản lý game', adminActive: 'games', games, topics,
      keyword, statusFilter, genreFilter, dateSort: dateSort === 1 ? 'oldest' : 'newest',
      genres: genreRows.filter(Boolean).sort((a, b) => a.localeCompare(b, 'vi')),
      message: String(req.query.message || '')
    });
  } catch (error) { next(error); }
};

exports.topicsIndex = async (req, res, next) => {
  try {
    const keyword = String(req.query.q || '').trim().slice(0, 80);
    const statusFilter = ['published', 'hidden'].includes(req.query.status) ? req.query.status : '';
    const kindFilter = ['award', 'feature', 'editorial'].includes(req.query.kind) ? req.query.kind : '';
    const dateSort = req.query.date === 'oldest' ? 1 : -1;
    const filter = {};
    if (keyword) {
      const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [{ title: new RegExp(escaped, 'i') }, { description: new RegExp(escaped, 'i') }];
    }
    if (statusFilter) filter.status = statusFilter;
    if (kindFilter) filter.kind = kindFilter;
    const topics = await GameTopic.find(filter).sort({ created_at: dateSort, year: -1, title: 1 }).lean();
    res.render('admin/topics/index', {
      pageTitle: 'Quản lý chủ đề', adminActive: 'topics', topics,
      keyword, statusFilter, kindFilter, dateSort: dateSort === 1 ? 'oldest' : 'newest',
      message: String(req.query.message || '')
    });
  } catch (error) { next(error); }
};

exports.saveGame = async (req, res, next) => {
  try {
    const title = String(req.body.title || '').trim();
    const slugInput = String(req.body.slug || '').trim();
    const description = String(req.body.description || '').trim();
    const article = String(req.body.article || '').trim();
    const coverUrl = String(req.body.coverUrl || '').trim();
    const bannerUrl = String(req.body.bannerUrl || '').trim();
    const status = ['published', 'hidden'].includes(req.body.status) ? req.body.status : 'published';
    const releaseDate = req.body.releaseDate ? new Date(req.body.releaseDate) : null;
    const topicIds = Array.isArray(req.body.topicIds)
      ? req.body.topicIds
      : req.body.topicIds ? [req.body.topicIds] : [];

    if (!title || title.length > 120) return res.status(400).send('Tên game là bắt buộc, tối đa 120 ký tự.');
    if (description.length > 3000 || article.length > 10000) {
      return res.status(400).send('Nội dung mô tả hoặc bài viết quá dài.');
    }
    if (topicIds.some((id) => !mongoose.isValidObjectId(id))) {
      return res.status(400).send('Chủ đề không hợp lệ.');
    }
    const topics = await GameTopic.find({ _id: { $in: topicIds } }).select('_id');
    const slug = slugify(slugInput || title);
    if (!slug) return res.status(400).send('Slug game không hợp lệ.');

    let game = req.body.gameId
      ? await Game.findById(req.body.gameId)
      : null;

    if (req.body.gameId && !game) return res.status(404).send('Không tìm thấy game.');
    if (!game) game = new Game();

    const oldCover = game.coverImage?.toObject ? game.coverImage.toObject() : game.coverImage;
    const oldBanner = game.bannerImage?.toObject ? game.bannerImage.toObject() : game.bannerImage;

    let coverImage = oldCover || { url: '', publicId: '' };
    let bannerImage = oldBanner || { url: '', publicId: '' };
    if (req.file) {
      const uploaded = await uploadImage(req.file.buffer, 'game-community/games');
      coverImage = uploaded;
    } else if (coverUrl) {
      coverImage = { url: coverUrl, publicId: '' };
    }
    if (bannerUrl) bannerImage = { url: bannerUrl, publicId: '' };

    const duplicate = await Game.findOne({ slug, _id: { $ne: game._id } }).select('_id');
    if (duplicate) return res.status(409).send('Slug game đã tồn tại.');

    game.title = title;
    game.slug = slug;
    game.description = description;
    game.article = article;
    game.coverImage = coverImage;
    game.bannerImage = bannerImage;
    game.genres = parseGenres(req.body.genres);
    game.releaseDate = Number.isNaN(releaseDate?.getTime()) ? null : releaseDate;
    game.status = status;
    game.topics = topics.map((topic) => topic._id);
    await game.save();

    if (req.file && oldCover?.publicId && oldCover.publicId !== coverImage.publicId) {
      await destroyImage(oldCover);
    }

    if (isAjax(req)) return res.json({ ok: true, action: 'game-save', id: game._id });
    res.redirect('/admin/games?message=' + encodeURIComponent(game.isNew ? 'Đã thêm game.' : 'Đã cập nhật game.'));
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).send('Slug game đã tồn tại.');
    }
    next(error);
  }
};

exports.deleteGame = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).send('ID game không hợp lệ.');
    const game = await Game.findById(req.params.id);
    if (!game) return res.status(404).send('Không tìm thấy game.');

    const reviews = await Review.find({ game: game._id }).select('_id');
    const reviewIds = reviews.map((review) => review._id);
    await Promise.all([
      Review.deleteMany({ game: game._id }),
      ReviewLike.deleteMany({ review: { $in: reviewIds } }),
      ReviewComment.deleteMany({ review: { $in: reviewIds } }),
      ReviewReport.deleteMany({ review: { $in: reviewIds } }),
      game.deleteOne()
    ]);
    await destroyImage(game.coverImage);
    await destroyImage(game.bannerImage);
    if (isAjax(req)) return res.json({ ok: true, action: 'game-delete' });
    res.redirect('/admin/games?message=' + encodeURIComponent('Đã xóa game.'));
  } catch (error) {
    next(error);
  }
};

exports.saveTopic = async (req, res, next) => {
  try {
    const title = String(req.body.title || '').trim();
    const slugInput = String(req.body.slug || '').trim();
    const description = String(req.body.description || '').trim();
    const kind = ['award', 'feature', 'editorial'].includes(req.body.kind) ? req.body.kind : 'award';
    const year = req.body.year ? Number.parseInt(req.body.year, 10) : null;
    const status = ['published', 'hidden'].includes(req.body.status) ? req.body.status : 'published';
    const coverUrl = String(req.body.topicCoverUrl || '').trim();

    if (!title || title.length > 120) return res.status(400).send('Tên chủ đề là bắt buộc, tối đa 120 ký tự.');

    let topic = req.body.topicId
      ? await GameTopic.findById(req.body.topicId)
      : null;
    if (req.body.topicId && !topic) return res.status(404).send('Không tìm thấy chủ đề.');
    if (!topic) topic = new GameTopic();

    const oldCover = topic.coverImage?.toObject ? topic.coverImage.toObject() : topic.coverImage;
    let coverImage = oldCover || { url: '', publicId: '' };
    if (req.file) {
      coverImage = await uploadImage(req.file.buffer, 'game-community/topics');
    } else if (coverUrl) {
      coverImage = { url: coverUrl, publicId: '' };
    }

    const slug = slugify(slugInput || title);
    const duplicate = await GameTopic.findOne({ slug, _id: { $ne: topic._id } }).select('_id');
    if (!slug) return res.status(400).send('Slug chủ đề không hợp lệ.');
    if (duplicate) return res.status(409).send('Slug chủ đề đã tồn tại.');

    topic.title = title;
    topic.slug = slug;
    topic.description = description;
    topic.kind = kind;
    topic.year = year;
    topic.status = status;
    topic.coverImage = coverImage;
    await topic.save();

    if (req.file && oldCover?.publicId && oldCover.publicId !== coverImage.publicId) {
      await destroyImage(oldCover);
    }

    if (isAjax(req)) return res.json({ ok: true, action: 'topic-save', id: topic._id });
    res.redirect('/admin/topics?message=' + encodeURIComponent('Đã cập nhật chủ đề.'));
  } catch (error) {
    if (error.code === 11000) return res.status(409).send('Slug chủ đề đã tồn tại.');
    next(error);
  }
};

exports.deleteTopic = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).send('ID chủ đề không hợp lệ.');
    const topic = await GameTopic.findById(req.params.id);
    if (!topic) return res.status(404).send('Không tìm thấy chủ đề.');
    await Promise.all([
      Game.updateMany({ topics: topic._id }, { $pull: { topics: topic._id } }),
      Review.updateMany({ topic: topic._id }, { $set: { topic: null } }),
      topic.deleteOne()
    ]);
    await destroyImage(topic.coverImage);
    if (isAjax(req)) return res.json({ ok: true, action: 'topic-delete' });
    res.redirect('/admin/topics?message=' + encodeURIComponent('Đã xóa chủ đề.'));
  } catch (error) {
    next(error);
  }
};
