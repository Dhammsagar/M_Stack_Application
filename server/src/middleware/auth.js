const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');

async function protect(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw new AppError('Not authorized: token missing', 401);

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new AppError('Not authorized: invalid or expired token', 401);
  }

  const user = await User.findById(payload.id);
  if (!user) throw new AppError('Not authorized: user no longer exists', 401);

  req.user = user;
  next();
}

module.exports = protect;
