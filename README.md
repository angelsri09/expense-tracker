# Expense Tracker — Full-stack (demo)

This workspace contains a minimal full-stack Expense Tracker application.

Structure
- Backend/ — Node.js + Express + Mongoose API, authentication (JWT), and seed script
- Frontend/ — Static HTML/CSS/JS single-page UI which authenticates and calls the API

What I implemented
- User auth (register/login) with JWT
- Protected expense CRUD endpoints (each expense belongs to a user)
- DB connection wiring (MONGODB_URI or MONGO_URI), retry behavior and graceful shutdown
- Seed script to create a sample user + sample expenses

How to connect and run (recommended)
1. Create a MongoDB Atlas cluster (free tier) or run a local MongoDB instance and obtain the connection string.
2. In `Backend/` create a `.env` file containing:

```
MONGODB_URI=your-mongodb-connection-string
PORT=3000
JWT_SECRET=replace_with_secure_random_value
```

3. Start backend and frontend

```powershell
# backend
cd Backend
npm.cmd install
npm.cmd run dev

# frontend (just open Frontend/index.html in a browser or serve it statically)

```

4. Seed sample data (optional):

```powershell
cd Backend
npm.cmd run seed
```

Notes
- Frontend uses http://localhost:3000 by default. If you change the backend PORT, update `Frontend/script.js` accordingly.
- The server will still run without a DB connection, but protected routes will return 503 until a DB is available.
