'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useAuth } from '@/lib/auth-context';
import { api, type FocusSession, type StartFocusInput } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { CircularProgress } from '@/components/ui/Progress';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { PlayIcon, PauseIcon, StopIcon, ForwardIcon, BackwardIcon, ClockIcon, XMarkIcon, CheckCircleIcon } from '@heroicons/react/24/outline';
import { useToast } from '@/components/ui/Toast';
import { cn, formatDuration, generateIdempotencyKey } from '@/lib/utils';

const FOCUS_MINUTES_OPTIONS = [5, 10, 15, 25, 45, 60, 90, 120] as const;
const BREAK_MINUTES_OPTIONS = [0, 5, 10, 15, 30] as const;

export default function FocusPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [activeSession, setActiveSession] = useState<FocusSession | null>(null);
  const [history, setHistory] = useState<FocusSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [mutating, setMutating] = useState<string | null>(null);
  const [showStartModal, setShowStartModal] = useState(false);
  const [formData, setFormData] = useState<StartFocusInput>({
    focusMinutes: 25,
    breakMinutes: 5,
    roomId: null,
  });
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [isBreak, setIsBreak] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sessionVersionRef = useRef(0);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (activeSession) {
      const endTime = isBreak
        ? new Date(activeSession.breakEndsAt!).getTime()
        : new Date(activeSession.endsAt).getTime();
      const now = Date.now();
      const remaining = Math.max(0, Math.ceil((endTime - now) / 1000));
      setTimeRemaining(remaining);

      intervalRef.current = setInterval(() => {
        setTimeRemaining((prev) => {
          if (prev <= 1) {
            if (intervalRef.current) clearInterval(intervalRef.current);
            if (!isBreak && activeSession.status === 'running') {
              setIsBreak(true);
              const breakEndsAt = new Date(activeSession.breakEndsAt!).getTime();
              const newRemaining = Math.max(0, Math.ceil((breakEndsAt - Date.now()) / 1000));
              setTimeout(() => setTimeRemaining(newRemaining), 0);
            } else {
              loadData();
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => {
        if (intervalRef.current) clearInterval(intervalRef.current);
      };
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
      setTimeRemaining(0);
      setIsBreak(false);
    }
  }, [activeSession, isBreak]);

  const loadData = async () => {
    try {
      const [sessionData, historyData] = await Promise.all([
        api.focus.getActive(),
        api.focus.history(10),
      ]);
      setActiveSession(sessionData.session);
      // History items have fewer fields than FocusSession - use unknown first then cast
      setHistory(historyData.items as unknown as FocusSession[]);
      sessionVersionRef.current = sessionData.session?.version ?? 0;
    } catch (err) {
      console.error('Failed to load focus data:', err);
      addToast({ type: 'error', title: 'Failed to load', message: 'Could not load focus data.' });
    } finally {
      setLoading(false);
    }
  };

  const handleStart = async () => {
    setStarting(true);
    try {
      const idempotencyKey = generateIdempotencyKey();
      const session = await api.focus.start(formData, idempotencyKey);
      setActiveSession(session);
      sessionVersionRef.current = session.version;
      setShowStartModal(false);
      addToast({ type: 'success', title: 'Session started!', message: 'Stay focused!' });
    } catch (err: unknown) {
      const apiError = err as { code?: string; message?: string };
      if (apiError.code === 'TOO_MANY_OPEN_SESSIONS') {
        addToast({ type: 'error', title: 'Session already active', message: 'You already have an active focus session.' });
      } else if (apiError.code === 'IDEMPOTENCY_KEY_REUSED') {
        addToast({ type: 'error', title: 'Duplicate request', message: 'This session was already started.' });
      } else if (apiError.code === 'VALIDATION_FAILED') {
        addToast({ type: 'error', title: 'Invalid input', message: apiError.message ?? 'Please check your settings.' });
      } else {
        addToast({ type: 'error', title: 'Failed to start', message: apiError.message ?? 'Please try again.' });
      }
    } finally {
      setStarting(false);
    }
  };

  const handlePause = async () => {
    if (!activeSession) return;
    setMutating('pause');
    try {
      const session = await api.focus.pause(activeSession.id, sessionVersionRef.current);
      setActiveSession(session);
      sessionVersionRef.current = session.version;
      addToast({ type: 'info', title: 'Paused', message: 'Take a breather.' });
    } catch (err) {
      addToast({ type: 'error', title: 'Failed to pause', message: 'Please try again.' });
    } finally {
      setMutating(null);
    }
  };

  const handleResume = async () => {
    if (!activeSession) return;
    setMutating('resume');
    try {
      const session = await api.focus.resume(activeSession.id, sessionVersionRef.current);
      setActiveSession(session);
      sessionVersionRef.current = session.version;
      addToast({ type: 'success', title: 'Resumed', message: 'Back to focus!' });
    } catch (err) {
      addToast({ type: 'error', title: 'Failed to resume', message: 'Please try again.' });
    } finally {
      setMutating(null);
    }
  };

  const handleEnd = async () => {
    if (!activeSession) return;
    setMutating('end');
    try {
      await api.focus.end(activeSession.id, sessionVersionRef.current);
      setActiveSession(null);
      setIsBreak(false);
      loadData();
      addToast({ type: 'success', title: 'Session complete!', message: 'Great work!' });
    } catch (err) {
      addToast({ type: 'error', title: 'Failed to end', message: 'Please try again.' });
    } finally {
      setMutating(null);
    }
  };

  const handleCancel = async () => {
    if (!activeSession) return;
    setMutating('cancel');
    try {
      await api.focus.end(activeSession.id, sessionVersionRef.current);
      setActiveSession(null);
      setIsBreak(false);
      loadData();
      addToast({ type: 'warning', title: 'Session cancelled', message: 'No problem, try again later.' });
    } catch (err) {
      addToast({ type: 'error', title: 'Failed to cancel', message: 'Please try again.' });
    } finally {
      setMutating(null);
    }
  };

  const progress = activeSession
    ? isBreak
      ? Math.max(0, 100 - (timeRemaining / (activeSession.breakDurationS || 1)) * 100)
      : Math.max(0, 100 - (timeRemaining / activeSession.focusDurationS) * 100)
    : 0;

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <Card className="h-80" />
        <Card className="h-64" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-space-900 dark:text-white">Focus Timer</h1>
          <p className="text-space-500 dark:text-space-400">Start a session and dive into deep work</p>
        </div>
        {!activeSession && (
          <Button size="lg" onClick={() => setShowStartModal(true)}>
            <PlayIcon className="h-4 w-4" />
            Start Session
          </Button>
        )}
      </div>

      {activeSession ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardContent className="p-8">
              <div className="flex flex-col items-center justify-center">
                <div className="relative mb-8">
                  <CircularProgress
                    value={progress}
                    max={100}
                    size={200}
                    strokeWidth={8}
                    showLabel={false}
                    variant={isBreak ? 'success' : 'default'}
                  />
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <div className="font-mono text-5xl font-bold text-space-900 dark:text-white">
                      {formatDuration(timeRemaining)}
                    </div>
                    <Badge variant={isBreak ? 'success' : 'info'} className="mt-2 text-sm px-3 py-1">
                      {isBreak ? 'Break Time' : 'Focus Time'}
                    </Badge>
                  </div>
                </div>

                <div className="flex items-center gap-8 w-full max-w-md justify-center">
                  <div className="text-center">
                    <p className="text-sm text-space-500 dark:text-space-400">Focus</p>
                    <p className="font-mono text-xl font-medium text-space-900 dark:text-white">
                      {formatDuration(activeSession.focusDurationS)}
                    </p>
                  </div>
                  <div className="w-px h-12 bg-space-200 dark:bg-space-700" />
                  <div className="text-center">
                    <p className="text-sm text-space-500 dark:text-space-400">Break</p>
                    <p className="font-mono text-xl font-medium text-space-900 dark:text-white">
                      {formatDuration(activeSession.breakDurationS)}
                    </p>
                  </div>
                </div>

                <div className="mt-8 flex items-center gap-4">
                  {activeSession.status === 'running' ? (
                    <>
                      <Button variant="secondary" size="lg" onClick={handlePause} disabled={mutating === 'pause'}>
                        <PauseIcon className="h-5 w-5" />
                        Pause
                      </Button>
                      <Button variant="danger" size="lg" onClick={handleCancel} disabled={mutating === 'cancel'}>
                        <XMarkIcon className="h-5 w-5" />
                        Cancel
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button variant="primary" size="lg" onClick={handleResume} disabled={mutating === 'resume'}>
                        <PlayIcon className="h-5 w-5" />
                        Resume
                      </Button>
                      <Button variant="danger" size="lg" onClick={handleCancel} disabled={mutating === 'cancel'}>
                        <XMarkIcon className="h-5 w-5" />
                        Cancel
                      </Button>
                    </>
                  )}
                  <Button variant="ghost" size="lg" onClick={handleEnd} disabled={mutating === 'end'}>
                    <CheckCircleIcon className="h-5 w-5" />
                    Complete
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Session Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3 p-3 rounded-lg bg-space-50 dark:bg-space-800/50">
                <div className="h-10 w-10 rounded-lg bg-accent-100 dark:bg-accent-900/30 flex items-center justify-center">
                  <ClockIcon className="h-5 w-5 text-accent-500" />
                </div>
                <div>
                  <p className="text-sm text-space-500 dark:text-space-400">Status</p>
                  <p className="font-medium text-space-900 dark:text-white capitalize">{activeSession.status}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-lg bg-space-50 dark:bg-space-800/50">
                <div className="h-10 w-10 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                  <span className="text-blue-500 text-xs">Focus</span>
                </div>
                <div>
                  <p className="text-sm text-space-500 dark:text-space-400">Status</p>
                  <Badge variant={activeSession.status === 'running' ? 'success' : activeSession.status === 'paused' ? 'warning' : 'info'}>
                    {activeSession.status}
                  </Badge>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-lg bg-space-50 dark:bg-space-800/50">
                <div className="h-10 w-10 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                  <ClockIcon className="h-5 w-5 text-purple-500" />
                </div>
                <div>
                  <p className="text-sm text-space-500 dark:text-space-400">Version</p>
                  <p className="font-mono text-space-900 dark:text-white">{activeSession.version}</p>
                </div>
              </div>

              <div className="pt-4 border-t border-space-200 dark:border-space-700">
                <p className="text-sm text-space-500 dark:text-space-400">
                  Solo sessions are private to you. Room sessions (coming soon) are shared with others.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Recent Sessions</CardTitle>
          </CardHeader>
          <CardContent>
            {history.length > 0 ? (
              <div className="space-y-3">
                {history.map((session) => (
                  <div
                    key={session.id}
                    className="flex items-center justify-between p-4 rounded-lg border border-space-200 dark:border-space-700 hover:bg-space-50 dark:hover:bg-space-800/50 transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div className={cn(
                        'h-10 w-10 rounded-lg flex items-center justify-center',
                        session.status === 'completed' ? 'bg-success-100 dark:bg-success-900/30' : 'bg-red-100 dark:bg-red-900/30'
                      )}>
                        {session.status === 'completed' ? (
                          <CheckCircleIcon className="h-5 w-5 text-success-500" />
                        ) : (
                          <XMarkIcon className="h-5 w-5 text-red-500" />
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-space-900 dark:text-white">
                          {session.status === 'completed' ? 'Completed' : 'Cancelled'}
                        </p>
                        <p className="text-sm text-space-500 dark:text-space-400">
                          {formatDuration(session.focusDurationS)} focus • {formatDuration(session.breakDurationS)} break
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-space-900 dark:text-white">
                        {session.creditedFocusS !== null ? formatDuration(session.creditedFocusS) : '—'}
                      </p>
                      <p className="text-xs text-space-500 dark:text-space-400">
                        {new Date(session.startedAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <ClockIcon className="h-12 w-12 text-space-300 dark:text-space-600 mx-auto mb-3" />
                <p className="text-space-500 dark:text-space-400">No sessions yet</p>
                <p className="text-sm text-space-400 dark:text-space-500 mt-1">Start your first focus session to see history</p>
                <Button className="mt-4" onClick={() => setShowStartModal(true)}>
                  <PlayIcon className="h-4 w-4" />
                  Start First Session
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Modal
        isOpen={showStartModal}
        onClose={() => setShowStartModal(false)}
        title="Start Focus Session"
        size="md"
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="focusMinutes" className="label">Focus Duration (minutes)</label>
            <select
              id="focusMinutes"
              value={formData.focusMinutes}
              onChange={(e) => setFormData({ ...formData, focusMinutes: parseInt(e.target.value) as 5 | 10 | 15 | 25 | 45 | 60 | 90 | 120 })}
              className="input"
            >
              {FOCUS_MINUTES_OPTIONS.map((m) => (
                <option key={m} value={m}>{m} min</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="breakMinutes" className="label">Break Duration (minutes)</label>
            <select
              id="breakMinutes"
              value={formData.breakMinutes}
              onChange={(e) => setFormData({ ...formData, breakMinutes: parseInt(e.target.value) as 0 | 5 | 10 | 15 | 30 })}
              className="input"
            >
              {BREAK_MINUTES_OPTIONS.map((m) => (
                <option key={m} value={m}>{m === 0 ? 'No break' : `${m} min`}</option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setShowStartModal(false)}>
              Cancel
            </Button>
            <Button onClick={handleStart} loading={starting}>
              <PlayIcon className="h-4 w-4" />
              Start Session
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}