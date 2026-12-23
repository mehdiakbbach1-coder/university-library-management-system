const { openDatabase } = require('../database/db');

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

async function withDatabase(callback) {
  const db = await openDatabase();

  try {
    return await callback(db);
  } finally {
    await new Promise((resolve, reject) => {
      db.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

function run(db, sql, values = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, values, function (error) {
      if (error) reject(error);
      else resolve(this);
    });
  });
}

function get(db, sql, values = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, values, (error, row) => (error ? reject(error) : resolve(row)));
  });
}

function all(db, sql, values = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, values, (error, rows) => (error ? reject(error) : resolve(rows)));
  });
}

function positiveId(value, label = 'id') {
  if (!/^[1-9]\d*$/.test(String(value))) {
    throw new ApiError(400, `${label} must be a positive integer.`);
  }

  return Number(value);
}

function sendData(res, data, status = 200) {
  return res.status(status).json({ success: true, data });
}

module.exports = { ApiError, all, asyncHandler, get, positiveId, run, sendData, withDatabase };
