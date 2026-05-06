import React, { useState } from 'react';
import socket from '../socket';
import { PublicGameState, LocalPlayerState } from '../types';
import PhaseTimer from './PhaseTimer';

interface VotingPhaseProps {
  gameState: PublicGameState;
  localPlayer: LocalPlayerState | null;
}

export default function VotingPhase({ gameState, localPlayer }: VotingPhaseProps) {
  const [selectedTarget, setSelectedTarget] = useState<string | null>(null);
  const [voted, setVoted] = useState(false);

  const { players, votes, settings, phaseEndTime } = gameState;
  const myId = localPlayer?.playerId;
  const myPlayer = players.find(p => p.id === myId);
  const isAlive = myPlayer?.isAlive ?? false;
  const hasVoted = myId ? !!votes[myId] : false;
  const canVote = isAlive && !hasVoted && !voted;

  const alivePlayers = players.filter(p => p.isAlive);

  // Count votes
  const voteCounts: Record<string, number> = {};
  let skipCount = 0;
  Object.values(votes).forEach(targetId => {
    if (targetId === 'skip') {
      skipCount++;
    } else {
      voteCounts[targetId] = (voteCounts[targetId] || 0) + 1;
    }
  });

  const totalVotes = Object.values(votes).length;
  const totalVoters = alivePlayers.length;

  const submitVote = () => {
    if (!selectedTarget) return;
    socket.emit('submit_vote', selectedTarget);
    setVoted(true);
  };

  const confirmMessage = voted || hasVoted
    ? `You voted: ${
        votes[myId || ''] === 'skip'
          ? 'Skip'
          : players.find(p => p.id === votes[myId || ''])?.name || 'someone'
      }`
    : null;

  return (
    <div className="min-h-screen bg-[#0a0a0f] pb-8">
      <div className="max-w-md mx-auto px-4 pt-6">
        {/* Phase banner */}
        <div className="phase-banner bg-red-900/30 border border-red-800 text-red-400 mb-5 fade-in">
          🗳️ Vote to Eliminate
        </div>

        {/* Timer + vote count */}
        <div className="card mb-5 fade-in">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs text-slate-500 uppercase tracking-wider">Votes Cast</span>
            <span className="text-slate-300 font-bold">
              {totalVotes} / {totalVoters}
            </span>
          </div>
          {phaseEndTime && <PhaseTimer phaseEndTime={phaseEndTime} />}
        </div>

        {/* Voted confirmation */}
        {confirmMessage && (
          <div className="bg-green-900/30 border border-green-700 rounded-xl px-4 py-3 mb-4 text-center fade-in">
            <span className="text-green-400 font-medium">✓ {confirmMessage}</span>
          </div>
        )}

        {/* Player voting cards */}
        {canVote && (
          <div className="mb-4 fade-in">
            <div className="text-xs text-slate-500 uppercase tracking-wider mb-3">
              Select a player to eliminate
            </div>
            <div className="space-y-2">
              {alivePlayers
                .filter(p => p.id !== myId)
                .map(player => {
                  const voteCount = voteCounts[player.id] || 0;
                  const isSelected = selectedTarget === player.id;
                  return (
                    <button
                      key={player.id}
                      onClick={() => setSelectedTarget(player.id)}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border transition-all ${
                        isSelected
                          ? 'bg-red-900/50 border-red-600'
                          : 'bg-slate-800 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      <span className="text-xl">👤</span>
                      <span className="font-medium flex-1 text-left">{player.name}</span>
                      {voteCount > 0 && (
                        <span className="bg-red-900/60 border border-red-700 text-red-300 text-xs font-bold px-2 py-0.5 rounded-full">
                          {voteCount}
                        </span>
                      )}
                      {isSelected && (
                        <span className="text-red-400 text-sm">Selected</span>
                      )}
                    </button>
                  );
                })}

              {/* Skip vote option */}
              {settings.allowSkipVote && (
                <button
                  onClick={() => setSelectedTarget('skip')}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border transition-all ${
                    selectedTarget === 'skip'
                      ? 'bg-slate-600/50 border-slate-400'
                      : 'bg-slate-800/50 border-slate-700/50 hover:border-slate-500'
                  }`}
                >
                  <span className="text-xl">⏭️</span>
                  <span className="font-medium flex-1 text-left text-slate-400">Skip Vote</span>
                  {skipCount > 0 && (
                    <span className="bg-slate-700 text-slate-400 text-xs font-bold px-2 py-0.5 rounded-full">
                      {skipCount}
                    </span>
                  )}
                  {selectedTarget === 'skip' && (
                    <span className="text-slate-400 text-sm">Selected</span>
                  )}
                </button>
              )}
            </div>

            <button
              className="btn-primary w-full mt-4 text-lg py-4"
              onClick={submitVote}
              disabled={!selectedTarget}
            >
              Confirm Vote
            </button>
          </div>
        )}

        {/* Read-only view for dead players or spectators */}
        {!canVote && !confirmMessage && (
          <div className="mb-4 fade-in">
            <div className="text-xs text-slate-500 uppercase tracking-wider mb-3">
              {!isAlive ? 'You are eliminated — spectating' : 'Waiting for votes...'}
            </div>
            <div className="space-y-2">
              {alivePlayers.map(player => {
                const voteCount = voteCounts[player.id] || 0;
                return (
                  <div
                    key={player.id}
                    className="flex items-center gap-3 px-4 py-3 rounded-xl bg-slate-800 border border-slate-700"
                  >
                    <span className="text-xl">👤</span>
                    <span className="font-medium flex-1">{player.name}</span>
                    {player.id === myId && <span className="text-xs text-blue-400">(you)</span>}
                    {voteCount > 0 && (
                      <span className="bg-red-900/60 border border-red-700 text-red-300 text-xs font-bold px-2 py-0.5 rounded-full">
                        {voteCount}
                      </span>
                    )}
                  </div>
                );
              })}
              {skipCount > 0 && (
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-slate-800/50 border border-slate-700/50">
                  <span className="text-xl">⏭️</span>
                  <span className="text-slate-400 flex-1">Skip Vote</span>
                  <span className="bg-slate-700 text-slate-400 text-xs font-bold px-2 py-0.5 rounded-full">
                    {skipCount}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Live vote tally when voted */}
        {(voted || hasVoted) && (
          <div className="card fade-in">
            <div className="text-xs text-slate-500 uppercase tracking-wider mb-3">Live Vote Tally</div>
            <div className="space-y-2">
              {alivePlayers.map(player => {
                const count = voteCounts[player.id] || 0;
                const pct = totalVoters > 0 ? (count / totalVoters) * 100 : 0;
                return (
                  <div key={player.id}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-slate-300">{player.name}</span>
                      <span className="text-slate-400">{count} vote{count !== 1 ? 's' : ''}</span>
                    </div>
                    <div className="w-full bg-slate-700 rounded-full h-1.5">
                      <div
                        className="h-full bg-red-600 rounded-full transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
              {settings.allowSkipVote && skipCount > 0 && (
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-slate-400">Skip</span>
                    <span className="text-slate-500">{skipCount}</span>
                  </div>
                  <div className="w-full bg-slate-700 rounded-full h-1.5">
                    <div
                      className="h-full bg-slate-500 rounded-full transition-all duration-500"
                      style={{ width: `${(skipCount / totalVoters) * 100}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
