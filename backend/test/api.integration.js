const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const sqlite3 = require('sqlite3');
const { TOKEN_AUDIENCE, TOKEN_ISSUER } = require('../src/middleware/auth');

const backendDirectory = path.join(__dirname, '..');
const existingDatabasePath = path.join(backendDirectory, 'data', 'library.sqlite');
const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'library-auth-test-'));
const testDatabasePath = path.join(temporaryDirectory, 'test-library.sqlite');
const port = 3417;
const baseUrl = `http://127.0.0.1:${port}`;
const adminEmail = `admin-${process.pid}@example.test`;
const adminPassword = crypto.randomBytes(24).toString('base64url');
const jwtSecret = crypto.randomBytes(48).toString('hex');
const testEnvironment = {
  ...process.env,
  ADMIN_EMAIL: adminEmail,
  ADMIN_PASSWORD: adminPassword,
  JWT_SECRET: jwtSecret,
  LIBRARY_DB_PATH: testDatabasePath,
};
let server;
let serverOutput = '';

async function request(endpoint, { method = 'GET', body, token } = {}) {
  const response = await fetch(`${baseUrl}${endpoint}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  let payload;
  try { payload = await response.json(); } catch { payload = null; }
  return { status: response.status, body: payload };
}

function pass(description) {
  console.log(`PASS ${description}`);
}

function expectStatus(result, status, description) {
  assert.equal(result.status, status, `${description}: ${JSON.stringify(result.body)}`);
  pass(`${description} (HTTP ${status})`);
}

function initializeTestDatabase() {
  const result = spawnSync(process.execPath, ['src/database/init.js'], {
    cwd: backendDirectory,
    env: testEnvironment,
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, `Initialization failed: ${result.stderr}`);
  return `${result.stdout}${result.stderr}`;
}

async function waitForServer() {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (server.exitCode !== null) throw new Error('API server exited before becoming ready.');
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  throw new Error(`API server did not become ready. ${serverOutput}`);
}

async function countsAtDatabase(databasePath) {
  const db = await new Promise((resolve, reject) => {
    const connection = new sqlite3.Database(databasePath, (error) => (error ? reject(error) : resolve(connection)));
  });
  const count = (table) => new Promise((resolve, reject) => {
    db.get(`SELECT COUNT(*) AS count FROM ${table}`, (error, row) => {
      if (error) reject(error);
      else resolve(row.count);
    });
  });
  try {
    return { students: await count('students'), books: await count('books'), borrowings: await count('borrowings') };
  } finally {
    await new Promise((resolve, reject) => db.close((error) => (error ? reject(error) : resolve())));
  }
}

async function rowsAtDatabase(databasePath, table) {
  const allowedTables = new Set(['students', 'books', 'borrowings']);
  assert.ok(allowedTables.has(table), 'Unexpected table requested for exact row snapshot.');
  const db = await new Promise((resolve, reject) => {
    const connection = new sqlite3.Database(databasePath, (error) => (error ? reject(error) : resolve(connection)));
  });
  try {
    return await new Promise((resolve, reject) => {
      db.all(`SELECT * FROM ${table} ORDER BY id`, (error, rows) => {
        if (error) reject(error);
        else resolve(rows);
      });
    });
  } finally {
    await new Promise((resolve, reject) => db.close((error) => (error ? reject(error) : resolve())));
  }
}

function exactRowsFingerprint(rows) {
  return crypto.createHash('sha256').update(JSON.stringify(rows)).digest('hex');
}

async function snapshotLibraryRecords(databasePath) {
  return {
    students: await rowsAtDatabase(databasePath, 'students'),
    books: await rowsAtDatabase(databasePath, 'books'),
    borrowings: await rowsAtDatabase(databasePath, 'borrowings'),
  };
}

function assertExactRows(actual, expected, label) {
  assert.equal(exactRowsFingerprint(actual), exactRowsFingerprint(expected), `${label} exact row contents changed.`);
}

async function createAbortUserInsertTrigger(email) {
  const db = await new Promise((resolve, reject) => {
    const connection = new sqlite3.Database(testDatabasePath, (error) => (error ? reject(error) : resolve(connection)));
  });
  try {
    await new Promise((resolve, reject) => db.run(
      `CREATE TRIGGER reject_atomic_failure_user BEFORE INSERT ON users
       WHEN lower(NEW.email) = lower('${email.replaceAll("'", "''")}') BEGIN SELECT RAISE(ABORT, 'test insert failure'); END`,
      (error) => (error ? reject(error) : resolve()),
    ));
  } finally {
    await new Promise((resolve, reject) => db.close((error) => (error ? reject(error) : resolve())));
  }
}

async function removeAbortUserInsertTrigger() {
  const db = await new Promise((resolve, reject) => {
    const connection = new sqlite3.Database(testDatabasePath, (error) => (error ? reject(error) : resolve(connection)));
  });
  try {
    await new Promise((resolve, reject) => db.run('DROP TRIGGER IF EXISTS reject_atomic_failure_user', (error) => (error ? reject(error) : resolve())));
  } finally {
    await new Promise((resolve, reject) => db.close((error) => (error ? reject(error) : resolve())));
  }
}

async function recordExists(table, column, value) {
  const allowed = { students: 'email', users: 'email' };
  assert.equal(allowed[table], column, 'Unexpected table or column requested for existence check.');
  const db = await new Promise((resolve, reject) => {
    const connection = new sqlite3.Database(testDatabasePath, (error) => (error ? reject(error) : resolve(connection)));
  });
  try {
    return await new Promise((resolve, reject) => db.get(
      `SELECT 1 AS found FROM ${table} WHERE lower(${column}) = lower(?)`, [value],
      (error, row) => (error ? reject(error) : resolve(Boolean(row))),
    ));
  } finally {
    await new Promise((resolve, reject) => db.close((error) => (error ? reject(error) : resolve())));
  }
}

async function accountCountAtDatabase(databasePath) {
  const db = await new Promise((resolve, reject) => {
    const connection = new sqlite3.Database(databasePath, (error) => (error ? reject(error) : resolve(connection)));
  });
  try {
    const table = await new Promise((resolve, reject) => {
      db.get("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'users'", (error, row) => {
        if (error) reject(error);
        else resolve(row);
      });
    });
    if (!table) return 0;
    return await new Promise((resolve, reject) => {
      db.get('SELECT COUNT(*) AS count FROM users', (error, row) => {
        if (error) reject(error);
        else resolve(row.count);
      });
    });
  } finally {
    await new Promise((resolve, reject) => db.close((error) => (error ? reject(error) : resolve())));
  }
}

async function readTestUsers() {
  const db = await new Promise((resolve, reject) => {
    const connection = new sqlite3.Database(testDatabasePath, (error) => (error ? reject(error) : resolve(connection)));
  });
  const rows = await new Promise((resolve, reject) => {
    db.all('SELECT email, password_hash, role, student_id FROM users ORDER BY role, email', (error, values) => {
      if (error) reject(error);
      else resolve(values);
    });
  });
  await new Promise((resolve, reject) => db.close((error) => (error ? reject(error) : resolve())));
  return rows;
}

async function verifyAccountConstraints(users, existingStudentId) {
  const db = await new Promise((resolve, reject) => {
    const connection = new sqlite3.Database(testDatabasePath, (error) => (error ? reject(error) : resolve(connection)));
  });
  const hash = users[0].password_hash;
  await new Promise((resolve, reject) => db.run('PRAGMA foreign_keys = ON', (error) => (error ? reject(error) : resolve())));
  const rejectInsert = (values) => new Promise((resolve, reject) => {
    db.run(
      'INSERT INTO users (email, password_hash, role, student_id) VALUES (?, ?, ?, ?)',
      values,
      (error) => (error ? resolve() : reject(new Error('Invalid account row unexpectedly succeeded.'))),
    );
  });

  try {
    await rejectInsert([`admin-link-${process.pid}@example.test`, hash, 'admin', existingStudentId]);
    await rejectInsert([`student-link-${process.pid}@example.test`, hash, 'student', null]);
    await rejectInsert([`bad-role-${process.pid}@example.test`, hash, 'librarian', null]);
    await rejectInsert([`bad-password-${process.pid}@example.test`, 'plain-text-password', 'admin', null]);
    await rejectInsert([`missing-student-${process.pid}@example.test`, hash, 'student', 999999]);
  } finally {
    await new Promise((resolve, reject) => db.close((error) => (error ? reject(error) : resolve())));
  }
}

async function main() {
  const originalCounts = await countsAtDatabase(existingDatabasePath);
  const originalRows = await snapshotLibraryRecords(existingDatabasePath);
  fs.copyFileSync(existingDatabasePath, testDatabasePath);
  const copiedCounts = await countsAtDatabase(testDatabasePath);
  const copiedRows = await snapshotLibraryRecords(testDatabasePath);
  assert.deepEqual(copiedCounts, originalCounts);
  for (const table of ['students', 'books', 'borrowings']) assertExactRows(copiedRows[table], originalRows[table], `Copied ${table}`);
  const copiedUserCount = await accountCountAtDatabase(testDatabasePath);
  const firstInit = initializeTestDatabase();
  assert.match(firstInit, /Initial admin account created/);
  assert.deepEqual(await countsAtDatabase(testDatabasePath), copiedCounts);
  assert.equal(await accountCountAtDatabase(testDatabasePath), copiedUserCount + 1);
  const secondInit = initializeTestDatabase();
  assert.match(secondInit, /Initial admin account already exists/);
  assert.deepEqual(await countsAtDatabase(testDatabasePath), copiedCounts);
  assert.equal(await accountCountAtDatabase(testDatabasePath), copiedUserCount + 1);
  pass('safe initialization creates one admin account and reruns without duplication');
  pass('migration preserves existing sample books, students, and borrowing records');

  server = spawn(process.execPath, ['src/app.js'], {
    cwd: backendDirectory,
    env: { ...testEnvironment, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout.on('data', (chunk) => { serverOutput += chunk; });
  server.stderr.on('data', (chunk) => { serverOutput += chunk; });
  await waitForServer();

  const unauthenticatedBooks = await request('/api/books');
  expectStatus(unauthenticatedBooks, 401, 'reject unauthenticated protected API access');
  expectStatus(await request('/api/auth/me'), 401, 'reject unauthenticated current-user requests');
  expectStatus(await request('/api/auth/logout', { method: 'POST' }), 401, 'reject unauthenticated logout requests');

  const adminLogin = await request('/api/auth/login', {
    method: 'POST', body: { email: adminEmail, password: adminPassword },
  });
  expectStatus(adminLogin, 200, 'admin login succeeds');
  const adminToken = adminLogin.body.data.token;
  assert.equal(adminLogin.body.data.user.role, 'admin');
  assert.equal(Object.hasOwn(adminLogin.body.data.user, 'password_hash'), false);
  const adminMe = await request('/api/auth/me', { token: adminToken });
  expectStatus(adminMe, 200, 'protected current-user endpoint returns admin');
  assert.equal(adminMe.body.data.role, 'admin');

  expectStatus(await request('/api/auth/me', { token: 'malformed-token' }), 401, 'reject malformed JWT tokens');
  const tokenParts = adminToken.split('.');
  const alteredSignature = `${tokenParts[2][0] === 'A' ? 'B' : 'A'}${tokenParts[2].slice(1)}`;
  expectStatus(await request('/api/auth/me', { token: `${tokenParts[0]}.${tokenParts[1]}.${alteredSignature}` }), 401, 'reject tampered JWT tokens');
  const expiredToken = jwt.sign({}, jwtSecret, {
    algorithm: 'HS256', subject: String(adminLogin.body.data.user.id), jwtid: `expired-${process.pid}`,
    issuer: TOKEN_ISSUER, audience: TOKEN_AUDIENCE, expiresIn: -60,
  });
  expectStatus(await request('/api/auth/me', { token: expiredToken }), 401, 'reject expired JWT tokens');

  const wrongPassword = await request('/api/auth/login', {
    method: 'POST', body: { email: adminEmail, password: 'incorrect-password-value' },
  });
  expectStatus(wrongPassword, 401, 'incorrect password is rejected');

  const bookPayload = {
    title: 'Authorization Workflow Book', author: 'Security Test', category: 'Testing',
    isbn: '9780000000881', total_quantity: 2, available_quantity: 2,
  };
  const adminBook = await request('/api/books', { method: 'POST', body: bookPayload, token: adminToken });
  expectStatus(adminBook, 201, 'admin can create a book');
  const bookId = adminBook.body.data.id;
  const updatedBook = await request(`/api/books/${bookId}`, {
    method: 'PUT', token: adminToken,
    body: { ...bookPayload, title: 'Authorization Workflow Book Updated' },
  });
  expectStatus(updatedBook, 200, 'admin can update a book');

  const studentPassword = crypto.randomBytes(24).toString('base64url');
  const studentOne = await request('/api/students', {
    method: 'POST', token: adminToken,
    body: { full_name: 'Auth Test Student One', email: 'auth-one@example.test', password: studentPassword },
  });
  expectStatus(studentOne, 201, 'admin can create a student account');
  assert.equal(studentOne.body.data.has_account, 1);
  const secondStudentPassword = crypto.randomBytes(24).toString('base64url');
  const studentTwo = await request('/api/students', {
    method: 'POST', token: adminToken,
    body: { full_name: 'Auth Test Student Two', email: 'auth-two@example.test', password: secondStudentPassword },
  });
  expectStatus(studentTwo, 201, 'admin can create a second student account');

  const duplicateStudent = await request('/api/students', {
    method: 'POST', token: adminToken,
    body: { full_name: 'Duplicate Student', email: 'AUTH-ONE@example.test', password: studentPassword },
  });
  expectStatus(duplicateStudent, 409, 'admin cannot create duplicate student email');
  const studentsList = await request('/api/students', { token: adminToken });
  expectStatus(studentsList, 200, 'admin can view students');
  assert.ok(studentsList.body.data.some((student) => student.id === studentOne.body.data.id));
  assert.equal(Object.hasOwn(studentsList.body.data[0], 'password_hash'), false);

  const studentLogin = await request('/api/auth/login', {
    method: 'POST', body: { email: 'AUTH-ONE@example.test', password: studentPassword },
  });
  expectStatus(studentLogin, 200, 'student login succeeds');
  const studentToken = studentLogin.body.data.token;
  const studentId = studentLogin.body.data.user.student_id;
  assert.equal(studentLogin.body.data.user.role, 'student');
  assert.equal(Object.hasOwn(studentLogin.body.data.user, 'password_hash'), false);
  pass('login responses do not expose password hashes');

  expectStatus(await request(`/api/students/${studentId}`, { token: studentToken }), 403, 'student cannot access their student record endpoint');
  expectStatus(await request(`/api/students/${studentTwo.body.data.id}`, { token: studentToken }), 403, 'student cannot access another student record endpoint');

  const studentBooks = await request('/api/books', { token: studentToken });
  expectStatus(studentBooks, 200, 'student can browse books');
  const studentCreateBook = await request('/api/books', { method: 'POST', token: studentToken, body: bookPayload });
  expectStatus(studentCreateBook, 403, 'student cannot create a book');
  const studentUpdateBook = await request(`/api/books/${bookId}`, { method: 'PUT', token: studentToken, body: bookPayload });
  expectStatus(studentUpdateBook, 403, 'student cannot update a book');
  const studentDeleteBook = await request(`/api/books/${bookId}`, { method: 'DELETE', token: studentToken });
  expectStatus(studentDeleteBook, 403, 'student cannot delete a book');
  const studentListStudents = await request('/api/students', { token: studentToken });
  expectStatus(studentListStudents, 403, 'student cannot manage student accounts');
  const studentAllBorrowings = await request('/api/borrowings', { token: studentToken });
  expectStatus(studentAllBorrowings, 403, 'student cannot view all borrowing records');

  const borrowing = await request('/api/borrowings', {
    method: 'POST', token: studentToken, body: { book_id: bookId },
  });
  expectStatus(borrowing, 201, 'student can borrow a book for their own account');
  const borrowingId = borrowing.body.data.id;
  const studentOwnRecords = await request(`/api/borrowings/student/${studentId}`, { token: studentToken });
  expectStatus(studentOwnRecords, 200, 'student can view their own borrowing records');
  assert.equal(studentOwnRecords.body.data.length, 1);

  const borrowedForOther = await request('/api/borrowings', {
    method: 'POST', token: studentToken,
    body: { book_id: bookId, student_id: studentTwo.body.data.id },
  });
  expectStatus(borrowedForOther, 403, 'student cannot borrow on behalf of another student');
  const otherRecords = await request(`/api/borrowings/student/${studentTwo.body.data.id}`, { token: studentToken });
  expectStatus(otherRecords, 403, 'student cannot view another student history');

  const failedAccountEmail = `atomic-failure-${process.pid}@example.test`;
  await createAbortUserInsertTrigger(failedAccountEmail);
  try {
    const failedAccount = await request('/api/students', {
      method: 'POST', token: adminToken,
      body: { full_name: 'Atomic Failure Student', email: failedAccountEmail, password: crypto.randomBytes(24).toString('base64url') },
    });
    expectStatus(failedAccount, 400, 'reject student account when linked user creation fails');
    assert.equal(await recordExists('students', 'email', failedAccountEmail), false);
    assert.equal(await recordExists('users', 'email', failedAccountEmail), false);
    pass('failed student-account creation leaves neither an orphan student nor user record');
  } finally {
    await removeAbortUserInsertTrigger();
  }

  const secondStudentLogin = await request('/api/auth/login', {
    method: 'POST', body: { email: 'auth-two@example.test', password: secondStudentPassword },
  });
  expectStatus(secondStudentLogin, 200, 'second student login succeeds');
  const secondStudentBorrowing = await request('/api/borrowings', {
    method: 'POST', token: secondStudentLogin.body.data.token, body: { book_id: bookId },
  });
  expectStatus(secondStudentBorrowing, 201, 'second student can borrow for their own account');
  const returnAnotherStudentsBorrowing = await request(
    `/api/borrowings/${secondStudentBorrowing.body.data.id}/return`,
    { method: 'PUT', token: studentToken },
  );
  expectStatus(returnAnotherStudentsBorrowing, 403, 'student cannot return another student borrowing');

  const returned = await request(`/api/borrowings/${borrowingId}/return`, { method: 'PUT', token: studentToken });
  expectStatus(returned, 200, 'student can return their own book');
  assert.equal(returned.body.data.status, 'returned');
  const secondReturn = await request(`/api/borrowings/${borrowingId}/return`, { method: 'PUT', token: studentToken });
  expectStatus(secondReturn, 409, 'student cannot return the same borrowing twice');

  const adminBorrowings = await request('/api/borrowings', { token: adminToken });
  expectStatus(adminBorrowings, 200, 'admin can view all borrowing records');
  const deletedBook = await request(`/api/books/${bookId}`, { method: 'DELETE', token: adminToken });
  expectStatus(deletedBook, 409, 'admin cannot delete a book referenced by a borrowing');

  const removableBook = await request('/api/books', {
    method: 'POST', token: adminToken,
    body: { title: 'Unreferenced Admin Book', author: 'Security Test', category: 'Testing', total_quantity: 1, available_quantity: 1 },
  });
  expectStatus(removableBook, 201, 'admin can create an unreferenced book');
  const adminDelete = await request(`/api/books/${removableBook.body.data.id}`, { method: 'DELETE', token: adminToken });
  expectStatus(adminDelete, 200, 'admin can delete an unreferenced book');

  const users = await readTestUsers();
  assert.equal(users.length, copiedUserCount + 3);
  assert.ok(users.every((user) => /^\$2[aby]\$/.test(user.password_hash)));
  assert.ok(await bcrypt.compare(adminPassword, users.find((user) => user.role === 'admin').password_hash));
  assert.ok(await bcrypt.compare(studentPassword, users.find((user) => user.email === 'auth-one@example.test').password_hash));
  pass('account passwords are bcrypt hashes and compare to their source passwords');
  await verifyAccountConstraints(users, studentOne.body.data.id);
  pass('database constraints reject invalid role, link, foreign key, and plain-text password values');

  const loggedOut = await request('/api/auth/logout', { method: 'POST', token: adminToken });
  expectStatus(loggedOut, 200, 'logout succeeds');
  const afterLogout = await request('/api/auth/me', { token: adminToken });
  expectStatus(afterLogout, 401, 'logged-out token is revoked');

  const finalCounts = await countsAtDatabase(existingDatabasePath);
  assert.deepEqual(finalCounts, originalCounts);
  const finalRows = await snapshotLibraryRecords(existingDatabasePath);
  for (const table of ['students', 'books', 'borrowings']) assertExactRows(finalRows[table], originalRows[table], `Original database ${table}`);
  const testRowsAfter = await snapshotLibraryRecords(testDatabasePath);
  for (const table of ['students', 'books', 'borrowings']) {
    const originalIds = new Set(copiedRows[table].map((row) => row.id));
    const preservedRows = testRowsAfter[table].filter((row) => originalIds.has(row.id));
    assertExactRows(preservedRows, copiedRows[table], `Isolated test database original ${table}`);
  }
  pass('existing project and isolated-copy records retain exact student, book, and borrowing row contents');
  console.log('All authentication and authorization checks passed.');
}

main()
  .catch((error) => {
    console.error(error);
    if (server) console.error('API server output:', serverOutput);
    process.exitCode = 1;
  })
  .finally(() => {
    if (server && server.exitCode === null) server.kill('SIGTERM');
    fs.rmSync(temporaryDirectory, { recursive: true, force: true });
  });
