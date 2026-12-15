const mongoose = require('mongoose');
const Game = require('../models/Game');
const Review = require('../models/Review');
const ReviewLike = require('../models/ReviewLike');
const ReviewComment = require('../models/ReviewComment');
const ReviewReport = require('../models/ReviewReport');
const GameTopic = require('../models/GameTopic');

const SCORE_KEYS = ['gameplay', 'graphics', 'story', 'audio', 'performance'];
const USER_FIELDS = 'username fullName avatar role';
const GAME_PAGE_SIZE = 20;

function validId(id) {
  return mongoose.isValidObjectId(id);
}

function gameQuery(id) {
  return validId(id)
    ? { _id: id, status: 'published' }
    : { slug: String(id).toLowerCase(), status: 'published' };
}

function parseScores(body) {
  const scores = {};
  for (const key of SCORE_KEYS) {
    const value = Number(body?.[key]);
    if (!Number.isInteger(value) || value < 0 || value > 10) return null;
    scores[key] = value;
  }
  return scores;
}

function average(scores) {
  const total = SCORE_KEYS.reduce((sum, key) => sum + scores[key], 0);
  return Math.round((total / SCORE_KEYS.length) * 10) / 10;
}

async function decorateGamesWithReviewStats(games, selectedTopic) {
  if (!games.length) return [];

  const match = {
    game: { $in: games.map((game) => game._id) },
    status: 'visible'
  };
  if (selectedTopic) {
    match.$or = [{ topic: selectedTopic._id }, { topic: null }];
  }

  const stats = await Review.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$game',
        averageRating: { $avg: '$rating' },
        reviewCount: { $sum: 1 },
        gameplay: { $avg: '$scores.gameplay' },
        graphics: { $avg: '$scores.graphics' },
        story: { $avg: '$scores.story' },
        audio: { $avg: '$scores.audio' },
        performance: { $avg: '$scores.performance' }
      }
    }
  ]);
  const statsByGame = new Map(stats.map((item) => [String(item._id), item]));

  return games.map((game) => {
    const gameStats = statsByGame.get(String(game._id));
    game.reviewStats = gameStats
      ? {
          averageRating: Math.round((gameStats.averageRating || 0) * 10) / 10,
          reviewCount: gameStats.reviewCount || 0,
          gameplay: Math.round((gameStats.gameplay || 0) * 10) / 10,
          graphics: Math.round((gameStats.graphics || 0) * 10) / 10,
          story: Math.round((gameStats.story || 0) * 10) / 10,
          audio: Math.round((gameStats.audio || 0) * 10) / 10,
          performance: Math.round((gameStats.performance || 0) * 10) / 10
        }
      : {
          averageRating: 0,
          reviewCount: 0,
          gameplay: 0,
          graphics: 0,
          story: 0,
          audio: 0,
          performance: 0
        };
    return game;
  });
}

async function refreshGameRating(gameId) {
  const result = await Review.aggregate([
    { $match: { game: new mongoose.Types.ObjectId(String(gameId)), status: 'visible' } },
    { $group: { _id: '$game', average: { $avg: '$rating' }, count: { $sum: 1 } } }
  ]);
  const data = result[0] || { average: 0, count: 0 };
  await Game.updateOne({ _id: gameId }, {
    $set: {
      averageRating: Math.round(data.average * 10) / 10,
      reviewCount: data.count
    }
  });
}

exports.index = async (req, res, next) => {
  try {
    const topicSlug = String(req.query.topic || '').trim().toLowerCase();
    const topics = await GameTopic.find({ status: 'published' })
      .sort({ year: -1, title: 1 })
      .lean();
    const selectedTopic = topicSlug
      ? await GameTopic.findOne({ slug: topicSlug, status: 'published' }).lean()
      : null;
    const filter = { status: 'published' };
    if (selectedTopic) filter.topics = selectedTopic._id;
    let games = await Game.find(filter)
      .sort({ title: 1 })
      .populate('topics', 'title slug year')
      .lean();
    games = await decorateGamesWithReviewStats(games, selectedTopic);

    const genre = String(req.query.genre || '').trim();
    const overallMin = Math.max(0, Math.min(10, Number(req.query.overallMin) || 0));
    const category = ['gameplay', 'graphics', 'story', 'audio', 'performance']
      .includes(req.query.category)
      ? req.query.category
      : '';
    const categoryMin = Math.max(0, Math.min(10, Number(req.query.categoryMin) || 0));
    const sort = ['rating_desc', 'rating_asc', 'release_desc', 'release_asc', 'name_asc', 'name_desc']
      .includes(req.query.sort)
      ? req.query.sort
      : 'rating_desc';

    const genreOptions = [...new Set(games.flatMap((game) => game.genres || []))]
      .sort((a, b) => a.localeCompare(b, 'vi'));

    games = games.filter((game) => {
      if (genre && !(game.genres || []).includes(genre)) return false;
      if (game.reviewStats.averageRating < overallMin) return false;
      if (category && game.reviewStats[category] < categoryMin) return false;
      return true;
    });

    games.sort((a, b) => {
      if (sort === 'rating_asc') return a.reviewStats.averageRating - b.reviewStats.averageRating;
      if (sort === 'release_desc') return new Date(b.releaseDate || 0) - new Date(a.releaseDate || 0);
      if (sort === 'release_asc') return new Date(a.releaseDate || 0) - new Date(b.releaseDate || 0);
      if (sort === 'name_desc') return b.title.localeCompare(a.title, 'vi');
      if (sort === 'name_asc') return a.title.localeCompare(b.title, 'vi');
      return b.reviewStats.averageRating - a.reviewStats.averageRating;
    });
    const totalGames = games.length;
    const requestedPage = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const pages = Math.max(1, Math.ceil(totalGames / GAME_PAGE_SIZE));
    const page = Math.min(requestedPage, pages);
    games = games.slice((page - 1) * GAME_PAGE_SIZE, page * GAME_PAGE_SIZE);

    res.render('pages/games/index', {
      pageTitle: selectedTopic ? selectedTopic.title : 'Đánh giá game',
      games,
      topics,
      selectedTopic,
      genreOptions,
      page,
      pages,
      totalGames,
      gameFilters: { genre, overallMin, category, categoryMin, sort }
    });
  } catch (error) {
    next(error);
  }
};

exports.topic = async (req, res, next) => {
  try {
    const topic = await GameTopic.findOne({
      slug: String(req.params.slug).toLowerCase(),
      status: 'published'
    }).lean();
    if (!topic) return res.status(404).render('errors/404', { pageTitle: 'Không tìm thấy chủ đề' });

    const [topics, gamesBeforeStats] = await Promise.all([
      GameTopic.find({ status: 'published' }).sort({ year: -1, title: 1 }).lean(),
      Game.find({ status: 'published', topics: topic._id })
        .sort({ title: 1 })
        .populate('topics', 'title slug year')
        .lean()
    ]);
    let games = await decorateGamesWithReviewStats(gamesBeforeStats, topic);

    const genre = String(req.query.genre || '').trim();
    const overallMin = Math.max(0, Math.min(10, Number(req.query.overallMin) || 0));
    const category = ['gameplay', 'graphics', 'story', 'audio', 'performance']
      .includes(req.query.category)
      ? req.query.category
      : '';
    const categoryMin = Math.max(0, Math.min(10, Number(req.query.categoryMin) || 0));
    const sort = ['rating_desc', 'rating_asc', 'release_desc', 'release_asc', 'name_asc', 'name_desc']
      .includes(req.query.sort)
      ? req.query.sort
      : 'rating_desc';
    const genreOptions = [...new Set(games.flatMap((game) => game.genres || []))]
      .sort((a, b) => a.localeCompare(b, 'vi'));

    games = games.filter((game) => {
      if (genre && !(game.genres || []).includes(genre)) return false;
      if (game.reviewStats.averageRating < overallMin) return false;
      if (category && game.reviewStats[category] < categoryMin) return false;
      return true;
    });
    games.sort((a, b) => {
      if (sort === 'rating_asc') return a.reviewStats.averageRating - b.reviewStats.averageRating;
      if (sort === 'release_desc') return new Date(b.releaseDate || 0) - new Date(a.releaseDate || 0);
      if (sort === 'release_asc') return new Date(a.releaseDate || 0) - new Date(b.releaseDate || 0);
      if (sort === 'name_desc') return b.title.localeCompare(a.title, 'vi');
      if (sort === 'name_asc') return a.title.localeCompare(b.title, 'vi');
      return b.reviewStats.averageRating - a.reviewStats.averageRating;
    });
    const totalGames = games.length;
    const requestedPage = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const pages = Math.max(1, Math.ceil(totalGames / GAME_PAGE_SIZE));
    const page = Math.min(requestedPage, pages);
    games = games.slice((page - 1) * GAME_PAGE_SIZE, page * GAME_PAGE_SIZE);

    res.render('pages/games/index', {
      pageTitle: topic.title,
      topicPage: true,
      topics,
      selectedTopic: topic,
      games,
      genreOptions,
      page,
      pages,
      totalGames,
      gameFilters: { genre, overallMin, category, categoryMin, sort }
    });
  } catch (error) {
    next(error);
  }
};

exports.detail = async (req, res, next) => {
  try {
    const game = await Game.findOne(gameQuery(req.params.id)).lean();
    if (!game) return res.status(404).render('errors/404', { pageTitle: 'Không tìm thấy game' });
    await Game.populate(game, { path: 'topics', match: { status: 'published' }, select: 'title slug year kind' });
    const topicSlug = String(req.query.topic || '').trim().toLowerCase();
    const selectedTopic = topicSlug
      ? await GameTopic.findOne({ slug: topicSlug, status: 'published', _id: { $in: game.topics.map((topic) => topic._id) } }).lean()
      : game.topics[0] || null;
    const reviewFilter = { game: game._id, status: 'visible' };
    if (selectedTopic) {
      reviewFilter.$or = [{ topic: selectedTopic._id }, { topic: null }];
    }
    else if (topicSlug) return res.status(404).render('errors/404', { pageTitle: 'Không tìm thấy chủ đề' });

    const scoreCategory = ['gameplay', 'graphics', 'story', 'audio', 'performance']
      .includes(req.query.category)
      ? req.query.category
      : '';
    const overallMin = Math.max(0, Math.min(10, Number(req.query.overallMin) || 0));
    const categoryMin = Math.max(0, Math.min(10, Number(req.query.categoryMin) || 0));
    const sort = ['highest', 'lowest', 'newest', 'oldest'].includes(req.query.sort)
      ? req.query.sort
      : 'highest';

    let reviews = await Review.find(reviewFilter)
      .sort({ rating: -1, created_at: -1 })
      .populate('user', USER_FIELDS)
      .lean();
    reviews = reviews.filter((review) => {
      if (Number(review.rating) < overallMin) return false;
      if (scoreCategory) {
        if (!review.scores || !(scoreCategory in review.scores)) return false;
        if (Number(review.scores[scoreCategory]) < categoryMin) return false;
      }
      return true;
    });
    reviews.sort((a, b) => {
      if (sort === 'lowest') return Number(a.rating) - Number(b.rating);
      if (sort === 'newest') {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
      if (sort === 'oldest') {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }
      return Number(b.rating) - Number(a.rating);
    });

    const likeCounts = await ReviewLike.aggregate([
      { $match: { review: { $in: reviews.map((review) => review._id) } } },
      { $group: { _id: '$review', count: { $sum: 1 } } }
    ]);
    const likeCountById = new Map(
      likeCounts.map((item) => [String(item._id), item.count])
    );
    for (const review of reviews) {
      review.likeCount = likeCountById.get(String(review._id)) || 0;
    }

    let ownReview = null;
    let likedIds = [];
    let reportedIds = [];
    let comments = [];
    if (req.user) {
      ownReview = await Review.findOne({
        game: game._id,
        user: req.user._id,
        ...(selectedTopic ? { $or: [{ topic: selectedTopic._id }, { topic: null }] } : {})
      }).lean();
      if (ownReview && !ownReview.scores) ownReview.scores = null;

      const reviewIds = reviews.map((review) => review._id);
      const [likes, commentDocuments, reports] = await Promise.all([
        ReviewLike.find({ review: { $in: reviewIds }, user: req.user._id }).select('review').lean(),
        ReviewComment.find({ review: { $in: reviewIds }, status: 'visible' })
          .sort({ created_at: 1 })
          .populate('user', USER_FIELDS)
          .lean(),
        ReviewReport.find({ review: { $in: reviewIds }, reporter: req.user._id, status: 'pending' })
          .select('review')
          .lean()
      ]);
      likedIds = likes.map((item) => String(item.review));
      reportedIds = reports.map((item) => String(item.review));
      comments = commentDocuments;
    } else if (reviews.length) {
      comments = await ReviewComment.find({
        review: { $in: reviews.map((review) => review._id) },
        status: 'visible'
      })
        .sort({ created_at: 1 })
        .populate('user', USER_FIELDS)
        .lean();
    }

    const commentsByReview = {};
    for (const comment of comments) {
      const key = String(comment.review);
      if (!commentsByReview[key]) commentsByReview[key] = [];
      commentsByReview[key].push(comment);
    }

    res.render('pages/games/detail', {
      pageTitle: game.title,
      game,
      reviews,
      ownReview,
      likedIds,
      reportedIds,
      commentsByReview,
      topics: game.topics,
      selectedTopic,
      reviewFilters: {
        overallMin,
        categoryMin,
        scoreCategory,
        sort
      },
      scoreLabels: [
        ['gameplay', 'Gameplay'],
        ['graphics', 'Đồ họa'],
        ['story', 'Cốt truyện'],
        ['audio', 'Âm thanh'],
        ['performance', 'Tối ưu hiệu năng']
      ],
      message: req.query.message || ''
    });
  } catch (error) {
    next(error);
  }
};

exports.save = async (req, res, next) => {
  try {
    const game = await Game.findOne(gameQuery(req.params.id));
    if (!game) return res.status(404).send('Không tìm thấy game.');
    await game.populate({ path: 'topics', match: { status: 'published' } });
    const topicSlug = String(req.body.topic || '').trim().toLowerCase();
    const topic = topicSlug
      ? game.topics.find((item) => item.slug === topicSlug)
      : game.topics[0];
    if (!topic) return res.status(400).send('Game chưa được gắn vào chủ đề đánh giá.');

    const scores = parseScores(req.body);
    const content = String(req.body?.content || '').trim();
    if (!scores) return res.status(400).send('Mỗi tiêu chí phải là số nguyên từ 0 đến 10.');
    if (content.length > 3000) return res.status(400).send('Nhận xét tối đa 3.000 ký tự.');

    const rating = average(scores);
    await Review.findOneAndUpdate(
      { game: game._id, user: req.user._id, topic: topic._id },
      {
        $set: { scores, rating, content, status: 'visible' },
        $setOnInsert: { game: game._id, user: req.user._id, topic: topic._id }
      },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    );
    await refreshGameRating(game._id);
    res.redirect(`/games/${game.slug}?topic=${encodeURIComponent(topic.slug)}`);
  } catch (error) {
    if (error.code === 11000) {
      return res.redirect(`/games/${req.params.id}?message=${encodeURIComponent('Bạn đã có đánh giá cho game này. Hãy tải lại trang.')}`);
    }
    next(error);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const game = await Game.findOne(gameQuery(req.params.id));
    if (!game) return res.status(404).send('Không tìm thấy game.');

    const review = await Review.findOne({
      _id: req.params.reviewId,
      game: game._id,
      user: req.user._id
    });
    if (!review) return res.status(404).send('Không tìm thấy đánh giá của bạn.');

    await Promise.all([
      Review.deleteOne({ _id: review._id }),
      ReviewLike.deleteMany({ review: review._id }),
      ReviewComment.deleteMany({ review: review._id }),
      ReviewReport.deleteMany({ review: review._id })
    ]);
    await refreshGameRating(game._id);
    res.redirect(`/games/${game.slug}`);
  } catch (error) {
    next(error);
  }
};

exports.toggleLike = async (req, res, next) => {
  try {
    const review = await Review.findOne({ _id: req.params.reviewId, status: 'visible' });
    if (!review) return res.status(404).send('Không tìm thấy đánh giá.');
    if (String(review.user) === String(req.user._id)) {
      return res.status(400).send('Bạn không thể thích đánh giá của chính mình.');
    }

    const key = { review: review._id, user: req.user._id };
    const removed = await ReviewLike.findOneAndDelete(key);
    if (!removed) {
      try {
        await ReviewLike.create(key);
      } catch (error) {
        if (error.code !== 11000) throw error;
      }
    }
    res.redirect(`/games/${req.params.id}#review-${review._id}`);
  } catch (error) {
    next(error);
  }
};

exports.comment = async (req, res, next) => {
  try {
    const review = await Review.findOne({ _id: req.params.reviewId, status: 'visible' });
    if (!review) return res.status(404).send('Không tìm thấy đánh giá.');
    const content = String(req.body?.content || '').trim();
    if (!content || content.length > 1500) {
      return res.status(400).send('Bình luận phải có từ 1 đến 1.500 ký tự.');
    }
    await ReviewComment.create({ review: review._id, user: req.user._id, content });
    res.redirect(`/games/${req.params.id}#review-${review._id}`);
  } catch (error) {
    next(error);
  }
};

exports.report = async (req, res, next) => {
  try {
    const review = await Review.findOne({ _id: req.params.reviewId, status: 'visible' });
    if (!review) return res.status(404).send('Không tìm thấy đánh giá.');
    if (String(review.user) === String(req.user._id)) {
      return res.status(400).send('Bạn không thể báo cáo đánh giá của chính mình.');
    }

    const reason = String(req.body?.reason || '').trim();
    if (!reason || reason.length > 500) {
      return res.status(400).send('Lý do báo cáo phải có từ 1 đến 500 ký tự.');
    }
    await ReviewReport.updateOne(
      { review: review._id, reporter: req.user._id, status: 'pending' },
      { $set: { reason } },
      { upsert: true, setDefaultsOnInsert: true }
    );
    res.redirect(`/games/${req.params.id}?message=${encodeURIComponent('Đã gửi báo cáo cho quản trị viên.')}`);
  } catch (error) {
    if (error.code === 11000) {
      return res.redirect(`/games/${req.params.id}?message=${encodeURIComponent('Bạn đã báo cáo đánh giá này.')}`);
    }
    next(error);
  }
};
