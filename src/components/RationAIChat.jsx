import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  X,
  Send,
  Shield,
  Flame,
  RefreshCw,
  AlertCircle,
  Lock,
  Sparkles,
  History,
  SquarePen,
  Trash2,
  Maximize2,
  Minimize2,
  Copy,
  Check,
  ArrowLeft,
  MessageSquare,
  Loader2,
  ArrowUpRight,
  Database,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {
  RATION_AI_IDENTITY,
  QUICK_TACTICAL_PROMPTS,
  RationAIError,
  buildRationAIContext,
  createInitialMessages,
  deriveConversationTitle,
  loadStoredChatHistory,
  saveStoredChatHistory,
  loadArchivedThreads,
  saveArchivedThreads,
  sendRationAIChat,
  fetchRationAIChatMessages,
  syncRationAIChatMessages,
  clearRationAIChatMessages,
} from '../lib/rationAI';
import { useAuth } from '../context/AuthContext';
import { isOfflineMode, isGuestProfile } from '../lib/supabase';
import { calculateBMI } from '../utils/macroCalculator';
import ChatMarkdown from './ChatMarkdown';
import rationAiLogo from '../assets/rationai-logo.webp';

function hasUserTurns(messages) {
  if (!Array.isArray(messages)) return false;
  return messages.some((m) => m && m.sender === 'user' && typeof m.text === 'string' && m.text.trim().length > 0);
}

function formatThreadTimestamp(isoOrStr) {
  if (!isoOrStr) return '';
  try {
    const dt = new Date(isoOrStr);
    if (Number.isNaN(dt.getTime())) return String(isoOrStr);
    return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) +
      ' · ' +
      dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export default function RationAIChat({
  user,
  macroTargets,
  proteinGap = 0,
  inventory = [],
  weeklyMenu = {},
  weighInHistory = [],
  onOpenAuth,
  onDatabaseMutated,
}) {
  const { session } = useAuth();
  const isAuthenticated = !isOfflineMode && Boolean(session?.access_token);

  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [errorState, setErrorState] = useState(null);
  const [lastSubmittedMessages, setLastSubmittedMessages] = useState(null);
  const [pendingAction, setPendingAction] = useState(null);

  const [messages, setMessages] = useState(() => loadStoredChatHistory(user));
  const [archivedThreads, setArchivedThreads] = useState(() => loadArchivedThreads(user));
  const [activeThreadId, setActiveThreadId] = useState('current');

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const launcherRef = useRef(null);
  const chatWindowRef = useRef(null);
  const wasOpenRef = useRef(false);
  const isSubmittingRef = useRef(false);

  const userScopeId = user
    ? (user.id || (user.isGuest ? 'guest' : user.email?.toLowerCase() || 'guest'))
    : 'anonymous';
  const activeScopeRef = useRef(userScopeId);
  activeScopeRef.current = userScopeId;
  const loadedScopeIdRef = useRef(user ? userScopeId : null);
  const chatLoadSeqRef = useRef(0);

  // Immediately clear previous user's conversation state on switch/logout, then load isolated history
  useEffect(() => {
    let isMounted = true;
    const mySeq = ++chatLoadSeqRef.current;

    loadedScopeIdRef.current = null;
    isSubmittingRef.current = false;
    setErrorState(null);
    setLastSubmittedMessages(null);
    setInputMessage('');
    setIsTyping(false);
    setIsHistoryOpen(false);
    setConfirmClearAll(false);
    setCopiedId(null);
    setPendingAction(null);
    setActiveThreadId('current');

    if (!user) {
      setMessages(createInitialMessages());
      setArchivedThreads([]);
      return () => {
        isMounted = false;
      };
    }

    const localMessages = loadStoredChatHistory(user);
    const localThreads = loadArchivedThreads(user);
    setMessages(localMessages);
    setArchivedThreads(localThreads);

    async function loadRemoteHistory() {
      if (!isGuestProfile(user) && !isOfflineMode && user?.id) {
        const dbMessages = await fetchRationAIChatMessages(user);
        if (!isMounted || chatLoadSeqRef.current !== mySeq || activeScopeRef.current !== userScopeId) {
          return;
        }
        if (Array.isArray(dbMessages)) {
          const resolved = dbMessages.length > 0
            ? [createInitialMessages()[0], ...dbMessages]
            : createInitialMessages();
          setMessages(resolved);
          saveStoredChatHistory(resolved, user);
        }
      }
      if (isMounted && chatLoadSeqRef.current === mySeq && activeScopeRef.current === userScopeId) {
        loadedScopeIdRef.current = userScopeId;
      }
    }

    loadRemoteHistory();

    return () => {
      isMounted = false;
    };
  }, [userScopeId]);

  // Persist active messages locally ONLY when loadedScopeId matches active userScopeId
  useEffect(() => {
    if (!user || loadedScopeIdRef.current !== userScopeId) return;
    saveStoredChatHistory(messages, user);
  }, [messages, user, userScopeId]);

  // Persist archived threads locally ONLY for matching user scope
  useEffect(() => {
    if (!user || loadedScopeIdRef.current !== userScopeId) return;
    saveArchivedThreads(archivedThreads, user);
  }, [archivedThreads, user, userScopeId]);

  // Auto-resize textarea height smoothly up to 120px
  const syncTextareaHeight = useCallback(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, []);

  useEffect(() => {
    syncTextareaHeight();
  }, [inputMessage, isOpen, isHistoryOpen, syncTextareaHeight]);

  // Focus management when opening/closing drawer
  useEffect(() => {
    if (isOpen && !isHistoryOpen) {
      wasOpenRef.current = true;
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
      return () => clearTimeout(timer);
    }
    if (isOpen) {
      wasOpenRef.current = true;
    } else if (wasOpenRef.current) {
      launcherRef.current?.focus();
    }
  }, [isOpen, isHistoryOpen]);

  // Close drawer or exit history panel on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (confirmClearAll) {
          setConfirmClearAll(false);
        } else if (isHistoryOpen) {
          setIsHistoryOpen(false);
        } else {
          setIsOpen(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isHistoryOpen, confirmClearAll]);

  // Scroll smoothly to latest message or indicator
  useEffect(() => {
    if (isOpen && !isHistoryOpen) {
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      messagesEndRef.current?.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      });
    }
  }, [messages, isOpen, isHistoryOpen, isTyping, errorState]);

  const snapshotCurrentConversationToArchive = useCallback((currentMsgs, currentThreadId, existingThreads) => {
    if (!hasUserTurns(currentMsgs)) return existingThreads;
    const cleanMsgs = currentMsgs.filter((m) => !m?.isError);
    const nonIntro = cleanMsgs.filter((m) => m.id !== 'msg_0');
    const lastTurn = nonIntro[nonIntro.length - 1];
    const nowIso = new Date().toISOString();
    const title = deriveConversationTitle(cleanMsgs);
    const preview = lastTurn?.text ? String(lastTurn.text).replace(/\s+/g, ' ').slice(0, 88) : '';

    if (currentThreadId && currentThreadId !== 'current') {
      const idx = existingThreads.findIndex((t) => t.id === currentThreadId);
      if (idx >= 0) {
        const updated = [...existingThreads];
        updated[idx] = {
          ...updated[idx],
          title,
          preview,
          updatedAt: nowIso,
          turnCount: nonIntro.filter((m) => m.sender === 'user').length,
          messages: cleanMsgs,
        };
        return updated;
      }
    }

    const threadEntry = {
      id: `thread_${Date.now()}`,
      title,
      preview,
      updatedAt: nowIso,
      turnCount: nonIntro.filter((m) => m.sender === 'user').length,
      messages: cleanMsgs,
    };
    return [threadEntry, ...existingThreads].slice(0, 15);
  }, []);

  const executeChatRequest = async (historyForSend, { confirmActionId = null, cancelActionId = null } = {}) => {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    const requestScopeId = userScopeId;
    const requestUser = user;
    setErrorState(null);
    setIsTyping(true);
    setLastSubmittedMessages(historyForSend);

    try {
      const context = buildRationAIContext({
        user: requestUser,
        macroTargets,
        proteinGap,
        inventory,
        weeklyMenu,
        weighInHistory,
      });

      const data = await sendRationAIChat({
        messages: historyForSend,
        context,
        confirmActionId,
        cancelActionId,
      });

      // Discard response if user logged out or switched accounts while request was in flight
      if (activeScopeRef.current !== requestScopeId) {
        return;
      }

      const replyText = typeof data?.reply === 'string' ? data.reply.trim() : '';
      if (!replyText) {
        throw new RationAIError('RationAI returned an empty response. Please try again.', {
          code: 'EMPTY_RESPONSE',
          status: 502,
          retryable: true,
        });
      }

      const actionLogs = Array.isArray(data?.actionLogs) ? data.actionLogs : [];
      setPendingAction(data?.pendingAction || null);

      const botMessage = {
        id: `bot_${Date.now()}`,
        sender: 'assistant',
        senderName: 'RationAI',
        text: replyText,
        ...(actionLogs.length > 0 ? { actionLogs } : {}),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      const nextHistory = [...historyForSend, botMessage];
      setMessages((prev) => [...prev, botMessage]);
      setLastSubmittedMessages(null);

      if (requestUser && !isGuestProfile(requestUser)) {
        syncRationAIChatMessages(nextHistory, requestUser);
      }

      if (Array.isArray(data?.mutatedModules) && data.mutatedModules.length > 0 && typeof onDatabaseMutated === 'function') {
        onDatabaseMutated(data.mutatedModules);
      }
    } catch (err) {
      if (activeScopeRef.current !== requestScopeId) {
        return;
      }
      const normalized =
        err instanceof RationAIError
          ? {
              message: err.message,
              code: err.code,
              retryable: err.retryable,
              retryAfterSeconds: err.retryAfterSeconds,
            }
          : {
              message: 'Unable to reach RationAI right now. Please retry.',
              code: 'UPSTREAM_ERROR',
              retryable: true,
              retryAfterSeconds: null,
            };
      setErrorState(normalized);
    } finally {
      isSubmittingRef.current = false;
      if (activeScopeRef.current === requestScopeId) {
        setIsTyping(false);
      }
    }
  };

  const handleSendMessage = async (textToSend) => {
    const query = (textToSend ?? inputMessage).trim().slice(0, 1500);
    if (!query || isTyping || isSubmittingRef.current) return;

    const userMessage = {
      id: `user_${Date.now()}`,
      sender: 'user',
      senderName: user?.name || 'User',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInputMessage('');
    setIsHistoryOpen(false);
    setConfirmClearAll(false);

    await executeChatRequest(nextMessages);
  };

  const handleConfirmPendingAction = async () => {
    if (!pendingAction || isTyping || isSubmittingRef.current) return;
    const userMessage = {
      id: `user_${Date.now()}`,
      sender: 'user',
      senderName: user?.name || 'User',
      text: 'Yes, confirm',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    await executeChatRequest(nextMessages, { confirmActionId: pendingAction.id });
  };

  const handleCancelPendingAction = async () => {
    if (!pendingAction || isTyping || isSubmittingRef.current) return;
    const userMessage = {
      id: `user_${Date.now()}`,
      sender: 'user',
      senderName: user?.name || 'User',
      text: 'Cancel',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    await executeChatRequest(nextMessages, { cancelActionId: pendingAction.id });
  };

  const handleRetry = () => {
    if (!lastSubmittedMessages || isTyping) return;
    executeChatRequest(lastSubmittedMessages);
  };

  const handleNewChat = () => {
    if (isTyping) return;
    if (hasUserTurns(messages)) {
      setArchivedThreads((prev) => snapshotCurrentConversationToArchive(messages, activeThreadId, prev));
    }
    const fresh = createInitialMessages();
    setMessages(fresh);
    setActiveThreadId('current');
    setErrorState(null);
    setPendingAction(null);
    setLastSubmittedMessages(null);
    setConfirmClearAll(false);
    setIsHistoryOpen(false);
    if (user) {
      saveStoredChatHistory(fresh, user);
    }
    setTimeout(() => inputRef.current?.focus(), 60);
  };

  const handleClearAllHistory = () => {
    const fresh = createInitialMessages();
    setMessages(fresh);
    setArchivedThreads([]);
    setActiveThreadId('current');
    setErrorState(null);
    setPendingAction(null);
    setLastSubmittedMessages(null);
    setConfirmClearAll(false);
    setIsHistoryOpen(false);
    if (user) {
      saveStoredChatHistory(fresh, user);
      saveArchivedThreads([], user);
      if (!isGuestProfile(user)) {
        clearRationAIChatMessages(user);
      }
    }
  };

  const handleResumeThread = (thread) => {
    if (!thread || !Array.isArray(thread.messages) || isTyping) return;
    setArchivedThreads((prev) => {
      const updated = hasUserTurns(messages)
        ? snapshotCurrentConversationToArchive(messages, activeThreadId, prev)
        : prev;
      return updated;
    });
    setMessages(thread.messages);
    setActiveThreadId(thread.id);
    setErrorState(null);
    setPendingAction(null);
    setLastSubmittedMessages(null);
    setConfirmClearAll(false);
    setIsHistoryOpen(false);
  };

  const handleDeleteThread = (threadId) => {
    setArchivedThreads((prev) => prev.filter((t) => t.id !== threadId));
    if (activeThreadId === threadId) {
      setActiveThreadId('current');
    }
  };

  const handleCopyMessage = async (msgId, text) => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopiedId(msgId);
        setTimeout(() => {
          setCopiedId((curr) => (curr === msgId ? null : curr));
        }, 1600);
      }
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  const firstName = user?.name ? String(user.name).trim().split(/\s+/)[0] : 'You';
  const showWelcomeScreen = !hasUserTurns(messages) && !isTyping;
  const conversationMessages = useMemo(
    () => (showWelcomeScreen ? [] : messages.filter((m) => m.id !== 'msg_0')),
    [messages, showWelcomeScreen]
  );

  const bmiValue = useMemo(() => {
    if (Number(user?.weight) > 0 && Number(user?.height) > 0) {
      return calculateBMI(Number(user.weight), Number(user.height));
    }
    return null;
  }, [user?.weight, user?.height]);

  // Honest AI connection status indicator (never falsely "online" when offline or unauthenticated)
  const statusBadge = useMemo(() => {
    if (isOfflineMode) {
      return {
        label: 'Offline',
        dotClass: 'bg-amber-400',
        pillClass: 'text-amber-300 bg-amber-500/15 border-amber-400/30',
        title: 'Offline mode active — cloud AI requests unavailable',
      };
    }
    if (!isAuthenticated) {
      return {
        label: 'Sign In Needed',
        dotClass: 'bg-amber-400',
        pillClass: 'text-amber-200 bg-amber-500/15 border-amber-400/30',
        title: 'Sign in with a registered account to send live AI queries',
      };
    }
    if (isTyping) {
      return {
        label: 'Thinking',
        dotClass: 'bg-primary-container animate-pulse motion-reduce:animate-none',
        pillClass: 'text-primary-container bg-primary-container/15 border-primary-container/35',
        title: 'Generating response',
      };
    }
    return {
      label: 'Session Ready',
      dotClass: 'bg-primary-container',
      pillClass: 'text-primary-container bg-primary-container/15 border-primary-container/30',
      title: 'Authenticated session ready — connects on demand',
    };
  }, [isAuthenticated, isTyping]);

  const savedHistoryCount = archivedThreads.length + (hasUserTurns(messages) ? 1 : 0);

  return (
    <>
      {/* ================= 1. FLOATING LAUNCHER PILL ================= */}
      {!isOpen && (
        <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40">
          <button
            ref={launcherRef}
            type="button"
            onClick={() => setIsOpen(true)}
            className="group flex items-center gap-3 bg-inverse-surface hover:opacity-95 border border-outline/40 hover:border-primary-container/80 text-inverse-on-surface pl-2.5 pr-4 py-2 rounded-full shadow-xl transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary min-h-[46px]"
            aria-label="Open RationAI conversational assistant"
            aria-expanded={false}
          >
            <div className="relative w-8 h-8 rounded-full overflow-hidden border border-primary-container/60 bg-[#141614] flex items-center justify-center shrink-0">
              <img src={rationAiLogo} alt="" aria-hidden="true" className="w-full h-full object-cover" />
              <span
                className={`absolute bottom-0 right-0 w-2 h-2 rounded-full ring-2 ring-[#141614] ${statusBadge.dotClass}`}
                aria-hidden="true"
              />
            </div>

            <div className="flex flex-col text-left">
              <span className="font-headline-sm text-[13px] font-bold text-inverse-on-surface flex items-center gap-1.5 leading-tight">
                <span>RationAI</span>
                <Sparkles className="w-3 h-3 text-primary-container opacity-90 group-hover:scale-110 transition-transform motion-reduce:transform-none" aria-hidden="true" />
              </span>
              <span className="font-label-caps-sm text-[10px] text-primary-container font-semibold uppercase tracking-wider leading-tight">
                Fitness Assistant
              </span>
            </div>
          </button>
        </div>
      )}

      {/* ================= 2. CHAT DRAWER / WORKSPACE ================= */}
      {isOpen && (
        <div
          ref={chatWindowRef}
          role="region"
          aria-label="RationAI Conversational Assistant"
          className={`fixed inset-x-2.5 bottom-2.5 top-[72px] sm:inset-auto sm:bottom-6 sm:right-6 z-50 bg-surface-container-lowest dark:bg-[#121511] text-on-surface border border-outline-variant/75 dark:border-[#2c3528] rounded-2xl shadow-2xl flex flex-col overflow-hidden ring-1 ring-primary/15 dark:ring-[#8fc75c]/20 animate-modal-enter transition-[width,height] duration-200 motion-reduce:transition-none ${
            isExpanded
              ? 'sm:w-[min(620px,calc(100vw-48px))] sm:h-[min(740px,calc(100vh-88px))]'
              : 'sm:w-[440px] sm:h-[min(610px,calc(100vh-88px))]'
          }`}
        >
          {/* ================= CHAT HEADER ================= */}
          <div className="bg-inverse-surface dark:bg-[#181d16] px-4 py-3 border-b border-outline/25 dark:border-[#2c3528] text-inverse-on-surface shrink-0 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl overflow-hidden border border-primary-container/50 bg-[#141614] p-0.5 shrink-0 shadow-sm">
                <img src={rationAiLogo} alt="" aria-hidden="true" className="w-full h-full object-cover rounded-lg" />
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 id="rationai-heading" className="font-headline-sm text-sm font-bold text-inverse-on-surface truncate">
                    RationAI
                  </h2>
                  <span
                    title={statusBadge.title}
                    className={`px-2 py-0.5 rounded-full border font-label-caps-sm text-[9px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 shrink-0 ${statusBadge.pillClass}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${statusBadge.dotClass}`} aria-hidden="true" />
                    <span>{statusBadge.label}</span>
                  </span>
                </div>
                <p className="font-body-sm text-[11px] text-inverse-on-surface/75 truncate mt-0.5">
                  Personal fitness, nutrition & recovery AI
                </p>
              </div>
            </div>

            {/* Header Actions */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setConfirmClearAll(false);
                  setIsHistoryOpen((prev) => !prev);
                }}
                className={`relative p-1.5 rounded-lg transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center ${
                  isHistoryOpen
                    ? 'bg-primary-container/25 text-primary-container'
                    : 'text-inverse-on-surface/75 hover:text-primary-container hover:bg-white/10'
                }`}
                aria-label="Toggle conversation history"
                aria-pressed={isHistoryOpen}
                title="Conversation History"
              >
                <History className="w-4 h-4" aria-hidden="true" />
                {savedHistoryCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-primary-container text-on-primary-fixed text-[9px] font-bold flex items-center justify-center tabular-nums">
                    {savedHistoryCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={handleNewChat}
                disabled={isTyping}
                className="p-1.5 text-inverse-on-surface/75 hover:text-primary-container hover:bg-white/10 disabled:opacity-40 rounded-lg transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center"
                aria-label="Start new conversation"
                title="New Chat"
              >
                <SquarePen className="w-4 h-4" aria-hidden="true" />
              </button>

              {hasUserTurns(messages) && (
                <button
                  type="button"
                  onClick={() => setConfirmClearAll((prev) => !prev)}
                  disabled={isTyping}
                  className={`p-1.5 rounded-lg transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center ${
                    confirmClearAll
                      ? 'bg-error/20 text-error'
                      : 'text-inverse-on-surface/75 hover:text-red-300 hover:bg-white/10'
                  }`}
                  aria-label="Clear chat history"
                  title="Clear Chat"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsExpanded((prev) => !prev)}
                className="hidden sm:flex p-1.5 text-inverse-on-surface/75 hover:text-inverse-on-surface hover:bg-white/10 rounded-lg transition-colors min-h-[36px] min-w-[36px] items-center justify-center"
                aria-label={isExpanded ? 'Compact chat window' : 'Expand chat window'}
                title={isExpanded ? 'Compact width' : 'Expand width'}
              >
                {isExpanded ? <Minimize2 className="w-4 h-4" aria-hidden="true" /> : <Maximize2 className="w-4 h-4" aria-hidden="true" />}
              </button>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 text-inverse-on-surface/75 hover:text-inverse-on-surface hover:bg-white/10 rounded-lg transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center"
                aria-label="Close RationAI chat window"
                title="Close (Esc)"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* ================= CONTEXT TELEMETRY BAR ================= */}
          <div className="bg-surface-container-low dark:bg-[#151913] px-4 py-2 border-b border-surface-variant dark:border-[#272f23] flex items-center justify-between gap-2 text-[11px] shrink-0 font-label-caps-sm uppercase tracking-wider tabular-nums">
            <div className="flex items-center gap-2 text-on-surface min-w-0 truncate">
              <Shield className="w-3.5 h-3.5 text-primary dark:text-[#94ce60] shrink-0" aria-hidden="true" />
              <span className="truncate">
                {user?.goal === 'cut' ? 'Lean Cut' : user?.goal === 'bulk' ? 'Mass Bulk' : 'Personal Plan'}
              </span>
              {bmiValue ? (
                <span className="hidden xs:inline text-outline dark:text-[#9aa691]">
                  · BMI {bmiValue}
                </span>
              ) : null}
            </div>

            <div className={`flex items-center gap-1 font-semibold shrink-0 ${proteinGap > 0 ? 'text-tertiary dark:text-[#d6bd8a]' : 'text-primary dark:text-[#b6e889]'}`}>
              <Flame className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {proteinGap === null || proteinGap === undefined
                  ? 'Nutrition Sync'
                  : proteinGap > 0
                    ? `${proteinGap}g Protein Gap`
                    : 'Protein Target Met'}
              </span>
            </div>
          </div>

          {/* ================= INLINE CLEAR CONFIRMATION BAR ================= */}
          {confirmClearAll && (
            <div
              role="alertdialog"
              aria-label="Confirm clearing conversation history"
              className="px-4 py-2.5 bg-error-container/70 dark:bg-[#2a1616] border-b border-error/30 dark:border-[#f87171]/35 flex items-center justify-between gap-2 text-xs shrink-0 animate-panel-expand"
            >
              <span className="font-medium text-on-error-container dark:text-[#fecaca]">
                Clear active & saved RationAI history for {firstName}?
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="px-2.5 py-1 rounded-lg bg-surface-container-lowest dark:bg-[#1c201a] text-on-surface border border-surface-variant dark:border-[#394234] font-semibold hover:bg-surface-container transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleClearAllHistory}
                  className="px-2.5 py-1 rounded-lg bg-error text-white font-semibold hover:opacity-90 transition-opacity"
                >
                  Clear All
                </button>
              </div>
            </div>
          )}

          {/* ================= AUTH / OFFLINE STATUS NOTICE ================= */}
          {!isAuthenticated && (
            <div className="px-3.5 py-2.5 bg-tertiary-fixed dark:bg-[#2a2417] border-b border-tertiary-fixed-dim dark:border-[#4e4228] text-on-tertiary-fixed dark:text-[#f5e8cc] flex items-center justify-between gap-2 text-xs shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Lock className="w-3.5 h-3.5 shrink-0 text-primary dark:text-[#b6e889]" aria-hidden="true" />
                <span className="truncate font-medium">
                  {isOfflineMode
                    ? 'Offline mode — live RationAI requires Supabase Auth.'
                    : 'Sign in with your registered account to chat with live RationAI.'}
                </span>
              </div>
              {onOpenAuth && !isOfflineMode && (
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onOpenAuth();
                  }}
                  className="px-2.5 py-1 rounded-md bg-primary-container text-on-primary-fixed font-label-caps-sm text-[10px] font-bold uppercase tracking-wider shrink-0 hover:bg-primary-fixed-dim transition-colors"
                >
                  Sign In
                </button>
              )}
            </div>
          )}

          {/* ================= BODY: HISTORY VIEW OR CONVERSATION LOG ================= */}
          {isHistoryOpen ? (
            <div
              role="region"
              aria-label="Saved conversation history"
              className="flex-1 overflow-y-auto p-4 space-y-4 bg-surface dark:bg-[#0b0d0a] min-h-0 animate-fade-in"
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setIsHistoryOpen(false)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:text-on-surface transition-colors py-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Back to Chat</span>
                </button>

                <button
                  type="button"
                  onClick={handleNewChat}
                  disabled={isTyping}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-container text-on-primary-fixed text-[11px] font-bold uppercase tracking-wider hover:bg-primary-fixed-dim transition-colors disabled:opacity-40"
                >
                  <SquarePen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>New Chat</span>
                </button>
              </div>

              <div className="space-y-2">
                <div className="font-label-caps-sm text-[10px] uppercase tracking-widest text-outline">
                  Current Conversation
                </div>
                {hasUserTurns(messages) ? (
                  <button
                    type="button"
                    onClick={() => setIsHistoryOpen(false)}
                    className="w-full text-left p-3.5 rounded-xl bg-surface-container-lowest dark:bg-[#161a14] border border-primary/40 dark:border-[#8fc75c]/45 hover:border-primary transition-colors space-y-1 shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-headline-sm text-[13px] font-bold text-on-surface truncate">
                        {deriveConversationTitle(messages)}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-primary-container/20 text-primary dark:text-[#b6e889] font-label-caps-sm text-[9px] font-bold uppercase shrink-0">
                        Active
                      </span>
                    </div>
                    <p className="font-body-sm text-[11.5px] text-secondary truncate">
                      {messages.filter((m) => m.id !== 'msg_0').length} messages · Tap to resume
                    </p>
                  </button>
                ) : (
                  <div className="p-4 rounded-xl bg-surface-container-low dark:bg-[#141812] border border-surface-variant dark:border-[#272f23] text-xs text-secondary">
                    No messages in the current session yet.
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-label-caps-sm text-[10px] uppercase tracking-widest text-outline">
                    Previous Sessions ({archivedThreads.length})
                  </span>
                  {savedHistoryCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(true)}
                      className="text-[11px] font-semibold text-error hover:underline"
                    >
                      Clear All
                    </button>
                  )}
                </div>

                {archivedThreads.length === 0 ? (
                  <div className="p-6 rounded-xl bg-surface-container-low dark:bg-[#141812] border border-surface-variant dark:border-[#272f23] text-center space-y-2">
                    <MessageSquare className="w-5 h-5 mx-auto text-outline" aria-hidden="true" />
                    <div className="font-headline-sm text-xs font-semibold text-on-surface">
                      No saved previous threads yet
                    </div>
                    <p className="font-body-sm text-[11px] text-secondary max-w-[260px] mx-auto leading-relaxed">
                      Start a new chat anytime—your previous RationAI discussions stay organized here for {firstName}.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {archivedThreads.map((thread) => (
                      <div
                        key={thread.id}
                        className="group flex items-stretch gap-1 rounded-xl bg-surface-container-lowest dark:bg-[#161a14] border border-surface-variant dark:border-[#283124] hover:border-outline dark:hover:border-[#4b5a43] transition-colors overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() => handleResumeThread(thread)}
                          className="flex-1 text-left p-3 min-w-0 space-y-1"
                        >
                          <div className="font-headline-sm text-[13px] font-bold text-on-surface truncate">
                            {thread.title}
                          </div>
                          {thread.preview && (
                            <p className="font-body-sm text-[11px] text-secondary truncate">
                              {thread.preview}
                            </p>
                          )}
                          <div className="font-label-caps-sm text-[10px] text-outline tabular-nums">
                            {thread.turnCount || Math.ceil(thread.messages.length / 2)} turns
                            {thread.updatedAt ? ` · ${formatThreadTimestamp(thread.updatedAt)}` : ''}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteThread(thread.id)}
                          aria-label={`Delete conversation ${thread.title}`}
                          title="Delete conversation"
                          className="px-3 text-outline hover:text-error hover:bg-error-container/30 dark:hover:bg-[#2c1515] transition-colors flex items-center justify-center shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div
              role="log"
              aria-live="polite"
              aria-relevant="additions text"
              aria-atomic="false"
              aria-label="Conversation history"
              className="flex-1 p-4 overflow-y-auto space-y-4 overscroll-contain bg-surface dark:bg-[#0b0d0a] text-on-surface min-h-0"
            >
              {/* Welcome State for Empty / Fresh Conversations */}
              {showWelcomeScreen && (
                <div className="space-y-4 pt-1 animate-fade-in">
                  <div className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-[#151913] border border-surface-variant dark:border-[#293225] shadow-sm space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl overflow-hidden border border-primary/35 dark:border-[#8fc75c]/45 bg-[#141614] p-0.5 shrink-0">
                        <img src={rationAiLogo} alt="" aria-hidden="true" className="w-full h-full object-cover rounded-lg" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-headline-sm text-[15px] font-bold text-on-surface">
                          Hello{firstName && firstName !== 'You' ? `, ${firstName}` : ''}
                        </h3>
                        <p className="font-body-sm text-[12px] text-secondary">
                          {RATION_AI_IDENTITY.role}
                        </p>
                      </div>
                    </div>

                    <p className="font-body-sm text-[13px] text-on-surface/90 leading-relaxed">
                      {messages[0]?.text || RATION_AI_IDENTITY.greeting}
                    </p>

                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {Number(user?.weight) > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-surface-container-low dark:bg-[#1d231a] border border-surface-variant dark:border-[#2e3829] font-label-caps-sm text-[10px] text-secondary tabular-nums">
                          Weight: {user.weight} kg
                        </span>
                      )}
                      {macroTargets?.protein > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-surface-container-low dark:bg-[#1d231a] border border-surface-variant dark:border-[#2e3829] font-label-caps-sm text-[10px] text-secondary tabular-nums">
                          Target: {macroTargets.protein}g P · {macroTargets.calories} kcal
                        </span>
                      )}
                      {weighInHistory.length > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-surface-container-low dark:bg-[#1d231a] border border-surface-variant dark:border-[#2e3829] font-label-caps-sm text-[10px] text-secondary tabular-nums">
                          {weighInHistory.length} weigh-ins logged
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Starter Prompt Grid */}
                  <div className="space-y-2">
                    <div className="font-label-caps-sm text-[10px] uppercase tracking-widest text-outline px-0.5">
                      Try Asking
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" role="group" aria-label="Suggested starter questions">
                      {QUICK_TACTICAL_PROMPTS.map((promptText, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleSendMessage(promptText)}
                          className="group text-left p-2.5 rounded-xl bg-surface-container-lowest dark:bg-[#151913] hover:bg-surface-container-low dark:hover:bg-[#1c2219] border border-surface-variant dark:border-[#2a3326] hover:border-primary/60 dark:hover:border-[#8fc75c]/55 transition-all duration-150 flex items-center justify-between gap-2 min-h-[42px]"
                        >
                          <span className="font-body-sm text-[12px] font-medium text-on-surface group-hover:text-primary dark:group-hover:text-[#b6e889] leading-snug">
                            {promptText}
                          </span>
                          <ArrowUpRight className="w-3.5 h-3.5 text-outline group-hover:text-primary dark:group-hover:text-[#b6e889] shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transform-none" aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Active Conversation Message Timeline */}
              {conversationMessages.map((msg) => {
                const isBot = msg.sender === 'assistant';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isBot ? 'items-start' : 'items-end'} space-y-1 animate-fade-in`}
                  >
                    <div
                      className={`flex items-center gap-2 font-label-caps-sm text-[10px] px-0.5 ${
                        isBot ? 'text-primary dark:text-[#94ce60]' : 'text-secondary dark:text-[#b3bea6]'
                      }`}
                    >
                      {isBot && (
                        <span className="w-5 h-5 rounded-md overflow-hidden border border-primary/35 dark:border-[#8fc75c]/40 bg-[#141614] inline-flex items-center justify-center shrink-0">
                          <img src={rationAiLogo} alt="" aria-hidden="true" className="w-full h-full object-cover" />
                        </span>
                      )}
                      <span className="font-bold uppercase tracking-wider">
                        {isBot ? 'RationAI' : firstName}
                      </span>
                      {msg.timestamp && (
                        <span className="text-outline tabular-nums">· {msg.timestamp}</span>
                      )}
                      {isBot && (
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(msg.id, msg.text)}
                          aria-label="Copy AI response"
                          title="Copy response"
                          className="p-0.5 rounded text-outline hover:text-on-surface transition-colors"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3 h-3 text-primary dark:text-[#94ce60]" aria-hidden="true" />
                          ) : (
                            <Copy className="w-3 h-3" aria-hidden="true" />
                          )}
                        </button>
                      )}
                    </div>

                    <div
                      className={`px-3.5 py-2.5 rounded-2xl text-[13.5px] leading-relaxed shadow-sm ${
                        isBot
                          ? 'max-w-[92%] bg-surface-container-lowest dark:bg-[#161a14] border border-surface-variant dark:border-[#2a3325] text-on-surface dark:text-[#eef2e8] rounded-tl-md'
                          : 'max-w-[85%] bg-secondary-container/85 dark:bg-[#233219] border border-primary/30 dark:border-[#7eb94c]/45 text-on-surface dark:text-[#f2f7ec] rounded-tr-md'
                      }`}
                    >
                      {isBot && Array.isArray(msg.actionLogs) && msg.actionLogs.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mb-2" data-testid="rationai-action-badges">
                          {msg.actionLogs.map((log, lIdx) => {
                            const badgeStyle = !log.ok || log.operation === 'error'
                              ? 'bg-error-container/75 text-on-error-container border-error/35 dark:bg-[#2c1515] dark:text-[#fecaca]'
                              : log.operation === 'pending'
                                ? 'bg-tertiary-fixed/85 text-on-tertiary-fixed border-tertiary/35 dark:bg-[#2a2417] dark:text-[#f5e8cc]'
                                : log.operation === 'read'
                                  ? 'bg-surface-container text-secondary border-surface-variant dark:bg-[#1d231a] dark:text-[#b3bea6] dark:border-[#2e3829]'
                                  : 'bg-primary/15 text-primary border-primary/30 dark:bg-[#1d2a16] dark:text-[#b6e889] dark:border-[#6da83d]/45';
                            const opLabel =
                              !log.ok || log.operation === 'error'
                                ? 'Failed'
                                : log.operation === 'create'
                                  ? 'Saved'
                                  : log.operation === 'update'
                                    ? 'Updated'
                                    : log.operation === 'delete'
                                      ? 'Deleted'
                                      : log.operation === 'pending'
                                        ? 'Confirm Needed'
                                        : log.operation === 'cancelled'
                                          ? 'Cancelled'
                                          : 'Synced Read';
                            return (
                              <span
                                key={`${msg.id}_act_${lIdx}`}
                                title={log.summary}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold tracking-wide ${badgeStyle}`}
                              >
                                {log.ok && log.operation !== 'pending' && log.operation !== 'cancelled' ? (
                                  <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                                ) : log.operation === 'pending' ? (
                                  <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                                ) : (
                                  <Database className="w-3 h-3 shrink-0" aria-hidden="true" />
                                )}
                                <span className="truncate max-w-[230px]">{opLabel}: {log.summary}</span>
                              </span>
                            );
                          })}
                        </div>
                      )}
                      {isBot ? (
                        <ChatMarkdown text={msg.text} />
                      ) : (
                        <div className="whitespace-pre-wrap break-words">{msg.text}</div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Pending Confirmation Bar */}
              {pendingAction && !isTyping && (
                <div
                  role="region"
                  aria-label="Pending database action confirmation"
                  data-testid="rationai-pending-card"
                  className="p-3 rounded-xl bg-surface-container-low dark:bg-[#181f15] border border-primary/40 dark:border-[#8fc75c]/45 text-xs space-y-2.5 animate-fade-in shadow-sm"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-primary dark:text-[#b6e889] shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="font-label-caps-sm text-[10px] uppercase tracking-wider font-bold text-primary dark:text-[#b6e889]">
                        {pendingAction.confirmationType === 'delete' ? 'Confirm Deletion' : 'Confirm Update'}
                      </div>
                      <p className="text-[12px] font-medium text-on-surface dark:text-[#eef2e8] mt-0.5">
                        {pendingAction.summary}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="rationai-confirm-action"
                      onClick={handleConfirmPendingAction}
                      className="px-3 py-1.5 rounded-lg bg-primary-container text-on-primary-fixed font-bold text-[11px] uppercase tracking-wider hover:opacity-90 transition-opacity"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      data-testid="rationai-cancel-action"
                      onClick={handleCancelPendingAction}
                      className="px-3 py-1.5 rounded-lg bg-surface-container-lowest dark:bg-[#1f261c] border border-surface-variant dark:border-[#394234] text-on-surface font-semibold text-[11px] hover:bg-surface-container transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Typing / Loading Indicator */}
              {isTyping && (
                <div className="flex items-start gap-2.5 py-1 animate-fade-in" aria-live="polite">
                  <div className="w-6 h-6 rounded-lg overflow-hidden border border-primary/35 dark:border-[#8fc75c]/40 bg-[#141614] shrink-0 mt-0.5">
                    <img src={rationAiLogo} alt="" aria-hidden="true" className="w-full h-full object-cover" />
                  </div>
                  <div className="px-3.5 py-2.5 bg-surface-container-lowest dark:bg-[#161a14] border border-surface-variant dark:border-[#2a3325] rounded-2xl rounded-tl-md text-primary dark:text-[#a4d578] text-xs font-medium flex items-center gap-2.5 shadow-sm">
                    <span className="flex items-center gap-1" aria-hidden="true">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary dark:bg-[#a4d578] animate-pulse motion-reduce:animate-none" />
                      <span className="w-1.5 h-1.5 rounded-full bg-primary dark:bg-[#a4d578] animate-pulse [animation-delay:150ms] motion-reduce:animate-none" />
                      <span className="w-1.5 h-1.5 rounded-full bg-primary dark:bg-[#a4d578] animate-pulse [animation-delay:300ms] motion-reduce:animate-none" />
                    </span>
                    <span>RationAI is thinking...</span>
                  </div>
                </div>
              )}

              {/* Structured Error & Retry Card */}
              {errorState && !isTyping && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-error-container dark:bg-[#2c1515] border border-error/40 dark:border-[#f87171]/40 text-on-error-container dark:text-[#fecaca] text-xs space-y-2.5 animate-fade-in"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-error dark:text-[#f87171]" aria-hidden="true" />
                    <div className="space-y-0.5 min-w-0">
                      <div className="font-semibold">{errorState.message}</div>
                      {errorState.retryAfterSeconds ? (
                        <div className="text-[11px] opacity-85">
                          Suggested wait: ~{errorState.retryAfterSeconds}s
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-0.5">
                    {errorState.retryable && lastSubmittedMessages && (
                      <button
                        type="button"
                        onClick={handleRetry}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-lowest dark:bg-[#1a1f18] text-on-surface dark:text-[#f1f2eb] border border-surface-variant dark:border-[#394234] hover:border-primary dark:hover:border-[#94ce60] text-[11px] font-semibold transition-colors"
                      >
                        <RefreshCw className="w-3 h-3 text-primary dark:text-[#94ce60]" aria-hidden="true" />
                        <span>Retry</span>
                      </button>
                    )}
                    {(errorState.code === 'AUTH_REQUIRED' || errorState.code === 'AUTH_INVALID') && onOpenAuth && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsOpen(false);
                          onOpenAuth();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-container text-on-primary-fixed text-[11px] font-bold uppercase tracking-wider hover:bg-primary-fixed-dim transition-colors"
                      >
                        <Lock className="w-3 h-3" aria-hidden="true" />
                        <span>Sign In</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setErrorState(null)}
                      className="ml-auto text-[11px] font-medium opacity-75 hover:opacity-100 px-2 py-1"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}

          {/* ================= CHAT COMPOSER (ENTER TO SEND, SHIFT+ENTER NEWLINE) ================= */}
          {!isHistoryOpen && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="p-3 bg-surface-container-lowest dark:bg-[#121511] border-t border-surface-variant dark:border-[#2a3226] shrink-0 space-y-1.5"
            >
              <label htmlFor="rationai-message-input" className="sr-only">
                Message RationAI in English, Hindi, or Hinglish
              </label>
              <div className="flex items-end gap-2 bg-surface-container-low dark:bg-[#0b0d0a] border border-outline-variant/70 dark:border-[#343f2f] focus-within:border-primary dark:focus-within:border-[#94ce60] focus-within:ring-2 focus-within:ring-primary/15 dark:focus-within:ring-[#94ce60]/15 rounded-xl p-1.5 transition-all">
                <textarea
                  id="rationai-message-input"
                  ref={inputRef}
                  rows={1}
                  maxLength={1500}
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent?.isComposing) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  placeholder="Ask RationAI in English, Hindi, or Hinglish..."
                  className="flex-1 resize-none bg-transparent px-2.5 py-1.5 text-[13px] text-on-surface dark:text-[#f1f2eb] placeholder:text-outline dark:placeholder:text-[#86907e] focus:outline-none font-normal leading-snug max-h-[120px] overflow-y-auto min-h-[34px]"
                />

                <button
                  type="submit"
                  disabled={!inputMessage.trim() || isTyping}
                  aria-label="Send message"
                  className="bg-primary-container hover:bg-primary-fixed-dim disabled:opacity-35 disabled:cursor-not-allowed text-on-primary-fixed p-2 rounded-lg font-bold transition-all flex items-center justify-center shrink-0 min-w-[36px] min-h-[36px]"
                >
                  {isTyping ? (
                    <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  ) : (
                    <Send className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>

              <div className="hidden sm:flex items-center justify-between px-1 text-[10px] text-outline dark:text-[#86907e]">
                <span>Enter to send · Shift + Enter for new line</span>
                {inputMessage.length >= 1200 ? (
                  <span className="font-mono tabular-nums text-tertiary dark:text-[#d6bd8a]">
                    {inputMessage.length}/1500
                  </span>
                ) : (
                  <span className="font-label-caps-sm uppercase tracking-wider">Context-Aware</span>
                )}
              </div>
            </form>
          )}
        </div>
      )}
    </>
  );
}
