const mongoose = require('mongoose');

const imageSchema = new mongoose.Schema({
  url: { type: String, default: '' },
  publicId: { type: String, default: '' }
}, { _id: false });

const gameSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  description: { type: String, default: '' },
  article: { type: String, maxlength: 10000, default: '' },
  coverImage: { type: imageSchema, default: () => ({ url: '', publicId: '' }) },
  bannerImage: { type: imageSchema, default: () => ({ url: '', publicId: '' }) },
  genres: [{ type: String, trim: true }],
  topics: [{ type: mongoose.Schema.Types.ObjectId, ref: 'GameTopic', index: true }],
  releaseDate: { type: Date, default: null },
  averageRating: { type: Number, min: 0, max: 10, default: 0 },
  reviewCount: { type: Number, default: 0 },
  status: { type: String, enum: ['published', 'hidden'], default: 'published' }
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });

module.exports = mongoose.model('Game', gameSchema);
