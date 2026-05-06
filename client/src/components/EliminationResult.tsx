import React from 'react';
import socket from '../socket';
import { PublicGameState } from '../types';
import PhaseTimer from './PhaseTimer';

interface EliminationResultProps {
  gameState: PublicGameState;
  isHost: boolean;
}

const ROLE_COLORS: Record<string, string> = {
  mafia: 'text-red-400',
  doctor: 'text-green-400',
  detective: 'text-purple-400',
  villager: 'text-blue-400',
  moderator: 'text-yellow-400',
};

const ROLE_ICONS: Record<string, string> = {
  mafia: '🔪',
  doctor: '💊',
  detective: '🔍',
  villager: '👤',
  moderator: '📋',
};

export default function EliminationResult({ gameState, isHost }: EliminationResultProps) {
  const { eliminationResult, players, settings, phaseEndTime } = gameState;

  const handleAdvance = () => {
    socket.emit('advance_phase');
  };

  if (!eliminationResult) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a0a0f]">
        <p className="text-slate-400">Calculating results...</p>
      </div>
    );
  }

  const { eliminatedPlayerName, eliminatedRole, isSkip, voteCounts } = eliminationResult;

  // Sort players by vote count
  const sortedByVotes = [...players]
    .filter(p => p.isAlive || p.id === eliminationResult.eliminatedPlayerId)
    .sort((a, b) => (voteCounts[b.id] || 0) - (voteCounts[a.id] || 0));

  const totalVotes = Object.values(voteCounts).reduce((a, b) => a + b, 0);

  return (
    <div className="min-h-screen bg-[#0a0a0f] pb-8">
      <div className="max-w-md mx-auto px-4 pt-6">
        {/* Phase banner */}
        <div className="phase-banner bg-orange-900/30 border border-orange-800 text-orange-400 mb-6 fade-in">
          📊 Elimination Result
        </div>

        {/* Main result card */}
        <div className={`card mb-5 text-center fade-in ${
          isSkip
            ? 'bg-slate-800/80 border-slate-600'
            : 'bg-red-950/40 border-red-800'
        }`}>
          {isSkip ? (
            <>
              <div className="text-5xl mb-4">⏭️</div>
              <h2 className="text-2xl font-bold text-slate-300 mb-2">
                No Elimination
              </h2>
              <p className="text-slate-400">
                The town couldn't reach a decision. No one was eliminated today.
              </p>
            </>
          ) : eliminatedPlayerName ? (
            <>
              <div className="text-5xl mb-4">
                {eliminatedRole ? ROLE_ICONS[eliminatedRole] : '💀'}
              </div>
              <h2 className="text-2xl font-bold text-red-400 mb-2">
                {eliminatedPlayerName}
              </h2>
              <p className="text-slate-400 text-sm mb-3">was eliminated by the town</p>
              {eliminatedRole && settings.revealRole && (
                <div className={`inline-block bg-slate-900 border border-slate-700 rounded-lg px-4 py-2`}>
                  <span className="text-slate-400 text-sm">They were the </span>
                  <span className={`font-bold text-lg ${ROLE_COLORS[eliminatedRole]}`}>
                    {ROLE_ICONS[eliminatedRole]} {eliminatedRole.charAt(0).toUpperCase() + eliminatedRole.slice(1)}
                  </span>
                </div>
              )}
              {!settings.revealRole && (
                <p className="text-slate-500 text-sm">Their role was not revealed.</p>
              )}
            </>
          ) : (
            <>
              <div className="text-5xl mb-4">🤷</div>
              <h2 className="text-2xl font-bold text-slate-300">
                No decision reached
              </h2>
            </>
          )}
        </div>

        {/* Vote breakdown */}
        {Object.keys(voteCounts).length > 0 && (
          <div className="card mb-5 fade-in">
            <div className="text-xs text-slate-500 uppercase tracking-wider mb-3">Vote Breakdown</div>
            <div className="space-y-3">
              {sortedByVotes
                .filter(p => (voteCounts[p.id] || 0) > 0)
                .map(player => {
                  const count = voteCounts[player.id] || 0;
                  const pct = totalVotes > 0 ? (count / totalVotes) * 100 : 0;
                  const isEliminated = player.id === eliminationResult.eliminatedPlayerId;
                  return (
                    <div key={player.id}>
                      <div className="flex items-center justify-between mb-1">
                        <span className={`text-sm font-medium ${isEliminated ? 'text-red-400' : 'text-slate-300'}`}>
                          {player.name}
                          {isEliminated && ' 💀'}
                        </span>
                        <span className="text-slate-400 text-sm">
                          {count} / {totalVotes} votes
                        </span>
                      </div>
                      <div className="w-full bg-slate-700 rounded-full h-2">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${
                            isEliminated ? 'bg-red-600' : 'bg-slate-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {/* Timer */}
        {phaseEndTime && (
          <div className="card mb-4 fade-in">
            <div className="text-xs text-slate-500 uppercase tracking-wider mb-2 text-center">
              Next round starting in...
            </div>
            <PhaseTimer phaseEndTime={phaseEndTime} />
          </div>
        )}

        {/* Host control */}
        {isHost && (
          <button className="btn-primary w-full fade-in" onClick={handleAdvance}>
            Continue to Night →
          </button>
        )}
      </div>
    </div>
  );
}
