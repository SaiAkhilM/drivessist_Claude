const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Serve static files from the current directory
app.use(express.static(__dirname));

// Route for the main application
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Route for the demo
app.get('/demo', (req, res) => {
    res.sendFile(path.join(__dirname, 'demo.html'));
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({
        status: 'OK',
        service: 'AI DriverCoach',
        timestamp: new Date().toISOString()
    });
});

// Start the server
app.listen(PORT, () => {
    console.log(`🚗 AI DriverCoach server running on:`);
    console.log(`   Local:    http://localhost:${PORT}`);
    console.log(`   Demo:     http://localhost:${PORT}/demo`);
    console.log(`   Health:   http://localhost:${PORT}/health`);
    console.log(`\nPress Ctrl+C to stop the server`);
});