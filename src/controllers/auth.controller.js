const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { sendMail, isMailConfigured } = require('../services/mail.service');
const {
  createAuthToken,
  setAuthCookie,
  clearAuthCookie
} = require('../middlewares/auth.middleware');

function makeVerificationUrl(user, req) {
  const token = jwt.sign(
    { sub: user._id.toString(), email: user.email, purpose: 'verify-email' },
    process.env.JWT_SECRET,
    { expiresIn: '24h' }
  );
  const baseUrl = (process.env.APP_BASE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  return `${baseUrl}/auth/verify-email?token=${encodeURIComponent(token)}`;
}

async function sendVerification(user, req) {
  const verifyUrl = makeVerificationUrl(user, req);
  const text = [
    `Xin chào ${user.username},`,
    'Cảm ơn bạn đã tham gia NEWGAME.',
    'Nhấn vào liên kết sau để xác minh địa chỉ email (có hiệu lực trong 24 giờ):',
    verifyUrl,
    'Nếu bạn không tạo tài khoản này, hãy bỏ qua email.'
  ].join('\n\n');

  const html = `
    <div style="margin:0;padding:32px 12px;background:#f2f6fb;font-family:Arial,sans-serif;color:#172338">
      <div style="max-width:560px;margin:auto;padding:32px;background:#fff;border:1px solid #dce7f3;border-radius:16px">
        <div style="font-size:13px;font-weight:800;letter-spacing:2px;color:#0877d4">NEWGAME</div>
        <h1 style="font-size:24px;margin:18px 0 10px">Xác minh email của bạn</h1>
        <p>Xin chào <strong>${String(user.username).replace(/[&<>"]/g, '')}</strong>, cảm ơn bạn đã tham gia cộng đồng NEWGAME.</p>
        <p>Nhấn nút bên dưới để xác minh địa chỉ email. Liên kết có hiệu lực trong 24 giờ.</p>
        <p style="margin:26px 0"><a href="${verifyUrl}" style="display:inline-block;padding:13px 20px;border-radius:9px;background:#0877d4;color:#fff;text-decoration:none;font-weight:700">Xác minh email</a></p>
        <p style="font-size:12px;color:#718096">Nếu nút không hoạt động, sao chép liên kết sau vào trình duyệt:<br>${verifyUrl}</p>
        <p style="font-size:12px;color:#718096">Nếu bạn không tạo tài khoản này, hãy bỏ qua email.</p>
      </div>
    </div>`;

  return sendMail({
    to: user.email,
    subject: 'Xác minh email tài khoản NEWGAME',
    text,
    html
  });
}

exports.showRegister = (req, res) => {
  if (req.user) return res.redirect(req.user.role === 'admin' ? '/admin' : '/user/profile');
  res.render('pages/auth/register', { pageTitle: 'Đăng ký', error: null, values: {} });
};

exports.register = async (req, res, next) => {
  try {
    let { username, email, password, confirmPassword } = req.body;
    username = String(username || '').trim();
    email = String(email || '').trim().toLowerCase();
    password = String(password || '');
    const values = { username, email };

    if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) {
      return res.status(400).render('pages/auth/register', {
        pageTitle: 'Đăng ký', error: 'Username phải dài 3–30 ký tự, chỉ gồm chữ, số và dấu gạch dưới.', values
      });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).render('pages/auth/register', { pageTitle: 'Đăng ký', error: 'Email không hợp lệ.', values });
    }
    if (password.length < 8 || password.length > 72) {
      return res.status(400).render('pages/auth/register', { pageTitle: 'Đăng ký', error: 'Mật khẩu phải từ 8 đến 72 ký tự.', values });
    }
    if (password !== confirmPassword) {
      return res.status(400).render('pages/auth/register', { pageTitle: 'Đăng ký', error: 'Mật khẩu xác nhận không khớp.', values });
    }

    if (!isMailConfigured()) {
      return res.status(503).render('pages/auth/register', {
        pageTitle: 'Đăng ký', error: 'Hệ thống chưa cấu hình gửi email nên chưa thể đăng ký. Vui lòng liên hệ quản trị viên.', values
      });
    }

    // Tài khoản đăng ký trước đó nhưng chưa xác nhận email thì được phép đăng ký lại
    await User.deleteMany({ emailVerificationPending: true, isEmailVerified: false, $or: [{ email }, { username }] });

    const duplicate = await User.findOne({ $or: [{ email }, { username }] }).lean();
    if (duplicate) {
      return res.status(409).render('pages/auth/register', {
        pageTitle: 'Đăng ký', error: 'Email hoặc username đã được sử dụng.', values
      });
    }

    const user = await User.create({
      username, email, password, role: 'user',
      emailVerificationPending: true, verificationSentAt: new Date()
    });

    try {
      await sendVerification(user, req);
    } catch (mailError) {
      console.error('[MAIL] Không gửi được email xác nhận:', mailError.message);
      user.verificationSentAt = null;
      await user.save();
      return res.status(502).render('pages/auth/check-email', {
        pageTitle: 'Kiểm tra email', email,
        error: 'Tài khoản đã được tạo nhưng chưa gửi được thư xác nhận. Hãy thử gửi lại sau khi email hoạt động.'
      });
    }

    return res.render('pages/auth/check-email', { pageTitle: 'Kiểm tra email', email });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).render('pages/auth/register', {
        pageTitle: 'Đăng ký',
        error: 'Email hoặc username đã được sử dụng.',
        values: { username: req.body.username, email: req.body.email }
      });
    }
    next(error);
  }
};

exports.showLogin = (req, res) => {
  if (req.user) return res.redirect(req.user.role === 'admin' ? '/admin' : '/user/profile');
  res.render('pages/auth/login', { pageTitle: 'Đăng nhập', error: null, values: {} });
};

exports.login = async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).render('pages/auth/login', {
        pageTitle: 'Đăng nhập', error: 'Vui lòng nhập email và mật khẩu.', values: { email }
      });
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).render('pages/auth/login', {
        pageTitle: 'Đăng nhập', error: 'Email hoặc mật khẩu không chính xác.', values: { email }
      });
    }
    if (user.status !== 'active') {
      return res.status(403).render('pages/auth/login', {
        pageTitle: 'Đăng nhập', error: 'Tài khoản đã bị vô hiệu hóa.', values: { email }
      });
    }
    const siteEmailVerified = user.siteEmailVerified || (!user.googleId && user.isEmailVerified);
    if (user.role !== 'admin' && (!siteEmailVerified || user.emailVerificationPending)) {
      return res.status(403).render('pages/auth/login', {
        pageTitle: 'Đăng nhập',
        error: 'Email chưa được xác nhận. Hãy mở thư và bấm nút xác minh để hoàn tất đăng ký.',
        unverifiedEmail: email,
        values: { email }
      });
    }

    user.lastLoginAt = new Date();
    await user.save();
    setAuthCookie(res, createAuthToken(user._id));
    return res.redirect(user.role === 'admin' ? '/admin' : '/user/profile');
  } catch (error) {
    next(error);
  }
};

exports.verifyEmail = async (req, res, next) => {
  try {
    const token = String(req.query.token || '');
    if (!token) return res.status(400).render('pages/auth/verify-result', {
      pageTitle: 'Xác minh email', success: false, message: 'Liên kết xác minh không hợp lệ hoặc đã hết hạn.'
    });

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (payload.purpose !== 'verify-email' || !payload.sub || !payload.email) {
      throw new Error('Invalid verification token');
    }

    const user = await User.findOne({ _id: payload.sub, email: payload.email });
    if (!user) {
      return res.status(404).render('pages/auth/verify-result', {
        pageTitle: 'Xác minh email', success: false,
        message: 'Không tìm thấy tài khoản tương ứng hoặc đăng ký đã bị huỷ. Hãy đăng ký lại.'
      });
    }
    if (user.status !== 'active') {
      return res.status(403).render('pages/auth/verify-result', {
        pageTitle: 'Xác minh email', success: false, message: 'Tài khoản đã bị vô hiệu hóa.'
      });
    }

    if (user.emailVerificationPending) {
      // Đăng ký mới: xác nhận xong là đăng ký thành công và đăng nhập luôn (liên kết chỉ dùng được một lần)
      user.isEmailVerified = true;
      user.siteEmailVerified = true;
      user.emailVerificationPending = false;
      user.lastLoginAt = new Date();
      await user.save();
      setAuthCookie(res, createAuthToken(user._id));
      return res.render('pages/auth/verify-result', {
        pageTitle: 'Đăng ký thành công', success: true, loggedIn: true,
        message: 'Email đã được xác nhận. Tài khoản của bạn đã sẵn sàng và bạn đã được đăng nhập.'
      });
    }

    if (!user.isEmailVerified) {
      user.isEmailVerified = true;
      user.siteEmailVerified = true;
      await user.save();
    }
    return res.render('pages/auth/verify-result', {
      pageTitle: 'Xác minh email', success: true,
      message: 'Email này đã được xác minh. Bạn có thể đăng nhập.'
    });
  } catch (error) {
    if (error.name === 'TokenExpiredError' || error.name === 'JsonWebTokenError') {
      return res.status(400).render('pages/auth/verify-result', {
        pageTitle: 'Xác minh email', success: false, message: 'Liên kết xác minh không hợp lệ hoặc đã hết hạn.'
      });
    }
    next(error);
  }
};

exports.resendVerification = async (req, res) => {
  if (!req.user || req.user.isEmailVerified) return res.redirect('/user/profile');
  if (!isMailConfigured()) return res.redirect('/user/profile?emailVerification=not-configured');

  try {
    const user = await User.findById(req.user._id);
    await sendVerification(user, req);
    return res.redirect('/user/profile?emailVerification=sent');
  } catch (error) {
    console.error('[MAIL] Không gửi lại được email xác minh:', error.message);
    return res.redirect('/user/profile?emailVerification=failed');
  }
};

exports.resendConfirmation = async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  let info = 'Nếu email này đang chờ xác nhận, thư mới sẽ được gửi. Hãy kiểm tra cả mục Spam.';
  try {
    if (!isMailConfigured()) {
      info = 'Hệ thống gửi email chưa được cấu hình. Vui lòng báo quản trị viên.';
    } else if (email) {
      const user = await User.findOne({ email, isEmailVerified: false, status: 'active' });
      if (user) {
        user.emailVerificationPending = true;
        const recent = user.verificationSentAt && Date.now() - user.verificationSentAt.getTime() < 60 * 1000;
        if (recent) {
          info = 'Thư vừa được gửi gần đây. Hãy kiểm tra hộp thư hoặc thử lại sau một phút.';
        } else {
          await sendVerification(user, req);
          user.verificationSentAt = new Date();
          await user.save();
          info = 'Đã gửi thư xác nhận. Hãy kiểm tra hộp thư đến và mục Spam.';
        }
      }
    }
  } catch (error) {
    console.error('[MAIL] Không gửi lại được thư xác nhận:', error.message);
    info = 'Gửi email thất bại. Hãy kiểm tra cấu hình email trên máy chủ rồi thử lại.';
  }
  return res.render('pages/auth/login', { pageTitle: 'Đăng nhập', error: null, info, values: { email } });
};
exports.logout = (req, res) => {
  clearAuthCookie(res);
  res.redirect('/auth/login');
};

// ===== Đăng nhập / đăng ký bằng Google (OAuth 2.0) =====
const GOOGLE_STATE_COOKIE = 'google_oauth_state';

function googleRedirectUri(req) {
  if (process.env.GOOGLE_CALLBACK_URL) return process.env.GOOGLE_CALLBACK_URL;
  const baseUrl = (process.env.APP_BASE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  return `${baseUrl}/auth/google/callback`;
}

function googleFail(res, message) {
  return res.status(400).render('pages/auth/login', {
    pageTitle: 'Đăng nhập', error: message, values: {}
  });
}

async function makeUniqueUsername(email, name) {
  const raw = (email.split('@')[0] || name || 'user').replace(/[^a-zA-Z0-9_]/g, '_');
  const base = (raw.length >= 3 ? raw : `user_${raw}`).slice(0, 22);
  for (let i = 0; i < 10; i += 1) {
    const candidate = i === 0 ? base : `${base}_${crypto.randomInt(1000, 99999)}`;
    if (!(await User.exists({ username: candidate }))) return candidate;
  }
  return `user_${crypto.randomBytes(5).toString('hex')}`;
}

exports.googleStart = (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return googleFail(res, 'Đăng nhập bằng Google chưa được cấu hình (thiếu GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET trong .env).');
  }
  const state = crypto.randomBytes(24).toString('hex');
  res.cookie(GOOGLE_STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/auth/google',
    maxAge: 10 * 60 * 1000
  });
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: googleRedirectUri(req),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account'
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
};

exports.googleCallback = async (req, res, next) => {
  try {
    const { code, state, error } = req.query;
    const savedState = req.cookies?.[GOOGLE_STATE_COOKIE];
    res.clearCookie(GOOGLE_STATE_COOKIE, { path: '/auth/google' });

    if (error) return googleFail(res, 'Bạn đã huỷ đăng nhập bằng Google.');
    if (!code || !state || !savedState || state !== savedState) {
      return googleFail(res, 'Phiên đăng nhập Google không hợp lệ hoặc đã hết hạn. Hãy thử lại.');
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(code),
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: googleRedirectUri(req),
        grant_type: 'authorization_code'
      }),
      signal: AbortSignal.timeout(10000)
    });
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.id_token) {
      console.error('[GOOGLE] Đổi code thất bại:', tokenData.error_description || tokenData.error);
      return googleFail(res, 'Không đăng nhập được bằng Google. Hãy thử lại.');
    }

    const profile = JSON.parse(Buffer.from(tokenData.id_token.split('.')[1], 'base64url').toString());
    const validIssuer = ['https://accounts.google.com', 'accounts.google.com'].includes(profile.iss);
    if (!validIssuer || profile.aud !== process.env.GOOGLE_CLIENT_ID || !profile.sub || !profile.email) {
      return googleFail(res, 'Thông tin tài khoản Google không hợp lệ.');
    }
    if (profile.email_verified !== true) return googleFail(res, 'Email Google này chưa được xác minh.');

    const email = String(profile.email).toLowerCase();
    let user = await User.findOne({ $or: [{ googleId: profile.sub }, { email }] });
    if (user) {
      if (user.status !== 'active') return googleFail(res, 'Tài khoản đã bị vô hiệu hóa.');
      if (!user.googleId) user.googleId = profile.sub;
      if (!user.avatar?.url && profile.picture) user.avatar = { url: profile.picture, publicId: '' };
    } else {
      user = new User({
        username: await makeUniqueUsername(email, profile.name),
        email,
        googleId: profile.sub,
        fullName: String(profile.name || '').slice(0, 60),
        password: crypto.randomBytes(32).toString('hex'),
        avatar: { url: profile.picture || '', publicId: '' },
        isEmailVerified: false,
        emailVerificationPending: true,
        role: 'user'
      });
    }

    const needsSiteVerification = user.role !== 'admin' && (!user.siteEmailVerified || user.emailVerificationPending);
    if (needsSiteVerification) {
      user.emailVerificationPending = true;
      await user.save();
      if (!isMailConfigured()) {
        return res.status(503).render('pages/auth/login', {
          pageTitle: 'Đăng nhập',
          error: 'Email Google đã nhận diện, nhưng máy chủ chưa cấu hình gửi thư xác nhận.',
          unverifiedEmail: email,
          info: null,
          values: { email }
        });
      }

      const recent = user.verificationSentAt && Date.now() - user.verificationSentAt.getTime() < 60 * 1000;
      if (!recent) {
        try {
          await sendVerification(user, req);
          user.verificationSentAt = new Date();
          await user.save();
        } catch (mailError) {
          console.error('[MAIL] Không gửi được email xác nhận Google:', mailError.message);
          return res.status(502).render('pages/auth/login', {
            pageTitle: 'Đăng nhập',
            error: 'Chưa gửi được thư xác nhận. Hãy thử gửi lại từ trang đăng nhập sau khi kiểm tra cấu hình email.',
            unverifiedEmail: email,
            info: null,
            values: { email }
          });
        }
      }
      return res.render('pages/auth/check-email', { pageTitle: 'Kiểm tra email', email });
    }

    user.emailVerificationPending = false;
    user.lastLoginAt = new Date();
    await user.save();
    setAuthCookie(res, createAuthToken(user._id));
    return res.redirect(user.role === 'admin' ? '/admin' : '/user/profile');
  } catch (error) {
    next(error);
  }
};