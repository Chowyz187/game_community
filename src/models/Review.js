const mongoose = require('mongoose');

const scoreSchema = new mongoose.Schema({
  gameplay: { type: Number, required: true, min: 0, max: 10 },
  graphics: { type: Number, required: true, min: 0, max: 10 },
  story: { type: Number, required: true, min: 0, max: 10 },
  audio: { type: Number, required: true, min: 0, max: 10 },
  performance: { type: Number, required: true, min: 0, max: 10 }
}, { _id: false });

const reviewSchema = new mongoose.Schema({
  game: { type: mongoose.Schema.Types.ObjectId, ref: 'Game', required: true, index: true },
  topic: { type: mongoose.Schema.Types.ObjectId, ref: 'GameTopic', default: null, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  scores: { type: scoreSchema, required: true },
  rating: { type: Number, required: true, min: 0, max: 10 },
  content: { type: String, trim: true, maxlength: 3000, default: '' },
  status: { type: String, enum: ['visible', 'hidden'], default: 'visible' }
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });

reviewSchema.index(
  { game: 1, user: 1, topic: 1 },
  { unique: true, partialFilterExpression: { topic: { $type: 'objectId' } } }
);
reviewSchema.index({ game: 1, status: 1, created_at: -1 });

module.exports = mongoose.model('Review', reviewSchema);
