import React, { useState } from 'react';
import socket from '../socket';
import { PublicGameState, LocalPlayerState, Role } from '../types';

interface RoleRevealProps {
  gameState: PublicGameState;
  localPlayer: LocalPlayerState | null;
}

interface RoleInfo {
  name: string;
  icon: string;
  description: string;
  bgColor: string;
  borderColor: string;
  textColor: string;
  emoji: string;
}

const ROLE_INFO: Record<Role, RoleInfo> = {
  mafia: {
    name: 'Mafia',
    icon: '🔪',
    description: 'You are part of the Mafia. Eliminate the town players during the night. Stay hidden during the day.',
    bgColor: 'bg-red-950',
    borderColor: 'border-red-700',
    textColor: 'text-red-300',
    emoji: '🔪',
  },
  villager: {
    name: 'Villager',
    icon: '👤',
    description: 'You are an innocent Villager. Discuss clues during the day and vote to eliminate Mafia members.',
    bgColor: 'bg-blue-950',
    borderColor: 'border-blue-700',
    textColor: 'text-blue-300',
    emoji: '🏘️',
  },
  doctor: {
    name: 'Doctor',
    icon: '💊',
    description: 'You are the Doctor. Each night, protect one player from being eliminated by the Mafia.',
    bgColor: 'bg-green-950',
    borderColor: 'border-green-700',
    textColor: 'text-green-300',
    emoji: '🏥',
  },
  detective: {
    name: 'Detective',
    icon: '🔍',
    description: 'You are the Detective. Each night, investigate a player to learn if they are Mafia.',
    bgColor: 'bg-purple-950',
    borderColor: 'border-purple-700',
    textColor: 'text-purple-300',
    emoji: '🕵️',
  },
  moderator: {
    name: 'Moderator',
    icon: '📋',
    description: 'You are the Moderator. Guide the game. You do not have a vote or night actions.',
    bgColor: 'bg-yellow-950',
    borderColor: 'border-yellow-700',
    textColor: 'text-yellow-300',
    emoji: '📋',
  },
};

export default function RoleReveal({ gameState, localPlayer }: RoleRevealProps) {
  const [isHeld, setIsHeld] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);

  const myRole = localPlayer?.role;
  const roleInfo = myRole ? ROLE_INFO[myRole] : null;
  const myPlayer = gameState.players.find(p => p.id === localPlayer?.playerId);
  const acknowledgedCount = gameState.players.filter(p => p.role !== 'moderator').filter(p => {
    // We can't directly know who has acknowledged from public state
    // We'll approximate: the hasActed is on server
    return false;
  }).length;

  const nonModerators = gameState.players.filter(p => p.role !== 'moderator');
  // Count how many have NOT yet acknowledged (we show a spinner)
  const waitingCount = nonModerators.length - (acknowledged ? 0 : 0); // approx

  const handleAcknowledge = () => {
    setAcknowledged(true);
    socket.emit('acknowledge_role');
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-8 bg-[#0a0a0f]">
      <div className="w-full max-w-md">
        <div className="text-center mb-8 fade-in">
          <div className="text-slate-500 uppercase tracking-widest text-sm mb-2">Round {gameState.round}</div>
          <h1 className="text-3xl font-bold text-white">Your Role</h1>
          <p className="text-slate-500 text-sm mt-2">Hold the button below to see your role. Keep it secret!</p>
        </div>

        {/* Hold to Reveal */}
        <div className="card mb-6 fade-in">
          {!isHeld ? (
            <div className="text-center py-8">
              <div className="text-6xl mb-4">🃏</div>
              <div className="text-slate-500 mb-6">Your role is hidden</div>
              <button
                className="btn-primary w-full text-lg py-4 select-none"
                onMouseDown={() => setIsHeld(true)}
                onMouseUp={() => setIsHeld(false)}
                onMouseLeave={() => setIsHeld(false)}
                onTouchStart={() => setIsHeld(true)}
                onTouchEnd={() => setIsHeld(false)}
              >
                Hold to Reveal Role
              </button>
            </div>
          ) : (
            <div className={`rounded-lg border-2 ${roleInfo?.borderColor || 'border-slate-600'} ${roleInfo?.bgColor || 'bg-slate-900'} p-6 text-center`}>
              <div className="text-7xl mb-3">{roleInfo?.emoji || '?'}</div>
              <div className={`text-3xl font-black uppercase tracking-widest mb-3 ${roleInfo?.textColor || 'text-white'}`}>
                {roleInfo?.name || 'Unknown'}
              </div>
              <p className="text-slate-300 text-sm leading-relaxed mb-4">
                {roleInfo?.description}
              </p>

              {/* Mafia members list */}
              {myRole === 'mafia' && localPlayer && localPlayer.mafiaMembers.length > 0 && (
                <div className="mt-4 border-t border-red-800 pt-4">
                  <div className="text-red-400 text-sm font-bold uppercase tracking-wider mb-2">
                    Your Mafia Team:
                  </div>
                  <div className="space-y-1">
                    {localPlayer.mafiaMembers.map(m => (
                      <div key={m.id} className="text-red-300 font-medium">
                        🔪 {m.name}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-4">
                <button
                  className="btn-ghost text-sm py-2 w-full"
                  onMouseUp={() => setIsHeld(false)}
                  onTouchEnd={() => setIsHeld(false)}
                >
                  Release to Hide
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Acknowledge */}
        {!acknowledged ? (
          <button
            className="btn-primary w-full text-lg py-4 fade-in"
            onClick={handleAcknowledge}
          >
            Got it! I know my role ✓
          </button>
        ) : (
          <div className="text-center py-4 fade-in">
            <div className="flex items-center justify-center gap-3 bg-green-900/30 border border-green-700 rounded-xl py-4 px-6">
              <span className="text-green-400">✓</span>
              <span className="text-green-400 font-medium">Waiting for other players...</span>
              <span className="inline-block w-4 h-4 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
            </div>
            <p className="text-slate-500 text-xs mt-2">
              The game will start when everyone is ready
            </p>
          </div>
        )}

        {/* Players status */}
        <div className="mt-6 card fade-in">
          <div className="text-xs text-slate-500 uppercase tracking-widest mb-3">Players</div>
          <div className="grid grid-cols-2 gap-2">
            {gameState.players.map(p => (
              <div key={p.id} className="flex items-center gap-2 text-sm">
                <span className={`w-2 h-2 rounded-full ${p.id === localPlayer?.playerId && acknowledged ? 'bg-green-500' : 'bg-slate-600'}`} />
                <span className={p.id === localPlayer?.playerId ? 'text-white font-medium' : 'text-slate-400'}>
                  {p.name}
                  {p.id === localPlayer?.playerId && ' (you)'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
