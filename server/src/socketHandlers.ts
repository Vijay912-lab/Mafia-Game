import { Server, Socket } from 'socket.io';
import { RoomManager } from './roomManager';
import {
  Room,
  Player,
  PublicGameState,
  PublicPlayer,
  PrivatePlayerData,
  GamePhase,
  GameSettings,
} from './types';
import {
  assignRoles,
  getAlivePlayers,
  getAliveMafia,
  checkWinCondition,
  processNightActions,
  processVotes,
  allNightActionsComplete,
  getNextPhase,
  getPhaseDuration,
} from './gameLogic';

const roomManager = new RoomManager();

function buildPublicGameState(room: Room): PublicGameState {
  const isGameOver = room.phase === 'GAME_OVER';

  const players: PublicPlayer[] = room.players.map(p => {
    const pub: PublicPlayer = {
      id: p.id,
      name: p.name,
      isAlive: p.isAlive,
      isHost: p.isHost,
      connected: p.connected,
    };

    // Reveal role in game over or when eliminated with revealRole setting
    if (isGameOver) {
      pub.role = p.role ?? undefined;
    } else if (
      room.eliminationResult &&
      room.eliminationResult.eliminatedPlayerId === p.id &&
      room.settings.revealRole
    ) {
      pub.role = p.role ?? undefined;
    } else if (
      room.nightResult &&
      room.nightResult.eliminatedPlayerId === p.id &&
      room.settings.revealRole
    ) {
      pub.role = p.role ?? undefined;
    }

    return pub;
  });

  // Build night result - filter role if revealRole is false
  let nightResult = room.nightResult;
  if (nightResult && !room.settings.revealRole) {
    nightResult = { ...nightResult, eliminatedRole: null };
  }

  // Build elimination result - filter role if revealRole is false
  let eliminationResult = room.eliminationResult;
  if (eliminationResult && !room.settings.revealRole) {
    eliminationResult = { ...eliminationResult, eliminatedRole: null };
  }

  return {
    roomCode: room.code,
    phase: room.phase,
    players,
    settings: room.settings,
    nightResult,
    eliminationResult,
    winner: room.winner,
    votes: room.phase === 'VOTING' ? room.votes : {},
    phaseEndTime: room.phaseEndTime,
    round: room.round,
  };
}

function emitPrivateData(io: Server, room: Room, player: Player): void {
  const mafiaMembers = room.players
    .filter(p => p.role === 'mafia' && p.id !== player.id)
    .map(p => ({ id: p.id, name: p.name }));

  const privateData: PrivatePlayerData = {
    playerId: player.id,
    role: player.role,
    mafiaMembers: player.role === 'mafia' ? mafiaMembers : [],
  };

  io.to(player.socketId).emit('private_data', privateData);
}

function broadcastRoomUpdate(io: Server, room: Room): void {
  const state = buildPublicGameState(room);
  io.to(room.code).emit('room_updated', state);
}

function advancePhase(io: Server, room: Room): void {
  // Cancel existing timer
  if (room.phaseTimer) {
    clearTimeout(room.phaseTimer);
    room.phaseTimer = null;
  }

  const currentPhase = room.phase;

  // Process votes when leaving VOTING phase
  if (currentPhase === 'VOTING') {
    const { updatedPlayers, eliminationResult } = processVotes(
      room.players,
      room.votes,
      room.settings
    );
    room.players = updatedPlayers;
    room.eliminationResult = eliminationResult;
  }

  // Compute next phase
  let nextPhase = getNextPhase(currentPhase, room.settings, room.players);

  // When entering NIGHT_RESULT, process night actions
  if (nextPhase === 'NIGHT_RESULT') {
    const { updatedPlayers, nightResult } = processNightActions(room.players, room.nightActions);
    room.players = updatedPlayers;
    room.nightResult = nightResult;
  }

  // Check win condition after NIGHT_RESULT or ELIMINATION_RESULT
  if (nextPhase === 'NIGHT_RESULT' || currentPhase === 'VOTING') {
    const winner = checkWinCondition(room.players);
    if (winner) {
      room.winner = winner;
      nextPhase = 'GAME_OVER';
    }
  }

  // Also check after elimination result phase itself
  if (nextPhase === 'NIGHT_START') {
    const winner = checkWinCondition(room.players);
    if (winner) {
      room.winner = winner;
      nextPhase = 'GAME_OVER';
    }
  }

  // Update room phase
  room.phase = nextPhase;

  // Increment round on NIGHT_START
  if (nextPhase === 'NIGHT_START') {
    room.round++;
  }

  // Reset night actions on new night
  if (nextPhase === 'NIGHT_START') {
    room.nightActions = {
      mafiaVotes: {},
      doctorTarget: null,
      detectiveTarget: null,
    };
    room.votes = {};
    room.nightResult = null;
    room.eliminationResult = null;
  }

  // Reset hasActed for all players on phase change
  room.players = room.players.map(p => ({ ...p, hasActed: false }));

  // Set phase end time and start timer
  const duration = getPhaseDuration(nextPhase, room.settings);
  if (duration !== null && room.settings.autoAdvance) {
    room.phaseEndTime = Date.now() + duration;
    room.phaseTimer = setTimeout(() => {
      advancePhase(io, room);
    }, duration);
  } else {
    room.phaseEndTime = null;
  }

  // Broadcast update
  broadcastRoomUpdate(io, room);
}

export function setupSocketHandlers(io: Server): void {
  io.on('connection', (socket: Socket) => {
    console.log(`Socket connected: ${socket.id}`);

    // Create room
    socket.on('create_room', (name: string, callback: Function) => {
      try {
        if (!name || name.trim().length === 0) {
          callback({ error: 'Name is required' });
          return;
        }

        const room = roomManager.createRoom(socket.id, name.trim());
        const host = room.players[0];

        socket.join(room.code);
        emitPrivateData(io, room, host);
        broadcastRoomUpdate(io, room);

        callback({ roomCode: room.code, playerId: host.id });
      } catch (err: any) {
        callback({ error: err.message || 'Failed to create room' });
      }
    });

    // Join room
    socket.on('join_room', ({ roomCode, name }: { roomCode: string; name: string }, callback: Function) => {
      try {
        if (!name || name.trim().length === 0) {
          callback({ error: 'Name is required' });
          return;
        }

        const code = roomCode.toUpperCase().trim();
        const room = roomManager.getRoom(code);

        if (!room) {
          callback({ error: 'Room not found' });
          return;
        }

        if (room.phase !== 'LOBBY') {
          callback({ error: 'Game already in progress' });
          return;
        }

        const trimmedName = name.trim();
        const nameTaken = room.players.some(
          p => p.name.toLowerCase() === trimmedName.toLowerCase()
        );
        if (nameTaken) {
          callback({ error: 'Name already taken in this room' });
          return;
        }

        const player = roomManager.addPlayer(room, socket.id, trimmedName);
        socket.join(code);
        emitPrivateData(io, room, player);
        broadcastRoomUpdate(io, room);

        callback({ playerId: player.id });
      } catch (err: any) {
        callback({ error: err.message || 'Failed to join room' });
      }
    });

    // Rejoin room
    socket.on('rejoin_room', ({ roomCode, playerId, name }: { roomCode: string; playerId: string; name: string }) => {
      try {
        const code = roomCode.toUpperCase().trim();
        const room = roomManager.getRoom(code);

        if (!room) {
          socket.emit('error', 'Room not found');
          return;
        }

        const player = room.players.find(p => p.id === playerId);
        if (!player) {
          socket.emit('error', 'Player not found in room');
          return;
        }

        roomManager.updatePlayerSocket(room, playerId, socket.id);
        socket.join(code);
        emitPrivateData(io, room, player);
        broadcastRoomUpdate(io, room);
      } catch (err: any) {
        socket.emit('error', err.message || 'Failed to rejoin room');
      }
    });

    // Update settings
    socket.on('update_settings', (settings: Partial<GameSettings>) => {
      const room = roomManager.getRoomBySocketId(socket.id);
      if (!room) return;

      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.isHost) {
        socket.emit('error', 'Only the host can update settings');
        return;
      }

      room.settings = { ...room.settings, ...settings };
      broadcastRoomUpdate(io, room);
    });

    // Kick player
    socket.on('kick_player', (playerId: string) => {
      const room = roomManager.getRoomBySocketId(socket.id);
      if (!room) return;

      const host = room.players.find(p => p.socketId === socket.id);
      if (!host || !host.isHost) {
        socket.emit('error', 'Only the host can kick players');
        return;
      }

      if (room.phase !== 'LOBBY') {
        socket.emit('error', 'Cannot kick players during the game');
        return;
      }

      const targetPlayer = room.players.find(p => p.id === playerId);
      if (!targetPlayer) return;

      io.to(targetPlayer.socketId).emit('kicked', 'You were kicked from the room');
      roomManager.removePlayer(room, playerId);
      broadcastRoomUpdate(io, room);
    });

    // Start game
    socket.on('start_game', () => {
      const room = roomManager.getRoomBySocketId(socket.id);
      if (!room) return;

      const host = room.players.find(p => p.socketId === socket.id);
      if (!host || !host.isHost) {
        socket.emit('error', 'Only the host can start the game');
        return;
      }

      const nonModerators = room.players.filter(p => p.role !== 'moderator');
      if (nonModerators.length < 4) {
        socket.emit('error', 'Need at least 4 non-moderator players to start');
        return;
      }

      const maxMafia = Math.floor(nonModerators.length / 2) - 1;
      if (room.settings.mafiaCount > maxMafia) {
        socket.emit('error', `Too many mafia for this player count. Maximum is ${maxMafia}`);
        return;
      }

      if (room.settings.mafiaCount < 1) {
        socket.emit('error', 'Need at least 1 mafia player');
        return;
      }

      // Assign roles
      room.players = assignRoles(room.players, room.settings);

      // Reset game state
      room.nightActions = { mafiaVotes: {}, doctorTarget: null, detectiveTarget: null };
      room.votes = {};
      room.nightResult = null;
      room.eliminationResult = null;
      room.winner = null;
      room.round = 1;

      // Advance to ROLE_REVEAL
      room.phase = 'ROLE_REVEAL';
      room.players = room.players.map(p => ({ ...p, hasActed: false }));

      // Emit private data to each player individually
      room.players.forEach(player => {
        emitPrivateData(io, room, player);
      });

      // Broadcast update
      broadcastRoomUpdate(io, room);
    });

    // Acknowledge role
    socket.on('acknowledge_role', () => {
      const room = roomManager.getRoomBySocketId(socket.id);
      if (!room) return;

      const player = room.players.find(p => p.socketId === socket.id);
      if (!player) return;

      if (room.phase !== 'ROLE_REVEAL') return;

      player.hasActed = true;

      // Check if all non-moderator players have acknowledged
      const nonModerators = room.players.filter(p => p.role !== 'moderator');
      const allAcknowledged = nonModerators.every(p => p.hasActed);

      if (allAcknowledged) {
        // Advance to NIGHT_START
        room.phase = 'NIGHT_START';
        room.players = room.players.map(p => ({ ...p, hasActed: false }));

        const duration = getPhaseDuration('NIGHT_START', room.settings);
        if (duration !== null && room.settings.autoAdvance) {
          room.phaseEndTime = Date.now() + duration;
          room.phaseTimer = setTimeout(() => {
            advancePhase(io, room);
          }, duration);
        }
      }

      broadcastRoomUpdate(io, room);
    });

    // Night action
    socket.on('night_action', (targetId: string) => {
      const room = roomManager.getRoomBySocketId(socket.id);
      if (!room) return;

      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.isAlive) {
        socket.emit('error', 'You cannot perform actions');
        return;
      }

      if (player.hasActed) {
        socket.emit('error', 'You have already acted this phase');
        return;
      }

      const target = room.players.find(p => p.id === targetId);
      if (!target || !target.isAlive) {
        socket.emit('error', 'Invalid target');
        return;
      }

      if (room.phase === 'MAFIA_ACTION') {
        if (player.role !== 'mafia') {
          socket.emit('error', 'You are not mafia');
          return;
        }
        // Mafia can only target non-mafia players
        if (target.role === 'mafia') {
          socket.emit('error', 'You cannot target a mafia member');
          return;
        }

        room.nightActions.mafiaVotes[player.id] = targetId;
        player.hasActed = true;

        // Check if all mafia have voted
        if (allNightActionsComplete(room.players, room.nightActions, 'MAFIA_ACTION')) {
          broadcastRoomUpdate(io, room);
          advancePhase(io, room);
          return;
        }
      } else if (room.phase === 'DOCTOR_ACTION') {
        if (player.role !== 'doctor') {
          socket.emit('error', 'You are not the doctor');
          return;
        }

        room.nightActions.doctorTarget = targetId;
        player.hasActed = true;

        if (allNightActionsComplete(room.players, room.nightActions, 'DOCTOR_ACTION')) {
          broadcastRoomUpdate(io, room);
          advancePhase(io, room);
          return;
        }
      } else if (room.phase === 'DETECTIVE_ACTION') {
        if (player.role !== 'detective') {
          socket.emit('error', 'You are not the detective');
          return;
        }

        // Detective can't investigate themselves
        if (target.id === player.id) {
          socket.emit('error', 'You cannot investigate yourself');
          return;
        }

        room.nightActions.detectiveTarget = targetId;
        player.hasActed = true;

        // Emit detective result immediately to detective's socket
        const isMafia = target.role === 'mafia';
        io.to(player.socketId).emit('detective_result', {
          targetName: target.name,
          isMafia,
          round: room.round,
        });

        if (allNightActionsComplete(room.players, room.nightActions, 'DETECTIVE_ACTION')) {
          broadcastRoomUpdate(io, room);
          advancePhase(io, room);
          return;
        }
      } else {
        socket.emit('error', 'Not a valid night action phase');
        return;
      }

      broadcastRoomUpdate(io, room);
    });

    // Submit vote
    socket.on('submit_vote', (targetId: string) => {
      const room = roomManager.getRoomBySocketId(socket.id);
      if (!room) return;

      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.isAlive) {
        socket.emit('error', 'You cannot vote');
        return;
      }

      if (room.phase !== 'VOTING') {
        socket.emit('error', 'Not the voting phase');
        return;
      }

      if (player.hasActed || room.votes[player.id]) {
        socket.emit('error', 'You have already voted');
        return;
      }

      // Validate target
      if (targetId !== 'skip') {
        const target = room.players.find(p => p.id === targetId);
        if (!target || !target.isAlive) {
          socket.emit('error', 'Invalid vote target');
          return;
        }
      }

      if (targetId === 'skip' && !room.settings.allowSkipVote) {
        socket.emit('error', 'Skip vote is not allowed');
        return;
      }

      room.votes[player.id] = targetId;
      player.hasActed = true;

      // Check if all alive players have voted
      const alivePlayers = getAlivePlayers(room.players);
      const allVoted = alivePlayers.every(p => room.votes[p.id] !== undefined);

      if (allVoted) {
        broadcastRoomUpdate(io, room);
        advancePhase(io, room);
        return;
      }

      broadcastRoomUpdate(io, room);
    });

    // Advance phase (host only)
    socket.on('advance_phase', () => {
      const room = roomManager.getRoomBySocketId(socket.id);
      if (!room) return;

      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.isHost) {
        socket.emit('error', 'Only the host can advance the phase');
        return;
      }

      advancePhase(io, room);
    });

    // Restart game
    socket.on('restart_game', () => {
      const room = roomManager.getRoomBySocketId(socket.id);
      if (!room) return;

      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.isHost) {
        socket.emit('error', 'Only the host can restart the game');
        return;
      }

      // Cancel timers
      if (room.phaseTimer) {
        clearTimeout(room.phaseTimer);
        room.phaseTimer = null;
      }

      // Reset all players
      room.players = room.players.map(p => ({
        ...p,
        isAlive: true,
        role: null,
        hasActed: false,
      }));

      // Reset room state
      room.phase = 'LOBBY';
      room.votes = {};
      room.nightActions = { mafiaVotes: {}, doctorTarget: null, detectiveTarget: null };
      room.nightResult = null;
      room.eliminationResult = null;
      room.winner = null;
      room.round = 0;
      room.phaseEndTime = null;

      broadcastRoomUpdate(io, room);
    });

    // End game
    socket.on('end_game', () => {
      const room = roomManager.getRoomBySocketId(socket.id);
      if (!room) return;

      const player = room.players.find(p => p.socketId === socket.id);
      if (!player || !player.isHost) {
        socket.emit('error', 'Only the host can end the game');
        return;
      }

      if (room.phaseTimer) {
        clearTimeout(room.phaseTimer);
        room.phaseTimer = null;
      }

      room.phase = 'GAME_OVER';
      room.winner = null;
      room.phaseEndTime = null;

      broadcastRoomUpdate(io, room);
    });

    // Disconnect
    socket.on('disconnect', () => {
      console.log(`Socket disconnected: ${socket.id}`);

      const room = roomManager.getRoomBySocketId(socket.id);
      if (!room) return;

      const player = room.players.find(p => p.socketId === socket.id);
      if (!player) return;

      player.connected = false;

      // If host disconnects, transfer host to next connected player
      if (player.isHost) {
        const nextConnected = room.players.find(p => p.id !== player.id && p.connected);
        if (nextConnected) {
          player.isHost = false;
          nextConnected.isHost = true;
        }
      }

      // Check if all players are disconnected
      const allDisconnected = room.players.every(p => !p.connected);
      if (allDisconnected) {
        setTimeout(() => {
          const stillAllDisconnected = room.players.every(p => !p.connected);
          if (stillAllDisconnected) {
            roomManager.deleteRoom(room.code);
          }
        }, 10 * 60 * 1000); // 10 minutes
      }

      broadcastRoomUpdate(io, room);
    });
  });
}
