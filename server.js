const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Puerto dinámico para Render o 3000 local
const PORT = process.env.PORT || 3000;

// Servir archivos estáticos desde la carpeta 'public'
app.use(express.static(path.join(__dirname, 'public')));

io.on('connection', (socket) => {
    console.log('Un guerrero se ha conectado:', socket.id);

    socket.on('move', (data) => {
        socket.broadcast.emit('move', data);
    });

    socket.on('disconnect', () => {
        console.log('Un guerrero se ha retirado.');
    });
});

server.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor de Shen Shuken activo en puerto ${PORT}`);
});
