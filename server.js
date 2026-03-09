const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Serve frontend files from the 'public' directory
app.use(express.static(path.join(__dirname, 'public')));

// Keep track of active rooms and their user counts
const activeRooms = {}; 

io.on('connection', (socket) => {
    
    // 1. Handle joining the secret room
    socket.on('joinRoom', ({ username, secretDigits }) => {
        const room = secretDigits; // The secret digits act as the room ID
        socket.join(room);
        
        // Store user data on their specific socket connection
        socket.username = username;
        socket.room = room;

        // Track room population to know when to terminate it
        if (!activeRooms[room]) {
            activeRooms[room] = { userCount: 0 };
        }
        activeRooms[room].userCount++;

        // Notify others in the room
        socket.to(room).emit('message', { 
            user: 'System', 
            text: `${username} has silently entered the room.` 
        });
    });

    // 2. Handle real-time messages
    socket.on('chatMessage', (msg) => {
        io.to(socket.room).emit('message', { user: socket.username, text: msg });
    });

    // 3. Handle real-time typing indicators
    socket.on('typing', () => {
        socket.to(socket.room).emit('userTyping', socket.username);
    });

    socket.on('stopTyping', () => {
        socket.to(socket.room).emit('userStoppedTyping');
    });

    // 4. Handle disconnects and room termination
    socket.on('disconnect', () => {
        if (socket.room && activeRooms[socket.room]) {
            activeRooms[socket.room].userCount--;
            
            socket.to(socket.room).emit('message', { 
                user: 'System', 
                text: `${socket.username} has left.` 
            });

            // Terminate the room when all users leave
            if (activeRooms[socket.room].userCount === 0) {
                delete activeRooms[socket.room];
                console.log(`Secret Room [${socket.room}] has been terminated and wiped.`);
            }
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Secret server running on port ${PORT}`));