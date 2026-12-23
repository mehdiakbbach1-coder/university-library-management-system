# University Library Management System

A JavaScript web application for university library services. Students can find books, borrow available copies, review their borrowing records, and return books. Administrators can manage the catalogue and student accounts and review all borrowing activity.

## Architecture

- `frontend/`: Vue 3 single-page application built with Vite. Pinia stores manage authentication and API-backed books, students, and borrowing data.
- `backend/`: Node.js and Express REST API. Routes delegate to controllers; authentication middleware verifies JWTs and checks account roles.
- `backend/data/library.sqlite`: persistent SQLite database for accounts, students, books, borrowings, and revoked tokens. Database source and initialization are in `backend/src/database/`.
- `docs/requirements.md`: implemented scope, observable acceptance criteria, and clearly separated optional future improvements.

The frontend uses Vite's `/api` proxy to reach the Express server. The backend enforces authorization; frontend navigation reflects the signed-in account but is not the security boundary.

## Prerequisites

- Node.js `^20.19.0` or `>=22.12.0` (required by the installed Vite version)
- npm (bundled with Node.js)

Check your versions with `node --version` and `npm --version`.

## Install and configure

From the project root, install both dependency sets:

```sh
cd backend
npm install
cd ../frontend
npm install
cd ..
```

For a fresh backend setup, create the environment file from the example:

```sh
cp backend/.env.example backend/.env
```

Edit `backend/.env` locally and set private values. Do not commit or share this file. It uses these variables (placeholders only):

```dotenv
PORT=3000
JWT_SECRET=<random-secret-at-least-32-bytes>
ADMIN_EMAIL=<initial-admin-email>
ADMIN_PASSWORD=<unique-admin-password-at-least-12-characters>
```

If `backend/.env` already exists, preserve it and add any missing variables instead of replacing it. The admin account is created from these values on first initialization; an existing account is not duplicated or reset.

## Initialize the database

Run from the project root:

```sh
cd backend
npm run db:init
```

The script creates the SQLite file and missing tables, seeds sample students and books once, and provisions the initial admin account. It is safe to rerun and preserves existing library records. SQLite database files are ignored by Git.

## Start the application

Use two terminals from the project root.

Terminal 1, backend:

```sh
cd backend
npm start
```

Terminal 2, frontend:

```sh
cd frontend
npm run dev
```

Open the local frontend at **http://localhost:5173/**. The API listens at `http://localhost:3000`; its health check is `http://localhost:3000/api/health`.

## Workflows

### Admin

Sign in with the admin email and password configured in `backend/.env`. The Admin workspace supports adding, editing, and deleting books (a referenced book cannot be deleted), viewing students and creating student login accounts, and viewing all borrowing records.

### Student

An administrator creates the student record and login together. The student signs in with the resulting email and password, browses/searches/filters books, borrows an available copy, views their own borrowing history, and returns their own active loans. The backend derives the student's identity from the authenticated account.

## API integration tests

Run from the project root:

```sh
cd backend
npm run test:api
```

The integration suite starts a test server against an isolated temporary copy of the database and removes its temporary data afterward. It does not use the project's persistent database for test mutations.

## API overview

All routes below require a bearer token except login and health. Responses use `{ "success": true, "data": ... }` on success and `{ "success": false, "error": { "message": "..." } }` for errors; the health endpoint retains its simple message response.

| Area | Routes | Access |
| --- | --- | --- |
| Authentication | `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout` | Login is public; `me` and logout require a signed-in account |
| Books | `GET /api/books`, `GET /api/books/:id` | Student or admin |
| Books | `POST /api/books`, `PUT /api/books/:id`, `DELETE /api/books/:id` | Admin |
| Students | `GET /api/students`, `GET /api/students/:id`, `POST /api/students` | Admin |
| Borrowings | `GET /api/borrowings` | Admin |
| Borrowings | `GET /api/borrowings/student/:studentId` | Admin; students may access only their own ID |
| Borrowings | `POST /api/borrowings`, `PUT /api/borrowings/:id/return` | Student, for their own account and active loans |

Book listing accepts optional `search` (or `q`) and `category` query parameters. The health route is `GET /api/health`.

See [requirements](docs/requirements.md) for the implemented scope and [prompt history](docs/prompts/README.md) for development-stage notes.

## Application Screenshots

### Login Page
![Login Page](docs/screenshots/login.png)

### Admin Dashboard
![Admin Dashboard](docs/screenshots/admin-dashboard.png)

### Student Dashboard
![Student Dashboard](docs/screenshots/student-dashboard.png)