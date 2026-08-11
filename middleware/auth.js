function requireAuth(req, res, next) {
  if (!Number.isSafeInteger(Number(req.session.userId)) || Number(req.session.userId) <= 0) {
    return res.status(401).json({ error: 'You must be logged in.' });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!Number.isSafeInteger(Number(req.session.userId)) || Number(req.session.userId) <= 0) {
    return res.status(401).json({ error: 'You must be logged in.' });
  }
  if (!req.session.isAdmin) {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  next();
}

module.exports = { requireAuth, requireAdmin };
