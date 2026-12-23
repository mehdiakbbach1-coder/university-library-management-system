const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { ApiError, get, run, sendData, withDatabase } = require('./helpers');
const { getJwtSecret, TOKEN_AUDIENCE, TOKEN_ISSUER } = require('../middleware/auth');

const dummyPasswordHash = bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12);

function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    student_id: user.student_id,
    full_name: user.full_name || null,
  };
}

async function login(req, res) {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!validEmail(email) || !password || Buffer.byteLength(password, 'utf8') > 72) {
    throw new ApiError(400, 'A valid email address and password are required.');
  }

  const user = await withDatabase((db) => get(
    db,
    `SELECT users.id, users.email, users.password_hash, users.role, users.student_id,
            students.full_name AS full_name
     FROM users
     LEFT JOIN students ON students.id = users.student_id
     WHERE lower(users.email) = lower(?)`,
    [email],
  ));

  const hash = user ? user.password_hash : await dummyPasswordHash;
  const matches = await bcrypt.compare(password, hash);
  if (!user || !matches) throw new ApiError(401, 'Email or password is incorrect.');

  const token = jwt.sign({}, getJwtSecret(), {
    algorithm: 'HS256',
    subject: String(user.id),
    jwtid: crypto.randomUUID(),
    issuer: TOKEN_ISSUER,
    audience: TOKEN_AUDIENCE,
    expiresIn: '1h',
  });

  return sendData(res, { token, user: publicUser(user) });
}

function me(req, res) {
  return sendData(res, publicUser(req.user));
}

async function logout(req, res) {
  const expiresAt = Number(req.tokenPayload.exp);
  if (typeof req.tokenPayload.jti !== 'string' || !Number.isInteger(expiresAt)) {
    throw new ApiError(401, 'The access token is invalid or expired.');
  }

  await withDatabase(async (db) => {
    await run(db, 'DELETE FROM revoked_tokens WHERE expires_at <= ?', [Math.floor(Date.now() / 1000)]);
    await run(db, 'INSERT OR IGNORE INTO revoked_tokens (jti, expires_at) VALUES (?, ?)', [req.tokenPayload.jti, expiresAt]);
  });

  return sendData(res, { message: 'You have been logged out.' });
}

module.exports = { login, logout, me };
