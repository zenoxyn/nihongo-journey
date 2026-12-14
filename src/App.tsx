import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router';
import { AppLayout } from '@/src/components/AppLayout';
import { ErrorBoundary } from '@/src/components/ErrorBoundary';
import { AppProvider } from '@/src/context/AppContext';
import { ThemeProvider } from '@/src/theme';

const DashboardPage = lazy(() => import('@/src/pages/DashboardPage'));
const PathPage = lazy(() => import('@/src/pages/PathPage'));
const ModulePage = lazy(() => import('@/src/pages/ModulePage'));
const LessonPage = lazy(() => import('@/src/pages/LessonPage'));
const LessonFlashcardsPage = lazy(() => import('@/src/pages/LessonFlashcardsPage'));
const AttemptPage = lazy(() => import('@/src/pages/AttemptPage'));
const DictionaryPage = lazy(() => import('@/src/pages/DictionaryPage'));
const VocabularyDetailPage = lazy(() => import('@/src/pages/VocabularyDetailPage'));
const KanjiDetailPage = lazy(() => import('@/src/pages/KanjiDetailPage'));
const KanaPage = lazy(() => import('@/src/pages/KanaPage'));
const GrammarPage = lazy(() => import('@/src/pages/GrammarPage'));
const GrammarDetailPage = lazy(() => import('@/src/pages/GrammarDetailPage'));
const PersonalVocabularyPage = lazy(() => import('@/src/pages/PersonalVocabularyPage'));
const PersonalVocabularyFormPage = lazy(() => import('@/src/pages/PersonalVocabularyFormPage'));
const ReviewPage = lazy(() => import('@/src/pages/ReviewPage'));
const MistakesPage = lazy(() => import('@/src/pages/MistakesPage'));
const ConjugationPage = lazy(() => import('@/src/pages/ConjugationPage'));
const WeaknessDrillPage = lazy(() => import('@/src/pages/WeaknessDrillPage'));
const PlacementPage = lazy(() => import('@/src/pages/PlacementPage'));
const WritingSessionPage = lazy(() => import('@/src/pages/WritingSessionPage'));
const CheatSheetPage = lazy(() => import('@/src/pages/CheatSheetPage'));
const DictationPage = lazy(() => import('@/src/pages/DictationPage'));
const PracticePage = lazy(() => import('@/src/pages/PracticePage'));
const SimulatorPage = lazy(() => import('@/src/pages/SimulatorPage'));
const SimulatorDetailPage = lazy(() => import('@/src/pages/SimulatorDetailPage'));
const ProgressPage = lazy(() => import('@/src/pages/ProgressPage'));
const SettingsPage = lazy(() => import('@/src/pages/SettingsPage'));
const NotFoundPage = lazy(() => import('@/src/pages/NotFoundPage'));

function PageLoader({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div
          role="status"
          aria-live="polite"
          aria-busy="true"
          className="theme-card p-8 text-center text-sm text-[var(--color-muted)]"
        >
          Memuat halaman...
        </div>
      }
    >
      {children}
    </Suspense>
  );
}

const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <PageLoader><DashboardPage /></PageLoader> },
      { path: 'path', element: <PageLoader><PathPage /></PageLoader> },
      { path: 'modules/:moduleId', element: <PageLoader><ModulePage /></PageLoader> },
      { path: 'lessons/:lessonId', element: <PageLoader><LessonPage /></PageLoader> },
      {
        path: 'lessons/:lessonId/flashcards',
        element: <PageLoader><LessonFlashcardsPage /></PageLoader>,
      },
      {
        path: 'lessons/:lessonId/practice',
        element: <PageLoader><AttemptPage mode="practice" /></PageLoader>,
      },
      {
        path: 'lessons/:lessonId/evaluation',
        element: <PageLoader><AttemptPage mode="evaluation" /></PageLoader>,
      },
      { path: 'dictionary', element: <PageLoader><DictionaryPage /></PageLoader> },
      { path: 'vocabulary/:vocabId', element: <PageLoader><VocabularyDetailPage /></PageLoader> },
      { path: 'kanji', element: <Navigate to="/dictionary?tab=kanji" replace /> },
      { path: 'kanji/:kanjiId', element: <PageLoader><KanjiDetailPage /></PageLoader> },
      { path: 'kana', element: <PageLoader><KanaPage /></PageLoader> },
      { path: 'grammar', element: <PageLoader><GrammarPage /></PageLoader> },
      { path: 'grammar/cheat-sheet', element: <PageLoader><CheatSheetPage /></PageLoader> },
      { path: 'grammar/:grammarId', element: <PageLoader><GrammarDetailPage /></PageLoader> },
      { path: 'writing', element: <PageLoader><WritingSessionPage /></PageLoader> },
      {
        path: 'personal-vocabulary',
        element: <PageLoader><PersonalVocabularyPage /></PageLoader>,
      },
      {
        path: 'personal-vocabulary/new',
        element: <PageLoader><PersonalVocabularyFormPage /></PageLoader>,
      },
      {
        path: 'personal-vocabulary/:id/edit',
        element: <PageLoader><PersonalVocabularyFormPage /></PageLoader>,
      },
      { path: 'review', element: <PageLoader><ReviewPage /></PageLoader> },
      { path: 'mistakes', element: <PageLoader><MistakesPage /></PageLoader> },
      { path: 'conjugation', element: <PageLoader><ConjugationPage /></PageLoader> },
      { path: 'weakness-drill', element: <PageLoader><WeaknessDrillPage /></PageLoader> },
      { path: 'placement', element: <PageLoader><PlacementPage /></PageLoader> },
      { path: 'dictation', element: <PageLoader><DictationPage /></PageLoader> },
      { path: 'practice', element: <PageLoader><PracticePage /></PageLoader> },
      { path: 'simulator', element: <PageLoader><SimulatorPage /></PageLoader> },
      {
        path: 'simulator/:simulationId',
        element: <PageLoader><SimulatorDetailPage /></PageLoader>,
      },
      {
        path: 'assessments/:assessmentId/attempt',
        element: <PageLoader><AttemptPage mode="assessment" /></PageLoader>,
      },
      {
        path: 'attempts/:attemptId',
        element: <PageLoader><AttemptPage mode="attempt" /></PageLoader>,
      },
      { path: 'progress', element: <PageLoader><ProgressPage /></PageLoader> },
      { path: 'settings', element: <PageLoader><SettingsPage /></PageLoader> },
      { path: '*', element: <PageLoader><NotFoundPage /></PageLoader> },
    ],
  },
]);

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AppProvider>
          <RouterProvider router={router} />
        </AppProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
