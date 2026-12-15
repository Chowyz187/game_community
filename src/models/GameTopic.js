const mongoose = require('mongoose');

const topicSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  description: { type: String, trim: true, maxlength: 1000, default: '' },
  kind: {
    type: String,
    enum: ['award', 'feature', 'editorial'],
    default: 'award'
  },
  year: { type: Number, min: 2000, max: 2100, default: null },
  coverImage: {
    url: { type: String, default: '' },
    publicId: { type: String, default: '' }
  },
  status: { type: String, enum: ['published', 'hidden'], default: 'published' }
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });

topicSchema.index({ status: 1, created_at: -1 });

module.exports = mongoose.model('GameTopic', topicSchema);
