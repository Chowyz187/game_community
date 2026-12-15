const mongoose = require('mongoose');

const visitSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  path: { type: String, trim: true, maxlength: 200, required: true },
  ipHash: { type: String, trim: true, maxlength: 64, default: '' }
}, { timestamps: { createdAt: 'created_at', updatedAt: false } });

visitSchema.index({ created_at: -1 });
visitSchema.index({ path: 1, created_at: -1 });

module.exports = mongoose.model('Visit', visitSchema);
