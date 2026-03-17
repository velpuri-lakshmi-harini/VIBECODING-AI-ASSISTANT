const express = require('express');
const path = require('path');
const fs = require('fs');
// Database connection is now handled per-route via Firebase

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Static files
app.use(express.static(path.join(__dirname, 'public')));

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Initialize database, then start server
(async () => {
    console.log('✅ Firebase initialized');

    // API Routes
    app.use('/api/auth', require('./routes/auth'));
    app.use('/api/tasks', require('./routes/tasks'));
    app.use('/api/documents', require('./routes/documents'));
    app.use('/api/notes', require('./routes/notes'));
    app.use('/api/chat', require('./routes/chat'));

    // Root → serve login page
    app.get('/', (req, res) => {
      res.sendFile(path.join(__dirname, 'public', 'login.html'));
    });

    // Catch-all for SPA
    app.get('*', (req, res) => {
      const requestedFile = path.join(__dirname, 'public', req.path);
      if (fs.existsSync(requestedFile)) {
        res.sendFile(requestedFile);
      } else {
        res.sendFile(path.join(__dirname, 'public', 'login.html'));
      }
    });

    // Start server
    app.listen(PORT, () => {
      console.log(`\n🚀 Smart Productivity Assistant is running!`);
      console.log(`   Local:  http://localhost:${PORT}`);
      console.log(`   Login:  http://localhost:${PORT}/login.html`);
      console.log(`   Dashboard: http://localhost:${PORT}/dashboard.html\n`);
    });
})();
