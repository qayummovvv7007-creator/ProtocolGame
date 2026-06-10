'use client';
import { useState, useEffect } from 'react';
import { AVATAR_COLORS } from '../lib/gameState';

export default function LandingScreen({ onCreateLobby, onJoinLobby }) {
  const [mode, setMode] = useState(null); // null | 'create' | 'join'
  const [playerName, setPlayerName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setTick(x => x + 1), 100);
    return () => clearInterval(t);
  }, []);

  const handleCreate = () => {
    if (!playerName.trim()) return;
    onCreateLobby(playerName.trim());
  };

  const handleJoin = () => {
    if (!playerName.trim() || roomCode.length < 4) return;
    onJoinLobby(playerName.trim(), roomCode);
  };

  const barsCount = 24;

  return (
    <div
      style={{
        width: '100vw', height: '100vh',
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        background: 'radial-gradient(ellipse at 50% 40%, rgba(0,30,18,1) 0%, rgba(3,5,10,1) 60%)',
        position: 'relative', overflow: 'hidden',
      }}
    >
      {/* Starfield */}
      {Array.from({ length: 80 }).map((_, i) => (
        <div key={i} style={{
          position: 'absolute',
          left: `${(i * 137.5) % 100}%`,
          top: `${(i * 97.3) % 100}%`,
          width: i % 5 === 0 ? '2px' : '1px',
          height: i % 5 === 0 ? '2px' : '1px',
          borderRadius: '50%',
          background: i % 7 === 0 ? 'var(--phosphor)' : 'rgba(255,255,255,0.4)',
          opacity: 0.3 + (Math.sin(tick * 0.05 + i) + 1) * 0.35,
          boxShadow: i % 7 === 0 ? '0 0 4px var(--phosphor)' : 'none',
        }} />
      ))}

      {/* Animated grid floor */}
      <div style={{
        position: 'absolute', bottom: 0, left: 0, right: 0, height: '40%',
        background: `
          linear-gradient(0deg, rgba(0,255,157,0.03) 1px, transparent 1px),
          linear-gradient(90deg, rgba(0,255,157,0.03) 1px, transparent 1px)
        `,
        backgroundSize: '60px 60px',
        transform: 'perspective(600px) rotateX(70deg)',
        transformOrigin: 'bottom',
        opacity: 0.6,
      }} />

      {/* Logo block */}
      <div style={{ textAlign: 'center', marginBottom: '40px', position: 'relative' }}>
        <div style={{
          fontSize: '0.65rem',
          letterSpacing: '0.8em',
          color: 'var(--phosphor-dim)',
          marginBottom: '8px',
          fontFamily: 'Courier New, monospace',
        }}>
          ▸ CLASSIFIED TRANSMISSION ◂
        </div>

        <div
          className="flicker"
          style={{
            fontSize: 'clamp(2.5rem, 8vw, 5rem)',
            fontWeight: 900,
            fontFamily: 'Courier New, monospace',
            letterSpacing: '0.05em',
            lineHeight: 1,
            textTransform: 'uppercase',
            color: 'var(--phosphor)',
            textShadow: '0 0 30px var(--phosphor), 0 0 60px rgba(0,255,157,0.3)',
          }}
        >
          PROTOCOL
        </div>

        <div style={{
          fontSize: 'clamp(1.2rem, 4vw, 2.5rem)',
          fontWeight: 900,
          fontFamily: 'Courier New, monospace',
          letterSpacing: '0.35em',
          color: 'var(--magenta)',
          textShadow: '0 0 20px var(--magenta), 0 0 40px rgba(255,0,85,0.4)',
          marginTop: '-4px',
        }}>
          : LOCKDOWN
        </div>

        <div style={{
          display: 'flex', justifyContent: 'center', gap: '3px',
          marginTop: '16px',
        }}>
          {Array.from({ length: barsCount }).map((_, i) => {
            const h = 4 + Math.abs(Math.sin(tick * 0.08 + i * 0.6)) * 16;
            return (
              <div key={i} style={{
                width: '3px',
                height: `${h}px`,
                background: i < barsCount / 2 ? 'var(--phosphor)' : 'var(--phosphor-dim)',
                opacity: 0.5 + Math.abs(Math.sin(tick * 0.05 + i)) * 0.5,
                transition: 'height 0.1s ease',
                boxShadow: '0 0 4px var(--phosphor)',
              }} />
            );
          })}
        </div>

        <div style={{
          marginTop: '12px',
          fontSize: '0.7rem',
          letterSpacing: '0.2em',
          color: 'rgba(0,255,157,0.5)',
          fontFamily: 'Courier New, monospace',
        }}>
          CREWMATES vs DISSIDENT ● 2–6 PLAYERS ● MULTIPLAYER
        </div>
      </div>

      {/* Main panel */}
      <div
        className="panel fade-in"
        style={{
          width: 'min(420px, 90vw)',
          padding: '28px 32px',
          borderRadius: '2px',
        }}
      >
        {!mode && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{
              fontSize: '0.65rem', letterSpacing: '0.2em', color: 'rgba(0,255,157,0.5)',
              textAlign: 'center', marginBottom: '8px', fontFamily: 'Courier New, monospace',
            }}>
              SELECT PROTOCOL
            </div>

            <button
              className="btn-primary"
              onClick={() => setMode('create')}
              style={{ padding: '16px', fontSize: '0.9rem', letterSpacing: '0.2em', borderRadius: '2px' }}
            >
              ▶ CREATE LOBBY
            </button>

            <button
              className="btn-primary"
              onClick={() => setMode('join')}
              style={{ padding: '16px', fontSize: '0.9rem', letterSpacing: '0.2em', borderRadius: '2px', borderColor: 'var(--cyan)', color: 'var(--cyan)' }}
            >
              ◈ JOIN LOBBY
            </button>

            <div style={{
              marginTop: '16px',
              fontSize: '0.6rem', letterSpacing: '0.1em', color: 'rgba(0,255,157,0.3)',
              textAlign: 'center', lineHeight: 1.8, fontFamily: 'Courier New, monospace',
            }}>
              SYSTEM v3.8.1 ● BROADCAST CHANNEL SYNC ● VERCEL READY<br />
              OPEN MULTIPLE TABS TO SIMULATE MULTIPLAYER
            </div>
          </div>
        )}

        {mode === 'create' && (
          <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '4px' }}>
              <button
                onClick={() => setMode(null)}
                style={{ background: 'none', border: 'none', color: 'var(--phosphor-dim)', cursor: 'pointer', fontSize: '1rem' }}
              >←</button>
              <span style={{ fontSize: '0.75rem', letterSpacing: '0.2em', color: 'var(--phosphor-dim)' }}>
                CREATE NEW LOBBY
              </span>
            </div>

            <NameSelector value={playerName} onChange={setPlayerName} label="YOUR CALLSIGN" />

            <button
              className="btn-primary"
              onClick={handleCreate}
              disabled={!playerName.trim()}
              style={{
                padding: '14px', fontSize: '0.85rem', letterSpacing: '0.2em',
                borderRadius: '2px', opacity: playerName.trim() ? 1 : 0.4,
              }}
            >
              INITIALIZE LOBBY →
            </button>
          </div>
        )}

        {mode === 'join' && (
          <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '4px' }}>
              <button
                onClick={() => setMode(null)}
                style={{ background: 'none', border: 'none', color: 'var(--phosphor-dim)', cursor: 'pointer', fontSize: '1rem' }}
              >←</button>
              <span style={{ fontSize: '0.75rem', letterSpacing: '0.2em', color: 'var(--phosphor-dim)' }}>
                JOIN EXISTING LOBBY
              </span>
            </div>

            <NameSelector value={playerName} onChange={setPlayerName} label="YOUR CALLSIGN" />

            <div>
              <div style={{ fontSize: '0.6rem', letterSpacing: '0.15em', color: 'rgba(0,255,157,0.5)', marginBottom: '8px' }}>
                ROOM CODE
              </div>
              <input
                className="terminal-input"
                maxLength={6}
                placeholder="XXXXXX"
                value={roomCode}
                onChange={e => setRoomCode(e.target.value.toUpperCase())}
                onKeyDown={e => e.key === 'Enter' && handleJoin()}
                style={{ fontSize: '2rem', letterSpacing: '0.5em' }}
              />
            </div>

            <button
              className="btn-primary"
              onClick={handleJoin}
              disabled={!playerName.trim() || roomCode.length < 4}
              style={{
                padding: '14px', fontSize: '0.85rem', letterSpacing: '0.2em',
                borderRadius: '2px', opacity: (playerName.trim() && roomCode.length >= 4) ? 1 : 0.4,
                borderColor: 'var(--cyan)', color: 'var(--cyan)',
              }}
            >
              CONNECT TO SHIP →
            </button>

            <div style={{
              fontSize: '0.6rem', color: 'rgba(0,255,157,0.4)', textAlign: 'center',
              letterSpacing: '0.1em', lineHeight: 1.6,
            }}>
              TIP: Open in another browser tab and create a lobby first,<br />
              then use the room code to join from this tab.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function NameSelector({ value, onChange, label }) {
  return (
    <div>
      <div style={{ fontSize: '0.6rem', letterSpacing: '0.15em', color: 'rgba(0,255,157,0.5)', marginBottom: '8px' }}>
        {label}
      </div>
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
        {AVATAR_COLORS.map((av, i) => (
          <button
            key={i}
            onClick={() => onChange(av.name)}
            style={{
              background: value === av.name ? av.bg : 'transparent',
              border: `1px solid ${av.color}`,
              color: av.color,
              fontFamily: 'Courier New, monospace',
              fontSize: '0.65rem',
              letterSpacing: '0.1em',
              padding: '4px 8px',
              cursor: 'pointer',
              boxShadow: value === av.name ? `0 0 10px ${av.color}` : 'none',
              transition: 'all 0.15s',
            }}
          >
            {av.name}
          </button>
        ))}
      </div>
      <input
        className="terminal-input"
        maxLength={12}
        placeholder="TYPE NAME..."
        value={value}
        onChange={e => onChange(e.target.value.toUpperCase())}
        style={{ fontSize: '1.2rem', letterSpacing: '0.2em', textAlign: 'left', paddingBottom: '4px' }}
      />
    </div>
  );
}