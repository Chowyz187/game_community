const router = require('express').Router();
const Game = require('../models/Game');
const Post = require('../models/Post');

router.get('/', async (req, res, next) => {
  try {
    const [games, posts] = await Promise.all([
      Game.find({ status: 'published' })
        .sort({ releaseDate: -1, created_at: -1 })
        .limit(12)
        .lean(),
      Post.find({ status: 'published' })
        .populate('author', 'username avatar')
        .sort({ created_at: -1 })
        .limit(5)
        .lean()
    ]);
    const fixedSlugs = [
      'grand-theft-auto-v',
      'grand-theft-auto-vi',
      'elden-ring',
      'the-witcher-3-wild-hunt',
      'baldurs-gate-3'
    ];
    const featuredGames = fixedSlugs
      .map((slug) => games.find((game) => game.slug === slug))
      .filter(Boolean);
    for (const game of games) {
      if (featuredGames.length >= 5) break;
      if (!featuredGames.some((item) => String(item._id) === String(game._id))) {
        featuredGames.push(game);
      }
    }

    res.render('pages/home', {
      pageTitle: 'Trang chủ',
      games: games.slice(0, 8),
      featuredGames: featuredGames.slice(0, 5),
      posts
    });
  } catch (error) { next(error); }
});

module.exports = router;
