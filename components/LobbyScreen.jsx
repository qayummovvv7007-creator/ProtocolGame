'use client';
import { useState, useEffect } from 'react';
import { AVATAR_COLORS } from '../lib/gameState';

export default function LobbyScreen({ gameState, myPlayerId, onStartGame, onReady }) {
  const [tick, setTick] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setTick(x => x + 1), 500);
    return () => clearInterval(t);
  }, []);

  const me = gameState.players[myPlayerId];
  const isHost = me?.isHost;
  const playerList = gameState.playerOrder.map(id => gameState.players[id]).filter(Boolean);
  const allReady = playerList.every(p => p.ready || p.isHost);
  const canStart = isHost && playerList.length >= 2;

  const copyCode = () => {
    navigator.clipboard.writeText(gameState.roomCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div style={{
      width: '100vw', height: '100vh',
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      background: 'radial-gradient(ellipse at 50% 30%, rgba(0,20,14,1) 0%, rgba(3,5,10,1) 70%)',
      padding: '20px',
    }}>
      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: '28px' }}>
        <div style={{
          fontSize: '0.6rem', letterSpacing: '0.4em', color: 'var(--phosphor-dim)',
          marginBottom: '6px', fontFamily: 'Courier New, monospace',
        }}>
          ▸ PRE-MISSION STAGING ◂
        </div>
        <div style={{
          fontSize: 'clamp(1.5rem, 5vw, 2.5rem)',
          fontWeight: 900, fontFamily: 'Courier New, monospace',
          color: 'var(--phosphor)',
          textShadow: '0 0 20px var(--phosphor)',
          letterSpacing: '0.1em',
        }}>
          CREW ASSEMBLY
        </div>
      </div>

      {/* Main lobby panel */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        width: 'min(520px, 96vw)',
      }}>
        {/* Room code */}
        <div
          className="panel"
          style={{ padding: '16px 20px', borderRadius: '2px' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '0.55rem', letterSpacing: '0.2em', color: 'rgba(0,255,157,0.5)', marginBottom: '4px' }}>
                SECURE CHANNEL CODE
              </div>
              <div style={{
                fontSize: '2rem', fontWeight: 900, letterSpacing: '0.35em',
                fontFamily: 'Courier New, monospace',
                color: 'var(--phosphor)',
                textShadow: '0 0 20px var(--phosphor)',
              }}>
                {gameState.roomCode}
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-end' }}>
              <button
                className="btn-primary"
                onClick={copyCode}
                style={{ padding: '6px 14px', fontSize: '0.65rem', letterSpacing: '0.15em', borderRadius: '2px' }}
              >
                {copied ? '✓ COPIED' : '⊕ COPY'}
              </button>
              <div style={{ fontSize: '0.55rem', color: 'rgba(0,255,157,0.4)', letterSpacing: '0.1em' }}>
                {playerList.length}/6 CONNECTED
              </div>
            </div>
          </div>

          {/* Player count bar */}
          <div style={{ marginTop: '12px', display: 'flex', gap: '4px' }}>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} style={{
                flex: 1, height: '3px',
                background: i < playerList.length ? 'var(--phosphor)' : 'rgba(0,255,157,0.12)',
                boxShadow: i < playerList.length ? '0 0 6px var(--phosphor)' : 'none',
                transition: 'all 0.4s ease',
              }} />
            ))}
          </div>
        </div>

        {/* Player list */}
        <div className="panel" style={{ padding: '16px 20px', borderRadius: '2px' }}>
          <div style={{ fontSize: '0.55rem', letterSpacing: '0.2em', color: 'rgba(0,255,157,0.5)', marginBottom: '12px' }}>
            CREW MANIFEST — {playerList.length} OPERATIVE{playerList.length !== 1 ? 'S' : ''}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {playerList.map((player, i) => {
              const av = AVATAR_COLORS[player.colorIndex % AVATAR_COLORS.length];
              const isMe = player.id === myPlayerId;
              return (
                <div
                  key={player.id}
                  className="slide-in-bottom"
                  style={{
                    display: 'flex', alignItems: 'center', gap: '12px',
                    padding: '10px 14px',
                    background: isMe ? `rgba(${av.color.replace('#','').match(/.{2}/g).map(h=>parseInt(h,16)).join(',')}, 0.08)` : 'rgba(0,255,157,0.03)',
                    border: `1px solid ${isMe ? av.color : 'rgba(0,255,157,0.1)'}`,
                    borderRadius: '2px',
                    transition: 'all 0.3s',
                    animationDelay: `${i * 0.08}s`,
                    boxShadow: isMe ? `0 0 12px ${av.color}22` : 'none',
                  }}
                >
                  {/* Avatar */}
                  <div style={{
                    width: '36px', height: '36px',
                    border: `2px solid ${av.color}`,
                    borderRadius: '2px',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: av.bg,
                    fontSize: '0.75rem', fontWeight: 900,
                    color: av.color,
                    boxShadow: `0 0 8px ${av.color}44`,
                    flexShrink: 0,
                    fontFamily: 'Courier New, monospace',
                    letterSpacing: '0',
                  }}>
                    {player.name.slice(0, 2)}
                  </div>

                  {/* Name + host/me tag */}
                  <div style={{ flex: 1 }}>
                    <div style={{
                      fontFamily: 'Courier New, monospace',
                      fontSize: '0.85rem', fontWeight: 700,
                      letterSpacing: '0.1em',
                      color: av.color,
                    }}>
                      {player.name}
                      {isMe && (
                        <span style={{
                          marginLeft: '8px', fontSize: '0.55rem', letterSpacing: '0.15em',
                          color: 'rgba(0,255,157,0.6)',
                          border: '1px solid rgba(0,255,157,0.3)',
                          padding: '1px 5px',
                        }}>YOU</span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.55rem', letterSpacing: '0.15em', color: 'rgba(0,255,157,0.4)', marginTop: '2px' }}>
                      {player.isHost ? '◈ MISSION COMMANDER' : `◦ OPERATIVE #${i + 1}`}
                    </div>
                  </div>

                  {/* Status */}
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: '6px',
                    fontSize: '0.6rem', letterSpacing: '0.1em',
                    color: (player.ready || player.isHost) ? 'var(--phosphor)' : 'var(--amber)',
                    fontFamily: 'Courier New, monospace',
                  }}>
                    <div style={{
                      width: '6px', height: '6px', borderRadius: '50%',
                      background: (player.ready || player.isHost) ? 'var(--phosphor)' : 'var(--amber)',
                      boxShadow: `0 0 6px ${(player.ready || player.isHost) ? 'var(--phosphor)' : 'var(--amber)'}`,
                      animation: 'pulse-green 1.5s ease-in-out infinite',
                    }} />
                    {player.isHost ? 'READY' : player.ready ? 'READY' : 'WAITING'}
                  </div>
                </div>
              );
            })}

            {/* Empty slots */}
            {Array.from({ length: Math.max(0, 2 - playerList.length) }).map((_, i) => (
              <div key={`empty-${i}`} style={{
                padding: '10px 14px',
                border: '1px dashed rgba(0,255,157,0.1)',
                borderRadius: '2px',
                fontSize: '0.65rem',
                letterSpacing: '0.15em',
                color: 'rgba(0,255,157,0.2)',
                fontFamily: 'Courier New, monospace',
              }}>
                ░░ AWAITING OPERATIVE...
              </div>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: '10px' }}>
          {!isHost && !me?.ready && (
            <button
              className="btn-primary"
              onClick={onReady}
              style={{ flex: 1, padding: '13px', fontSize: '0.8rem', letterSpacing: '0.2em', borderRadius: '2px' }}
            >
              ▶ READY UP
            </button>
          )}

          {isHost && (
            <button
              className="btn-primary"
              onClick={onStartGame}
              disabled={!canStart}
              style={{
                flex: 1, padding: '13px', fontSize: '0.8rem', letterSpacing: '0.2em',
                borderRadius: '2px',
                opacity: canStart ? 1 : 0.4,
                background: canStart ? 'rgba(0,255,157,0.08)' : 'transparent',
                boxShadow: canStart ? '0 0 20px rgba(0,255,157,0.2)' : 'none',
              }}
            >
              {tick % 2 === 0 ? '◈' : '●'} LAUNCH MISSION
            </button>
          )}
        </div>

        <div style={{
          textAlign: 'center', fontSize: '0.6rem', letterSpacing: '0.12em',
          color: 'rgba(0,255,157,0.3)', fontFamily: 'Courier New, monospace',
          lineHeight: 1.7,
        }}>
          {playerList.length < 2
            ? 'MINIMUM 2 OPERATIVES REQUIRED TO BEGIN'
            : isHost
              ? `COMMANDER: LAUNCH WHEN CREW IS ASSEMBLED (${playerList.length}/6)`
              : 'AWAITING COMMANDER TO LAUNCH MISSION...'}
        </div>
      </div>
    </div>
  );
}