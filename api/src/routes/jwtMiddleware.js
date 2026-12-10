const jwt = require('jsonwebtoken');
const { getAccessTokenSecret } = require('../config');

function createCheckJwt(options = {}) {
  return function checkJwt(req, res, next) {
    const authHeader = req.headers['authorization'];

    if (!authHeader || typeof authHeader !== 'string') {
      res.status(401).json({ message: 'Missing or invalid token' });
      return;
    }

    try {
      const parts = authHeader.split(' ');
      if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer' || !parts[1]) {
        throw new Error('Malformed authorization header');
      }

      const jwtBearer = parts[1];
      const secret = options.accessTokenSecret || getAccessTokenSecret();

      const jwtPayload = jwt.verify(jwtBearer, secret, {
        complete: true,
        algorithms: ['HS256'],
        clockTolerance: 0,
        ignoreExpiration: false,
        ignoreNotBefore: false
      });

      if (
        jwtPayload &&
        typeof jwtPayload.payload === 'object' &&
        jwtPayload.payload !== null &&
        jwtPayload.payload.tokenType === 'refresh'
      ) {
        throw new Error('Refresh token cannot be used as an access token');
      }

      req.token = jwtPayload;
      req.user = typeof jwtPayload === 'object' ? jwtPayload.payload : undefined;
      next();
    } catch (error) {
      const isExpired = error && error.name === 'TokenExpiredError';
      res.status(401).json({
        message: isExpired ? 'Expired token' : 'Missing or invalid token'
      });
    }
  };
}

const checkJwt = createCheckJwt();

module.exports = { checkJwt, createCheckJwt };
