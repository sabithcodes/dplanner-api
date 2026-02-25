const jwt = require('jsonwebtoken');
require('dotenv').config();

// Middleware to verify JWT token
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

// Middleware to check if user is admin
const isAdmin = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    res.status(403).json({ error: 'Admin access required' });
  }
};

// Middleware to check if user is accessing their own data or is admin
const isOwnerOrAdmin = (paramName = 'userId') => {
  return (req, res, next) => {
    const requestedUserId = parseInt(req.params[paramName]) || parseInt(req.body[paramName]);
    const currentUserId = req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (isAdmin || currentUserId === requestedUserId) {
      next();
    } else {
      res.status(403).json({ error: 'Access denied' });
    }
  };
};

module.exports = {
  authenticateToken,
  isAdmin,
  isOwnerOrAdmin
};
