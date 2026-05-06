import React from 'react';
import { PublicPlayer, Role } from '../types';

interface PlayerListProps {
  players: PublicPlayer[];
  myPlayerId?: string;
  compact?: boolean;
  showRoles?: boolean;
  voteCounts?: Record<string, number>;
  selectedId?: string;
  onSelect?: (id: string) => void;
  selectable?: boolean;
  excludeIds?: string[];
}

function getRoleColor(role?: Role): string {
  switch (role) {
    case 'mafia': return 'text-red-400';
    case 'doctor': return 'text-green-400';
    case 'detective': return 'text-purple-400';
    case 'moderator': return 'text-yellow-400';
    default: return 'text-blue-400';
  }
}

function getRoleIcon(role?: Role): string {
  switch (role) {
    case 'mafia': return '🔪';
    case 'doctor': return '💊';
    case 'detective': return '🔍';
    case 'moderator': return '📋';
    default: return '👤';
  }
}

export default function PlayerList({
  players,
  myPlayerId,
  compact = false,
  showRoles = false,
  voteCounts,
  selectedId,
  onSelect,
  selectable = false,
  excludeIds = [],
}: PlayerListProps) {
  const visiblePlayers = players.filter(p => !excludeIds.includes(p.id));

  if (compact) {
    return (
      <div className="space-y-2">
        {visiblePlayers.map(player => (
          <div
            key={player.id}
            className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-all ${
              !player.isAlive ? 'opacity-40' : ''
            } ${player.id === myPlayerId ? 'bg-slate-700/50 border border-slate-600' : 'bg-slate-800/30'}`}
          >
            {player.isAlive ? (
              <span className="text-lg">{showRoles && player.role ? getRoleIcon(player.role) : '👤'}</span>
            ) : (
              <span className="text-lg">💀</span>
            )}
            <span className={`flex-1 font-medium ${!player.isAlive ? 'line-through text-slate-500' : ''}`}>
              {player.name}
              {player.id === myPlayerId && <span className="text-xs text-slate-400 ml-1">(you)</span>}
            </span>
            {player.isHost && (
              <span title="Host" className="text-yellow-400 text-sm">👑</span>
            )}
            {!player.connected && player.isAlive && (
              <span title="Disconnected" className="text-slate-500 text-xs">⚡</span>
            )}
            {showRoles && player.role && (
              <span className={`text-xs font-semibold ${getRoleColor(player.role)}`}>
                {player.role.toUpperCase()}
              </span>
            )}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {visiblePlayers.map(player => {
        const isSelected = selectedId === player.id;
        const voteCount = voteCounts?.[player.id] || 0;
        const isMe = player.id === myPlayerId;
        const canSelect = selectable && player.isAlive && onSelect;

        return (
          <div
            key={player.id}
            onClick={() => canSelect && onSelect(player.id)}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-all ${
              !player.isAlive
                ? 'opacity-40 bg-slate-800/20 border-slate-700/50'
                : isSelected
                ? 'bg-red-900/40 border-red-600 cursor-pointer'
                : canSelect
                ? 'bg-slate-800 border-slate-700 hover:border-slate-500 cursor-pointer hover:bg-slate-700'
                : 'bg-slate-800 border-slate-700'
            } ${isMe ? 'border-l-4 border-l-blue-500' : ''}`}
          >
            <div className="text-2xl">
              {!player.isAlive ? '💀' : showRoles && player.role ? getRoleIcon(player.role) : '👤'}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className={`font-semibold truncate ${!player.isAlive ? 'line-through text-slate-500' : ''}`}>
                  {player.name}
                </span>
                {isMe && <span className="text-xs bg-blue-900/50 text-blue-300 px-1.5 py-0.5 rounded font-medium">You</span>}
                {player.isHost && <span className="text-yellow-400" title="Host">👑</span>}
                {!player.connected && player.isAlive && (
                  <span className="text-xs text-slate-500">(offline)</span>
                )}
              </div>
              {showRoles && player.role && (
                <div className={`text-sm font-semibold mt-0.5 ${getRoleColor(player.role)}`}>
                  {getRoleIcon(player.role)} {player.role.charAt(0).toUpperCase() + player.role.slice(1)}
                </div>
              )}
            </div>

            {voteCounts !== undefined && voteCount > 0 && (
              <div className="flex items-center gap-1 bg-red-900/50 border border-red-700 rounded-full px-2 py-0.5">
                <span className="text-red-300 font-bold text-sm">{voteCount}</span>
                <span className="text-red-400 text-xs">vote{voteCount !== 1 ? 's' : ''}</span>
              </div>
            )}

            {isSelected && (
              <div className="text-red-400">
                <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
