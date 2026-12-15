const mongoose = require('mongoose');

const mediaSchema = new mongoose.Schema({
  url: { type: String, required: true },
  publicId: { type: String, required: true }
}, { _id: false });

const postSchema = new mongoose.Schema({
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 150 },
  content: { type: String, required: true, trim: true, maxlength: 10000 },
  images: [mediaSchema],
  video: {
    url: { type: String, default: '' },
    publicId: { type: String, default: '' }
  },
  status: { type: String, enum: ['published', 'hidden'], default: 'published' },
  likeCount: { type: Number, default: 0 }
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });

postSchema.index({ status: 1, created_at: -1 });

module.exports = mongoose.model('Post', postSchema);
