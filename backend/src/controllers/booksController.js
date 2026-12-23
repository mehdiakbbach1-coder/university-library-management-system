const {
  ApiError,
  all,
  get,
  positiveId,
  run,
  sendData,
  withDatabase,
} = require('./helpers');

function requiredText(value, field) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new ApiError(400, `${field} is required.`);
  }

  return value.trim();
}

function quantity(value, field, minimum = 0) {
  if (!Number.isInteger(value) || value < minimum) {
    throw new ApiError(400, `${field} must be an integer of at least ${minimum}.`);
  }

  return value;
}

function bookInput(body) {
  const title = requiredText(body.title, 'title');
  const author = requiredText(body.author, 'author');
  const category = requiredText(body.category, 'category');
  const totalQuantity = quantity(body.total_quantity, 'total_quantity', 1);
  const availableQuantity = quantity(body.available_quantity, 'available_quantity');

  if (availableQuantity > totalQuantity) {
    throw new ApiError(400, 'available_quantity cannot exceed total_quantity.');
  }

  if (body.isbn !== undefined && body.isbn !== null && typeof body.isbn !== 'string') {
    throw new ApiError(400, 'isbn must be a string or null.');
  }

  return [title, author, category, body.isbn?.trim() || null, totalQuantity, availableQuantity];
}

function listBooks(req, res) {
  return withDatabase(async (db) => {
    const conditions = [];
    const values = [];
    const search = req.query.search || req.query.q;

    if (search !== undefined && String(search).trim()) {
      conditions.push('(title LIKE ? COLLATE NOCASE OR author LIKE ? COLLATE NOCASE)');
      const term = `%${String(search).trim()}%`;
      values.push(term, term);
    }

    if (req.query.category !== undefined && String(req.query.category).trim()) {
      conditions.push('category = ? COLLATE NOCASE');
      values.push(String(req.query.category).trim());
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const books = await all(db, `SELECT * FROM books ${where} ORDER BY title`, values);
    return sendData(res, books);
  });
}

function getBook(req, res) {
  const id = positiveId(req.params.id);
  return withDatabase(async (db) => {
    const book = await get(db, 'SELECT * FROM books WHERE id = ?', [id]);
    if (!book) throw new ApiError(404, 'Book not found.');
    return sendData(res, book);
  });
}

function createBook(req, res) {
  const values = bookInput(req.body || {});
  return withDatabase(async (db) => {
    const result = await run(
      db,
      `INSERT INTO books (title, author, category, isbn, total_quantity, available_quantity)
       VALUES (?, ?, ?, ?, ?, ?)`,
      values,
    );
    const book = await get(db, 'SELECT * FROM books WHERE id = ?', [result.lastID]);
    return sendData(res, book, 201);
  });
}

function updateBook(req, res) {
  const id = positiveId(req.params.id);
  const values = bookInput(req.body || {});
  return withDatabase(async (db) => {
    const result = await run(
      db,
      `UPDATE books
       SET title = ?, author = ?, category = ?, isbn = ?, total_quantity = ?, available_quantity = ?
       WHERE id = ?`,
      [...values, id],
    );
    if (!result.changes) throw new ApiError(404, 'Book not found.');
    const book = await get(db, 'SELECT * FROM books WHERE id = ?', [id]);
    return sendData(res, book);
  });
}

function deleteBook(req, res) {
  const id = positiveId(req.params.id);
  return withDatabase(async (db) => {
    const result = await run(db, 'DELETE FROM books WHERE id = ?', [id]);
    if (!result.changes) throw new ApiError(404, 'Book not found.');
    return sendData(res, { message: 'Book deleted.' });
  });
}

module.exports = { createBook, deleteBook, getBook, listBooks, updateBook };
