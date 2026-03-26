// src/hooks/useSessionManager.ts
import { useState, useEffect, useCallback, useRef } from 'react';
import { get, set } from 'idb-keyval';
import type { Message, ChatSession } from '../types';

function generateId(): string {
  return Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
}

const DEBOUNCE_MS = 500;

export function useSessionManager() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [isSessionsLoaded, setIsSessionsLoaded] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState<string>(
    () => sessionStorage.getItem('nexus-active-session') || ''
  );

  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Persist active session ID
  useEffect(() => {
    sessionStorage.setItem('nexus-active-session', activeSessionId);
  }, [activeSessionId]);

  // Load sessions from IndexedDB on mount
  useEffect(() => {
    get('nexus-sessions').then((val) => {
      if (val) {
        setSessions(val);
      } else {
        const stored = localStorage.getItem('nexus-sessions');
        if (stored) {
          try {
            const parsed = JSON.parse(stored);
            setSessions(parsed);
            set('nexus-sessions', parsed).catch(console.error);
          } catch (e) {
            console.error('Failed to parse legacy sessions', e);
          }
        }
      }
      setIsSessionsLoaded(true);
    }).catch(console.error);
  }, []);

  // Debounced save to IndexedDB
  useEffect(() => {
    if (!isSessionsLoaded) return;

    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }
    debounceTimer.current = setTimeout(() => {
      set('nexus-sessions', sessions).catch(err =>
        console.error('Failed to save sessions to IndexedDB', err)
      );
    }, DEBOUNCE_MS);

    return () => {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
    };
  }, [sessions, isSessionsLoaded]);

  const activeSession = sessions.find(s => s.id === activeSessionId);
  const messages = activeSession?.messages || [];

  const createSession = useCallback(
    (type: 'chat' | 'app-builder' | 'image-generator' | 'university-hub' = 'chat') => {
      const session: ChatSession = {
        id: generateId(),
        title:
          type === 'app-builder'
            ? 'New App'
            : type === 'image-generator'
              ? 'New Image'
              : type === 'university-hub'
                ? 'New Study Session'
                : 'New Chat',
        messages: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
        type,
      };
      setSessions(prev => [session, ...prev]);
      setActiveSessionId(session.id);
      return session.id;
    },
    []
  );

  const updateSessionMessages = useCallback(
    (sessionId: string, updater: (msgs: Message[]) => Message[]) => {
      setSessions(prev =>
        prev.map(s =>
          s.id === sessionId
            ? { ...s, messages: updater(s.messages), updatedAt: Date.now() }
            : s
        )
      );
    },
    []
  );

  const updateSessionTitle = useCallback((sessionId: string, title: string) => {
    setSessions(prev => prev.map(s => (s.id === sessionId ? { ...s, title } : s)));
  }, []);

  const deleteSession = useCallback(
    (sessionId: string) => {
      setSessions(prev => prev.filter(s => s.id !== sessionId));
      setActiveSessionId(prev => (prev === sessionId ? '' : prev));
    },
    []
  );

  return {
    sessions,
    setSessions,
    activeSessionId,
    setActiveSessionId,
    activeSession,
    messages,
    isSessionsLoaded,
    createSession,
    updateSessionMessages,
    updateSessionTitle,
    deleteSession,
    generateId,
  };
}

export { generateId };
