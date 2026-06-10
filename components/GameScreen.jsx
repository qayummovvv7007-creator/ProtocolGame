'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import { AVATAR_COLORS, ROOMS, TASK_CODES } from '../lib/gameState';

export default function GameScreen({ gameState, myPlayerId, dispatch, showNotification }) {
  const [showMap, setShowMap] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [miniGame, setMiniGame] = useState(null); // null | { taskId, inputCode, revealed }
  const [roomMenuOpen, setRoomMenuOpen] = useState(false);
  const [flashKill, setFlashKill] = useState(false);
  const [tick, setTick] = useState(0);
  const chatEndRef = useRef(null);
  const prevKillLog = useRef(gameState.killLog?.length || 0);

  const me = gameState.players[myPlayerId];
  const isAlive = me?.isAlive;
  const isImposter = me?.role === 'IMPOSTER';
  const isLockdown = gameState.lockdownActive;
  const myRoom = me?.room || 'BRIDGE';
  const myTask = TASK_CODES.find(t => t.room === myRoom && !gameState.tasks.find(s => s.id === t.id)?.completedBy.includes(myPlayerId));
  const myPackage = me?.hasPackage ? gameState.packages.find(p => p.id === me.hasPackage) : null;
  const availableWeapon = gameState.weapons.find(w => w.room === myRoom && w.available);
  const packageHere = gameState.packages.find(p => p.room === myRoom && !p.delivered && !me?.hasPackage);
  const packageDeliverHere = myPackage && myPackage.destination === myRoom;
  const playersInRoom = gameState.playerOrder.filter(id => {
    const p = gameState.players[id];
    return p && p.isAlive && p.room === myRoom && id !== myPlayerId;
  });

  // Tick
  useEffect(() => {
    const t = setInterval(() => setTick(x => x + 1), 200);
    return () => clearInterval(t);
  }, []);

  // Kill flash
  useEffect(() => {
    if (gameState.killLog?.length > prevKillLog.current) {
      prevKillLog.current = gameState.killLog.length;
      const lastKill = gameState.killLog[gameState.killLog.length - 1];
      if (lastKill?.victimId === myPlayerId || (isImposter && lastKill?.killerId === myPlayerId)) {
        setFlashKill(true);
        setTimeout(() => setFlashKill(false), 1200);
      }
    }
  }, [gameState.killLog?.length]);

  // Chat scroll
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [gameState.chatLog?.length]);

  const handleMove = (room) => {
    dispatch({ type: 'MOVE_TO_ROOM', playerId: myPlayerId, room });
    setRoomMenuOpen(false);
    showNotification(`Moved to ${room}`, 'info');
  };

  const handleStartTask = () => {
    if (!myTask) return;
    setMiniGame({ taskId: myTask.id, inputCode: '', revealed: false, task: myTask });
  };

  const handleMiniGameInput = (char) => {
    if (!miniGame) return;
    const newCode = (miniGame.inputCode + char).slice(0, 8).toUpperCase();
    const updated = { ...miniGame, inputCode: newCode };
    if (newCode === miniGame.task.code) {
      dispatch({ type: 'COMPLETE_TASK', playerId: myPlayerId, taskId: miniGame.taskId });
      setMiniGame(null);
      showNotification(`✓ TASK COMPLETE: ${miniGame.task.label}`, 'success');
    } else {
      setMiniGame(updated);
    }
  };

  const handleKill = (victimId) => {
    dispatch({ type: 'KILL_PLAYER', killerId: myPlayerId, victimId });
    showNotification('TARGET NEUTRALIZED', 'error');
  };

  const handleLockdown = () => {
    if (gameState.lockdownCooldown > 0) {
      showNotification(`Lockdown on cooldown: ${gameState.lockdownCooldown}s`, 'error');
      return;
    }
    dispatch({ type: 'TRIGGER_LOCKDOWN', playerId: myPlayerId });
    showNotification(isLockdown ? 'LOCKDOWN LIFTED' : '⚠ LOCKDOWN INITIATED', isLockdown ? 'success' : 'error');
  };

  const handlePickupWeapon = () => {
    if (!availableWeapon || me.hasWeapon) return;
    dispatch({ type: 'PICK_UP_WEAPON', playerId: myPlayerId, weaponId: availableWeapon.id });
    showNotification(`ARMED: ${availableWeapon.type.replace('_', ' ')}`, 'success');
  };

  const handlePickupPackage = () => {
    if (!packageHere) return;
    dispatch({ type: 'PICK_UP_PACKAGE', playerId: myPlayerId, packageId: packageHere.id });
    showNotification(`PACKAGE ACQUIRED: ${packageHere.label}`, 'success');
  };

  const handleDeliverPackage = () => {
    if (!packageDeliverHere) return;
    dispatch({ type: 'DELIVER_PACKAGE', playerId: myPlayerId, packageId: myPackage.id });
    showNotification(`✓ PACKAGE DELIVERED: ${myPackage.label}`, 'success');
  };

  const handleSendChat = () => {
    if (!chatInput.trim()) return;
    dispatch({
      type: 'CHAT_MSG', playerId: myPlayerId,
      text: chatInput.trim().slice(0, 60),
      msgId: `m_${Date.now()}`,
    });
    setChatInput('');
  };

  const formatTime = (s) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  const alivePlayers = gameState.playerOrder.filter(id => gameState.players[id]?.isAlive);
  const completedTasks = gameState.tasks.reduce((sum, t) => sum + t.completedBy.length, 0);
  const totalTaskSlots = gameState.tasks.length * Math.max(1, gameState.playerOrder.filter(id => gameState.players[id]?.role === 'CREWMATE').length);
  const taskProgress = Math.min(100, (completedTasks / totalTaskSlots) * 100);

  const lockdownStyles = isLockdown ? {
    background: 'radial-gradient(ellipse at 50% 50%, rgba(25, 0, 8, 1) 0%, rgba(10, 0, 3, 1) 70%)',
  } : {};

  if (!isAlive) {
    return <SpectatorView gameState={gameState} myPlayerId={myPlayerId} formatTime={formatTime} />;
  }

  return (
    <div
      style={{
        width: '100vw', height: '100vh', overflow: 'hidden',
        position: 'relative',
        ...lockdownStyles,
        transition: 'background 1s ease',
      }}
    >
      {/* Flash overlay */}
      {flashKill && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 9990,
          background: isImposter ? 'rgba(0,255,157,0.3)' : 'rgba(255,0,85,0.5)',
          pointerEvents: 'none',
          animation: 'fade-in 0.1s ease',
        }} />
      )}

      {/* Lockdown border pulse */}
      {isLockdown && (
        <div
          className="lockdown-border-pulse"
          style={{
            position: 'fixed', inset: 0, zIndex: 9989,
            border: '4px solid var(--magenta)',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* ─── FIRST-PERSON 3D ROOM ──────────────────────────────────────────── */}
      <div className="perspective-scene" style={{ width: '100%', height: '100%', position: 'absolute', inset: 0 }}>
        <RoomView room={myRoom} isLockdown={isLockdown} tick={tick} />
      </div>

      {/* ─── HUD LAYER ─────────────────────────────────────────────────────── */}

      {/* TOP CENTER: Timer + Protocol Status */}
      <div style={{
        position: 'absolute', top: '16px', left: '50%', transform: 'translateX(-50%)',
        zIndex: 100, textAlign: 'center',
      }}>
        <div className="panel" style={{
          padding: '8px 20px', borderRadius: '2px',
          borderColor: isLockdown ? 'var(--magenta)' : 'var(--panel-border)',
          boxShadow: isLockdown ? '0 0 30px rgba(255,0,85,0.3)' : '0 0 20px rgba(0,255,157,0.1)',
        }}>
          <div style={{
            fontSize: 'clamp(1.4rem, 3vw, 2rem)',
            fontWeight: 900, fontFamily: 'Courier New, monospace',
            letterSpacing: '0.1em',
            color: gameState.timeLeft < 60 ? 'var(--magenta)' : 'var(--phosphor)',
            textShadow: gameState.timeLeft < 60 ? '0 0 15px var(--magenta)' : '0 0 10px var(--phosphor)',
          }}>
            {formatTime(gameState.timeLeft)}
          </div>
          <div style={{
            fontSize: '0.55rem', letterSpacing: '0.25em',
            color: isLockdown ? 'var(--magenta)' : 'rgba(0,255,157,0.6)',
            marginTop: '2px',
          }}>
            {isLockdown ? '⚠ LOCKDOWN ACTIVE ⚠' : 'MISSION ELAPSED'}
          </div>
        </div>
      </div>

      {/* TOP RIGHT: Roster */}
      <div style={{
        position: 'absolute', top: '16px', right: '16px',
        zIndex: 100, display: 'flex', flexDirection: 'column', gap: '4px',
      }}>
        {gameState.playerOrder.map(id => {
          const p = gameState.players[id];
          if (!p) return null;
          const av = AVATAR_COLORS[p.colorIndex % AVATAR_COLORS.length];
          const isMe = id === myPlayerId;
          return (
            <div key={id} style={{
              display: 'flex', alignItems: 'center', gap: '6px',
              padding: '4px 8px',
              background: isMe ? `${av.bg}` : 'rgba(3,5,10,0.7)',
              border: `1px solid ${p.isAlive ? (isMe ? av.color : 'rgba(0,255,157,0.15)') : 'rgba(255,0,85,0.2)'}`,
              backdropFilter: 'blur(8px)',
              borderRadius: '1px',
              opacity: p.isAlive ? 1 : 0.4,
            }}>
              <div style={{
                width: '6px', height: '6px', borderRadius: '50%',
                background: p.isAlive ? av.color : 'var(--magenta)',
                boxShadow: `0 0 5px ${p.isAlive ? av.color : 'var(--magenta)'}`,
              }} />
              <span style={{
                fontFamily: 'Courier New, monospace', fontSize: '0.62rem',
                letterSpacing: '0.1em', color: p.isAlive ? av.color : 'rgba(255,0,85,0.5)',
                textDecoration: p.isAlive ? 'none' : 'line-through',
              }}>
                {p.name}{isMe ? ' ◀' : ''}
              </span>
              {p.hasWeapon && (
                <span style={{ fontSize: '0.5rem', color: 'var(--amber)' }}>
                  {p.hasWeapon === 'LASER_GUN' ? '⚡' : '⚑'}
                </span>
              )}
              {p.hasPackage && <span style={{ fontSize: '0.5rem', color: 'var(--cyan)' }}>📦</span>}
            </div>
          );
        })}
      </div>

      {/* TASK PROGRESS BAR */}
      <div style={{
        position: 'absolute', top: '16px', left: '16px',
        zIndex: 100, width: '180px',
      }}>
        <div className="panel" style={{ padding: '8px 10px', borderRadius: '2px' }}>
          <div style={{
            fontSize: '0.5rem', letterSpacing: '0.15em',
            color: 'rgba(0,255,157,0.5)', marginBottom: '6px',
          }}>
            TASK PROGRESS
          </div>
          <div style={{
            height: '4px', background: 'rgba(0,255,157,0.1)',
            borderRadius: '2px', overflow: 'hidden',
          }}>
            <div className="health-bar-fill" style={{
              height: '100%', width: `${taskProgress}%`,
              background: 'linear-gradient(90deg, var(--phosphor-dim), var(--phosphor))',
              boxShadow: '0 0 6px var(--phosphor)',
            }} />
          </div>
          <div style={{
            fontSize: '0.5rem', color: 'rgba(0,255,157,0.4)',
            marginTop: '4px', letterSpacing: '0.1em',
          }}>
            {completedTasks}/{totalTaskSlots} COMPLETE
          </div>

          {/* Oxygen */}
          <div style={{ marginTop: '8px' }}>
            <div style={{
              fontSize: '0.5rem', letterSpacing: '0.15em',
              color: gameState.oxygen < 30 ? 'var(--magenta)' : 'rgba(0,204,255,0.6)',
              marginBottom: '4px',
            }}>
              O₂ LEVEL
            </div>
            <div style={{
              height: '4px', background: 'rgba(0,204,255,0.1)',
              borderRadius: '2px', overflow: 'hidden',
            }}>
              <div className="health-bar-fill" style={{
                height: '100%', width: `${gameState.oxygen}%`,
                background: gameState.oxygen < 30
                  ? 'linear-gradient(90deg, var(--magenta), #ff6600)'
                  : 'linear-gradient(90deg, #0066ff, var(--cyan))',
                boxShadow: `0 0 6px ${gameState.oxygen < 30 ? 'var(--magenta)' : 'var(--cyan)'}`,
              }} />
            </div>
            <div style={{
              fontSize: '0.5rem',
              color: gameState.oxygen < 30 ? 'var(--magenta)' : 'rgba(0,204,255,0.5)',
              marginTop: '3px', letterSpacing: '0.1em',
            }}>
              {Math.round(gameState.oxygen)}% {isLockdown ? '▼ DRAINING' : 'STABLE'}
            </div>
          </div>
        </div>
      </div>

      {/* ─── BOTTOM HAND/PACKAGE VIEW ──────────────────────────────────────── */}
      <HandsView me={me} myPackage={myPackage} isLockdown={isLockdown} tick={tick} />

      {/* ─── BOTTOM LEFT: Health/Shield HUD ──────────────────────────────────*/}
      <div style={{
        position: 'absolute', bottom: '120px', left: '16px',
        zIndex: 100, width: '180px',
      }}>
        <div className="panel" style={{ padding: '10px 12px', borderRadius: '2px' }}>
          {/* Health */}
          <div style={{ marginBottom: '8px' }}>
            <div style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              marginBottom: '5px',
            }}>
              <span style={{ fontSize: '0.5rem', letterSpacing: '0.2em', color: 'var(--phosphor-dim)' }}>
                INTEGRITY
              </span>
              <span style={{
                fontSize: '0.75rem', fontWeight: 900,
                fontFamily: 'Courier New, monospace',
                color: me.health > 60 ? 'var(--phosphor)' : me.health > 30 ? 'var(--amber)' : 'var(--magenta)',
                textShadow: `0 0 8px ${me.health > 60 ? 'var(--phosphor)' : me.health > 30 ? 'var(--amber)' : 'var(--magenta)'}`,
              }}>
                {me.health}
              </span>
            </div>
            <div style={{
              height: '6px', background: 'rgba(0,255,157,0.08)',
              border: '1px solid rgba(0,255,157,0.1)', borderRadius: '1px', overflow: 'hidden',
            }}>
              <div className="health-bar-fill" style={{
                height: '100%', width: `${me.health}%`,
                background: me.health > 60
                  ? 'linear-gradient(90deg, #007744, var(--phosphor))'
                  : me.health > 30
                    ? 'linear-gradient(90deg, #885500, var(--amber))'
                    : 'linear-gradient(90deg, #880022, var(--magenta))',
                boxShadow: `0 0 8px ${me.health > 60 ? 'var(--phosphor)' : me.health > 30 ? 'var(--amber)' : 'var(--magenta)'}`,
                filter: 'drop-shadow(0 0 4px currentColor)',
              }} />
            </div>
          </div>

          {/* Shield */}
          <div>
            <div style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              marginBottom: '5px',
            }}>
              <span style={{ fontSize: '0.5rem', letterSpacing: '0.2em', color: 'rgba(0,204,255,0.6)' }}>
                SHIELD
              </span>
              <span style={{
                fontSize: '0.75rem', fontWeight: 900,
                fontFamily: 'Courier New, monospace', color: 'var(--cyan)',
              }}>
                75
              </span>
            </div>
            <div style={{
              height: '4px', background: 'rgba(0,204,255,0.08)',
              border: '1px solid rgba(0,204,255,0.1)', borderRadius: '1px', overflow: 'hidden',
            }}>
              <div style={{
                height: '100%', width: '75%',
                background: 'linear-gradient(90deg, #004488, var(--cyan))',
                boxShadow: '0 0 6px var(--cyan)',
              }} />
            </div>
          </div>

          {/* Role indicator */}
          <div style={{
            marginTop: '10px', paddingTop: '8px',
            borderTop: '1px solid rgba(0,255,157,0.08)',
            fontSize: '0.55rem', letterSpacing: '0.15em',
            color: isImposter ? 'var(--magenta)' : 'var(--phosphor-dim)',
            textShadow: isImposter ? '0 0 8px var(--magenta)' : 'none',
          }}>
            {isImposter ? '◈ DISSIDENT' : '◦ OPERATIVE'}
          </div>

          {/* Current room */}
          <div style={{
            fontSize: '0.5rem', letterSpacing: '0.1em',
            color: 'rgba(0,255,157,0.35)', marginTop: '3px',
          }}>
            LOC: {myRoom}
          </div>
        </div>
      </div>

      {/* ─── BOTTOM CENTER: Action Buttons ─────────────────────────────────── */}
      <div style={{
        position: 'absolute', bottom: '16px', left: '50%', transform: 'translateX(-50%)',
        zIndex: 100, display: 'flex', gap: '8px', alignItems: 'flex-end',
      }}>
        {/* Move button */}
        <div style={{ position: 'relative' }}>
          <button
            className="btn-primary"
            onClick={() => setRoomMenuOpen(!roomMenuOpen)}
            style={{ padding: '10px 16px', fontSize: '0.65rem', letterSpacing: '0.15em', borderRadius: '2px' }}
          >
            ◫ MOVE
          </button>
          {roomMenuOpen && (
            <div
              className="panel fade-in"
              style={{
                position: 'absolute', bottom: '100%', left: '50%', transform: 'translateX(-50%)',
                marginBottom: '8px', padding: '8px', borderRadius: '2px',
                display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px',
                width: '200px', zIndex: 200,
              }}
            >
              {ROOMS.map(room => (
                <button
                  key={room}
                  className="btn-primary"
                  onClick={() => handleMove(room)}
                  style={{
                    padding: '7px 8px', fontSize: '0.55rem', letterSpacing: '0.1em',
                    borderRadius: '2px',
                    background: room === myRoom ? 'rgba(0,255,157,0.1)' : 'transparent',
                    boxShadow: room === myRoom ? '0 0 8px rgba(0,255,157,0.2)' : 'none',
                  }}
                >
                  {room === myRoom ? '▶ ' : ''}{room}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Task button */}
        {myTask && (
          <button
            className="btn-primary"
            onClick={handleStartTask}
            style={{
              padding: '10px 16px', fontSize: '0.65rem', letterSpacing: '0.15em',
              borderRadius: '2px', borderColor: 'var(--amber)', color: 'var(--amber)',
              animation: 'pulse-green 2s ease-in-out infinite',
            }}
          >
            ⚙ TASK
          </button>
        )}

        {/* Package pickup */}
        {packageHere && !me.hasPackage && (
          <button
            className="btn-primary"
            onClick={handlePickupPackage}
            style={{ padding: '10px 16px', fontSize: '0.65rem', letterSpacing: '0.15em', borderRadius: '2px', borderColor: 'var(--cyan)', color: 'var(--cyan)' }}
          >
            ↑ PICKUP
          </button>
        )}

        {/* Package deliver */}
        {packageDeliverHere && (
          <button
            className="btn-primary"
            onClick={handleDeliverPackage}
            style={{ padding: '10px 16px', fontSize: '0.65rem', letterSpacing: '0.15em', borderRadius: '2px', borderColor: 'var(--cyan)', color: 'var(--cyan)' }}
          >
            ↓ DELIVER
          </button>
        )}

        {/* Weapon pickup */}
        {availableWeapon && !me.hasWeapon && (
          <button
            className="btn-primary"
            onClick={handlePickupWeapon}
            style={{
              padding: '10px 16px', fontSize: '0.65rem', letterSpacing: '0.15em',
              borderRadius: '2px', borderColor: 'var(--amber)', color: 'var(--amber)',
            }}
          >
            ⚡ {availableWeapon.type === 'LASER_GUN' ? 'LASER' : 'BATON'}
          </button>
        )}

        {/* Imposter kill */}
        {isImposter && playersInRoom.length > 0 && (
          playersInRoom.map(id => {
            const target = gameState.players[id];
            const av = AVATAR_COLORS[target.colorIndex % AVATAR_COLORS.length];
            return (
              <button
                key={id}
                className="btn-danger btn-primary"
                onClick={() => handleKill(id)}
                style={{
                  padding: '10px 16px', fontSize: '0.65rem', letterSpacing: '0.15em',
                  borderRadius: '2px',
                }}
              >
                ✕ {target.name}
              </button>
            );
          })
        )}

        {/* Imposter lockdown */}
        {isImposter && (
          <button
            className="btn-primary btn-danger"
            onClick={handleLockdown}
            disabled={gameState.lockdownCooldown > 0}
            style={{
              padding: '10px 16px', fontSize: '0.65rem', letterSpacing: '0.15em',
              borderRadius: '2px', opacity: gameState.lockdownCooldown > 0 ? 0.5 : 1,
            }}
          >
            {isLockdown ? '↑ LIFT' : '⚠ LOCK'}{gameState.lockdownCooldown > 0 ? ` ${gameState.lockdownCooldown}s` : ''}
          </button>
        )}
      </div>

      {/* ─── BOTTOM RIGHT: Chat + Map toggles ───────────────────────────────── */}
      <div style={{
        position: 'absolute', bottom: '120px', right: '16px',
        zIndex: 100, display: 'flex', flexDirection: 'column', gap: '6px',
      }}>
        <button
          className="btn-primary"
          onClick={() => { setShowChat(!showChat); setShowMap(false); }}
          style={{ padding: '8px 12px', fontSize: '0.6rem', letterSpacing: '0.15em', borderRadius: '2px' }}
        >
          ◉ COMM
          {(gameState.chatLog?.length || 0) > 0 && (
            <span style={{ marginLeft: '4px', color: 'var(--magenta)', fontSize: '0.55rem' }}>
              {gameState.chatLog.length}
            </span>
          )}
        </button>
        <button
          className="btn-primary"
          onClick={() => { setShowMap(!showMap); setShowChat(false); }}
          style={{ padding: '8px 12px', fontSize: '0.6rem', letterSpacing: '0.15em', borderRadius: '2px' }}
        >
          ◫ MAP
        </button>
      </div>

      {/* ─── CHAT PANEL ───────────────────────────────────────────────────── */}
      {showChat && (
        <div
          className="panel slide-in-right"
          style={{
            position: 'absolute', right: '16px', bottom: '200px',
            width: '280px', zIndex: 200, padding: '12px', borderRadius: '2px',
            maxHeight: '320px', display: 'flex', flexDirection: 'column',
          }}
        >
          <div style={{ fontSize: '0.55rem', letterSpacing: '0.2em', color: 'rgba(0,255,157,0.5)', marginBottom: '8px' }}>
            ◉ CREW COMMS
          </div>
          <div style={{ flex: 1, overflow: 'auto', marginBottom: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {(gameState.chatLog || []).map((msg, i) => {
              const sender = gameState.players[msg.playerId];
              if (!sender) return null;
              const av = AVATAR_COLORS[sender.colorIndex % AVATAR_COLORS.length];
              const isMe = msg.playerId === myPlayerId;
              return (
                <div key={msg.id || i} style={{
                  padding: '5px 8px',
                  background: isMe ? `${av.bg}` : 'rgba(0,255,157,0.03)',
                  border: `1px solid ${isMe ? av.color + '44' : 'rgba(0,255,157,0.08)'}`,
                  borderRadius: '1px',
                }}>
                  <div style={{ fontSize: '0.55rem', color: av.color, letterSpacing: '0.1em', marginBottom: '2px' }}>
                    {sender.name}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'rgba(0,255,157,0.8)', lineHeight: 1.4 }}>
                    {msg.text}
                  </div>
                </div>
              );
            })}
            {(gameState.chatLog || []).length === 0 && (
              <div style={{ fontSize: '0.6rem', color: 'rgba(0,255,157,0.2)', letterSpacing: '0.1em', textAlign: 'center', padding: '8px' }}>
                NO TRANSMISSIONS
              </div>
            )}
            <div ref={chatEndRef} />
          </div>
          <div style={{ display: 'flex', gap: '6px' }}>
            <input
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSendChat()}
              placeholder="TRANSMIT..."
              maxLength={60}
              style={{
                flex: 1, background: 'transparent', border: '1px solid rgba(0,255,157,0.3)',
                color: 'var(--phosphor)', fontFamily: 'Courier New, monospace', fontSize: '0.7rem',
                padding: '6px 8px', outline: 'none', letterSpacing: '0.05em',
              }}
            />
            <button
              className="btn-primary"
              onClick={handleSendChat}
              style={{ padding: '6px 10px', fontSize: '0.6rem', letterSpacing: '0.1em', borderRadius: '2px' }}
            >
              ▶
            </button>
          </div>
        </div>
      )}

      {/* ─── MAP PANEL ────────────────────────────────────────────────────── */}
      {showMap && (
        <div
          className="panel slide-in-right"
          style={{
            position: 'absolute', right: '16px', bottom: '200px',
            width: '280px', zIndex: 200, padding: '14px', borderRadius: '2px',
          }}
        >
          <div style={{ fontSize: '0.55rem', letterSpacing: '0.2em', color: 'rgba(0,255,157,0.5)', marginBottom: '10px' }}>
            ◫ SHIP SCHEMATICS
          </div>
          <ShipMap gameState={gameState} myPlayerId={myPlayerId} myRoom={myRoom} />
        </div>
      )}

      {/* ─── MINI-GAME TERMINAL ───────────────────────────────────────────── */}
      {miniGame && (
        <MiniGame
          miniGame={miniGame}
          onInput={handleMiniGameInput}
          onClose={() => setMiniGame(null)}
        />
      )}

      {/* Kill log overlay */}
      {gameState.killLog?.length > 0 && (
        <div style={{
          position: 'absolute', bottom: '80px', left: '50%', transform: 'translateX(-50%)',
          zIndex: 100,
        }}>
          {[gameState.killLog[gameState.killLog.length - 1]].map((kill, i) => {
            const victim = gameState.players[kill.victimId];
            if (!victim) return null;
            return (
              <div key={i} className="fade-in" style={{
                fontSize: '0.6rem', letterSpacing: '0.2em',
                color: 'var(--magenta)', fontFamily: 'Courier New, monospace',
                textShadow: '0 0 10px var(--magenta)',
                background: 'rgba(10,0,3,0.8)',
                padding: '4px 12px', border: '1px solid rgba(255,0,85,0.3)',
              }}>
                ✕ {victim.name} ELIMINATED IN {kill.room}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── 3D ROOM VIEW ──────────────────────────────────────────────────────────────
function RoomView({ room, isLockdown, tick }) {
  const roomColors = {
    BRIDGE: { wall: '#0a1a2a', accent: '#00ccff', floor: '#061220', ceil: '#040e1a' },
    STORAGE: { wall: '#1a1208', accent: '#ffaa00', floor: '#120d06', ceil: '#0e0a04' },
    ELECTRICAL: { wall: '#0a0a1a', accent: '#ff44aa', floor: '#070712', ceil: '#050510' },
    MEDBAY: { wall: '#0a1a0a', accent: '#00ff9d', floor: '#06120a', ceil: '#040e06' },
    REACTOR: { wall: '#1a0808', accent: '#ff6600', floor: '#120604', ceil: '#0e0402' },
    AIRLOCK: { wall: '#0f0f14', accent: '#bb44ff', floor: '#0a0a10', ceil: '#08080c' },
  };
  const rc = roomColors[room] || roomColors.BRIDGE;
  const accentColor = isLockdown ? '#ff0055' : rc.accent;

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden' }}>
      {/* CEILING */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, height: '38%',
        background: `linear-gradient(180deg, ${rc.ceil} 0%, ${rc.wall} 100%)`,
        borderBottom: `2px solid ${accentColor}22`,
      }}>
        {/* Ceiling lights */}
        {[20, 50, 80].map((x, i) => (
          <div key={i} style={{
            position: 'absolute', top: '30%', left: `${x}%`, transform: 'translateX(-50%)',
            width: '60px', height: '6px',
            background: isLockdown ? 'rgba(255,0,85,0.8)' : 'rgba(0,255,255,0.6)',
            boxShadow: `0 0 20px 8px ${isLockdown ? 'rgba(255,0,85,0.3)' : 'rgba(0,200,255,0.2)'}`,
            borderRadius: '1px',
          }} />
        ))}
        {/* Ceiling panels */}
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} style={{
            position: 'absolute', top: '60%', left: `${i * 12.5}%`, right: 0,
            width: '12%', height: '40%',
            border: `1px solid ${accentColor}15`,
            background: 'transparent',
          }} />
        ))}
      </div>

      {/* LEFT WALL */}
      <div style={{
        position: 'absolute', top: '15%', left: 0, bottom: '35%',
        width: '12%',
        background: `linear-gradient(90deg, ${rc.wall} 0%, ${rc.wall}88 100%)`,
        transform: 'perspective(600px) rotateY(15deg)',
        transformOrigin: 'left',
        borderRight: `1px solid ${accentColor}20`,
      }}>
        <WallDetails accentColor={accentColor} />
      </div>

      {/* RIGHT WALL */}
      <div style={{
        position: 'absolute', top: '15%', right: 0, bottom: '35%',
        width: '12%',
        background: `linear-gradient(270deg, ${rc.wall} 0%, ${rc.wall}88 100%)`,
        transform: 'perspective(600px) rotateY(-15deg)',
        transformOrigin: 'right',
        borderLeft: `1px solid ${accentColor}20`,
      }}>
        <WallDetails accentColor={accentColor} flip />
      </div>

      {/* BACK WALL */}
      <div style={{
        position: 'absolute', top: '15%', left: '12%', right: '12%', bottom: '35%',
        background: `radial-gradient(ellipse at 50% 50%, ${rc.wall}dd 0%, ${rc.wall} 100%)`,
      }}>
        {/* Wall grid lines */}
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} style={{
            position: 'absolute', left: `${(i + 1) * 14}%`, top: 0, bottom: 0,
            width: '1px', background: `${accentColor}12`,
          }} />
        ))}
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} style={{
            position: 'absolute', top: `${(i + 1) * 22}%`, left: 0, right: 0,
            height: '1px', background: `${accentColor}12`,
          }} />
        ))}

        {/* Room label */}
        <div style={{
          position: 'absolute', top: '8%', left: '50%', transform: 'translateX(-50%)',
          fontSize: 'clamp(0.7rem, 2vw, 1.2rem)', fontWeight: 900,
          fontFamily: 'Courier New, monospace', letterSpacing: '0.3em',
          color: `${accentColor}88`,
          textShadow: `0 0 15px ${accentColor}`,
        }}>
          {room}
        </div>

        {/* Terminal screen on wall */}
        <div style={{
          position: 'absolute', top: '20%', left: '50%', transform: 'translateX(-50%)',
          width: '35%', height: '45%',
          background: '#020808',
          border: `1px solid ${accentColor}44`,
          boxShadow: `0 0 20px ${accentColor}22, inset 0 0 20px rgba(0,0,0,0.5)`,
          display: 'flex', flexDirection: 'column',
          padding: '8px',
          overflow: 'hidden',
        }}>
          <div style={{
            fontSize: 'clamp(0.3rem, 0.8vw, 0.5rem)', color: `${accentColor}88`,
            fontFamily: 'Courier New, monospace', letterSpacing: '0.1em',
            lineHeight: 1.6,
          }}>
            {isLockdown ? (
              <>
                <div style={{ color: '#ff0055', animation: 'pulse-green 1s infinite' }}>⚠ LOCKDOWN ⚠</div>
                <div>O2 CRITICAL</div>
                <div>BREACH DETECTED</div>
              </>
            ) : (
              <>
                <div>SYS: NOMINAL</div>
                <div>CREW: {room}</div>
                <div>AUTH: LEVEL-3</div>
                <div style={{ opacity: tick % 4 < 2 ? 1 : 0 }}>▌</div>
              </>
            )}
          </div>
        </div>

        {/* Door frame */}
        <div style={{
          position: 'absolute', bottom: 0, left: '50%', transform: 'translateX(-50%)',
          width: '22%', height: '55%',
          border: `2px solid ${accentColor}55`,
          borderBottom: 'none',
          background: isLockdown ? 'rgba(80,0,10,0.6)' : 'rgba(0,0,0,0.7)',
          boxShadow: `inset 0 0 20px ${accentColor}11`,
        }}>
          <div style={{
            position: 'absolute', top: '10%', left: '50%', transform: 'translateX(-50%)',
            width: '2px', height: '80%',
            background: isLockdown ? 'rgba(255,0,85,0.5)' : `${accentColor}44`,
            boxShadow: `0 0 8px ${accentColor}`,
          }} />
        </div>
      </div>

      {/* FLOOR */}
      <div style={{
        position: 'absolute', bottom: 0, left: 0, right: 0, height: '35%',
        background: `linear-gradient(0deg, ${rc.floor} 0%, ${rc.wall}88 100%)`,
        borderTop: `2px solid ${accentColor}22`,
      }}>
        {/* Floor grid perspective */}
        <div style={{
          position: 'absolute', inset: 0,
          background: `
            linear-gradient(90deg, ${accentColor}0a 1px, transparent 1px),
            linear-gradient(0deg, ${accentColor}0a 1px, transparent 1px)
          `,
          backgroundSize: '60px 30px',
          transform: 'perspective(300px) rotateX(45deg)',
          transformOrigin: 'top',
          opacity: 0.7,
        }} />
      </div>
    </div>
  );
}

function WallDetails({ accentColor, flip }) {
  return (
    <>
      {[20, 50, 80].map((y, i) => (
        <div key={i} style={{
          position: 'absolute',
          top: `${y}%`, left: flip ? 'auto' : '20%', right: flip ? '20%' : 'auto',
          width: '60%', height: '3px',
          background: `${accentColor}33`,
        }} />
      ))}
    </>
  );
}

// ─── HANDS + PACKAGE VIEW ────────────────────────────────────────────────────
function HandsView({ me, myPackage, isLockdown, tick }) {
  const hasBox = !!myPackage;
  const hasWeapon = me?.hasWeapon;

  return (
    <div style={{
      position: 'absolute', bottom: 0, left: '50%', transform: 'translateX(-50%)',
      zIndex: 50, width: '70%', maxWidth: '600px', height: '140px',
      display: 'flex', justifyContent: 'center', alignItems: 'flex-end',
      pointerEvents: 'none',
    }}>
      {/* Left hand */}
      <div style={{
        position: 'absolute', bottom: 0, left: 0,
        width: '28%', height: '100%',
      }}>
        <Hand side="left" isLockdown={isLockdown} tick={tick} />
      </div>

      {/* Center item: box or weapon */}
      <div style={{
        position: 'relative', zIndex: 2,
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        paddingBottom: '8px',
      }}>
        {hasBox ? (
          <CSSBox pkg={myPackage} isLockdown={isLockdown} tick={tick} />
        ) : hasWeapon ? (
          <WeaponView weapon={hasWeapon} tick={tick} />
        ) : (
          <EmptyHandsLabel />
        )}
      </div>

      {/* Right hand */}
      <div style={{
        position: 'absolute', bottom: 0, right: 0,
        width: '28%', height: '100%',
      }}>
        <Hand side="right" isLockdown={isLockdown} tick={tick} />
      </div>
    </div>
  );
}

function Hand({ side, isLockdown, tick }) {
  const isLeft = side === 'left';
  const wobble = Math.sin(tick * 0.3) * 3;
  return (
    <div style={{
      position: 'absolute', bottom: 0,
      [isLeft ? 'left' : 'right']: 0,
      width: '85%', height: '80%',
      transform: `perspective(300px) rotateX(25deg) ${isLeft ? 'rotateY(-15deg)' : 'rotateY(15deg)'} translateY(${wobble}px)`,
      transformOrigin: 'bottom',
    }}>
      {/* Sleeve */}
      <div style={{
        position: 'absolute', bottom: 0, left: '5%', right: '5%', height: '50%',
        background: isLockdown
          ? 'linear-gradient(180deg, #2a0008 0%, #1a0005 100%)'
          : 'linear-gradient(180deg, #0a1520 0%, #060f18 100%)',
        border: `1px solid ${isLockdown ? 'rgba(255,0,85,0.3)' : 'rgba(0,204,255,0.2)'}`,
        borderRadius: '3px 3px 0 0',
      }}>
        {/* Sleeve stripe */}
        <div style={{
          position: 'absolute', top: '20%', left: '10%', right: '10%',
          height: '2px',
          background: isLockdown ? 'rgba(255,0,85,0.6)' : 'rgba(0,204,255,0.4)',
          boxShadow: isLockdown ? '0 0 6px rgba(255,0,85,0.6)' : '0 0 6px rgba(0,204,255,0.4)',
        }} />
      </div>
      {/* Hand/glove */}
      <div style={{
        position: 'absolute', bottom: '45%', left: '5%', right: '5%', height: '30%',
        background: isLockdown
          ? 'linear-gradient(180deg, #330008 0%, #220005 100%)'
          : 'linear-gradient(180deg, #0d2030 0%, #091520 100%)',
        border: `1px solid ${isLockdown ? 'rgba(255,0,85,0.25)' : 'rgba(0,204,255,0.15)'}`,
        borderRadius: '4px 4px 0 0',
      }} />
      {/* Fingers */}
      <div style={{
        position: 'absolute', bottom: '70%', left: '10%', right: '10%',
        display: 'flex', gap: '2px', justifyContent: 'space-around',
        height: '20%',
      }}>
        {[1, 1, 1, 0.8].map((w, i) => (
          <div key={i} style={{
            flex: w,
            background: isLockdown ? '#280004' : '#0a1a28',
            border: `1px solid ${isLockdown ? 'rgba(255,0,85,0.2)' : 'rgba(0,204,255,0.12)'}`,
            borderRadius: '2px 2px 0 0',
          }} />
        ))}
      </div>
    </div>
  );
}

function CSSBox({ pkg, isLockdown, tick }) {
  const float = Math.sin(tick * 0.25) * 4;
  return (
    <div style={{
      position: 'relative',
      width: '120px', height: '90px',
      transform: `translateY(${float}px)`,
      transition: 'transform 0.1s ease',
      marginBottom: '10px',
    }}>
      {/* Box 3D effect using layered divs */}
      {/* Top face */}
      <div style={{
        position: 'absolute', top: 0, left: '8px', right: '8px', height: '20px',
        background: isLockdown
          ? 'linear-gradient(135deg, #3a1010 0%, #2a0808 100%)'
          : 'linear-gradient(135deg, #3a2a10 0%, #2a1e0a 100%)',
        border: `1px solid ${isLockdown ? 'rgba(255,0,85,0.5)' : 'rgba(255,170,0,0.5)'}`,
        transform: 'skewX(-20deg)',
        transformOrigin: 'bottom left',
        boxShadow: isLockdown ? '0 0 10px rgba(255,0,85,0.3)' : '0 0 8px rgba(255,170,0,0.2)',
      }} />
      {/* Right side face */}
      <div style={{
        position: 'absolute', top: '8px', right: 0, width: '20px', bottom: '8px',
        background: isLockdown
          ? 'linear-gradient(90deg, #2a0808 0%, #1a0404 100%)'
          : 'linear-gradient(90deg, #2a1a06 0%, #1a1004 100%)',
        border: `1px solid ${isLockdown ? 'rgba(255,0,85,0.3)' : 'rgba(255,170,0,0.3)'}`,
        transform: 'skewY(-20deg)',
        transformOrigin: 'top left',
      }} />
      {/* Front face */}
      <div style={{
        position: 'absolute', top: '12px', left: 0, right: '12px', bottom: 0,
        background: isLockdown
          ? 'linear-gradient(135deg, #3a0a10 0%, #280508 100%)'
          : 'linear-gradient(135deg, #4a3010 0%, #3a2008 100%)',
        border: `1px solid ${isLockdown ? 'rgba(255,0,85,0.6)' : 'rgba(255,170,0,0.6)'}`,
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        boxShadow: isLockdown ? '0 0 20px rgba(255,0,85,0.3)' : '0 0 15px rgba(255,170,0,0.2)',
      }}>
        {/* Tape X */}
        <div style={{
          position: 'absolute', inset: 0, opacity: 0.4,
          background: `
            linear-gradient(45deg, transparent 46%, ${isLockdown ? 'rgba(255,0,85,0.6)' : 'rgba(255,170,0,0.4)'} 47%, ${isLockdown ? 'rgba(255,0,85,0.6)' : 'rgba(255,170,0,0.4)'} 53%, transparent 54%),
            linear-gradient(-45deg, transparent 46%, ${isLockdown ? 'rgba(255,0,85,0.6)' : 'rgba(255,170,0,0.4)'} 47%, ${isLockdown ? 'rgba(255,0,85,0.6)' : 'rgba(255,170,0,0.4)'} 53%, transparent 54%)
          `,
        }} />
        <div style={{
          fontSize: '0.45rem', fontWeight: 900,
          fontFamily: 'Courier New, monospace',
          letterSpacing: '0.1em',
          color: isLockdown ? 'var(--magenta)' : 'var(--amber)',
          textShadow: isLockdown ? '0 0 8px var(--magenta)' : '0 0 6px var(--amber)',
          textAlign: 'center', lineHeight: 1.4,
          zIndex: 1, position: 'relative',
          padding: '2px',
        }}>
          PACKAGE<br />{pkg?.label || 'CARGO'}
        </div>
      </div>
    </div>
  );
}

function WeaponView({ weapon, tick }) {
  const spin = tick * 18;
  const isLaser = weapon === 'LASER_GUN';
  return (
    <div style={{
      marginBottom: '14px',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
    }}>
      {/* Weapon glow aura */}
      <div style={{
        width: '80px', height: '40px',
        position: 'relative',
        filter: `drop-shadow(0 0 12px ${isLaser ? '#00ccff' : '#ffaa00'}) drop-shadow(0 0 24px ${isLaser ? '#0066ff' : '#ff6600'})`,
      }}>
        {isLaser ? (
          // Laser gun shape
          <div style={{ position: 'relative', width: '100%', height: '100%' }}>
            <div style={{
              position: 'absolute', top: '40%', left: '10%', right: '20%', height: '22%',
              background: 'linear-gradient(90deg, #004488, #00aaff, #00eeee)',
              border: '1px solid #00ccff',
              borderRadius: '1px',
            }} />
            <div style={{
              position: 'absolute', top: '25%', right: '15%', width: '25%', height: '50%',
              background: 'linear-gradient(180deg, #002244, #004488)',
              border: '1px solid #0088cc',
              borderRadius: '0 2px 2px 0',
            }} />
            <div style={{
              position: 'absolute', top: '55%', left: '40%', width: '15%', height: '45%',
              background: 'linear-gradient(180deg, #003366, #001a33)',
              border: '1px solid #005588',
            }} />
            {/* Glow tip */}
            <div style={{
              position: 'absolute', top: '42%', left: '5%', width: '8%', height: '16%',
              background: '#00ffff',
              boxShadow: '0 0 8px 4px #00aaff',
              borderRadius: '50%',
              animation: 'pulse-green 1s ease-in-out infinite',
            }} />
          </div>
        ) : (
          // Stun baton shape
          <div style={{ position: 'relative', width: '100%', height: '100%' }}>
            <div style={{
              position: 'absolute', top: '40%', left: '5%', right: '5%', height: '20%',
              background: 'linear-gradient(90deg, #332200, #ffaa00, #ff6600, #332200)',
              border: '1px solid #ffaa00',
              borderRadius: '4px',
            }} />
            {[20, 35, 50, 65, 80].map((x, i) => (
              <div key={i} style={{
                position: 'absolute', top: '30%', left: `${x}%`, width: '2px', height: '40%',
                background: '#ffcc44',
                boxShadow: '0 0 4px #ffaa00',
              }} />
            ))}
          </div>
        )}
      </div>
      <div style={{
        fontSize: '0.5rem', letterSpacing: '0.2em',
        color: isLaser ? 'var(--cyan)' : 'var(--amber)',
        fontFamily: 'Courier New, monospace',
        textShadow: isLaser ? '0 0 8px var(--cyan)' : '0 0 8px var(--amber)',
      }}>
        {weapon.replace('_', ' ')}
      </div>
    </div>
  );
}

function EmptyHandsLabel() {
  return (
    <div style={{
      marginBottom: '16px',
      padding: '6px 16px',
      border: '1px solid rgba(0,255,157,0.15)',
      background: 'rgba(3,5,10,0.7)',
      fontSize: '0.5rem', letterSpacing: '0.2em',
      color: 'rgba(0,255,157,0.4)',
      fontFamily: 'Courier New, monospace',
      backdropFilter: 'blur(4px)',
    }}>
      PACKAGE: EMPTY
    </div>
  );
}

// ─── MINI-GAME TERMINAL ───────────────────────────────────────────────────────
function MiniGame({ miniGame, onInput, onClose }) {
  const { task, inputCode } = miniGame;
  const target = task.code;
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789-';

  const getCharColor = (i) => {
    if (i >= inputCode.length) return 'rgba(0,255,157,0.2)';
    if (i < inputCode.length && inputCode[i] === target[i]) return 'var(--phosphor)';
    return 'var(--magenta)';
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1000,
      background: 'rgba(0,0,0,0.85)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      backdropFilter: 'blur(8px)',
    }}>
      <div className="panel fade-in" style={{
        width: 'min(480px, 95vw)', padding: '28px 32px', borderRadius: '2px',
        boxShadow: '0 0 60px rgba(0,255,157,0.15)',
      }}>
        <div style={{
          fontSize: '0.55rem', letterSpacing: '0.3em',
          color: 'rgba(0,255,157,0.5)', marginBottom: '6px',
        }}>
          ⚙ TERMINAL ACCESS — {task.room}
        </div>
        <div style={{
          fontSize: '1rem', fontWeight: 900, letterSpacing: '0.15em',
          color: 'var(--phosphor)', textShadow: '0 0 10px var(--phosphor)',
          marginBottom: '20px',
        }}>
          {task.label}
        </div>

        {/* Code entry display */}
        <div style={{
          display: 'flex', gap: '6px', justifyContent: 'center',
          marginBottom: '20px',
        }}>
          {target.split('').map((c, i) => (
            <div key={i} style={{
              width: '42px', height: '52px',
              border: `1px solid ${getCharColor(i)}`,
              background: 'rgba(0,0,0,0.5)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '1.4rem', fontWeight: 900,
              fontFamily: 'Courier New, monospace',
              color: getCharColor(i),
              boxShadow: i < inputCode.length ? `0 0 8px ${getCharColor(i)}` : 'none',
              transition: 'all 0.1s',
            }}>
              {i < inputCode.length ? inputCode[i] : (i === inputCode.length ? <span style={{ animation: 'flicker 0.8s step-end infinite' }}>_</span> : '')}
            </div>
          ))}
        </div>

        {/* Key grid */}
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(9, 1fr)',
          gap: '4px', marginBottom: '16px',
        }}>
          {chars.split('').map(c => (
            <button
              key={c}
              onClick={() => onInput(c)}
              style={{
                background: 'rgba(0,0,0,0.5)',
                border: '1px solid rgba(0,255,157,0.25)',
                color: 'var(--phosphor)',
                fontFamily: 'Courier New, monospace',
                fontSize: '0.75rem', fontWeight: 700,
                padding: '7px 2px',
                cursor: 'pointer',
                transition: 'all 0.1s',
                borderRadius: '1px',
              }}
              onMouseEnter={e => {
                e.target.style.background = 'rgba(0,255,157,0.1)';
                e.target.style.boxShadow = '0 0 8px rgba(0,255,157,0.3)';
              }}
              onMouseLeave={e => {
                e.target.style.background = 'rgba(0,0,0,0.5)';
                e.target.style.boxShadow = 'none';
              }}
            >
              {c}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            onClick={() => onInput('\b')}
            className="btn-primary"
            style={{ flex: 1, padding: '10px', fontSize: '0.7rem', letterSpacing: '0.1em', borderRadius: '2px', borderColor: 'var(--amber)', color: 'var(--amber)' }}
          >
            ← BACK
          </button>
          <button
            onClick={onClose}
            className="btn-primary btn-danger"
            style={{ flex: 1, padding: '10px', fontSize: '0.7rem', letterSpacing: '0.1em', borderRadius: '2px' }}
          >
            ✕ ABORT
          </button>
        </div>

        <div style={{
          marginTop: '12px', fontSize: '0.55rem', letterSpacing: '0.15em',
          color: 'rgba(0,255,157,0.3)', textAlign: 'center',
        }}>
          ENTER ACCESS CODE TO COMPLETE TASK
        </div>
      </div>
    </div>
  );
}

// ─── SHIP MAP ─────────────────────────────────────────────────────────────────
function ShipMap({ gameState, myPlayerId, myRoom }) {
  const layout = [
    { room: 'BRIDGE', x: 35, y: 10, w: 30, h: 25 },
    { room: 'MEDBAY', x: 5, y: 15, w: 22, h: 20 },
    { room: 'REACTOR', x: 73, y: 15, w: 22, h: 20 },
    { room: 'ELECTRICAL', x: 5, y: 55, w: 22, h: 22 },
    { room: 'STORAGE', x: 35, y: 60, w: 30, h: 22 },
    { room: 'AIRLOCK', x: 73, y: 55, w: 22, h: 22 },
  ];

  return (
    <div style={{ position: 'relative', width: '100%', paddingTop: '65%', background: 'rgba(0,0,0,0.5)', border: '1px solid rgba(0,255,157,0.1)' }}>
      <div style={{ position: 'absolute', inset: 0 }}>
        {layout.map(({ room, x, y, w, h }) => {
          const playersHere = gameState.playerOrder.filter(id => {
            const p = gameState.players[id];
            return p?.isAlive && p.room === room;
          });
          const isMyRoom = room === myRoom;
          return (
            <div key={room} style={{
              position: 'absolute',
              left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`,
              border: `1px solid ${isMyRoom ? 'var(--phosphor)' : 'rgba(0,255,157,0.2)'}`,
              background: isMyRoom ? 'rgba(0,255,157,0.05)' : 'rgba(0,0,0,0.3)',
              boxShadow: isMyRoom ? '0 0 8px rgba(0,255,157,0.2)' : 'none',
              display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center',
            }}>
              <div style={{
                fontSize: '0.4rem', letterSpacing: '0.1em',
                color: isMyRoom ? 'var(--phosphor)' : 'rgba(0,255,157,0.4)',
                textAlign: 'center', lineHeight: 1.2,
              }}>
                {room}
              </div>
              {playersHere.length > 0 && (
                <div style={{ display: 'flex', gap: '2px', marginTop: '2px', flexWrap: 'wrap', justifyContent: 'center' }}>
                  {playersHere.map(id => {
                    const p = gameState.players[id];
                    const av = AVATAR_COLORS[p.colorIndex % AVATAR_COLORS.length];
                    return (
                      <div key={id} style={{
                        width: '5px', height: '5px', borderRadius: '50%',
                        background: av.color,
                        boxShadow: `0 0 4px ${av.color}`,
                      }} />
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
        {/* Corridor lines */}
        <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
          <line x1="35%" y1="47%" x2="27%" y2="47%" stroke="rgba(0,255,157,0.15)" strokeWidth="1" strokeDasharray="3,3" />
          <line x1="65%" y1="47%" x2="73%" y2="47%" stroke="rgba(0,255,157,0.15)" strokeWidth="1" strokeDasharray="3,3" />
          <line x1="50%" y1="35%" x2="50%" y2="60%" stroke="rgba(0,255,157,0.15)" strokeWidth="1" strokeDasharray="3,3" />
        </svg>
      </div>
    </div>
  );
}

// ─── SPECTATOR VIEW ───────────────────────────────────────────────────────────
function SpectatorView({ gameState, myPlayerId, formatTime }) {
  const me = gameState.players[myPlayerId];
  return (
    <div style={{
      width: '100vw', height: '100vh',
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      background: 'rgba(10,0,4,0.98)',
    }}>
      <div style={{
        fontSize: '0.6rem', letterSpacing: '0.4em', color: 'var(--magenta)',
        marginBottom: '12px', fontFamily: 'Courier New, monospace',
        textShadow: '0 0 10px var(--magenta)',
      }}>
        ✕ OPERATIVE ELIMINATED
      </div>
      <div style={{
        fontSize: 'clamp(1.5rem, 5vw, 3rem)', fontWeight: 900,
        fontFamily: 'Courier New, monospace',
        color: 'rgba(255,0,85,0.7)', letterSpacing: '0.1em',
      }}>
        {me?.name}
      </div>
      <div style={{
        marginTop: '24px', fontSize: '0.7rem', letterSpacing: '0.2em',
        color: 'rgba(0,255,157,0.4)', fontFamily: 'Courier New, monospace',
      }}>
        SPECTATING — TIME REMAINING: {formatTime(gameState.timeLeft)}
      </div>
      <div style={{ marginTop: '8px', fontSize: '0.6rem', letterSpacing: '0.15em', color: 'rgba(255,255,255,0.2)' }}>
        WAIT FOR ROUND END TO RETURN TO LOBBY
      </div>
    </div>
  );
}