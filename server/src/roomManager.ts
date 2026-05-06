import { v4 as uuidv4 } from 'uuid';
import { Room, Player, GameSettings, GamePhase } from './types';
import { generateRoomCode } from './gameLogic';

const DEFAULT_SETTINGS: GameSettings = {
  mafiaCount: 2,
  enableDoctor: true,
  enableDetective: true,
  enableModerator: false,
  discussionTime: 120,
  votingTime: 60,
  revealRole: true,
  allowSkipVote: true,
  autoAdvance: true,
};

export class RoomManager {
  private rooms: Map<string, Room> = new Map();

  createRoom(hostSocketId: string, hostName: string): Room {
    // Generate unique code
    let code = generateRoomCode();
    while (this.rooms.has(code)) {
      code = generateRoomCode();
    }

    const hostPlayer: Player = {
      id: uuidv4(),
      name: hostName,
      role: null,
      isAlive: true,
      isHost: true,
      socketId: hostSocketId,
      hasActed: false,
      connected: true,
    };

    const room: Room = {
      id: uuidv4(),
      code,
      players: [hostPlayer],
      phase: 'LOBBY',
      settings: { ...DEFAULT_SETTINGS },
      nightActions: {
        mafiaVotes: {},
        doctorTarget: null,
        detectiveTarget: null,
      },
      votes: {},
      nightResult: null,
      eliminationResult: null,
      winner: null,
      phaseEndTime: null,
      round: 0,
      phaseTimer: null,
    };

    this.rooms.set(code, room);
    return room;
  }

  getRoom(code: string): Room | undefined {
    return this.rooms.get(code);
  }

  getRoomBySocketId(socketId: string): Room | undefined {
    for (const room of this.rooms.values()) {
      if (room.players.some(p => p.socketId === socketId)) {
        return room;
      }
    }
    return undefined;
  }

  addPlayer(room: Room, socketId: string, name: string): Player {
    if (room.phase !== 'LOBBY') {
      throw new Error('Cannot join a game in progress');
    }

    const player: Player = {
      id: uuidv4(),
      name,
      role: null,
      isAlive: true,
      isHost: false,
      socketId,
      hasActed: false,
      connected: true,
    };

    room.players.push(player);
    return player;
  }

  removePlayer(room: Room, playerId: string): void {
    room.players = room.players.filter(p => p.id !== playerId);
  }

  updatePlayerSocket(room: Room, playerId: string, newSocketId: string): void {
    const player = room.players.find(p => p.id === playerId);
    if (player) {
      player.socketId = newSocketId;
      player.connected = true;
    }
  }

  deleteRoom(code: string): void {
    const room = this.rooms.get(code);
    if (room && room.phaseTimer) {
      clearTimeout(room.phaseTimer);
    }
    this.rooms.delete(code);
  }

  cleanupEmptyRooms(): void {
    for (const [code, room] of this.rooms.entries()) {
      if (room.players.length === 0) {
        this.deleteRoom(code);
      }
    }
  }
}
