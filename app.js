require('dotenv').config();

const express = require('express');
const http = require('http');
const path = require('path');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');

const connectDB = require('./src/config/database');
const { loadUser } = require('./src/middlewares/auth.middleware');
const attachLocals = require('./src/middlewares/locals.middleware');
const notFound = require('./src/middlewares/notFound.middleware');
const errorHandler = require('./src/middlewares/error.middleware');
const realtime = require('./src/services/realtime');

const authRoutes = require('./src/routes/auth.routes');
const homeRoutes = require('./src/routes/home.routes');
const userRoutes = require('./src/routes/user.routes');
const adminRoutes = require('./src/routes/admin.routes');
const adminReviewRoutes = require('./src/routes/adminReview.routes');
const adminGameRoutes = require('./src/routes/adminGame.routes');
const forumRoutes = require('./src/routes/forum.routes');
const gameRoutes = require('./src/routes/game.routes');
const topicRoutes = require('./src/routes/topic.routes');
const trackVisit = require('./src/middlewares/visit.middleware');

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.set('view engine', 'pug');
app.set('views', path.join(__dirname, 'src', 'views'));

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net"],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", 'https:'],
      fontSrc: ["'self'", 'https:', 'data:']
    }
  }
}));

if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

app.use(express.urlencoded({ extended: false, limit: '20kb' }));
app.use(express.json({ limit: '20kb' }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});


app.use(loadUser);
app.use(attachLocals);
app.use(trackVisit);

app.use('/', homeRoutes);
app.use('/auth', authRoutes);
app.use('/user', userRoutes);
app.use('/admin', adminRoutes);
app.use('/admin/reviews', adminReviewRoutes);
app.use('/admin', adminGameRoutes);
app.use('/forum', forumRoutes);
app.use('/games', gameRoutes);
app.use('/topics', topicRoutes);

if (process.env.NODE_ENV !== 'production') {
  app.get('/__test/errors/:code', (req, res) => {
    const code = String(req.params.code);
    if (!['400', '403', '404', '500'].includes(code)) {
      return res.status(404).render('errors/404', { pageTitle: '404 - Không tìm thấy trang' });
    }
    const messages = {
      400: 'Đây là trang mẫu cho lỗi yêu cầu không hợp lệ.',
      403: 'Đây là trang mẫu cho lỗi truy cập bị từ chối.',
      404: 'Đây là trang mẫu cho lỗi không tìm thấy trang.',
      500: 'Đây là trang mẫu cho lỗi máy chủ.'
    };
    if (code === '500') {
      return res.status(500).render('errors/500', {
        pageTitle: '500 - Server Error',
        message: messages[code]
      });
    }
    return res.status(Number(code)).render(`errors/${code}`, {
      pageTitle: `${code} - Error`
    });
  });
}

app.use(notFound);
app.use(errorHandler);

async function startServer() {
  if (!process.env.MONGODB_URI) throw new Error('Thiếu MONGODB_URI trong file .env');
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('Thiếu JWT_SECRET hoặc JWT_SECRET phải có ít nhất 32 ký tự');
  }
  await connectDB();
  let port = Number(process.env.PORT || 3000);
  const maxPortAttempts = 10;

  for (let attempt = 0; attempt < maxPortAttempts; attempt += 1) {
    const server = http.createServer(app);
    realtime.init(server);

    const started = await new Promise((resolve) => {
      server.once('error', (error) => {
        if (error.code === 'EADDRINUSE') {
          console.warn(`[SERVER] Port ${port} đang được sử dụng.`);
          resolve(false);
          return;
        }
        resolve(error);
      });

      server.listen(port, () => {
        console.log(`[SERVER] http://localhost:${port}`);
        resolve(true);
      });
    });

    if (started === true) return;
    if (started instanceof Error) throw started;
    port += 1;
  }

  throw new Error(`Không tìm thấy port trống trong khoảng ${Number(process.env.PORT || 3000)}-${port - 1}.`);
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error('[STARTUP ERROR]', error);
    process.exit(1);
  });
}

module.exports = app;
