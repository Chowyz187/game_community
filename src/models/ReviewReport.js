const mongoose = require('mongoose');

const reviewReportSchema = new mongoose.Schema({
  review: { type: mongoose.Schema.Types.ObjectId, ref: 'Review', required: true, index: true },
  reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reason: { type: String, required: true, trim: true, maxlength: 500 },
  status: { type: String, enum: ['pending', 'resolved', 'dismissed'], default: 'pending' },
  handledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  handledAt: { type: Date, default: null }
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });

reviewReportSchema.index({ review: 1, reporter: 1, status: 1 }, { unique: true });

module.exports = mongoose.model('ReviewReport', reviewReportSchema);
