import { lazy, Suspense } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { RequireAdmin, RequireAuth } from './components/Guards';
import { Loading } from './components/Loading';
import { AuthProvider } from './core/auth/AuthContext';
import { ProgressProvider } from './core/progress/ProgressContext';

const LoginPage = lazy(() => import('./pages/LoginPage'));
const MfaPage = lazy(() => import('./pages/MfaPage'));
const ChangePasswordPage = lazy(() => import('./pages/ChangePasswordPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const LevelPage = lazy(() => import('./pages/LevelPage'));
const TopicPage = lazy(() => import('./pages/TopicPage'));
const VoicePage = lazy(() => import('./pages/VoicePage'));
const VocabGamePage = lazy(() => import('./modules/vocab-game/VocabGamePage'));
const DuelPage = lazy(() => import('./modules/vocab-duel/DuelPage'));
const ArcadePage = lazy(() => import('./modules/arcade/ArcadePage'));
const PlayPage = lazy(() => import('./modules/arcade/PlayPage'));
const ReviewPage = lazy(() => import('./modules/review/ReviewPage'));
const WordsPage = lazy(() => import('./modules/words/WordsPage'));
const DictationPage = lazy(() => import('./modules/dictation/DictationPage'));
const AiTutorPage = lazy(() => import('./modules/ai-tutor/AiTutorPage'));
const VoiceChatPage = lazy(() => import('./modules/voice-chat/VoiceChatPage'));
const PronunciationPage = lazy(() => import('./modules/pronunciation/PronunciationPage'));
const WritingPage = lazy(() => import('./modules/writing/WritingPage'));
const SongsPage = lazy(() => import('./modules/songs/SongsPage'));
const SongPlayPage = lazy(() => import('./modules/songs/SongPlayPage'));
const ScenesPage = lazy(() => import('./modules/scenes/ScenesPage'));
const ScenePlayPage = lazy(() => import('./modules/scenes/ScenePlayPage'));
const AudiobooksPage = lazy(() => import('./modules/audiobooks/AudiobooksPage'));
const AudiobookPage = lazy(() => import('./modules/audiobooks/AudiobookPage'));
const UserBookPage = lazy(() => import('./modules/audiobooks/UserBookPage'));
const RewardsPage = lazy(() => import('./modules/rewards/RewardsPage'));
const PvpPage = lazy(() => import('./modules/pvp/PvpPage'));
const ProfilePage = lazy(() => import('./modules/profile/ProfilePage'));
const MyProfileRedirect = lazy(() => import('./modules/profile/ProfilePage').then((m) => ({ default: m.MyProfileRedirect })));
const ExamsPage = lazy(() => import('./modules/exams/ExamsPage'));
const ExamPage = lazy(() => import('./modules/exams/ExamPage'));
const PlacementPage = lazy(() => import('./modules/placement/PlacementPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

/** HashRouter: compatible con GitHub Pages (hosting estático sin reescrituras de rutas). */
export function App() {
  return (
    <AuthProvider>
      <ProgressProvider>
        <HashRouter>
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/mfa" element={<MfaPage />} />
              <Route
                path="/cambiar-contrasena"
                element={
                  <RequireAuth allowPasswordChange>
                    <ChangePasswordPage />
                  </RequireAuth>
                }
              />
              <Route
                element={
                  <RequireAuth>
                    <Layout />
                  </RequireAuth>
                }
              >
                <Route index element={<DashboardPage />} />
                <Route path="nivel/:levelId" element={<LevelPage />} />
                <Route path="nivel/:levelId/:topicId" element={<TopicPage />} />
                <Route path="nivel/:levelId/:topicId/:sectionId" element={<TopicPage />} />
                <Route path="voz" element={<VoicePage />} />
                <Route path="juego" element={<VocabGamePage />} />
                <Route path="duelo" element={<DuelPage />} />
                <Route path="arcade" element={<ArcadePage />} />
                <Route path="arcade/:gameId" element={<PlayPage />} />
                <Route path="repaso" element={<ReviewPage />} />
                <Route path="palabras" element={<WordsPage />} />
                <Route path="dictados" element={<DictationPage />} />
                <Route path="ia" element={<AiTutorPage />} />
                <Route path="hablar" element={<VoiceChatPage />} />
                <Route path="pronunciacion" element={<PronunciationPage />} />
                <Route path="escribir" element={<WritingPage />} />
                <Route path="canciones" element={<SongsPage />} />
                <Route path="canciones/:songId" element={<SongPlayPage />} />
                <Route path="escenas" element={<ScenesPage />} />
                <Route path="escenas/:sceneId" element={<ScenePlayPage />} />
                <Route path="examenes" element={<ExamsPage />} />
                <Route path="examenes/:levelId/:topicId" element={<ExamPage />} />
                <Route path="prueba-nivel" element={<PlacementPage />} />
                <Route path="audiolibros" element={<AudiobooksPage />} />
                <Route path="audiolibros/pdf/:id" element={<UserBookPage />} />
                <Route path="audiolibros/:bookId" element={<AudiobookPage />} />
                <Route path="premios" element={<RewardsPage />} />
                <Route path="pvp" element={<PvpPage />} />
                <Route path="perfil" element={<MyProfileRedirect />} />
                <Route path="perfil/:username" element={<ProfilePage />} />
                <Route
                  path="admin"
                  element={
                    <RequireAdmin>
                      <AdminPage />
                    </RequireAdmin>
                  }
                />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </HashRouter>
      </ProgressProvider>
    </AuthProvider>
  );
}
