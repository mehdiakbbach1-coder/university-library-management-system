const { ApiError, all, get, positiveId, run, sendData, withDatabase } = require('./helpers');

const borrowingSelect = `
  SELECT borrowings.*, students.full_name AS student_name, students.email AS student_email,
         books.title AS book_title, books.author AS book_author, books.isbn AS book_isbn
  FROM borrowings
  JOIN students ON students.id = borrowings.student_id
  JOIN books ON books.id = borrowings.book_id`;

function listBorrowings(req, res) {
  return withDatabase(async (db) => {
    const borrowings = await all(db, `${borrowingSelect} ORDER BY borrowings.borrow_date DESC, borrowings.id DESC`);
    return sendData(res, borrowings);
  });
}

function listStudentBorrowings(req, res) {
  const studentId = positiveId(req.params.studentId, 'student id');
  if (req.user.role === 'student' && req.user.student_id !== studentId) {
    throw new ApiError(403, 'Students can only view their own borrowing records.');
  }
  return withDatabase(async (db) => {
    const student = await get(db, 'SELECT id FROM students WHERE id = ?', [studentId]);
    if (!student) throw new ApiError(404, 'Student not found.');
    const borrowings = await all(
      db,
      `${borrowingSelect} WHERE borrowings.student_id = ? ORDER BY borrowings.borrow_date DESC, borrowings.id DESC`,
      [studentId],
    );
    return sendData(res, borrowings);
  });
}

function parseBorrowRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'A JSON object with book_id is required.');
  }

  return {
    bookId: positiveId(body.book_id, 'book_id'),
  };
}

function createBorrowing(req, res) {
  const { bookId } = parseBorrowRequest(req.body);
  const studentId = req.user.student_id;

  if (!studentId) throw new ApiError(403, 'A student account is required to borrow a book.');
  if (req.body.student_id !== undefined && Number(req.body.student_id) !== studentId) {
    throw new ApiError(403, 'Students can only borrow books for their own account.');
  }

  return withDatabase(async (db) => {
    await run(db, 'BEGIN IMMEDIATE');
    try {
      const student = await get(db, 'SELECT id FROM students WHERE id = ?', [studentId]);
      if (!student) throw new ApiError(404, 'Student not found.');

      const book = await get(db, 'SELECT id, available_quantity FROM books WHERE id = ?', [bookId]);
      if (!book) throw new ApiError(404, 'Book not found.');
      if (book.available_quantity < 1) throw new ApiError(400, 'No copies of this book are available.');

      const update = await run(
        db,
        'UPDATE books SET available_quantity = available_quantity - 1 WHERE id = ? AND available_quantity > 0',
        [bookId],
      );
      if (update.changes !== 1) throw new ApiError(400, 'No copies of this book are available.');

      const insert = await run(
        db,
        `INSERT INTO borrowings (student_id, book_id, borrow_date, status)
         VALUES (?, ?, CURRENT_TIMESTAMP, 'borrowed')`,
        [studentId, bookId],
      );
      const borrowing = await get(db, `${borrowingSelect} WHERE borrowings.id = ?`, [insert.lastID]);
      await run(db, 'COMMIT');
      return sendData(res, borrowing, 201);
    } catch (error) {
      try {
        await run(db, 'ROLLBACK');
      } catch (rollbackError) {
        error.rollbackError = rollbackError;
      }
      throw error;
    }
  });
}

function returnBorrowing(req, res) {
  const id = positiveId(req.params.id, 'borrowing id');

  return withDatabase(async (db) => {
    await run(db, 'BEGIN IMMEDIATE');
    try {
      const borrowing = await get(db, 'SELECT * FROM borrowings WHERE id = ?', [id]);
      if (!borrowing) throw new ApiError(404, 'Borrowing record not found.');
      if (borrowing.student_id !== req.user.student_id) {
        throw new ApiError(403, 'Students can only return their own borrowing records.');
      }
      if (borrowing.status !== 'borrowed') {
        throw new ApiError(409, 'This borrowing record has already been returned.');
      }

      const returned = await run(
        db,
        `UPDATE borrowings
         SET status = 'returned', return_date = CURRENT_TIMESTAMP
         WHERE id = ? AND status = 'borrowed'`,
        [id],
      );
      if (returned.changes !== 1) throw new ApiError(409, 'This borrowing record has already been returned.');

      const bookUpdate = await run(
        db,
        'UPDATE books SET available_quantity = available_quantity + 1 WHERE id = ? AND available_quantity < total_quantity',
        [borrowing.book_id],
      );
      if (bookUpdate.changes !== 1) throw new ApiError(409, 'Book availability could not be updated.');

      const result = await get(db, `${borrowingSelect} WHERE borrowings.id = ?`, [id]);
      await run(db, 'COMMIT');
      return sendData(res, result);
    } catch (error) {
      try {
        await run(db, 'ROLLBACK');
      } catch (rollbackError) {
        error.rollbackError = rollbackError;
      }
      throw error;
    }
  });
}

module.exports = { createBorrowing, listBorrowings, listStudentBorrowings, returnBorrowing };
