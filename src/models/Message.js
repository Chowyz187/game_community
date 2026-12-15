const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  roomId: { type: String, required: true, index: true },
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  receiver: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  content: { type: String, required: true, trim: true, maxlength: 2000 }
}, { timestamps: { createdAt: 'created_at', updatedAt: false } });

messageSchema.index({ roomId: 1, created_at: -1 });
module.exports = mongoose.model('Message', messageSchema);
