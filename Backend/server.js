const http = require('http');

const app = require('./app');

const port = process.env.PORT || 3000;
const server = http.createServer(app);

server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
        console.error(`Port ${port} is already in use. Change PORT in .env or stop the running process.`);
        process.exit(1);
    }
    throw error;
});

server.listen(port, () => {
    console.log(`Server is running on port ${port}`);
});

