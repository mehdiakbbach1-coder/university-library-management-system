CREATE TABLE IF NOT EXISTS students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS books (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  category TEXT NOT NULL,
  isbn TEXT UNIQUE,
  total_quantity INTEGER NOT NULL CHECK (
    typeof(total_quantity) = 'integer' AND total_quantity > 0
  ),
  available_quantity INTEGER NOT NULL CHECK (
    typeof(available_quantity) = 'integer' AND
    available_quantity >= 0 AND available_quantity <= total_quantity
  ),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS borrowings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL,
  book_id INTEGER NOT NULL,
  borrow_date DATETIME NOT NULL,
  return_date DATETIME,
  status TEXT NOT NULL DEFAULT 'borrowed' CHECK (status IN ('borrowed', 'returned')),
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE RESTRICT,
  FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE RESTRICT,
  CHECK (
    (status = 'borrowed' AND return_date IS NULL) OR
    (status = 'returned' AND return_date IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_borrowings_student_id ON borrowings(student_id);
CREATE INDEX IF NOT EXISTS idx_borrowings_book_id ON borrowings(book_id);
CREATE INDEX IF NOT EXISTS idx_borrowings_status ON borrowings(status);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL CHECK (
    length(password_hash) = 60 AND password_hash LIKE '$2%'
  ),
  role TEXT NOT NULL CHECK (role IN ('admin', 'student')),
  student_id INTEGER UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE RESTRICT,
  CHECK (
    (role = 'admin' AND student_id IS NULL) OR
    (role = 'student' AND student_id IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS revoked_tokens (
  jti TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
);
