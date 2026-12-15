const crypto = require('crypto');
const Visit = require('../models/Visit');

function ipFingerprint(req) {
  const ip = req.ip || req.socket?.remoteAddress || '';
  if (!ip) return '';
  return crypto.createHash('sha256').update(ip).digest('hex').slice(0, 32);
}

module.exports = (req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/admin') &&
      !req.path.startsWith('/auth') &&
      (req.path === '/' || req.path.startsWith('/forum') ||
       req.path.startsWith('/games') || req.path.startsWith('/topics'))) {
    Visit.create({
      user: req.user?._id || null,
      path: req.path.slice(0, 200),
      ipHash: ipFingerprint(req)
    }).catch((error) => console.error('[VISIT]', error.message));
  }
  next();
};
