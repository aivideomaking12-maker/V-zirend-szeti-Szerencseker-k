import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { TopicId, Question, GameAnswer, GameRecord, GameSettings, DailySummary } from './types';
import { FortuneWheel } from './components/FortuneWheel';
import { QuizCard } from './components/QuizCard';
import { ResultsScreen } from './components/ResultsScreen';
import { AdminPanel } from './components/AdminPanel';
import { LiquidBackground } from './components/LiquidBackground';
import {
  loadQuestions,
  saveQuestions,
  resetQuestionsToDefault,
  loadSettings,
  saveSettings,
  saveGameRecord,
  getDailySummary,
  getTodayDateString,
  loadGameHistory,
} from './utils/storage';
import { Settings, Volume2, VolumeX } from 'lucide-react';

type GameStage = 'wheel' | 'quiz' | 'results';

export default function App() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [settings, setSettings] = useState<GameSettings>(loadSettings());
  // Az alkalmazás közvetlenül a szerencsekerékkel indul.
  const [stage, setStage] = useState<GameStage>('wheel');

  const [answers, setAnswers] = useState<GameAnswer[]>([]);
  const [activeQuestion, setActiveQuestion] = useState<Question | null>(null);
  const [completedRecord, setCompletedRecord] = useState<GameRecord | null>(null);

  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [adminInitialTab, setAdminInitialTab] = useState<'settings' | 'questions' | 'import' | 'stats'>('settings');

  const [dailySummary, setDailySummary] = useState<DailySummary>(getDailySummary());
  const [allTodayGames, setAllTodayGames] = useState<GameRecord[]>([]);

  const refreshDailyStats = useCallback(() => {
    const summary = getDailySummary();
    const history = loadGameHistory();
    const today = getTodayDateString();
    setDailySummary(summary);
    setAllTodayGames(history.filter((g) => g.dateStr === today));
  }, []);

  useEffect(() => {
    setQuestions(loadQuestions());
    refreshDailyStats();
  }, [refreshDailyStats]);

  const handleSaveSettings = (newSettings: GameSettings) => {
    setSettings(newSettings);
    saveSettings(newSettings);
  };

  const handleToggleSound = () => {
    handleSaveSettings({ ...settings, soundEnabled: !settings.soundEnabled });
  };

  const handleUpdateQuestions = (updated: Question[]) => {
    setQuestions(updated);
    saveQuestions(updated);
  };

  const handleResetQuestions = () => {
    setQuestions(resetQuestionsToDefault());
  };

  const handleOpenAdmin = (tab: 'settings' | 'questions' | 'import' | 'stats' = 'settings') => {
    setAdminInitialTab(tab);
    setIsAdminOpen(true);
  };

  const usedQuestionIds = useMemo(
    () => new Set(answers.map((answer) => answer.questionId)),
    [answers]
  );

  const availableTopicIds = useMemo(() => {
    const topicsWithUnusedQuestions = new Set(
      questions
        .filter((question) => !usedQuestionIds.has(question.id))
        .map((question) => question.topicId)
    );
    return Array.from(topicsWithUnusedQuestions);
  }, [questions, usedQuestionIds]);

  const handleSelectTopicFromWheel = (topicId: TopicId) => {
    const unusedCandidates = questions.filter(
      (question) => question.topicId === topicId && !usedQuestionIds.has(question.id)
    );
    // Normál játékmenetben minden 3/5 kérdéses fordulóban van elegendő kérdés.
    // Ha az admin egy témakör kérdéseit időközben törölte, nem választunk más témából.
    const candidates = unusedCandidates.length > 0
      ? unusedCandidates
      : questions.filter((question) => question.topicId === topicId);

    if (candidates.length === 0) return;

    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    setActiveQuestion(chosen);
    setStage('quiz');
  };

  const handleAnswerSubmit = (answer: GameAnswer) => {
    const updatedAnswers = [...answers, answer];
    setAnswers(updatedAnswers);

    if (updatedAnswers.length >= settings.questionCount) {
      const score = updatedAnswers.filter((item) => item.isCorrect).length;
      const total = updatedAnswers.length;
      const percentage = Math.round((score / total) * 100);
      const record: GameRecord = {
        id: `game_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        timestamp: Date.now(),
        dateStr: getTodayDateString(),
        totalQuestions: total,
        score,
        percentage,
        passed: percentage >= 80,
        answers: updatedAnswers,
      };

      saveGameRecord(record);
      setCompletedRecord(record);
      refreshDailyStats();
      setStage('results');
      setActiveQuestion(null);
    } else {
      setActiveQuestion(null);
      setStage('wheel');
    }
  };

  const handleRestartGame = () => {
    setAnswers([]);
    setActiveQuestion(null);
    setCompletedRecord(null);
    setStage('wheel');
  };

  return (
    <div className="relative h-[100dvh] min-h-0 text-slate-800 flex flex-col font-sans selection:bg-amber-400 selection:text-slate-900 overflow-hidden">
      <LiquidBackground />

      {/* A felső sáv nem része a görgethető tartalomnak: a cím ezért akkor is
          a képernyő tetején marad, amikor a kerék alatti tartalmat görgetjük. */}
      <nav className="relative z-20 w-full flex-none min-h-[76px] sm:min-h-[88px] px-4 sm:px-8 py-3 sm:py-4 flex items-center justify-end pointer-events-auto">
        {stage === 'wheel' && (
          <div
            id="fortune-wheel-home-brand"
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center gap-2 sm:gap-3 rounded-2xl bg-white/90 backdrop-blur-md border border-sky-100 px-2.5 py-2 sm:px-5 sm:py-3 shadow-xl shadow-sky-900/15 max-w-[calc(100%-7.5rem)]"
          >
            <img
              src="/logo.png"
              alt="Rendőrségi logó"
              className="w-8 h-8 sm:w-12 sm:h-12 object-contain shrink-0"
            />
            <h1 className="flex flex-col items-center justify-center text-center leading-[0.98] whitespace-nowrap">
              <span className="text-sm sm:text-2xl md:text-3xl font-black tracking-wide text-sky-700 drop-shadow-sm">
                Vízirendészeti
              </span>
              <span className="text-base sm:text-3xl md:text-4xl font-black tracking-tight text-amber-600 drop-shadow-sm">
                Szerencsekerék
              </span>
            </h1>
          </div>
        )}
        <div className="relative z-10 flex items-center gap-2">
          <button
            id="global-sound-toggle-btn"
            onClick={handleToggleSound}
            className="p-2.5 rounded-2xl bg-white/80 hover:bg-white text-slate-600 hover:text-slate-900 border border-white/80 shadow-md shadow-sky-500/10 backdrop-blur-md transition-all transform hover:scale-105 active:scale-95"
            title={settings.soundEnabled ? 'Hanghatások némítása' : 'Hanghatások bekapcsolása'}
            aria-label={settings.soundEnabled ? 'Hanghatások némítása' : 'Hanghatások bekapcsolása'}
          >
            {settings.soundEnabled ? (
              <Volume2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
          </button>

          <button
            id="open-admin-icon-btn"
            onClick={() => handleOpenAdmin('settings')}
            className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white/85 hover:bg-white text-slate-700 hover:text-sky-700 border border-white/80 shadow-md shadow-sky-500/10 backdrop-blur-md font-bold text-xs sm:text-sm transition-all transform hover:scale-105 active:scale-95 group"
            title="Beállítások és adminisztráció"
          >
            <Settings className="w-4 h-4 text-sky-600 group-hover:rotate-45 transition-transform" />
            <span className="hidden sm:inline">Beállítások</span>
          </button>
        </div>
      </nav>

      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col justify-start items-center py-2 sm:py-6">
        {stage === 'wheel' && (
          <FortuneWheel
            onSelectTopic={handleSelectTopicFromWheel}
            soundEnabled={settings.soundEnabled}
            availableTopicIds={availableTopicIds}
            questionIndex={answers.length}
            totalQuestions={settings.questionCount}
            currentScore={answers.filter((answer) => answer.isCorrect).length}
          />
        )}

        {stage === 'quiz' && activeQuestion && (
          <QuizCard
            question={activeQuestion}
            questionNumber={answers.length + 1}
            totalQuestions={settings.questionCount}
            soundEnabled={settings.soundEnabled}
            currentScore={answers.filter((answer) => answer.isCorrect).length}
            onAnswerSubmit={handleAnswerSubmit}
          />
        )}

        {stage === 'results' && completedRecord && (
          <ResultsScreen
            record={completedRecord}
            soundEnabled={settings.soundEnabled}
            onRestartGame={handleRestartGame}
          />
        )}
      </main>

      {isAdminOpen && (
        <AdminPanel
          initialTab={adminInitialTab}
          settings={settings}
          questions={questions}
          summary={dailySummary}
          allTodayGames={allTodayGames}
          onSaveSettings={handleSaveSettings}
          onUpdateQuestions={handleUpdateQuestions}
          onResetQuestions={handleResetQuestions}
          onRefreshStats={refreshDailyStats}
          onClose={() => setIsAdminOpen(false)}
        />
      )}

      <footer className="relative z-10 w-full flex-none py-2.5 px-4 text-center text-[11px] sm:text-xs text-slate-500 bg-white/40 backdrop-blur-sm border-t border-white/50">
        <span>Somogy Vármegyei Rendőr-főkapitányság • Vizirendészeti Szerencsekerék</span>
      </footer>
    </div>
  );
}
