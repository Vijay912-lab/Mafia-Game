import React, { useState } from 'react';
import socket from '../socket';
import { PublicGameState, LocalPlayerState } from '../types';
import PlayerList from './PlayerList';
import SettingsPanel from './SettingsPanel';
import QRCodeDisplay from './QRCodeDisplay';
import PhaseTimer from './PhaseTimer';

interface LobbyProps {
  gameState: PublicGameState;
  localPlayer: LocalPlayerState | null;
  isHost: boolean;
  onLeave: () => void;
}

export default function Lobby({ gameState, localPlayer, isHost, onLeave }: LobbyProps) {
  const [copied, setCopied] = useState(false);
  const [startError, setStartError] = useState('');

  const { players, settings, roomCode } = gameState;
  const nonModerators = players.filter(p => !p.role || p.role !== 'moderator');
  const canStart = nonModerators.length >= 4;
  const maxMafia = Math.max(1, Math.floor(nonModerators.length / 2) - 1);
  const mafiaOk = settings.mafiaCount <= maxMafia && settings.mafiaCount >= 1;

  const copyCode = () => {
    navigator.clipboard.writeText(roomCode).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const copyLink = () => {
    const url = `${window.location.origin}?code=${roomCode}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const startGame = () => {
    if (!canStart) {
      setStartError('Need at least 4 players to start');
      return;
    }
    if (!mafiaOk) {
      setStartError(`Mafia count too high. Max is ${maxMafia} for ${nonModerators.length} players.`);
      return;
    }
    setStartError('');
    socket.emit('start_game');
  };

  const kickPlayer = (playerId: string) => {
    socket.emit('kick_player', playerId);
  };

  return (
    <div className="min-h-screen bg-[#0a0a0f] pb-8">
      <div className="max-w-md mx-auto px-4 pt-6">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="text-red-500 font-black text-3xl tracking-widest text-glow-red">MAFIA</div>
          <div className="text-slate-500 text-sm mt-1">Game Lobby</div>
        </div>

        {/* Room Code */}
        <div className="card mb-4">
          <div className="text-center">
            <div className="text-xs text-slate-500 uppercase tracking-widest mb-2">Room Code</div>
            <div className="flex items-center justify-center gap-3 mb-3">
              <div className="text-5xl font-black font-mono tracking-[0.3em] text-white glow-red bg-slate-900 px-6 py-3 rounded-xl border border-slate-700">
                {roomCode}
              </div>
            </div>
            <div className="flex gap-2 justify-center">
              <button
                className="btn-ghost text-sm py-2 px-4"
                onClick={copyCode}
              >
                {copied ? '✓ Copied!' : '📋 Copy Code'}
              </button>
              <button
                className="btn-ghost text-sm py-2 px-4"
                onClick={copyLink}
              >
                🔗 Copy Link
              </button>
            </div>
          </div>
        </div>

        {/* QR Code */}
        <div className="card mb-4">
          <div className="flex items-center gap-6">
            <QRCodeDisplay roomCode={roomCode} />
            <div className="flex-1">
              <p className="text-sm text-slate-300 font-medium mb-1">Invite friends!</p>
              <p className="text-xs text-slate-500">
                Share the room code or scan the QR code to join this game.
              </p>
              <div className="mt-3 text-xs text-slate-600 font-mono break-all">
                {window.location.origin}?code={roomCode}
              </div>
            </div>
          </div>
        </div>

        {/* Players */}
        <div className="card mb-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest">
              Players ({players.length})
            </h3>
            <div className="text-xs text-slate-500">
              Min. 4 to start
            </div>
          </div>

          {players.length === 0 ? (
            <p className="text-slate-500 text-sm text-center py-4">No players yet...</p>
          ) : (
            <div className="space-y-2">
              {players.map(player => (
                <div
                  key={player.id}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg ${
                    player.id === localPlayer?.playerId
                      ? 'bg-slate-700 border border-slate-600'
                      : 'bg-slate-800/50'
                  }`}
                >
                  <span className="text-lg">
                    {player.isHost ? '👑' : '👤'}
                  </span>
                  <span className="flex-1 font-medium">
                    {player.name}
                    {player.id === localPlayer?.playerId && (
                      <span className="ml-2 text-xs text-blue-400">(you)</span>
                    )}
                  </span>
                  {!player.connected && (
                    <span className="text-xs text-slate-500">offline</span>
                  )}
                  {isHost && player.id !== localPlayer?.playerId && (
                    <button
                      onClick={() => kickPlayer(player.id)}
                      className="text-slate-600 hover:text-red-400 transition-colors text-sm px-2 py-1 rounded"
                      title="Kick player"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Settings */}
        {isHost ? (
          <div className="mb-4">
            <SettingsPanel settings={settings} playerCount={players.length} />
          </div>
        ) : (
          <div className="card mb-4">
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-3">Settings</h3>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="text-slate-500">Mafia Count</div>
              <div className="text-slate-300 font-medium">{settings.mafiaCount}</div>
              <div className="text-slate-500">Doctor</div>
              <div className={`font-medium ${settings.enableDoctor ? 'text-green-400' : 'text-slate-500'}`}>
                {settings.enableDoctor ? 'Enabled' : 'Disabled'}
              </div>
              <div className="text-slate-500">Detective</div>
              <div className={`font-medium ${settings.enableDetective ? 'text-purple-400' : 'text-slate-500'}`}>
                {settings.enableDetective ? 'Enabled' : 'Disabled'}
              </div>
              <div className="text-slate-500">Discussion</div>
              <div className="text-slate-300 font-medium">{settings.discussionTime}s</div>
              <div className="text-slate-500">Voting</div>
              <div className="text-slate-300 font-medium">{settings.votingTime}s</div>
            </div>
          </div>
        )}

        {/* Start / waiting */}
        {isHost ? (
          <div>
            {startError && (
              <div className="bg-red-900/40 border border-red-700 rounded-lg px-4 py-2 text-red-400 text-sm text-center mb-3">
                {startError}
              </div>
            )}
            <button
              className="btn-primary w-full text-lg py-4"
              onClick={startGame}
              disabled={!canStart || !mafiaOk}
            >
              {canStart ? 'Start Game' : `Need ${4 - nonModerators.length} more player${4 - nonModerators.length !== 1 ? 's' : ''}`}
            </button>
            {canStart && !mafiaOk && (
              <p className="text-yellow-400 text-sm text-center mt-2">
                Mafia count too high for {nonModerators.length} players (max: {maxMafia})
              </p>
            )}
          </div>
        ) : (
          <div className="text-center">
            <div className="flex items-center justify-center gap-3 bg-slate-800/50 border border-slate-700 rounded-xl py-4 px-6">
              <span className="inline-block w-3 h-3 border-2 border-slate-400 border-t-transparent rounded-full animate-spin" />
              <span className="text-slate-400">Waiting for host to start...</span>
            </div>
          </div>
        )}

        {/* Leave button */}
        <button
          className="btn-ghost w-full mt-3 text-sm py-2"
          onClick={onLeave}
        >
          Leave Game
        </button>
      </div>
    </div>
  );
}
