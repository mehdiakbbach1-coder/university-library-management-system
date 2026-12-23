# University Library Management System Requirements

This document describes the implemented scope of the current project and separates it from possible future work. It does not reproduce the original task prompts; see [the prompt history](prompts/README.md) for the available stage summaries and prompt-text status.

## Project objectives

- Give students a way to find books, borrow available copies, see their own borrowing history, and return books.
- Give administrators tools to manage the book catalogue, create student login accounts, and review borrowing activity.
- Enforce role and data-integrity rules in the backend and SQLite database.
- Provide an English-language JavaScript application using Vue 3, Vite, Pinia, Node.js, Express, and SQLite.

## Implemented requirements

### Accounts and access

- The system distinguishes `admin` and `student` accounts.
- Accounts sign in with email and password. Passwords are stored as bcrypt hashes.
- Signed-in requests use JWT bearer tokens. The API exposes `GET /api/auth/me`; logout revokes the current token.
- The backend checks the current account and role for protected operations. Frontend navigation follows the authenticated account and does not grant permissions.
- Each student account is linked to a student record. Admin accounts have no student link.
- An admin can create a student and linked login account together. Duplicate email addresses are rejected.

### Student functions

- Browse books and search by title or author.
- Filter books by category and see available quantity.
- Borrow a book when a copy is available.
- View only their own borrowing records.
- Return only their own active borrowing records.

### Admin functions

- Add, edit, and delete books. A book with borrowing records cannot be deleted.
- View students and whether each has a login account, and create student login accounts.
- View all borrowing records and current book availability.

### Borrowing and return rules

- A student cannot borrow a book with zero available copies.
- Borrowing decreases the book's available quantity by one and creates a `borrowed` record in a transaction.
- Returning an active record sets its return date and status to `returned`, then increases availability by one in a transaction.
- A borrowing cannot be returned twice.
- The backend derives the borrowing student from the authenticated account and rejects attempts to act for another student.

### Data persistence and integrity

- SQLite stores students, books, borrowing records, user accounts, and revoked token identifiers in `backend/data/library.sqlite`.
- The initialization script adds missing tables safely and seeds sample students, books, and an environment-configured initial admin without recreating the database.
- SQLite constraints enforce positive total quantities, valid available quantities, unique emails, account roles and student links, borrowing foreign keys, and consistent status/return-date pairs.
- Database transactions protect borrowing, returning, and student-account creation operations.

## Observable acceptance criteria

- An unauthenticated request to a protected API endpoint is rejected.
- An admin can sign in, create/update/delete an unreferenced book, view students, create a student account, and view all borrowing records.
- A student can sign in, browse/search/filter books, borrow an available book, view their own records, and return their own active borrowing.
- Student requests to manage books or students, view another student's records, borrow on behalf of another student, or return another student's record are rejected by the backend.
- Borrowing and returning change available quantity by one; an unavailable book cannot be borrowed and a return cannot be repeated.
- Account passwords are not returned by the API and are stored as bcrypt hashes.
- Existing SQLite book, student, and borrowing data remains in place when initialization is rerun.
- The frontend builds with the configured Vue/Vite toolchain and communicates with the backend through the `/api` proxy.

## Optional future improvements

These are not current requirements and are not implemented in this project:

- Login rate limiting and monitoring for repeated failed attempts.
- Production deployment behind HTTPS and a hardened browser token strategy.
- Password change and password recovery workflows.
- Admin student-account update/deletion workflows and account deactivation.
- Additional automated tests for malformed, expired, and tampered JWTs and transaction rollback edge cases.
