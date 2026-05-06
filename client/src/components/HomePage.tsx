import React, { useState, useEffect } from 'react';
import socket from '../socket';

interface HomePageProps {
  onJoined: (roomCode: string, playerId: string, name: string) => void;
  setError: (msg: string) => void;
}

interface Star {
  id: number;
  x: number;
  y: number;
  size: number;
  duration: number;
  delay: number;
}

function generateStars(count: number): Star[] {
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    y: Math.random() * 100,
    size: Math.random() * 2 + 1,
    duration: Math.random() * 3 + 2,
    delay: Math.random() * 4,
  }));
}

const STARS = generateStars(80);

export default function HomePage({
  onJoined,
  setError,
}: HomePageProps) {
  const [mode, setMode] = useState<'home' | 'create' | 'join'>('home');
  const [name, setName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState('');

  // Pre-fill code from URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    if (code) {
      setRoomCode(code.toUpperCase());
      setMode('join');
    }
  }, []);

  const handleCreate = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setLocalError('Please enter your name');
      return;
    }
    setLoading(true);
    setLocalError('');

    socket.emit('create_room', trimmed, (res: { roomCode?: string; playerId?: string; error?: string }) => {
      setLoading(false);
      if (res.error) {
        setLocalError(res.error);
        return;
      }
      if (res.roomCode && res.playerId) {
        onJoined(res.roomCode, res.playerId, trimmed);
      }
    });
  };

  const handleJoin = () => {
    const trimmedName = name.trim();
    const trimmedCode = roomCode.trim().toUpperCase();
    if (!trimmedName) {
      setLocalError('Please enter your name');
      return;
    }
    if (!trimmedCode || trimmedCode.length !== 4) {
      setLocalError('Please enter a valid 4-character room code');
      return;
    }
    setLoading(true);
    setLocalError('');

    socket.emit(
      'join_room',
      { roomCode: trimmedCode, name: trimmedName },
      (res: { playerId?: string; error?: string }) => {
        setLoading(false);
        if (res.error) {
          setLocalError(res.error);
          return;
        }
        if (res.playerId) {
          onJoined(trimmedCode, res.playerId, trimmedName);
        }
      }
    );
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      if (mode === 'create') handleCreate();
      if (mode === 'join') handleJoin();
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden flex items-center justify-center">
      {/* Stars background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {STARS.map(star => (
          <div
            key={star.id}
            className="absolute rounded-full bg-white star"
            style={{
              left: `${star.x}%`,
              top: `${star.y}%`,
              width: `${star.size}px`,
              height: `${star.size}px`,
              '--duration': `${star.duration}s`,
              '--delay': `${star.delay}s`,
            } as React.CSSProperties}
          />
        ))}
      </div>

      {/* Gradient overlays */}
      <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, rgba(127,29,29,0.15) 0%, transparent 70%)' }} />
      <div className="absolute top-0 left-0 w-96 h-96 bg-red-900/10 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2" />
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-purple-900/10 rounded-full blur-3xl translate-x-1/2 translate-y-1/2" />

      <div className="relative z-10 w-full max-w-md mx-auto px-4">
        {mode === 'home' && (
          <div className="text-center fade-in">
            {/* Title */}
            <div className="mb-2">
              <div className="text-8xl font-black tracking-widest text-glow-red text-red-500 mb-0">
                MAFIA
              </div>
              <div className="text-slate-400 text-lg tracking-widest uppercase font-light">
                The Social Deduction Game
              </div>
            </div>

            {/* Decorative line */}
            <div className="flex items-center gap-4 my-8">
              <div className="flex-1 h-px bg-gradient-to-r from-transparent to-red-800" />
              <div className="text-red-600 text-2xl">☽</div>
              <div className="flex-1 h-px bg-gradient-to-l from-transparent to-red-800" />
            </div>

            {/* Buttons */}
            <div className="space-y-4">
              <button
                className="btn-primary w-full text-lg py-4 glow-red"
                onClick={() => setMode('create')}
              >
                Create Game
              </button>
              <button
                className="btn-ghost w-full text-lg py-4"
                onClick={() => setMode('join')}
              >
                Join Game
              </button>
            </div>

            {/* Role preview */}
            <div className="mt-12 grid grid-cols-4 gap-3 text-center">
              {[
                { role: 'Mafia', icon: '🔪', color: 'text-red-400' },
                { role: 'Doctor', icon: '💊', color: 'text-green-400' },
                { role: 'Detective', icon: '🔍', color: 'text-purple-400' },
                { role: 'Villager', icon: '👤', color: 'text-blue-400' },
              ].map(({ role, icon, color }) => (
                <div key={role} className="bg-slate-800/50 border border-slate-700/50 rounded-lg p-3">
                  <div className="text-2xl mb-1">{icon}</div>
                  <div className={`text-xs font-semibold ${color}`}>{role}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {(mode === 'create' || mode === 'join') && (
          <div className="fade-in">
            <button
              className="flex items-center gap-2 text-slate-400 hover:text-white mb-8 transition-colors"
              onClick={() => { setMode('home'); setLocalError(''); setName(''); setRoomCode(''); }}
            >
              <span>←</span> Back
            </button>

            <div className="card p-8">
              <h2 className="text-2xl font-bold text-center mb-6">
                {mode === 'create' ? '🃏 Create New Game' : '🚪 Join Game'}
              </h2>

              <div className="space-y-4">
                {mode === 'join' && (
                  <div>
                    <label className="block text-sm font-semibold text-slate-400 mb-2 uppercase tracking-wider">
                      Room Code
                    </label>
                    <input
                      type="text"
                      value={roomCode}
                      onChange={e => setRoomCode(e.target.value.toUpperCase().slice(0, 4))}
                      onKeyDown={handleKeyDown}
                      placeholder="XXXX"
                      maxLength={4}
                      className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-3 text-white text-2xl text-center font-mono tracking-[0.5em] uppercase focus:outline-none focus:border-red-500 transition-colors"
                      autoFocus
                    />
                  </div>
                )}

                <div>
                  <label className="block text-sm font-semibold text-slate-400 mb-2 uppercase tracking-wider">
                    Your Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value.slice(0, 20))}
                    onKeyDown={handleKeyDown}
                    placeholder="Enter your name..."
                    maxLength={20}
                    className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-red-500 transition-colors"
                    autoFocus={mode === 'create'}
                  />
                </div>

                {localError && (
                  <div className="bg-red-900/40 border border-red-700 rounded-lg px-4 py-2 text-red-400 text-sm text-center">
                    {localError}
                  </div>
                )}

                <button
                  className="btn-primary w-full mt-2"
                  onClick={mode === 'create' ? handleCreate : handleJoin}
                  disabled={loading}
                >
                  {loading ? (
                    <span className="flex items-center justify-center gap-2">
                      <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      {mode === 'create' ? 'Creating...' : 'Joining...'}
                    </span>
                  ) : (
                    mode === 'create' ? 'Create Game' : 'Join Game'
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
