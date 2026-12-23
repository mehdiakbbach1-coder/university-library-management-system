require('dotenv').config();

const express = require('express');
const authRoutes = require('./routes/authRoutes');
const booksRoutes = require('./routes/booksRoutes');
const studentsRoutes = require('./routes/studentsRoutes');
const borrowingsRoutes = require('./routes/borrowingsRoutes');

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ message: 'Backend is running' });
});

app.use('/api/auth', authRoutes);
app.use('/api/books', booksRoutes);
app.use('/api/students', studentsRoutes);
app.use('/api/borrowings', borrowingsRoutes);

app.use((req, res) => {
  res.status(404).json({ success: false, error: { message: 'Endpoint not found.' } });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  let status = error.status || 500;
  let message = error.message;

  if (error.type === 'entity.parse.failed') {
    status = 400;
    message = 'Request body must contain valid JSON.';
  } else if (error.code === 'SQLITE_CONSTRAINT') {
    if (error.message.includes('UNIQUE')) {
      status = 409;
      message = 'A record with that unique value already exists.';
    } else if (error.message.includes('FOREIGN KEY')) {
      status = 409;
      message = 'This record is referenced by another record and cannot be changed or deleted.';
    } else {
      status = 400;
      message = 'The request violates a data integrity rule.';
    }
  }

  if (status >= 500) {
    console.error(error);
    message = 'An unexpected server error occurred.';
  }

  return res.status(status).json({ success: false, error: { message } });
});

if (require.main === module) {
  app.listen(port, () => {
    console.log(`Backend listening on port ${port}`);
  });
}

module.exports = app;
