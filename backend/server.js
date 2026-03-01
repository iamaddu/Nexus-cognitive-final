require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: 'http://localhost:5173', methods: ['GET', 'POST'] }
});

app.use(cors());
app.use(express.json());

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB Connected!'))
  .catch((err) => console.log('Connection failed:', err));

const authMiddleware = require('./middleware/authMiddleware');

// ─── API Routes ───────────────────────────────────────────────────
app.use('/api/auth',     require('./routes/auth'));
app.use('/api/auth',     require('./routes/passwordReset'));
app.use('/api/wallet',   require('./routes/wallet'));
app.use('/api/escrow',   require('./routes/escrow'));
app.use('/api/sessions', require('./routes/sessions'));
app.use('/api/quiz',     require('./routes/quiz'));
app.use('/api/users',    require('./routes/users'));

// Notifications stub (returns empty for now)
app.get('/api/notifications', authMiddleware, (req, res) => {
  res.json({ notifications: [] });
});

app.get('/', (req, res) => {
  res.json({ message: 'Nexus-Cognitive API is running!' });
});

// ─── Socket.io: Chat + WebRTC Signaling ──────────────────────────
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('join_session', (sessionId) => {
    socket.join(sessionId);
    socket.sessionId = sessionId;
    io.to(sessionId).emit('user_joined', { message: 'A user has joined the session' });
  });

  socket.on('send_message', (data) => {
    io.to(data.sessionId).emit('receive_message', {
      message:    data.message,
      senderName: data.senderName,
      timestamp:  new Date().toISOString()
    });
  });

  socket.on('webrtc_ready', (data) => {
    socket.to(data.sessionId).emit('webrtc_user_ready', {
      socketId: socket.id,
      userName: data.userName
    });
  });

  socket.on('webrtc_offer', (data) => {
    io.to(data.targetId).emit('webrtc_offer', {
      offer:    data.offer,
      fromId:   socket.id,
      fromName: data.fromName
    });
  });

  socket.on('webrtc_answer', (data) => {
    io.to(data.targetId).emit('webrtc_answer', {
      answer: data.answer,
      fromId: socket.id
    });
  });

  socket.on('webrtc_ice_candidate', (data) => {
    io.to(data.targetId).emit('webrtc_ice_candidate', {
      candidate: data.candidate,
      fromId:    socket.id
    });
  });

  socket.on('webrtc_leave', (data) => {
    socket.to(data.sessionId).emit('webrtc_peer_left', { socketId: socket.id });
  });

  socket.on('disconnect', () => {
    if (socket.sessionId) {
      socket.to(socket.sessionId).emit('webrtc_peer_left', { socketId: socket.id });
    }
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});