import React from 'react';
import socket from '../socket';
import { PublicGameState, LocalPlayerState } from '../types';

interface GameOverProps {
  gameState: PublicGameState;
  localPlayer: LocalPlayerState | null;
  isHost: boolean;
  onLeave: () => void;
}

const ROLE_INFO: Record<string, { icon: string; color: string; bg: string }> = {
  mafia: { icon: '🔪', color: 'text-red-400', bg: 'bg-red-950/30 border-red-800' },
  doctor: { icon: '💊', color: 'text-green-400', bg: 'bg-green-950/30 border-green-800' },
  detective: { icon: '🔍', color: 'text-purple-400', bg: 'bg-purple-950/30 border-purple-800' },
  villager: { icon: '👤', color: 'text-blue-400', bg: 'bg-blue-950/30 border-blue-800' },
  moderator: { icon: '📋', color: 'text-yellow-400', bg: 'bg-yellow-950/30 border-yellow-800' },
};

export default function GameOver({ gameState, localPlayer, isHost, onLeave }: GameOverProps) {
  const { winner, players } = gameState;
  const myId = localPlayer?.playerId;

  const handleRestart = () => {
    socket.emit('restart_game');
  };

  const isMafiaWin = winner === 'mafia';
  const isTownWin = winner === 'town';

  // Group players by alignment
  const mafiaPlayers = players.filter(p => p.role === 'mafia');
  const townPlayers = players.filter(p => p.role !== 'mafia' && p.role !== 'moderator');
  const moderators = players.filter(p => p.role === 'moderator');

  const myPlayer = players.find(p => p.id === myId);
  const myRole = myPlayer?.role;
  const didIWin =
    (winner === 'mafia' && myRole === 'mafia') ||
    (winner === 'town' && myRole !== 'mafia' && myRole !== 'moderator');

  return (
    <div className="min-h-screen bg-[#0a0a0f] pb-8">
      <div className="max-w-md mx-auto px-4 pt-6">
        {/* Winner banner */}
        <div className={`text-center mb-8 fade-in`}>
          {isMafiaWin && (
            <div>
              <div className="text-7xl mb-3 float">🔪</div>
              <h1 className="text-5xl font-black text-red-500 text-glow-red mb-2 uppercase tracking-widest">
                Mafia Wins!
              </h1>
              <p className="text-slate-400">The Mafia has taken control of the town</p>
            </div>
          )}
          {isTownWin && (
            <div>
              <div className="text-7xl mb-3 float">🏆</div>
              <h1 className="text-5xl font-black text-amber-400 mb-2 uppercase tracking-widest"
                style={{ textShadow: '0 0 20px rgba(251, 191, 36, 0.5)' }}>
                Town Wins!
              </h1>
              <p className="text-slate-400">The town has eliminated all the Mafia!</p>
            </div>
          )}
          {!winner && (
            <div>
              <div className="text-7xl mb-3">🎭</div>
              <h1 className="text-4xl font-black text-slate-300 mb-2">Game Over</h1>
            </div>
          )}

          {/* Personal result */}
          {myRole && myRole !== 'moderator' && (
            <div className={`mt-4 inline-block px-4 py-2 rounded-lg border ${
              didIWin
                ? 'bg-green-900/30 border-green-700 text-green-400'
                : 'bg-red-900/30 border-red-800 text-red-400'
            }`}>
              <span className="font-bold">{didIWin ? '🎉 You Won!' : '😔 You Lost'}</span>
            </div>
          )}
        </div>

        {/* All Players with roles */}
        <div className="card mb-5 fade-in">
          <div className="text-xs text-slate-500 uppercase tracking-wider mb-4">All Players</div>

          {/* Mafia Team */}
          {mafiaPlayers.length > 0 && (
            <div className="mb-4">
              <div className="text-xs text-red-500 font-bold uppercase tracking-wider mb-2">
                🔪 Mafia Team
              </div>
              <div className="space-y-2">
                {mafiaPlayers.map(player => {
                  const info = ROLE_INFO[player.role || 'villager'];
                  return (
                    <div
                      key={player.id}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg border ${info.bg}`}
                    >
                      <span className="text-lg">{player.isAlive ? info.icon : '💀'}</span>
                      <span className={`flex-1 font-medium ${!player.isAlive ? 'line-through opacity-60' : ''}`}>
                        {player.name}
                      </span>
                      {player.id === myId && <span className="text-xs text-blue-400">(you)</span>}
                      {player.isHost && <span className="text-yellow-400" title="Host">👑</span>}
                      <span className={`text-sm font-bold ${info.color}`}>
                        {info.icon} {player.role}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Town Team */}
          {townPlayers.length > 0 && (
            <div className="mb-4">
              <div className="text-xs text-blue-400 font-bold uppercase tracking-wider mb-2">
                🏘️ Town Team
              </div>
              <div className="space-y-2">
                {townPlayers.map(player => {
                  const info = ROLE_INFO[player.role || 'villager'];
                  return (
                    <div
                      key={player.id}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg border ${info.bg}`}
                    >
                      <span className="text-lg">{player.isAlive ? info.icon : '💀'}</span>
                      <span className={`flex-1 font-medium ${!player.isAlive ? 'line-through opacity-60' : ''}`}>
                        {player.name}
                      </span>
                      {player.id === myId && <span className="text-xs text-blue-400">(you)</span>}
                      {player.isHost && <span className="text-yellow-400" title="Host">👑</span>}
                      <span className={`text-sm font-bold ${info.color}`}>
                        {info.icon} {player.role}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Moderators */}
          {moderators.length > 0 && (
            <div>
              <div className="text-xs text-yellow-500 font-bold uppercase tracking-wider mb-2">
                📋 Moderators
              </div>
              <div className="space-y-2">
                {moderators.map(player => (
                  <div
                    key={player.id}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-lg border bg-yellow-950/30 border-yellow-800"
                  >
                    <span className="text-lg">📋</span>
                    <span className="flex-1 font-medium">{player.name}</span>
                    {player.id === myId && <span className="text-xs text-blue-400">(you)</span>}
                    {player.isHost && <span className="text-yellow-400" title="Host">👑</span>}
                    <span className="text-sm font-bold text-yellow-400">Moderator</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Stats */}
        <div className="card mb-5 fade-in">
          <div className="text-xs text-slate-500 uppercase tracking-wider mb-3">Game Stats</div>
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <div className="text-2xl font-bold text-slate-200">{gameState.round}</div>
              <div className="text-xs text-slate-500 mt-1">Rounds</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-red-400">
                {mafiaPlayers.length}
              </div>
              <div className="text-xs text-slate-500 mt-1">Mafia</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-blue-400">
                {townPlayers.length}
              </div>
              <div className="text-xs text-slate-500 mt-1">Town</div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-3 fade-in">
          {isHost && (
            <button className="btn-primary w-full text-lg py-4" onClick={handleRestart}>
              🔄 Play Again
            </button>
          )}
          <button className="btn-ghost w-full" onClick={onLeave}>
            {isHost ? 'Leave & End Room' : 'Back to Home'}
          </button>
        </div>
      </div>
    </div>
  );
}
