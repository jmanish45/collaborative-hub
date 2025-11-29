const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));

// Store room state: { roomName: { players: [socketId1, socketId2] } }
const rooms = {};

io.on('connection', (socket) => {
    console.log('A user connected:', socket.id);

    // --- JOIN ROOM ---
    socket.on('join-room', ({ room, username }) => {
        socket.join(room);
        console.log(`${username} joined room: ${room}`);

        // Initialize room if it doesn't exist
        if (!rooms[room]) {
            rooms[room] = { players: [] };
        }

        // Assign Role
        let role = 'Spectator';
        const players = rooms[room].players;

        if (players.length === 0) {
            role = 'X';
            players.push(socket.id);
        } else if (players.length === 1) {
            role = 'O';
            players.push(socket.id);
        } else {
            // Already full, new user is a spectator
            role = 'Spectator';
        }

        // Send role ONLY to the joining user
        socket.emit('player-role', role);

        // Notify others
        socket.to(room).emit('receive-chat', {
            username: 'System',
            message: `${username} has joined as ${role}.`,
            type: 'system'
        });
    });

    // --- CHAT EVENTS ---
    socket.on('send-chat', (data) => {
        io.to(data.room).emit('receive-chat', {
            username: data.username,
            message: data.message,
            type: 'user'
        });
    });

    // --- GAME EVENTS ---
    socket.on('make-move', (data) => {
        io.to(data.room).emit('update-board', data);
    });

    socket.on('reset-game', (room) => {
        io.to(room).emit('reset-board');
    });

    // Handle Disconnect (Optional: Clean up player from room)
    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
        // In a real app, you'd remove the player from the rooms object here
        // to allow a new player to take their spot.
        for (const room in rooms) {
            const index = rooms[room].players.indexOf(socket.id);
            if (index !== -1) {
                rooms[room].players.splice(index, 1);
                break;
            }
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});