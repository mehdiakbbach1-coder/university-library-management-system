const bcrypt = require('bcrypt');
const { ApiError, all, get, positiveId, run, sendData, withDatabase } = require('./helpers');

function studentInput(body) {
  const fullName = typeof body.full_name === 'string' ? body.full_name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!fullName) throw new ApiError(400, 'full_name is required.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ApiError(400, 'A valid email address is required.');
  }
  const passwordBytes = Buffer.byteLength(password, 'utf8');
  if (passwordBytes < 12 || passwordBytes > 72) {
    throw new ApiError(400, 'password must be between 12 and 72 UTF-8 bytes.');
  }

  return { fullName, email, password };
}

function listStudents(req, res) {
  return withDatabase(async (db) => sendData(res, await all(
    db,
    `SELECT students.*,
            EXISTS (SELECT 1 FROM users WHERE users.student_id = students.id) AS has_account
     FROM students ORDER BY students.full_name`,
  )));
}

function getStudent(req, res) {
  const id = positiveId(req.params.id, 'student id');
  return withDatabase(async (db) => {
    const student = await get(
      db,
      `SELECT students.*,
              EXISTS (SELECT 1 FROM users WHERE users.student_id = students.id) AS has_account
       FROM students WHERE students.id = ?`,
      [id],
    );
    if (!student) throw new ApiError(404, 'Student not found.');
    return sendData(res, student);
  });
}

function createStudent(req, res) {
  const { fullName, email, password } = studentInput(req.body || {});
  return bcrypt.hash(password, 12).then((passwordHash) => withDatabase(async (db) => {
    await run(db, 'BEGIN IMMEDIATE');
    try {
      const existing = await get(
        db,
        `SELECT id FROM students WHERE lower(email) = lower(?)
         UNION SELECT id FROM users WHERE lower(email) = lower(?) LIMIT 1`,
        [email, email],
      );
      if (existing) throw new ApiError(409, 'A student account with that email address already exists.');

      const studentInsert = await run(
        db,
        'INSERT INTO students (full_name, email) VALUES (?, ?)',
        [fullName, email],
      );
      await run(
        db,
        'INSERT INTO users (email, password_hash, role, student_id) VALUES (?, ?, ?, ?)',
        [email, passwordHash, 'student', studentInsert.lastID],
      );
      const student = await get(
        db,
        `SELECT students.*,
                EXISTS (SELECT 1 FROM users WHERE users.student_id = students.id) AS has_account
         FROM students WHERE students.id = ?`,
        [studentInsert.lastID],
      );
      await run(db, 'COMMIT');
      return sendData(res, student, 201);
    } catch (error) {
      try {
        await run(db, 'ROLLBACK');
      } catch (rollbackError) {
        error.rollbackError = rollbackError;
      }
      throw error;
    }
  }));
}

module.exports = { createStudent, getStudent, listStudents };
