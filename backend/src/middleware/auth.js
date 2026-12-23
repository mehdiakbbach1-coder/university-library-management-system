const jwt = require('jsonwebtoken');
const { ApiError, get, withDatabase } = require('../controllers/helpers');

const TOKEN_ISSUER = 'university-library-system';
const TOKEN_AUDIENCE = 'university-library-client';

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
    throw new ApiError(500, 'Authentication is not configured. Set JWT_SECRET to at least 32 bytes in backend/.env.');
  }
  return secret;
}

async function authenticate(req, res, next) {
  try {
    const authorization = req.get('authorization') || '';
    const match = authorization.match(/^Bearer\s+([^\s]+)$/i);
    if (!match) throw new ApiError(401, 'Authentication is required.');

    let payload;
    try {
      payload = jwt.verify(match[1], getJwtSecret(), {
        algorithms: ['HS256'],
        issuer: TOKEN_ISSUER,
        audience: TOKEN_AUDIENCE,
      });
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(401, 'The access token is invalid or expired.');
    }

    if (typeof payload.sub !== 'string' || !/^[1-9]\d*$/.test(payload.sub) || typeof payload.jti !== 'string') {
      throw new ApiError(401, 'The access token is invalid or expired.');
    }

    const user = await withDatabase(async (db) => {
      const revoked = await get(
        db,
        'SELECT jti FROM revoked_tokens WHERE jti = ? AND expires_at > ?',
        [payload.jti, Math.floor(Date.now() / 1000)],
      );
      if (revoked) throw new ApiError(401, 'This session has been logged out.');

      return get(
        db,
        `SELECT users.id, users.email, users.role, users.student_id,
                students.full_name AS full_name
         FROM users
         LEFT JOIN students ON students.id = users.student_id
         WHERE users.id = ?`,
        [Number(payload.sub)],
      );
    });

    if (!user || (user.role === 'student' && !user.student_id) || (user.role === 'admin' && user.student_id)) {
      throw new ApiError(401, 'The account associated with this token is no longer available.');
    }

    req.user = user;
    req.authToken = match[1];
    req.tokenPayload = payload;
    return next();
  } catch (error) {
    return next(error);
  }
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) return next(new ApiError(401, 'Authentication is required.'));
    if (!allowedRoles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to perform this action.'));
    }
    return next();
  };
}

module.exports = { TOKEN_AUDIENCE, TOKEN_ISSUER, authenticate, getJwtSecret, requireRole };
