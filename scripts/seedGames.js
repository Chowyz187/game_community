require('dotenv').config();
const mongoose = require('mongoose');
const Game = require('../src/models/Game');
const GameTopic = require('../src/models/GameTopic');
const Review = require('../src/models/Review');
const User = require('../src/models/User');
const Post = require('../src/models/Post');
const Comment = require('../src/models/Comment');
const ReviewLike = require('../src/models/ReviewLike');
const ReviewComment = require('../src/models/ReviewComment');

const previousGotyGames = [
  { year: 2025, title: 'Clair Obscur: Expedition 33', slug: 'clair-obscur-expedition-33', genres: ['RPG', 'Turn-Based'] },
  { year: 2024, title: 'Astro Bot', slug: 'astro-bot', genres: ['Platformer', 'Adventure'] },
  { year: 2023, title: 'Baldur\'s Gate 3', slug: 'baldurs-gate-3', genres: ['RPG', 'Adventure'] },
  { year: 2022, title: 'Elden Ring', slug: 'elden-ring', genres: ['RPG', 'Action'] },
  { year: 2021, title: 'It Takes Two', slug: 'it-takes-two', genres: ['Co-op', 'Adventure'] },
  { year: 2020, title: 'The Last of Us Part II', slug: 'the-last-of-us-part-ii', genres: ['Action', 'Adventure'] },
  { year: 2019, title: 'Sekiro: Shadows Die Twice', slug: 'sekiro-shadows-die-twice', genres: ['Action', 'Souls-like'] },
  { year: 2018, title: 'God of War', slug: 'god-of-war-2018', genres: ['Action', 'Adventure'] },
  { year: 2017, title: 'The Legend of Zelda: Breath of the Wild', slug: 'the-legend-of-zelda-breath-of-the-wild', genres: ['Adventure', 'Open World'] },
  { year: 2016, title: 'Overwatch', slug: 'overwatch', genres: ['Shooter', 'Multiplayer'] },
  { year: 2015, title: 'The Witcher 3: Wild Hunt', slug: 'the-witcher-3-wild-hunt', genres: ['RPG', 'Open World'] },
  { year: 2014, title: 'Dragon Age: Inquisition', slug: 'dragon-age-inquisition', genres: ['RPG', 'Adventure'] },
  { year: 2013, title: 'Grand Theft Auto V', slug: 'grand-theft-auto-v', genres: ['Action', 'Open World'] },
  { year: 2012, title: 'The Walking Dead', slug: 'the-walking-dead', genres: ['Adventure', 'Narrative'] },
  { year: 2011, title: 'The Elder Scrolls V: Skyrim', slug: 'the-elder-scrolls-v-skyrim', genres: ['RPG', 'Open World'] },
  { year: 2010, title: 'Red Dead Redemption', slug: 'red-dead-redemption', genres: ['Action', 'Open World'] },
  { year: 2009, title: 'Uncharted 2: Among Thieves', slug: 'uncharted-2-among-thieves', genres: ['Action', 'Adventure'] },
  { year: 2008, title: 'Grand Theft Auto IV', slug: 'grand-theft-auto-iv', genres: ['Action', 'Open World'] },
  { year: 2007, title: 'BioShock', slug: 'bioshock', genres: ['Shooter', 'Sci-Fi'] },
  { year: 2006, title: 'The Elder Scrolls IV: Oblivion', slug: 'the-elder-scrolls-iv-oblivion', genres: ['RPG', 'Open World'] }
];

const candidates2026 = [
  {
    title: 'Grand Theft Auto VI',
    slug: 'grand-theft-auto-vi',
    description: 'Bom tấn thế giới mở được chờ đợi, đưa người chơi trở lại Leonida với câu chuyện hành động quy mô lớn.',
    genres: ['Action', 'Open World'],
    releaseDate: '2026-11-19'
  },
  {
    title: '007 First Light',
    slug: '007-first-light',
    description: 'Tái hiện nguồn gốc của James Bond trong một tựa game hành động gián điệp kịch tính.',
    genres: ['Action', 'Adventure', 'Stealth'],
    releaseDate: '2026-05-27'
  },
  {
    title: 'Resident Evil Requiem',
    slug: 'resident-evil-requiem',
    description: 'Hành trình kinh dị sinh tồn mới trong vũ trụ Resident Evil với bầu không khí u ám.',
    genres: ['Horror', 'Survival', 'Action'],
    releaseDate: '2026-02-27'
  },
  {
    title: 'Pragmata',
    slug: 'pragmata',
    description: 'Một cuộc phiêu lưu khoa học viễn tưởng kết hợp hành động, chiến thuật và bối cảnh trạm không gian.',
    genres: ['Action', 'Sci-Fi'],
    releaseDate: '2026-04-24'
  },
  {
    title: 'Saros',
    slug: 'saros',
    description: 'Tựa hành động sinh tồn trên hành tinh xa lạ, tập trung vào chuyển hóa và nhịp chiến đấu cao.',
    genres: ['Action', 'Souls-like', 'Sci-Fi'],
    releaseDate: '2026-03-20'
  },
  {
    title: 'The Duskbloods',
    slug: 'the-duskbloods',
    description: 'Tựa game gothic hành động với chủ đề vampiric, nơi các nhân vật đối đầu trong thế giới đen tối.',
    genres: ['Action', 'Gothic', 'RPG'],
    releaseDate: null
  }
];

const defaultTopics = [
  { title: 'GOTY 2026', slug: 'goty-2026', kind: 'award', year: 2026, description: 'Game of the Year 2026 - cuộc bầu chọn game xuất sắc nhất năm.' },
  { title: 'Best RPG 2026', slug: 'best-rpg-2026', kind: 'award', year: 2026, description: 'Đánh giá game nhập vai xuất sắc nhất năm 2026.' },
  { title: 'Best Art Direction 2026', slug: 'best-art-2026', kind: 'award', year: 2026, description: 'Chủ đề dành cho game có nghệ thuật thị giác và phong cách hình ảnh nổi bật.' },
  { title: 'Best Music 2026', slug: 'best-music-2026', kind: 'award', year: 2026, description: 'Chủ đề đánh giá âm nhạc và âm thanh game trong năm 2026.' },
  { title: 'Best New IP 2026', slug: 'best-new-ip-2026', kind: 'award', year: 2026, description: 'Chủ đề dành cho thương hiệu game hoàn toàn mới.' },
  { title: 'Science Fiction Spotlight', slug: 'science-fiction-spotlight', kind: 'feature', year: 2026, description: 'Chuyên đề game khoa học viễn tưởng.' }
];

function fallbackSlug(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

async function fetchRawgGames() {
  const apiKey = process.env.RAWG_API_KEY;
  if (!apiKey || apiKey.startsWith('key_')) return [];

  const games = [];
  for (const candidate of candidates2026) {
    try {
      const params = new URLSearchParams({
        key: apiKey,
        search: candidate.title,
        dates: '2026-01-01,2026-12-31',
        page_size: '5'
      });
      const response = await fetch(`https://api.rawg.io/api/games?${params}`, {
        headers: { 'User-Agent': 'GameCommunity/1.0' }
      });
      if (!response.ok) throw new Error(`RAWG HTTP ${response.status}`);

      const data = await response.json();
      const match = data.results?.find((item) =>
        fallbackSlug(item.name) === fallbackSlug(candidate.title)
      ) || data.results?.[0];
      if (!match) continue;

      games.push({
        title: match.name || candidate.title,
        slug: fallbackSlug(match.slug || match.name || candidate.title),
        description: candidate.description,
        coverImage: {
          url: match.background_image || '',
          publicId: ''
        },
        genres: match.genres?.map((genre) => genre.name).slice(0, 5) || candidate.genres,
        releaseDate: match.released || candidate.releaseDate || null,
        status: 'published'
      });
    } catch (error) {
      console.warn(`[SEED GAMES] Không tải được RAWG cho ${candidate.title}: ${error.message}`);
    }
  }
  return games;
}

async function fetchSteamGames() {
  const games = [];
  for (const candidate of candidates2026) {
    try {
      const params = new URLSearchParams({ term: candidate.title, l: 'english', cc: 'US' });
      const response = await fetch(`https://store.steampowered.com/api/storesearch/?${params}`);
      if (!response.ok) continue;
      const data = await response.json();
      const match = data.items?.find((item) =>
        fallbackSlug(item.name) === fallbackSlug(candidate.title)
      ) || data.items?.[0];
      if (!match?.tiny_image) continue;

      games.push({
        title: candidate.title,
        slug: candidate.slug,
        description: candidate.description,
        coverImage: {
          url: match.tiny_image.replace(/capsule_sm_120/, 'header'),
          publicId: ''
        },
        genres: candidate.genres,
        releaseDate: candidate.releaseDate || null,
        status: 'published'
      });
    } catch {
      // Steam không truy cập được: tiếp tục dùng fallback nội bộ.
    }
  }
  return games;
}

async function fetchWikipediaGames() {
  const games = [];
  for (const candidate of candidates2026) {
    try {
      const response = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(candidate.title)}`
      );
      if (!response.ok) continue;
      const data = await response.json();
      if (!data.thumbnail?.source) continue;

      const image = { url: data.thumbnail.source, publicId: '' };
      games.push({
        title: candidate.title,
        slug: candidate.slug,
        description: candidate.description,
        coverImage: image,
        bannerImage: image,
        genres: candidate.genres,
        releaseDate: candidate.releaseDate || null,
        status: 'published'
      });
    } catch {
      // Không truy cập được Wikimedia: tiếp tục dùng fallback dự phòng.
    }
  }
  return games;
}

async function seedPreviousGotyGames(topicMap) {
  let created = 0;
  let updated = 0;

  for (const item of previousGotyGames) {
    let coverImage = { url: '', publicId: '' };
    let bannerImage = { url: '', publicId: '' };
    try {
      const response = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(item.title)}`
      );
      if (response.ok) {
        const data = await response.json();
        if (data.thumbnail?.source) {
          coverImage = { url: data.thumbnail.source, publicId: '' };
          bannerImage = coverImage;
        }
      }
    } catch {
      // Wikimedia unavailable; keep placeholder and allow admin replacement.
    }

    const topic = await GameTopic.findOneAndUpdate(
      { slug: `goty-${item.year}` },
      {
        $set: {
          title: `GOTY ${item.year}`,
          slug: `goty-${item.year}`,
          description: `Chủ đề Game of the Year ${item.year}, tổng hợp game xuất sắc được cộng đồng đánh giá.`,
          kind: 'award',
          year: item.year,
          status: 'published'
        }
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    const result = await Game.updateOne(
      { slug: item.slug },
      {
        $set: {
          title: item.title,
          description: `${item.title} là tác phẩm đại diện cho GOTY ${item.year}. Đọc đánh giá và chia sẻ trải nghiệm của bạn.`,
          article: `${item.title} nằm trong chủ đề GOTY ${item.year}. Người dùng có thể chấm điểm theo gameplay, đồ họa, cốt truyện, âm thanh và hiệu năng.`,
          coverImage,
          bannerImage,
          genres: item.genres,
          topics: [topic._id],
          releaseDate: new Date(`${item.year}-01-01`),
          status: 'published'
        }
      },
      { upsert: true }
    );
    if (result.upsertedCount) created += 1;
    else updated += 1;
  }

  console.log(`[SEED GOTY] Hoàn tất: ${created} game mới, ${updated} game cập nhật.`);
}

async function ensureDemoUsers() {
  const users = [];
  for (let index = 1; index <= 20; index += 1) {
    const username = `user${index}`;
    const email = `user${index}@gmail.com`;
    const password = `user${index}`;
    let user = await User.findOne({ $or: [{ username }, { email }] }).select('+password');

    if (!user) {
      user = await User.create({
        username,
        email,
        password,
        fullName: `Người chơi ${index}`,
        role: 'user',
        isEmailVerified: true,
        status: 'active',
        bio: `Tài khoản demo dùng để thử đánh giá và diễn đàn.`
      });
    } else if (index >= 1) {
      const passwordMatches = await user.comparePassword(password);
      if (!passwordMatches) {
        user.password = password;
        await user.save();
      }
      if (user.status !== 'active' || user.role !== 'user') {
        user.status = 'active';
        user.role = 'user';
        await user.save();
      }
    }
    users.push(user);
  }
  console.log('[SEED USERS] Đã tạo/cập nhật 20 tài khoản demo.');
  return users;
}

async function seedDemoForum(users) {
  let createdPosts = 0;
  let createdComments = 0;

  for (let index = 0; index < users.length; index += 1) {
    const user = users[index];
    const title = `Chia sẻ trải nghiệm game số ${index + 1}`;
    let post = await Post.findOne({ author: user._id, title });
    if (!post) {
      post = await Post.create({
        author: user._id,
        title,
        content:
          `Mình vừa thử một tựa game xuất sắc trong danh sách GOTY và muốn chia sẻ cảm nhận.\n` +
          `Gameplay hấp dẫn, đồ họa đẹp và phần cốt truyện khá cuốn. ` +
          `Mọi người đã chơi tựa nào gần đây?`
      });
      createdPosts += 1;
    }

    const replyAuthor = users[(index + 1) % users.length];
    const commentContent = `Đồng ý với trải nghiệm của bạn ở bài này. Mình cũng đang muốn thử tựa game đó.`;
    const exists = await Comment.findOne({ post: post._id, author: replyAuthor._id, content: commentContent });
    if (!exists) {
      await Comment.create({
        post: post._id,
        author: replyAuthor._id,
        content: commentContent
      });
      createdComments += 1;
    }
  }

  console.log(`[SEED FORUM] Hoàn tất: ${createdPosts} bài mới, ${createdComments} bình luận mới.`);
}

async function seedDemoReviews(users) {
  const games = await Game.find({ status: 'published' }).sort({ releaseDate: -1 }).limit(20).lean();
  let created = 0;
  let updated = 0;

  for (let userIndex = 0; userIndex < users.length; userIndex += 1) {
    const user = users[userIndex];
    for (let gameIndex = 0; gameIndex < Math.min(20, games.length); gameIndex += 1) {
      if ((gameIndex + userIndex) % 3 !== 0) continue;
      const game = games[gameIndex];
      const gameTopic = await GameTopic.findOne({ _id: { $in: (await Game.findById(game._id).select('topics')).topics } })
        .lean();
      const scores = {
        gameplay: 7 + ((gameIndex + userIndex) % 4),
        graphics: 7 + ((gameIndex * 2 + userIndex) % 4),
        story: 6 + ((gameIndex + userIndex * 2) % 5),
        audio: 7 + ((userIndex + gameIndex) % 4),
        performance: 7 + ((gameIndex + userIndex * 3) % 4)
      };
      const rating = Math.round(
        (scores.gameplay + scores.graphics + scores.story + scores.audio + scores.performance) / 5 * 10
      ) / 10;
      const filter = {
        game: game._id,
        user: user._id,
        ...(gameTopic ? { topic: gameTopic._id } : {})
      };
      const existing = await Review.findOne(filter);
      const data = {
        game: game._id,
        user: user._id,
        topic: gameTopic?._id || null,
        scores,
        rating,
        content: `${user.fullName} đánh giá: tựa game mang lại trải nghiệm đáng nhớ, nhất là phần gameplay và âm thanh.`,
        status: 'visible'
      };
      if (existing) {
        await Review.updateOne({ _id: existing._id }, { $set: data });
        updated += 1;
      } else {
        await Review.create(data);
        created += 1;
      }
    }
  }

  for (const game of games) {
    await refreshSeedGameRating(game._id);
  }
  console.log(`[SEED REVIEWS] Hoàn tất: ${created} đánh giá mới, ${updated} đánh giá cập nhật.`);
}

async function refreshSeedGameRating(gameId) {
  const result = await Review.aggregate([
    { $match: { game: gameId, status: 'visible' } },
    { $group: { _id: '$game', average: { $avg: '$rating' }, count: { $sum: 1 } } }
  ]);
  const stats = result[0] || { average: 0, count: 0 };
  await Game.updateOne({ _id: gameId }, {
    $set: {
      averageRating: Math.round(stats.average * 10) / 10,
      reviewCount: stats.count
    }
  });
}

async function main() {
  if (!process.env.MONGODB_URI) throw new Error('Thiếu MONGODB_URI');
  await mongoose.connect(process.env.MONGODB_URI);

  try {
    await Review.collection.dropIndex('game_1_user_1');
    console.log('[MIGRATION] Đã bỏ index đánh giá cũ theo game/user.');
  } catch (error) {
    if (error.codeName !== 'IndexNotFound') console.warn('[MIGRATION]', error.message);
  }
  await Review.syncIndexes();

  const topicMap = new Map();
  for (const topic of defaultTopics) {
    const saved = await GameTopic.findOneAndUpdate(
      { slug: topic.slug },
      { $set: { ...topic, status: 'published' } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    topicMap.set(topic.slug, saved._id);
  }

  let source = 'dữ liệu dự phòng';
  let games = await fetchRawgGames();
  if (games.length) source = 'RAWG';
  if (!games.length) {
    games = await fetchWikipediaGames();
    if (games.length) source = 'Wikimedia';
  }
  if (!games.length) {
    games = await fetchSteamGames();
    if (games.length) source = 'Steam';
  }
  if (!games.length) {
    console.log('[SEED GAMES] RAWG chưa cấu hình hoặc không có kết quả; dùng dữ liệu GOTY 2026 dự phòng.');
    games = candidates2026.map((game) => ({
      ...game,
      releaseDate: game.releaseDate ? new Date(game.releaseDate) : null,
      coverImage: { url: '', publicId: '' },
      bannerImage: { url: '', publicId: '' },
      status: 'published'
    }));
  } else {
    console.log(`[SEED GAMES] Đã nhận ${games.length} game từ ${source}.`);
  }

  let created = 0;
  let updated = 0;
  for (const game of games) {
    const topics = [topicMap.get('goty-2026')];
    if (/rpg/i.test(game.genres?.join(' ') || '') || game.slug === 'the-duskbloods') {
      topics.push(topicMap.get('best-rpg-2026'));
    }
    if (/sci-fi/i.test(game.genres?.join(' ') || '') || /pragmata|saros/i.test(game.slug)) {
      topics.push(topicMap.get('science-fiction-spotlight'));
    }
    topics.push(topicMap.get('best-art-2026'), topicMap.get('best-music-2026'), topicMap.get('best-new-ip-2026'));

    const result = await Game.updateOne(
      { slug: fallbackSlug(game.slug) },
      {
        $set: {
          title: game.title,
          description: game.description,
          coverImage: game.coverImage || { url: '', publicId: '' },
          bannerImage: game.bannerImage || game.coverImage || { url: '', publicId: '' },
          genres: game.genres,
          topics: [...new Set(topics.filter(Boolean).map((id) => String(id)))],
          releaseDate: game.releaseDate ? new Date(game.releaseDate) : null,
          status: game.status || 'published'
        }
      },
      { upsert: true }
    );
    if (result.upsertedCount) created += 1;
    else updated += 1;
  }

  console.log(`[SEED GAMES] Hoàn tất: ${created} game mới, ${updated} game cập nhật.`);
  await seedPreviousGotyGames(topicMap);
  const users = await ensureDemoUsers();
  await seedDemoForum(users);
  await seedDemoReviews(users);
}

main()
  .catch((error) => {
    console.error('[SEED GAMES ERROR]', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
