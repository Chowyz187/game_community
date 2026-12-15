module.exports = (req, res, next) => {
  res.locals.currentPath = req.path;
  res.locals.currentUser = req.user || null;
  res.locals.isAuthenticated = Boolean(req.user);
  res.locals.isAdmin = req.user?.role === 'admin';
  res.locals.pageTitle = 'Game Community';
  next();
};
