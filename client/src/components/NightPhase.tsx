import React, { useState, useEffect } from 'react';
import socket from '../socket';
import { PublicGameState, LocalPlayerState } from '../types';
import PhaseTimer from './PhaseTimer';
import PlayerList from './PlayerList';

interface NightPhaseProps {
  gameState: PublicGameState;
  localPlayer: LocalPlayerState | null;
  isHost: boolean;
}

function StarField() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {Array.from({ length: 50 }, (_, i) => (
        <div
          key={i}
          className="absolute rounded-full bg-white star"
          style={{
            left: `${Math.random() * 100}%`,
            top: `${Math.random() * 100}%`,
            width: `${Math.random() * 2 + 1}px`,
            height: `${Math.random() * 2 + 1}px`,
            '--duration': `${Math.random() * 3 + 2}s`,
            '--delay': `${Math.random() * 4}s`,
          } as React.CSSProperties}
        />
      ))}
    </div>
  );
}

function WaitingScreen({ message, icon }: { message: string; icon: string }) {
  return (
    <div className="text-center fade-in">
      <div className="text-8xl mb-4 float">{icon}</div>
      <p className="text-slate-400 text-lg">{message}</p>
      <div className="flex items-center justify-center gap-2 mt-4">
        {[0, 1, 2].map(i => (
          <span
            key={i}
            className="inline-block w-2 h-2 bg-slate-600 rounded-full animate-bounce"
            style={{ animationDelay: `${i * 0.15}s` }}
          />
        ))}
      </div>
    </div>
  );
}

export default function NightPhase({ gameState, localPlayer, isHost }: NightPhaseProps) {
  const [selectedTarget, setSelectedTarget] = useState<string | null>(null);
  const [acted, setActed] = useState(false);

  const { phase, players, nightResult, settings } = gameState;

  // Reset local action state when phase changes
  useEffect(() => {
    setSelectedTarget(null);
    setActed(false);
  }, [phase]);
  const myId = localPlayer?.playerId;
  const myRole = localPlayer?.role;
  const myPlayer = players.find(p => p.id === myId);
  const isAlive = myPlayer?.isAlive ?? false;

  const alivePlayers = players.filter(p => p.isAlive);
  const aliveMafia = players.filter(p => p.isAlive && localPlayer?.mafiaMembers.some(m => m.id === p.id) || (p.isAlive && p.id === myId && myRole === 'mafia'));

  // Players available for mafia to target (non-mafia alive)
  const mafiaTargets = alivePlayers.filter(p => {
    if (myRole !== 'mafia') return false;
    if (p.id === myId) return false;
    if (localPlayer?.mafiaMembers.some(m => m.id === p.id)) return false;
    return true;
  });

  // Players doctor can protect (all alive)
  const doctorTargets = alivePlayers.filter(p => true);

  // Players detective can investigate (all alive except self)
  const detectiveTargets = alivePlayers.filter(p => p.id !== myId);

  const submitNightAction = () => {
    if (!selectedTarget) return;
    socket.emit('night_action', selectedTarget);
    setActed(true);
    setSelectedTarget(null);
  };

  const handleAdvance = () => {
    socket.emit('advance_phase');
  };

  // NIGHT_START
  if (phase === 'NIGHT_START') {
    return (
      <div className="min-h-screen relative bg-[#05050a] flex flex-col items-center justify-center px-4">
        <StarField />
        <div className="relative z-10 text-center fade-in">
          <div className="text-8xl mb-6 float">🌙</div>
          <h1 className="text-4xl font-black text-slate-200 mb-3 uppercase tracking-widest">
            Night Falls
          </h1>
          <p className="text-slate-500 text-lg">Everyone close your eyes...</p>
          <div className="mt-8">
            <PhaseTimer phaseEndTime={gameState.phaseEndTime} />
          </div>
        </div>
      </div>
    );
  }

  // MAFIA_ACTION
  if (phase === 'MAFIA_ACTION') {
    const mafiaVoteCount = Object.keys(gameState.votes).length; // approximate
    const totalMafia = aliveMafia.length;

    if (myRole !== 'mafia' || !isAlive) {
      return (
        <div className="min-h-screen relative bg-[#05050a] flex flex-col items-center justify-center px-4">
          <StarField />
          <div className="relative z-10">
            <WaitingScreen
              icon="🔪"
              message="The Mafia is choosing their target..."
            />
            <div className="mt-8">
              <PhaseTimer phaseEndTime={gameState.phaseEndTime} />
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-[#0a0005] pb-8">
        <div className="max-w-md mx-auto px-4 pt-6">
          <div className="text-center mb-6 fade-in">
            <div className="text-5xl mb-3">🔪</div>
            <h1 className="text-2xl font-black text-red-400 uppercase tracking-widest mb-1">
              Mafia's Turn
            </h1>
            <p className="text-slate-500 text-sm">Choose your target to eliminate tonight</p>
            {gameState.phaseEndTime && (
              <div className="mt-3">
                <PhaseTimer phaseEndTime={gameState.phaseEndTime} />
              </div>
            )}
          </div>

          {/* Mafia team info */}
          {localPlayer && localPlayer.mafiaMembers.length > 0 && (
            <div className="bg-red-950/40 border border-red-800 rounded-xl p-3 mb-4 fade-in">
              <div className="text-red-400 text-xs font-bold uppercase tracking-wider mb-2">Your Team</div>
              <div className="flex flex-wrap gap-2">
                <span className="text-sm text-red-300">You</span>
                {localPlayer.mafiaMembers.map(m => (
                  <span key={m.id} className="text-sm text-red-300">+ {m.name}</span>
                ))}
              </div>
            </div>
          )}

          {acted ? (
            <div className="text-center py-8 fade-in">
              <div className="text-4xl mb-3">✓</div>
              <p className="text-green-400 font-medium">Vote submitted!</p>
              <p className="text-slate-500 text-sm mt-2">Waiting for other mafia members...</p>
            </div>
          ) : (
            <>
              <div className="mb-4 fade-in">
                <div className="text-xs text-slate-500 uppercase tracking-wider mb-3">Select Target</div>
                <div className="space-y-2">
                  {mafiaTargets.map(player => (
                    <button
                      key={player.id}
                      onClick={() => setSelectedTarget(player.id)}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border transition-all ${
                        selectedTarget === player.id
                          ? 'bg-red-900/50 border-red-600'
                          : 'bg-slate-800/80 border-slate-700 hover:border-red-800'
                      }`}
                    >
                      <span className="text-xl">👤</span>
                      <span className="font-medium">{player.name}</span>
                      {selectedTarget === player.id && (
                        <span className="ml-auto text-red-400">Selected ✓</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <button
                className="btn-primary w-full text-lg py-4"
                onClick={submitNightAction}
                disabled={!selectedTarget}
              >
                Confirm Kill
              </button>
            </>
          )}

          {isHost && (
            <button className="btn-ghost w-full mt-3 text-sm" onClick={handleAdvance}>
              Skip Phase (Host)
            </button>
          )}
        </div>
      </div>
    );
  }

  // DOCTOR_ACTION
  if (phase === 'DOCTOR_ACTION') {
    if (myRole !== 'doctor' || !isAlive) {
      return (
        <div className="min-h-screen relative bg-[#05050a] flex flex-col items-center justify-center px-4">
          <StarField />
          <div className="relative z-10">
            <WaitingScreen
              icon="💊"
              message="The Doctor is making their rounds..."
            />
            <div className="mt-8">
              <PhaseTimer phaseEndTime={gameState.phaseEndTime} />
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-[#01080a] pb-8">
        <div className="max-w-md mx-auto px-4 pt-6">
          <div className="text-center mb-6 fade-in">
            <div className="text-5xl mb-3">💊</div>
            <h1 className="text-2xl font-black text-green-400 uppercase tracking-widest mb-1">
              Doctor's Turn
            </h1>
            <p className="text-slate-500 text-sm">Choose someone to protect tonight</p>
            {gameState.phaseEndTime && (
              <div className="mt-3">
                <PhaseTimer phaseEndTime={gameState.phaseEndTime} />
              </div>
            )}
          </div>

          {acted ? (
            <div className="text-center py-8 fade-in">
              <div className="text-4xl mb-3">✓</div>
              <p className="text-green-400 font-medium">Protection applied!</p>
              <p className="text-slate-500 text-sm mt-2">Your patient is safe tonight.</p>
            </div>
          ) : (
            <>
              <div className="mb-4 fade-in">
                <div className="text-xs text-slate-500 uppercase tracking-wider mb-3">Who to protect?</div>
                <div className="space-y-2">
                  {doctorTargets.map(player => (
                    <button
                      key={player.id}
                      onClick={() => setSelectedTarget(player.id)}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border transition-all ${
                        selectedTarget === player.id
                          ? 'bg-green-900/50 border-green-600'
                          : 'bg-slate-800/80 border-slate-700 hover:border-green-800'
                      }`}
                    >
                      <span className="text-xl">👤</span>
                      <span className="font-medium">{player.name}</span>
                      {player.id === myId && <span className="text-xs text-slate-500">(yourself)</span>}
                      {selectedTarget === player.id && (
                        <span className="ml-auto text-green-400">✓</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <button
                className="w-full bg-green-700 hover:bg-green-600 text-white font-bold py-4 rounded-lg transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={submitNightAction}
                disabled={!selectedTarget}
              >
                Protect Player
              </button>
            </>
          )}

          {isHost && (
            <button className="btn-ghost w-full mt-3 text-sm" onClick={handleAdvance}>
              Skip Phase (Host)
            </button>
          )}
        </div>
      </div>
    );
  }

  // DETECTIVE_ACTION
  if (phase === 'DETECTIVE_ACTION') {
    if (myRole !== 'detective' || !isAlive) {
      return (
        <div className="min-h-screen relative bg-[#05050a] flex flex-col items-center justify-center px-4">
          <StarField />
          <div className="relative z-10">
            <WaitingScreen
              icon="🔍"
              message="The Detective is investigating..."
            />
            <div className="mt-8">
              <PhaseTimer phaseEndTime={gameState.phaseEndTime} />
            </div>
          </div>
        </div>
      );
    }

    const prevResults = localPlayer?.detectiveResults || [];

    return (
      <div className="min-h-screen bg-[#05010a] pb-8">
        <div className="max-w-md mx-auto px-4 pt-6">
          <div className="text-center mb-6 fade-in">
            <div className="text-5xl mb-3">🔍</div>
            <h1 className="text-2xl font-black text-purple-400 uppercase tracking-widest mb-1">
              Detective's Turn
            </h1>
            <p className="text-slate-500 text-sm">Investigate a player's allegiance</p>
            {gameState.phaseEndTime && (
              <div className="mt-3">
                <PhaseTimer phaseEndTime={gameState.phaseEndTime} />
              </div>
            )}
          </div>

          {/* Previous results */}
          {prevResults.length > 0 && (
            <div className="card mb-4 fade-in">
              <div className="text-xs text-slate-500 uppercase tracking-wider mb-3">Investigation History</div>
              <div className="space-y-2">
                {prevResults.map((r, i) => (
                  <div key={i} className="flex items-center justify-between text-sm">
                    <span className="text-slate-300">{r.targetName}</span>
                    <span className={r.isMafia ? 'text-red-400 font-bold' : 'text-green-400 font-bold'}>
                      {r.isMafia ? '🔪 MAFIA' : '✓ Innocent'}
                    </span>
                    <span className="text-slate-600 text-xs">Round {r.round}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {acted ? (
            <div className="text-center py-8 fade-in">
              <div className="text-4xl mb-3">✓</div>
              <p className="text-purple-400 font-medium">Investigation complete!</p>
              <p className="text-slate-500 text-sm mt-2">Results will stay in your history.</p>
            </div>
          ) : (
            <>
              <div className="mb-4 fade-in">
                <div className="text-xs text-slate-500 uppercase tracking-wider mb-3">Investigate who?</div>
                <div className="space-y-2">
                  {detectiveTargets.map(player => (
                    <button
                      key={player.id}
                      onClick={() => setSelectedTarget(player.id)}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border transition-all ${
                        selectedTarget === player.id
                          ? 'bg-purple-900/50 border-purple-600'
                          : 'bg-slate-800/80 border-slate-700 hover:border-purple-800'
                      }`}
                    >
                      <span className="text-xl">👤</span>
                      <span className="font-medium">{player.name}</span>
                      {selectedTarget === player.id && (
                        <span className="ml-auto text-purple-400">✓</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <button
                className="w-full bg-purple-700 hover:bg-purple-600 text-white font-bold py-4 rounded-lg transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={submitNightAction}
                disabled={!selectedTarget}
              >
                Investigate
              </button>
            </>
          )}

          {isHost && (
            <button className="btn-ghost w-full mt-3 text-sm" onClick={handleAdvance}>
              Skip Phase (Host)
            </button>
          )}
        </div>
      </div>
    );
  }

  // NIGHT_RESULT
  if (phase === 'NIGHT_RESULT') {
    return (
      <div className="min-h-screen relative bg-[#05050a] flex flex-col items-center justify-center px-4">
        <StarField />
        <div className="relative z-10 w-full max-w-md fade-in">
          <div className="text-center mb-8">
            <div className="text-6xl mb-4">🌅</div>
            <h1 className="text-3xl font-black text-slate-200 uppercase tracking-widest">
              Dawn Breaks
            </h1>
          </div>

          {nightResult ? (
            <div className="card text-center mb-6">
              {nightResult.saved ? (
                <>
                  <div className="text-5xl mb-4">🛡️</div>
                  <h2 className="text-2xl font-bold text-green-400 mb-2">
                    No One Was Killed!
                  </h2>
                  <p className="text-slate-400">
                    The Doctor saved someone from the Mafia last night.
                  </p>
                </>
              ) : nightResult.eliminatedPlayerName ? (
                <>
                  <div className="text-5xl mb-4">💀</div>
                  <h2 className="text-xl font-bold text-red-400 mb-2">
                    {nightResult.eliminatedPlayerName} was killed!
                  </h2>
                  {nightResult.eliminatedRole && (
                    <p className="text-slate-400">
                      They were the{' '}
                      <span className="font-bold text-slate-200">
                        {nightResult.eliminatedRole.charAt(0).toUpperCase() + nightResult.eliminatedRole.slice(1)}
                      </span>
                    </p>
                  )}
                  {!nightResult.eliminatedRole && (
                    <p className="text-slate-400">Their role remains unknown.</p>
                  )}
                </>
              ) : (
                <>
                  <div className="text-5xl mb-4">😮</div>
                  <h2 className="text-xl font-bold text-slate-300">
                    A quiet night...
                  </h2>
                  <p className="text-slate-500 text-sm mt-1">No one was targeted.</p>
                </>
              )}
            </div>
          ) : (
            <div className="card text-center mb-6">
              <p className="text-slate-400">The night results are being calculated...</p>
            </div>
          )}

          <PhaseTimer phaseEndTime={gameState.phaseEndTime} />

          {isHost && (
            <button className="btn-ghost w-full mt-4 text-sm" onClick={handleAdvance}>
              Continue (Host)
            </button>
          )}
        </div>
      </div>
    );
  }

  return null;
}
