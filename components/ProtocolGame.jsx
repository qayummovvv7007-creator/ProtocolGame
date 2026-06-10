'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  generateRoomCode, createInitialGameState, createPlayer, assignRoles,
  checkWinCondition, broadcastAction, subscribeToChannel, saveGameToStorage,
  loadGameFromStorage, AVATAR_COLORS, TASK_CODES, ROOMS
} from '../lib/gameState';

import LandingScreen from './LandingScreen';
import LobbyScreen from './LobbyScreen';
import GameScreen from './GameScreen';

export default function ProtocolGame() {
  const [appPhase, setAppPhase] = useState('LANDING'); // LANDING | LOBBY | PLAYING | ROUND_END
  const [gameState, setGameState] = useState(null);
  const [myPlayerId, setMyPlayerId] = useState(null);
  const [roomCode, setRoomCode] = useState('');
  const [notification, setNotification] = useState(null);
  const tickRef = useRef(null);

  // ─── Notification helper ────────────────────────────────────────────────────
  const showNotification = useCallback((msg, type = 'info') => {
    setNotification({ msg, type, id: Date.now() });
    setTimeout(() => setNotification(null), 3000);
  }, []);

  // ─── Broadcast listener ─────────────────────────────────────────────────────
  useEffect(() => {
    const unsub = subscribeToChannel((action) => {
      handleRemoteAction(action);
    });
    return unsub;
  }, []);

  const handleRemoteAction = useCallback((action) => {
    setGameState(prev => {
      if (!prev) {
        // New game state from host
        if (action.type === 'GAME_STATE_SYNC') {
          return action.state;
        }
        return prev;
      }
      if (action.roomCode && action.roomCode !== prev.roomCode) return prev;
      return applyAction(prev, action);
    });
  }, []);

  // ─── Game tick ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (appPhase !== 'PLAYING') return;
    tickRef.current = setInterval(() => {
      setGameState(prev => {
        if (!prev || prev.phase !== 'PLAYING') return prev;
        const isHost = prev.players[myPlayerId]?.isHost;
        if (!isHost) return prev;

        let next = {
          ...prev,
          timeLeft: Math.max(0, prev.timeLeft - 1),
          oxygen: prev.lockdownActive ? Math.max(0, prev.oxygen - 0.4) : Math.min(100, prev.oxygen + 0.05),
          lockdownCooldown: Math.max(0, prev.lockdownCooldown - 1),
        };

        next = checkWinCondition(next);
        if (next.phase === 'ROUND_END') {
          clearInterval(tickRef.current);
          setAppPhase('ROUND_END');
        }

        const action = { type: 'TICK_UPDATE', roomCode: prev.roomCode, state: next };
        broadcastAction(action);
        saveGameToStorage(prev.roomCode, next);
        return next;
      });
    }, 1000);
    return () => clearInterval(tickRef.current);
  }, [appPhase, myPlayerId]);

  // ─── Action reducer ─────────────────────────────────────────────────────────
  function applyAction(state, action) {
    switch (action.type) {
      case 'TICK_UPDATE': return action.state;

      case 'PLAYER_JOIN': {
        if (state.playerOrder.length >= 6) return state;
        const colorIdx = state.playerOrder.length % AVATAR_COLORS.length;
        const player = createPlayer(action.playerId, action.playerName, colorIdx, false);
        return {
          ...state,
          players: { ...state.players, [action.playerId]: player },
          playerOrder: [...state.playerOrder, action.playerId],
        };
      }

      case 'PLAYER_READY': {
        return {
          ...state,
          players: { ...state.players, [action.playerId]: { ...state.players[action.playerId], ready: true } }
        };
      }

      case 'START_GAME': {
        const next = assignRoles(state);
        return { ...next, phase: 'PLAYING' };
      }

      case 'MOVE_TO_ROOM': {
        const p = state.players[action.playerId];
        if (!p || !p.isAlive) return state;
        return {
          ...state,
          players: { ...state.players, [action.playerId]: { ...p, room: action.room } }
        };
      }

      case 'COMPLETE_TASK': {
        const { playerId, taskId } = action;
        const task = state.tasks.find(t => t.id === taskId);
        if (!task || task.completedBy.includes(playerId)) return state;
        const updatedTasks = state.tasks.map(t =>
          t.id === taskId ? { ...t, completedBy: [...t.completedBy, playerId] } : t
        );
        const updatedPlayer = { ...state.players[playerId], tasksCompleted: [...(state.players[playerId].tasksCompleted || []), taskId] };
        let next = {
          ...state,
          tasks: updatedTasks,
          players: { ...state.players, [playerId]: updatedPlayer },
        };
        next = checkWinCondition(next);
        return next;
      }

      case 'PICK_UP_PACKAGE': {
        const { playerId, packageId } = action;
        const pkg = state.packages.find(p => p.id === packageId);
        if (!pkg || pkg.delivered) return state;
        const updatedPlayer = { ...state.players[playerId], hasPackage: packageId };
        return { ...state, players: { ...state.players, [playerId]: updatedPlayer } };
      }

      case 'DELIVER_PACKAGE': {
        const { playerId, packageId } = action;
        const updatedPackages = state.packages.map(p => p.id === packageId ? { ...p, delivered: true } : p);
        const updatedPlayer = { ...state.players[playerId], hasPackage: false };
        return {
          ...state,
          packages: updatedPackages,
          players: { ...state.players, [playerId]: updatedPlayer },
          deliveries: [...state.deliveries, { playerId, packageId, time: state.timeLeft }]
        };
      }

      case 'PICK_UP_WEAPON': {
        const { playerId, weaponId } = action;
        const weapon = state.weapons.find(w => w.id === weaponId);
        if (!weapon || !weapon.available) return state;
        const updatedWeapons = state.weapons.map(w => w.id === weaponId ? { ...w, available: false } : w);
        const updatedPlayer = { ...state.players[playerId], hasWeapon: weapon.type };
        return { ...state, weapons: updatedWeapons, players: { ...state.players, [playerId]: updatedPlayer } };
      }

      case 'TRIGGER_LOCKDOWN': {
        const { playerId } = action;
        const p = state.players[playerId];
        if (!p || p.role !== 'IMPOSTER' || state.lockdownCooldown > 0) return state;
        return {
          ...state,
          lockdownActive: !state.lockdownActive,
          lockdownBy: !state.lockdownActive ? playerId : null,
          lockdownCooldown: 30,
        };
      }

      case 'KILL_PLAYER': {
        const { killerId, victimId } = action;
        const killer = state.players[killerId];
        const victim = state.players[victimId];
        if (!killer || !victim || !victim.isAlive || killer.room !== victim.room) return state;
        const updatedPlayers = {
          ...state.players,
          [victimId]: { ...victim, isAlive: false },
          [killerId]: { ...killer, kills: (killer.kills || 0) + 1 }
        };
        let next = {
          ...state,
          players: updatedPlayers,
          killLog: [...state.killLog, { killerId, victimId, room: killer.room, time: state.timeLeft }],
        };
        next = checkWinCondition(next);
        return next;
      }

      case 'CHAT_MSG': {
        return {
          ...state,
          chatLog: [...(state.chatLog || []).slice(-49), {
            id: action.msgId,
            playerId: action.playerId,
            text: action.text,
            time: state.timeLeft
          }]
        };
      }

      default:
        return state;
    }
  }

  // ─── Action dispatchers ─────────────────────────────────────────────────────
  const dispatch = useCallback((action) => {
    const withRoom = { ...action, roomCode };
    setGameState(prev => {
      if (!prev) return prev;
      const next = applyAction(prev, withRoom);
      saveGameToStorage(roomCode, next);
      return next;
    });
    broadcastAction(withRoom);
  }, [roomCode]);

  // ─── Lobby handlers ─────────────────────────────────────────────────────────
  const handleCreateLobby = useCallback((playerName) => {
    const playerId = `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const code = generateRoomCode();
    const initialState = createInitialGameState(code, playerId, playerName);
    setMyPlayerId(playerId);
    setRoomCode(code);
    setGameState(initialState);
    saveGameToStorage(code, initialState);
    broadcastAction({ type: 'GAME_STATE_SYNC', roomCode: code, state: initialState });
    setAppPhase('LOBBY');
    showNotification(`Lobby created: ${code}`, 'success');
  }, [showNotification]);

  const handleJoinLobby = useCallback((playerName, code) => {
    const trimCode = code.trim().toUpperCase();
    const existing = loadGameFromStorage(trimCode);
    if (!existing) {
      showNotification('Room not found. Check the code and try again.', 'error');
      return;
    }
    if (Object.keys(existing.players).length >= 6) {
      showNotification('Room is full (max 6 players)', 'error');
      return;
    }
    const playerId = `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const colorIdx = existing.playerOrder.length % AVATAR_COLORS.length;
    const action = {
      type: 'PLAYER_JOIN',
      roomCode: trimCode,
      playerId,
      playerName,
      colorIdx,
    };
    setMyPlayerId(playerId);
    setRoomCode(trimCode);
    setGameState(existing);
    broadcastAction(action);
    setGameState(prev => {
      const s = prev || existing;
      return applyAction(s, action);
    });
    setAppPhase('LOBBY');
    showNotification(`Joined lobby: ${trimCode}`, 'success');
  }, [showNotification]);

  const handleStartGame = useCallback(() => {
    if (!gameState) return;
    const count = gameState.playerOrder.length;
    if (count < 2) {
      showNotification('Need at least 2 players to start', 'error');
      return;
    }
    const action = { type: 'START_GAME', roomCode };
    dispatch(action);
    setAppPhase('PLAYING');
    showNotification('GAME STARTED — Find the Dissident!', 'success');
  }, [gameState, roomCode, dispatch, showNotification]);

  const handlePlayAgain = useCallback(() => {
    setAppPhase('LANDING');
    setGameState(null);
    setMyPlayerId(null);
    setRoomCode('');
  }, []);

  // ─── Phase transitions from game ─────────────────────────────────────────────
  useEffect(() => {
    if (gameState?.phase === 'ROUND_END' && appPhase === 'PLAYING') {
      setAppPhase('ROUND_END');
    }
  }, [gameState?.phase, appPhase]);

  // ─── Render ──────────────────────────────────────────────────────────────────
  return (
    <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', background: '#030508' }}>
      {/* CRT effects */}
      <div className="scanline-overlay" />
      <div className="scanline-sweep" />
      <div className="crt-vignette" />

      {/* Notification toast */}
      {notification && (
        <div
          key={notification.id}
          className="fade-in"
          style={{
            position: 'fixed',
            top: '20px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 99999,
            padding: '10px 24px',
            border: `1px solid ${notification.type === 'error' ? 'var(--magenta)' : notification.type === 'success' ? 'var(--phosphor)' : 'var(--amber)'}`,
            background: 'rgba(3,5,10,0.95)',
            color: notification.type === 'error' ? 'var(--magenta)' : notification.type === 'success' ? 'var(--phosphor)' : 'var(--amber)',
            fontFamily: 'Courier New, monospace',
            fontSize: '0.8rem',
            letterSpacing: '0.1em',
            backdropFilter: 'blur(10px)',
            boxShadow: notification.type === 'error' ? '0 0 20px rgba(255,0,85,0.4)' : '0 0 20px rgba(0,255,157,0.3)',
          }}
        >
          {notification.type === 'error' ? '⚠ ' : notification.type === 'success' ? '✓ ' : '● '}
          {notification.msg}
        </div>
      )}

      {/* Phase routing */}
      {appPhase === 'LANDING' && (
        <LandingScreen onCreateLobby={handleCreateLobby} onJoinLobby={handleJoinLobby} />
      )}
      {appPhase === 'LOBBY' && gameState && (
        <LobbyScreen
          gameState={gameState}
          myPlayerId={myPlayerId}
          onStartGame={handleStartGame}
          onReady={() => dispatch({ type: 'PLAYER_READY', playerId: myPlayerId })}
        />
      )}
      {appPhase === 'PLAYING' && gameState && (
        <GameScreen
          gameState={gameState}
          myPlayerId={myPlayerId}
          dispatch={dispatch}
          showNotification={showNotification}
        />
      )}
      {appPhase === 'ROUND_END' && gameState && (
        <RoundEndScreen
          gameState={gameState}
          myPlayerId={myPlayerId}
          onPlayAgain={handlePlayAgain}
        />
      )}
    </div>
  );
}