## Backend (Node.js + Express)

This backend uses Express and Mongoose. It reads `MONGODB_URI` (preferred) or `MONGO_URI` from environment variables to connect to MongoDB.

Quick start
1. Create a `.env` file in `Backend/` (or set environment vars). Example available as `.env.example`.
2. Install dependencies and run development server:

```powershell
cd 'C:\Users\91946\Desktop\expense tracker\Backend'
npm.cmd install
npm.cmd run dev
```

Seeding a local/Atlas DB with sample data
```powershell
# make sure .env has MONGODB_URI set
npm.cmd run seed
```

Notes
- If `MONGODB_URI` is not set the server will run, but database-backed routes under `/api/expenses` will respond with 503 until the DB connection is established.
- The model is at `models/Expense.js` and routes are at `routes/expenseRoute.js`.
 
Authentication
--------------
This project uses JWT (signed with `JWT_SECRET` from .env). Endpoints:

- POST /api/auth/register  { name, email, password }
- POST /api/auth/login     { email, password }

On success login/register return { token, user }. Use the token in the Authorization header for protected routes:
Password reset
--------------
- POST /api/auth/forgot  { email }  — will create a reset token and (for demo) log the reset URL to server logs. In production you'd email this link.
- POST /api/auth/reset   { token, password } — reset password using the token

Profile & roles
---------------
- GET /api/auth/me  — returns current user profile (protected)
- PUT /api/auth/me  — update name/email/password (protected)
- Users have a `role` property (`user` by default). You can add role checks on the server for admin-only endpoints.

Expense list filtering & pagination
----------------------------------
GET /api/expenses supports the following query params (protected):
- page — page number (default 1)
- limit — items per page (default 20, max 100)
- category — filter by category string
- from — ISO date (inclusive) to filter starting date
- to — ISO date (inclusive) to filter ending date

The endpoint returns JSON { meta: { total, page, limit, pages }, data: [ ... ] } to assist in building pagination UI.


Authorization: Bearer <token>


