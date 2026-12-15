module.exports = (err, req, res, next) => {
  console.error(err);
  const status = Number(err.status || err.statusCode || 500);
  if (res.headersSent) return next(err);
  if (status === 400) return res.status(400).render('errors/400', { pageTitle: '400 - Bad Request' });
  if (status === 403) return res.status(403).render('errors/403', { pageTitle: '403 - Forbidden' });
  res.status(500).render('errors/500', {
    pageTitle: '500 - Server Error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Đã xảy ra lỗi. Vui lòng thử lại sau.'
  });
};
