require('dotenv').config();

const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const { openDatabase } = require('./db');

function run(db, sql, values = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, values, function (error) {
      if (error) reject(error);
      else resolve(this);
    });
  });
}

async function initializeDatabase() {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (Boolean(adminEmail) !== Boolean(adminPassword)) {
    throw new Error('Set both ADMIN_EMAIL and ADMIN_PASSWORD to create the initial admin account.');
  }
  if (adminEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
    throw new Error('ADMIN_EMAIL must be a valid email address.');
  }
  if (adminPassword && (Buffer.byteLength(adminPassword, 'utf8') < 12 || Buffer.byteLength(adminPassword, 'utf8') > 72)) {
    throw new Error('ADMIN_PASSWORD must be between 12 and 72 UTF-8 bytes.');
  }
  if (adminPassword && (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET, 'utf8') < 32)) {
    throw new Error('Set JWT_SECRET to at least 32 bytes before creating the admin account.');
  }

  const db = await openDatabase();
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');

  try {
    await new Promise((resolve, reject) => {
      db.exec(schema, (error) => (error ? reject(error) : resolve()));
    });

    const students = [
      ['Amina Hassan', 'amina.hassan@example.edu'],
      ['Daniel Chen', 'daniel.chen@example.edu'],
      ['Sofia Patel', 'sofia.patel@example.edu'],
    ];

    for (const student of students) {
      await run(
        db,
        'INSERT OR IGNORE INTO students (full_name, email) VALUES (?, ?)',
        student,
      );
    }

    const books = [
      ['Introduction to Algorithms', 'Thomas H. Cormen et al.', 'Computer Science', '9780262046305', 4],
      ['The Left Hand of Darkness', 'Ursula K. Le Guin', 'Science Fiction', '9780441478125', 3],
      ['A Brief History of Time', 'Stephen Hawking', 'Science', '9780553380163', 2],
    ];

    for (const book of books) {
      await run(
        db,
        `INSERT OR IGNORE INTO books
          (title, author, category, isbn, total_quantity, available_quantity)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [...book, book[4]],
      );
    }

    if (adminEmail) {
      await run(db, 'BEGIN IMMEDIATE');
      try {
        const existingAdmin = await new Promise((resolve, reject) => {
          db.get('SELECT id, role FROM users WHERE lower(email) = lower(?)', [adminEmail], (error, row) => {
            if (error) reject(error);
            else resolve(row);
          });
        });

        if (existingAdmin && existingAdmin.role !== 'admin') {
          throw new Error('ADMIN_EMAIL is already assigned to a student account. Choose a different email.');
        }

        if (existingAdmin) {
          console.log('Initial admin account already exists; no duplicate was created.');
        } else {
          const passwordHash = await bcrypt.hash(adminPassword, 12);
          await run(
            db,
            'INSERT INTO users (email, password_hash, role, student_id) VALUES (?, ?, ?, NULL)',
            [adminEmail, passwordHash, 'admin'],
          );
          console.log('Initial admin account created from environment variables.');
        }
        await run(db, 'COMMIT');
      } catch (error) {
        try {
          await run(db, 'ROLLBACK');
        } catch (rollbackError) {
          error.rollbackError = rollbackError;
        }
        throw error;
      }
    } else {
      console.warn('ADMIN_EMAIL and ADMIN_PASSWORD are unset; database migrated without creating an admin account.');
    }

    console.log('Database initialized with sample students and books.');
  } finally {
    await new Promise((resolve, reject) => {
      db.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

initializeDatabase().catch((error) => {
  console.error('Database initialization failed:', error.message);
  process.exitCode = 1;
});
