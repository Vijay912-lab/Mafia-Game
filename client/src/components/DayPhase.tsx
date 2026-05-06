import React from 'react';
import socket from '../socket';
import { PublicGameState, LocalPlayerState } from '../types';
import PhaseTimer from './PhaseTimer';
import PlayerList from './PlayerList';

interface DayPhaseProps {
  gameState: PublicGameState;
  localPlayer: LocalPlayerState | null;
  isHost: boolean;
}

export default function DayPhase({ gameState, localPlayer, isHost }: DayPhaseProps) {
  const { players, nightResult, settings, phaseEndTime, round } = gameState;

  const handleAdvance = () => {
    socket.emit('advance_phase');
  };

  return (
    <div className="min-h-screen bg-[#0a0a0f] pb-8">
      <div className="max-w-md mx-auto px-4 pt-6">
        {/* Phase banner */}
        <div className="phase-banner bg-amber-900/30 border border-amber-700 text-amber-400 mb-6 fade-in">
          ☀️ Day {round} — Discussion
        </div>

        {/* Night result announcement */}
        {nightResult && (
          <div
            className={`card mb-5 text-center fade-in ${
              nightResult.saved
                ? 'bg-green-900/20 border-green-800'
                : nightResult.eliminatedPlayerName
                ? 'bg-red-900/20 border-red-800'
                : 'bg-slate-800'
            }`}
          >
            {nightResult.saved ? (
              <>
                <div className="text-4xl mb-2">🛡️</div>
                <h2 className="text-lg font-bold text-green-400">
                  No one was killed last night!
                </h2>
                <p className="text-slate-400 text-sm mt-1">
                  The Doctor saved someone from the Mafia's clutches.
                </p>
              </>
            ) : nightResult.eliminatedPlayerName ? (
              <>
                <div className="text-4xl mb-2">💀</div>
                <h2 className="text-lg font-bold text-red-400">
                  {nightResult.eliminatedPlayerName} was found dead!
                </h2>
                {nightResult.eliminatedRole && settings.revealRole && (
                  <p className="text-slate-400 text-sm mt-1">
                    They were the{' '}
                    <span className="font-bold text-slate-200">
                      {nightResult.eliminatedRole.charAt(0).toUpperCase() +
                        nightResult.eliminatedRole.slice(1)}
                    </span>
                    .
                  </p>
                )}
                {!nightResult.eliminatedRole && (
                  <p className="text-slate-400 text-sm mt-1">Their role was not revealed.</p>
                )}
              </>
            ) : (
              <>
                <div className="text-4xl mb-2">🌅</div>
                <h2 className="text-lg font-bold text-slate-300">A quiet night...</h2>
                <p className="text-slate-400 text-sm mt-1">No one was targeted.</p>
              </>
            )}
          </div>
        )}

        {/* Timer */}
        {phaseEndTime && (
          <div className="card mb-5 fade-in">
            <div className="text-xs text-slate-500 uppercase tracking-wider mb-2 text-center">
              Discussion Time
            </div>
            <PhaseTimer phaseEndTime={phaseEndTime} />
          </div>
        )}

        {/* Discussion prompt */}
        <div className="card mb-5 fade-in">
          <div className="text-xs text-slate-500 uppercase tracking-wider mb-2">Discussion</div>
          <p className="text-slate-300 text-sm">
            Discuss who you think might be Mafia. Share your suspicions, alibis, and clues.
            After discussion, you'll vote to eliminate a player.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="bg-slate-700 text-slate-300 text-xs px-2 py-1 rounded">Who acted suspiciously?</span>
            <span className="bg-slate-700 text-slate-300 text-xs px-2 py-1 rounded">Alibi check</span>
            <span className="bg-slate-700 text-slate-300 text-xs px-2 py-1 rounded">Share information</span>
          </div>
        </div>

        {/* Player list */}
        <div className="card mb-5 fade-in">
          <div className="text-xs text-slate-500 uppercase tracking-wider mb-3">Players</div>
          <PlayerList
            players={players}
            myPlayerId={localPlayer?.playerId}
            compact={false}
          />
        </div>

        {/* Host controls */}
        {isHost && (
          <div className="fade-in">
            <button className="btn-primary w-full" onClick={handleAdvance}>
              Start Voting →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
