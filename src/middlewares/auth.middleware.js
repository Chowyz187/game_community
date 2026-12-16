const jwt = require('jsonwebtoken');
const User = require('../models/User');

const COOKIE_NAME = 'gamecommunity_token';

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000
  };
}

exports.loadUser = async (req, res, next) => {
  try {
    const token = req.cookies?.[COOKIE_NAME];
    if (!token) {
      req.user = null;
      return next();
    }

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub)
      .select('_id username email fullName avatar role status isEmailVerified siteEmailVerified emailVerificationPending');

    if (!user || user.status !== 'active') {
      res.clearCookie(COOKIE_NAME, cookieOptions());
      req.user = null;
      return next();
    }

    const siteEmailVerified = user.siteEmailVerified || (!user.googleId && user.isEmailVerified);
    if (user.role !== 'admin' && (!siteEmailVerified || user.emailVerificationPending)) {
      res.clearCookie(COOKIE_NAME, cookieOptions());
      req.user = null;
      return next();
    }

    req.user = user;
    next();
  } catch (error) {
    res.clearCookie(COOKIE_NAME, cookieOptions());
    req.user = null;
    next();
  }
};

exports.requireAuth = (req, res, next) => {
  if (!req.user) return res.redirect('/auth/login');
  next();
};

exports.requireAdmin = (req, res, next) => {
  if (!req.user) return res.redirect('/auth/login');
  if (req.user.role !== 'admin') {
    return res.status(403).render('errors/403', { pageTitle: '403 - Forbidden' });
  }
  next();
};

exports.createAuthToken = (userId) => jwt.sign(
  { sub: userId.toString() },
  process.env.JWT_SECRET,
  { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
);

exports.setAuthCookie = (res, token) => {
  res.cookie(COOKIE_NAME, token, cookieOptions());
};

exports.clearAuthCookie = (res) => {
  res.clearCookie(COOKIE_NAME, cookieOptions());
};
