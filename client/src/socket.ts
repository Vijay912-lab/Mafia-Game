import { io, Socket } from 'socket.io-client';

// In dev, VITE_SERVER_URL is unset so the Vite proxy forwards /socket.io → localhost:3001.
// In production (Vercel), set VITE_SERVER_URL to your Railway server URL.
const URL = import.meta.env.VITE_SERVER_URL || window.location.origin;

const socket: Socket = io(URL, {
  autoConnect: true,
  reconnection: true,
  reconnectionAttempts: 10,
  reconnectionDelay: 1000,
  transports: ['websocket', 'polling'],
});

export default socket;
