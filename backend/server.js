const path = require('node:path');
const express = require('express');
const mongoose = require('mongoose');
const HealthRecord = require('./models/HealthRecord');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

// Import routes
const authRoutes = require('./routes/authRoutes');
const dietRoutes = require('./routes/dietRoutes');
const exerciseRoutes = require('./routes/exerciseRoutes');
const chatRoutes = require('./routes/chatRoutes');
const reminderRoutes = require('./routes/reminderRoutes');
const healthRoutes = require('./routes/healthRoutes');
const adminRoutes = require('./routes/adminRoutes');

// Import middleware
const errorHandler = require('./middleware/errorHandler');

const app = express();

// Security middleware
app.use(helmet());
const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);

    // Define allowed origins
    const allowedOrigins = [
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      'http://localhost:3000',
      'http://localhost:5174', // Vite sometimes switches to this if 5173 is busy
      process.env.FRONTEND_URL
    ];

    if (allowedOrigins.indexOf(origin) !== -1 || !origin) {
      callback(null, true);
    } else {
      console.log('Blocked by CORS:', origin); // Helps debug
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
};

app.use(cors(corsOptions));

// Handle preflight (OPTIONS) requests
app.options(/.*/, cors(corsOptions));

// Rate limiting configuration
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // Limit each IP to 20 auth-related requests per window
  message: 'Too many login attempts, please try again after 15 minutes.'
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200, // Limit each IP to 200 requests per window
  message: 'Too many requests, please try again later.'
});

// Logging
app.use(morgan('combined'));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// MongoDB connection with error handling
let isMongoConnected = false;

const connectToMongoDB = async () => {
  try {
    const mongoUri = process.env.MONGODB_URI;
    // console.log(mongoUri)

    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });

    await HealthRecord.init();
    console.log('MongoDB connected successfully');
    isMongoConnected = true;
  } catch (err) {
    console.warn('MongoDB connection failed:', err.message);
    console.warn('Running in development mode without database connection');
    console.warn('Please ensure MongoDB is running or provide a valid MONGODB_URI in your .env file');
    isMongoConnected = false;
  }
};

// Keep isMongoConnected accurate even if the connection drops or recovers later
mongoose.connection.on('disconnected', () => {
  isMongoConnected = false;
  console.warn('MongoDB disconnected');
});

mongoose.connection.on('reconnected', () => {
  isMongoConnected = true;
  console.log('MongoDB reconnected');
});

// Middleware to check database connection for routes that require it
const requireDatabase = (req, res, next) => {
  if (!isMongoConnected) {
    return res.status(503).json({
      error: 'Database unavailable',
      message: 'MongoDB connection is not established. Please check your database configuration.'
    });
  }
  next();
};

// Routes with database requirement check
app.use('/api/auth', requireDatabase, authLimiter, authRoutes);
app.use('/api/diet', requireDatabase, apiLimiter, dietRoutes);
app.use('/api/exercise', requireDatabase, apiLimiter, exerciseRoutes);
app.use('/api/chat', requireDatabase, apiLimiter, chatRoutes);
app.use('/api/reminders', requireDatabase, apiLimiter, reminderRoutes);
app.use('/api/health', requireDatabase, apiLimiter, healthRoutes);
app.use('/api/admin', requireDatabase, apiLimiter, adminRoutes);

// Health check endpoint (works without database)
app.get('/api/health-check', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    database: isMongoConnected ? 'connected' : 'disconnected'
  });
});

// Database status endpoint
app.get('/api/database-status', (req, res) => {
  res.json({
    connected: isMongoConnected,
    message: isMongoConnected
      ? 'Database connection is active'
      : 'Database connection is not available. Please check MongoDB configuration.'
  });
});

if (process.env.APP_STATIC_DIR) {
  const directory = path.resolve(process.env.APP_STATIC_DIR);
  app.use(express.static(directory, { index: false }));
  app.get(/^\/(?!api(?:\/|$)).*/, (req, res, next) => {
    if (path.extname(req.path) || !req.accepts('html')) return next();
    res.sendFile(path.join(directory, 'index.html'));
  });
}

// Error handling middleware
app.use(errorHandler);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

const PORT = process.env.PORT || 5000;

// Wait for the MongoDB connection attempt to resolve (success or failure)
// BEFORE starting the server, so the startup log accurately reflects reality.
const startServer = async () => {
  await connectToMongoDB();

  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);

    if (isMongoConnected) {
      console.log('MongoDB connection verified before startup');
    } else {
      console.log('Note: Server started without database connection');
      console.log("To connect to MongoDB, ensure it's running or update MONGODB_URI in .env");
    }
  });
};

startServer();

module.exports = app;