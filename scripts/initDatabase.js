require('dotenv').config();
const mongoose = require('mongoose');

const User = require('../src/models/User');
const Game = require('../src/models/Game');
const GameTopic = require('../src/models/GameTopic');
const Review = require('../src/models/Review');
const ReviewLike = require('../src/models/ReviewLike');
const ReviewComment = require('../src/models/ReviewComment');
const ReviewReport = require('../src/models/ReviewReport');
const Post = require('../src/models/Post');
const Comment = require('../src/models/Comment');
const Message = require('../src/models/Message');
const PostLike = require('../src/models/PostLike');
const SavedPost = require('../src/models/SavedPost');
const Report = require('../src/models/Report');
const Visit = require('../src/models/Visit');

async function main() {
  if (!process.env.MONGODB_URI) throw new Error('Thiếu MONGODB_URI');
  await mongoose.connect(process.env.MONGODB_URI);

  // Import model để đăng ký schema và tạo collection/indexes.
  const models = [
    User, Game, GameTopic, Review, ReviewLike, ReviewComment, ReviewReport,
    Post, Comment, Message, PostLike, SavedPost, Report, Visit
  ];
  for (const model of models) {
    await model.createCollection().catch((err) => {
      if (err.codeName !== 'NamespaceExists' && err.code !== 48) throw err;
    });
    await model.createIndexes();
    console.log(`[DB INIT] ${model.collection.name}: ready`);
  }

  // Tạo admin nếu chưa tồn tại; không ghi đè mật khẩu admin hiện có.
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (email && password) {
    const existing = await User.findOne({ email });
    if (!existing) {
      const username = (email.split('@')[0] || 'admin').replace(/[^a-z0-9_]/gi, '').slice(0, 25) || 'admin';
      await User.create({
        username: `${username}_${Date.now().toString().slice(-5)}`,
        email,
        password,
        fullName: process.env.ADMIN_NAME || 'Administrator',
        role: 'admin',
        isEmailVerified: true
      });
      console.log('[DB INIT] Admin account created. Change the initial password after first login.');
    } else {
      console.log('[DB INIT] Admin email already exists; left unchanged.');
    }
  } else {
    console.log('[DB INIT] Admin skipped: set ADMIN_EMAIL and ADMIN_PASSWORD in .env');
  }

  console.log(`[DB INIT] Completed for database: ${mongoose.connection.name}`);
}

main()
  .catch((err) => { console.error('[DB INIT ERROR]', err); process.exitCode = 1; })
  .finally(async () => { await mongoose.disconnect(); });
