const jwt = require('jsonwebtoken');

// This function runs BEFORE protected routes
// It checks if the request has a valid token
const authMiddleware = (req, res, next) => {
  
  // Get token from request header
  const token = req.header('Authorization');

  // If no token, block access
  if (!token) {
    return res.status(401).json({ message: 'No token, access denied' });
  }

  try {
    // Verify the token is real and not expired
    const decoded = jwt.verify(
      token.replace('Bearer ', ''), // removes "Bearer " prefix
      process.env.JWT_SECRET
    );

    // Attach user info to request
    req.user = decoded;

    // Move to next function (the actual route)
    next();

  } catch (error) {
    res.status(401).json({ message: 'Token is not valid' });
  }
};

module.exports = authMiddleware;