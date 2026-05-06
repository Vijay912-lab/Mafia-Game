import React, { useEffect, useState, useCallback } from 'react';
import socket from './socket';
import {
  PublicGameState,
  LocalPlayerState,
  PrivatePlayerData,
  GamePhase,
} from './types';
import HomePage from './components/HomePage';
import Lobby from './components/Lobby';
import RoleReveal from './components/RoleReveal';
import NightPhase from './components/NightPhase';
import DayPhase from './components/DayPhase';
import VotingPhase from './components/VotingPhase';
import EliminationResult from './components/EliminationResult';
import GameOver from './components/GameOver';

const NIGHT_PHASES: GamePhase[] = [
  'NIGHT_START',
  'MAFIA_ACTION',
  'DOCTOR_ACTION',
  'DETECTIVE_ACTION',
  'NIGHT_RESULT',
];

export default function App() {
  const [gameState, setGameState] = useState<PublicGameState | null>(null);
  const [localPlayer, setLocalPlayer] = useState<LocalPlayerState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kickedMessage, setKickedMessage] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [playerName, setPlayerName] = useState<string>('');

  // Auto-clear error after 4s
  useEffect(() => {
    if (error) {
      const t = setTimeout(() => setError(null), 4000);
      return () => clearTimeout(t);
    }
  }, [error]);

  // Socket event listeners
  useEffect(() => {
    const onRoomUpdated = (state: PublicGameState) => {
      setGameState(state);
    };

    const onPrivateData = (data: PrivatePlayerData) => {
      setLocalPlayer(prev => {
        const stored = localStorage.getItem('mafia_player');
        const storedData = stored ? JSON.parse(stored) : {};
        return {
          playerId: data.playerId,
          roomCode: storedData.roomCode || prev?.roomCode || '',
          role: data.role,
          mafiaMembers: data.mafiaMembers,
          detectiveResults: prev?.detectiveResults || [],
        };
      });
    };

    const onDetectiveResult = (result: { targetName: string; isMafia: boolean; round: number }) => {
      setLocalPlayer(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          detectiveResults: [...prev.detectiveResults, result],
        };
      });
    };

    const onError = (msg: string) => {
      setError(msg);
    };

    const onKicked = (msg: string) => {
      setKickedMessage(msg);
      setGameState(null);
      setLocalPlayer(null);
      localStorage.removeItem('mafia_player');
    };

    socket.on('room_updated', onRoomUpdated);
    socket.on('private_data', onPrivateData);
    socket.on('detective_result', onDetectiveResult);
    socket.on('error', onError);
    socket.on('kicked', onKicked);

    return () => {
      socket.off('room_updated', onRoomUpdated);
      socket.off('private_data', onPrivateData);
      socket.off('detective_result', onDetectiveResult);
      socket.off('error', onError);
      socket.off('kicked', onKicked);
    };
  }, []);

  // Rejoin on mount from localStorage
  useEffect(() => {
    const stored = localStorage.getItem('mafia_player');
    if (stored) {
      try {
        const { playerId, roomCode, name } = JSON.parse(stored);
        if (playerId && roomCode && name) {
          setPlayerName(name);
          socket.emit('rejoin_room', { roomCode, playerId, name });
        }
      } catch {
        localStorage.removeItem('mafia_player');
      }
    }
  }, []);

  const handleJoined = useCallback((roomCode: string, playerId: string, name: string) => {
    setPlayerName(name);
    setLocalPlayer(prev => ({
      playerId,
      roomCode,
      role: prev?.role || null,
      mafiaMembers: prev?.mafiaMembers || [],
      detectiveResults: prev?.detectiveResults || [],
    }));
    localStorage.setItem('mafia_player', JSON.stringify({ playerId, roomCode, name }));
  }, []);

  const handleLeave = useCallback(() => {
    setGameState(null);
    setLocalPlayer(null);
    setKickedMessage(null);
    localStorage.removeItem('mafia_player');
  }, []);

  if (kickedMessage) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a0a0f]">
        <div className="card max-w-sm mx-auto text-center p-8 fade-in">
          <div className="text-4xl mb-4">🚫</div>
          <h2 className="text-2xl font-bold text-red-500 mb-2">Kicked!</h2>
          <p className="text-slate-400 mb-6">{kickedMessage}</p>
          <button className="btn-primary w-full" onClick={() => setKickedMessage(null)}>
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  const renderPhase = () => {
    if (!gameState) {
      return (
        <HomePage
          onJoined={handleJoined}
          setError={setError}
        />
      );
    }

    const phase = gameState.phase;
    const myPlayer = gameState.players.find(p => p.id === localPlayer?.playerId);
    const isHost = myPlayer?.isHost || false;

    if (phase === 'LOBBY') {
      return (
        <Lobby
          gameState={gameState}
          localPlayer={localPlayer}
          isHost={isHost}
          onLeave={handleLeave}
        />
      );
    }

    if (phase === 'ROLE_REVEAL') {
      return (
        <RoleReveal
          gameState={gameState}
          localPlayer={localPlayer}
        />
      );
    }

    if (NIGHT_PHASES.includes(phase)) {
      return (
        <NightPhase
          gameState={gameState}
          localPlayer={localPlayer}
          isHost={isHost}
        />
      );
    }

    if (phase === 'DAY_DISCUSSION') {
      return (
        <DayPhase
          gameState={gameState}
          localPlayer={localPlayer}
          isHost={isHost}
        />
      );
    }

    if (phase === 'VOTING') {
      return (
        <VotingPhase
          gameState={gameState}
          localPlayer={localPlayer}
        />
      );
    }

    if (phase === 'ELIMINATION_RESULT') {
      return (
        <EliminationResult
          gameState={gameState}
          isHost={isHost}
        />
      );
    }

    if (phase === 'GAME_OVER') {
      return (
        <GameOver
          gameState={gameState}
          localPlayer={localPlayer}
          isHost={isHost}
          onLeave={handleLeave}
        />
      );
    }

    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-slate-400">Unknown phase: {phase}</p>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-slate-100">
      {/* Error toast */}
      {error && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-red-900 border border-red-600 text-white px-6 py-3 rounded-lg shadow-lg fade-in max-w-sm text-center">
          <span className="font-semibold">Error: </span>{error}
        </div>
      )}

      {/* Sound toggle */}
      <button
        className="fixed top-4 right-4 z-40 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded-full w-10 h-10 flex items-center justify-center text-lg transition-all"
        onClick={() => setSoundEnabled(s => !s)}
        title={soundEnabled ? 'Mute sounds' : 'Enable sounds'}
      >
        {soundEnabled ? '🔊' : '🔇'}
      </button>

      {renderPhase()}
    </div>
  );
}
