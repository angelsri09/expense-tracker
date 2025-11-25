require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(cors());

// Support either MONGODB_URI (preferred) or older MONGO_URI
const MONGODB_URI = process.env.MONGODB_URI || process.env.MONGO_URI;
app.locals.dbConnected = false;
if (MONGODB_URI) {
	// connection with a simple retry strategy
	const connectWithRetry = (retries = 5, delayMs = 5000) => {
		console.log(`Connecting to MongoDB (${retries} attempts remaining)...`);
		mongoose
			.connect(MONGODB_URI)
			.then(() => {
				app.locals.dbConnected = true;
				console.log('Connected to MongoDB');
			})
			.catch((err) => {
				app.locals.dbConnected = false;
				console.error('MongoDB connection error:', err.message || err);
				if (retries > 0) {
					console.log(`Retrying in ${delayMs / 1000}s...`);
					setTimeout(() => connectWithRetry(retries - 1, delayMs), delayMs);
				} else {
					console.error('Could not connect to MongoDB after multiple attempts.');
				}
			});
	};
	connectWithRetry();
} else {
	console.warn('MONGODB_URI not set — DB connection skipped. Set MONGODB_URI in .env to enable database features.');
}

// mongoose lifecycle logging
mongoose.connection.on('connected', () => console.log('mongoose: connected'));
mongoose.connection.on('error', (err) => console.error('mongoose error:', err));
mongoose.connection.on('disconnected', () => console.warn('mongoose: disconnected'));

// Graceful shutdown
function shutdown() {
	console.log('Shutting down server...');
	mongoose.connection.close(false, () => {
		console.log('MongoDB connection closed');
		process.exit(0);
	});
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// wire routes
try {
	const expenseRouter = require('./routes/expenseRoute');
	app.use('/api/expenses', expenseRouter);
} catch (e) {
	// If route file isn't present yet, skip — will be used when created
}

try {
	const authRouter = require('./routes/auth');
	app.use('/api/auth', authRouter);
} catch (e) {}

app.get('/', (req, res) => {
	res.json({ message: 'Expense Tracker API is running' });
});

app.listen(PORT, () => {
	console.log(`Server running on port ${PORT}`);
});


