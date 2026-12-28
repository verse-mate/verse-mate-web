import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate, Outlet } from "react-router-dom";
import { useTrackPreAuthLocation } from "@/hooks/useTrackPreAuthLocation";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppProvider } from "@/contexts/AppContext";
import { ClearQueriesOnAccountChange } from "@/components/ClearQueriesOnAccountChange";
import { PostHogProvider } from "@/providers/PostHogProvider";
import { AudioPlayerProvider } from "@/audio";
import AppLayout from "@/components/AppLayout";
import FeatureOnboarding from "@/components/onboarding/FeatureOnboarding";
import BibleRoute from "@/components/routes/BibleRoute";
import AuthCallback from "@/components/routes/AuthCallback";
import Logout from "@/components/routes/Logout";
import ReadingScreen from "@/pages/ReadingScreen";
import TopicsScreen from "@/pages/TopicsScreen";
import TopicEventsScreen from "@/pages/TopicEventsScreen";
import TopicEventDetailScreen from "@/pages/TopicEventDetailScreen";
import JesusHubScreen from "@/pages/JesusHubScreen";
import JesusLifeScreen from "@/pages/JesusLifeScreen";
import JesusListScreen from "@/pages/JesusListScreen";
import JesusEntryScreen from "@/pages/JesusEntryScreen";
import JesusEventScreen from "@/pages/JesusEventScreen";
import MostQuotedScreen from "@/pages/MostQuotedScreen";
import BookmarksScreen from "@/pages/BookmarksScreen";
import NotesScreen from "@/pages/NotesScreen";
import HighlightsScreen from "@/pages/HighlightsScreen";
import MemorizeScreen from "@/pages/MemorizeScreen";
import CommentaryScreen from "@/pages/CommentaryScreen";
import MenuScreen from "@/pages/MenuScreen";
import SettingsScreen from "@/pages/SettingsScreen";
import AboutScreen from "@/pages/AboutScreen";
import GivingScreen from "@/pages/GivingScreen";
import HelpScreen from "@/pages/HelpScreen";
import SignInScreen from "@/pages/SignInScreen";
import CoachHome from "@/pages/CoachHome";
import CoachDashboardScreen from "@/pages/CoachDashboardScreen";
import CoachSessionsScreen from "@/pages/CoachSessionsScreen";
import ClassRecordingsScreen from "@/pages/ClassRecordingsScreen";
import CoachClassesScreen from "@/pages/CoachClassesScreen";
import CoachUploadScreen from "@/pages/CoachUploadScreen";
import EmailVerifiedScreen from "@/pages/EmailVerifiedScreen";
import CoachAdminClassesScreen from "@/pages/CoachAdminClassesScreen";
import CoachMonthlyScreen from "@/pages/CoachMonthlyScreen";
import CoachLeaderMonthlyScreen from "@/pages/CoachLeaderMonthlyScreen";
import CoachTrendsScreen from "@/pages/CoachTrendsScreen";
import CoachFeedbackScreen from "@/pages/CoachFeedbackScreen";
import CoachLeaderScreen from "@/pages/CoachLeaderScreen";
import CoachConfirmAddressScreen from "@/pages/CoachConfirmAddressScreen";
import { LearningCheckScreen, LearningCompletionScreen, LearningLessonScreen, LearningPathScreen } from "@/pages/CoachLearningScreens";
import {
  LearningAdminLearnersScreen,
  LearningAdminLessonScreen,
  LearningAdminModuleScreen,
  LearningAdminPreviewScreen,
  LearningAdminScreen,
} from "@/pages/CoachLearningAdminScreens";
import InvitationScreen from "@/pages/InvitationScreen";
import NotFound from "@/pages/NotFound";
import { REPLAY_BLOCK_CLASS } from "@/lib/analyticsPrivacy";
import { queryClient } from "@/lib/queryClient";

function ReplayBlocked() {
  return (
    <div className={`contents ${REPLAY_BLOCK_CLASS}`} data-testid="coach-replay-blocked">
      <Outlet />
    </div>
  );
}

function PreAuthLocationTracker() {
  useTrackPreAuthLocation();
  return null;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AppProvider>
        <ClearQueriesOnAccountChange />
        <div data-nosnippet>
          <Toaster />
          <Sonner />
        </div>
        <BrowserRouter>
          <PreAuthLocationTracker />
          <FeatureOnboarding />
          <PostHogProvider>
          <AudioPlayerProvider>
          <Routes>
            <Route path="/" element={<Navigate to="/read" replace />} />
            {/* A class's recordings for students who missed it: opened from its
                link without signing in, outside the app chrome, kept out of
                session replays like the coach pages (ThorSPB/notetaker D33). */}
            <Route element={<ReplayBlocked />}>
              <Route path="/class/:token" element={<ClassRecordingsScreen />} />
            </Route>
            <Route path="/join/:code" caseSensitive element={<InvitationScreen />} />
            <Route element={<AppLayout />}>
              {/* Production URLs from frontend-next — preserve exact shape for SEO */}
              <Route path="/bible/:bookSlug/:chapterNumber" element={<BibleRoute />} />
              {/* TopicEventsScreen renders for both /topic/<cat>/<slug> (canonical)
                  and /topics/:topicId (legacy/ID) — same screen, both URL shapes */}
              <Route path="/topic/:categorySlug/:topicSlug" element={<TopicEventsScreen />} />

              {/* Auth — frontend-next URL shape */}
              <Route path="/login" element={<SignInScreen initialMode="signin" />} />
              <Route path="/create-account" element={<SignInScreen initialMode="signup" />} />
              <Route path="/auth/callback/:provider" element={<AuthCallback />} />
              <Route path="/logout" element={<Logout />} />

              {/* Lovable-only routes — never indexed, kept as internal UX paths */}
              <Route path="/read" element={<ReadingScreen />} />
              <Route path="/read/:book/:chapter/commentary" element={<CommentaryScreen />} />
              {/* Jesus — hub, chronology, browse-by-facet, and entry detail.
                  All flat, shareable URLs; `/browse`, `/theme`, `/study` and
                  `/entry` are literal segments so a kind slug can never
                  collide with `life` or a future top-level route. */}
              <Route path="/jesus" element={<JesusHubScreen />} />
              <Route path="/jesus/life" element={<JesusLifeScreen />} />
              <Route path="/jesus/life/:periodSlug" element={<JesusLifeScreen />} />
              <Route path="/jesus/browse/:kindSlug" element={<JesusListScreen mode="kind" />} />
              <Route path="/jesus/theme/:themeSlug" element={<JesusListScreen mode="theme" />} />
              <Route path="/jesus/study/:collectionSlug" element={<JesusListScreen mode="study" />} />
              <Route path="/jesus/event/:eventSlug" element={<JesusEventScreen />} />
              {/* Legacy entry URLs still resolve — the API falls back from a
                  facet slug to the event that absorbed it. */}
              <Route path="/jesus/entry/:entrySlug" element={<JesusEntryScreen />} />
              <Route path="/topics" element={<TopicsScreen />} />
              <Route path="/topics/:topicId" element={<TopicEventsScreen />} />
              <Route path="/topics/:topicId/:eventId" element={<TopicEventDetailScreen />} />
              <Route path="/topics/:topicId/:eventId/most-quoted" element={<MostQuotedScreen />} />
              <Route path="/bookmarks" element={<BookmarksScreen />} />
              <Route path="/notes" element={<NotesScreen />} />
              <Route path="/notes/:book/:chapter" element={<NotesScreen />} />
              <Route path="/highlights" element={<HighlightsScreen />} />
              <Route path="/memorize" element={<MemorizeScreen />} />
              <Route path="/memorize/:itemId" element={<MemorizeScreen />} />
              <Route path="/memorize/:itemId/:method" element={<MemorizeScreen />} />
              {/* Bible-Coach portal — gated in-screen (any signed-in user;
                  non-coaches see a friendly gate). /coach branches to the
                  admin roster or the coachee's own dashboard. */}
              <Route element={<ReplayBlocked />}>
              <Route path="/coach" element={<CoachHome />} />
              {/* Sessions — manage recurring classes + revisit past reports
                  (coaching-dashboard design). */}
              <Route path="/coach/sessions" element={<CoachSessionsScreen />} />
              {/* The old Coach Settings page: its church + Bible-coach settings
                  are Class settings on Sessions now, and the account's own
                  details are the app's Settings. Old links land on them. */}
              <Route path="/coach/settings" element={<Navigate to="/coach/sessions#class-settings" replace />} />
              {/* Class Setup — register the classes/meeting links the coaching
                  Notetaker bot joins. */}
              <Route path="/coach/classes" element={<CoachClassesScreen />} />
              <Route path="/coach/upload" element={<CoachUploadScreen />} />
              <Route path="/email-verified" element={<EmailVerifiedScreen />} />
              {/* Admin oversight of every leader's class links (admin only;
                  gated in-screen). */}
              <Route path="/coach/admin/classes" element={<CoachAdminClassesScreen />} />
              {/* Cross-leader monthly analysis (admin only; gated in-screen). */}
              <Route path="/coach/monthly" element={<CoachMonthlyScreen />} />
              {/* The signed-in leader's own rich monthly summary. */}
              <Route path="/coach/monthly-summary" element={<CoachLeaderMonthlyScreen />} />
              <Route path="/coach/trends" element={<CoachTrendsScreen />} />
              <Route path="/coach/feedback" element={<CoachFeedbackScreen />} />
              {/* Public: the link in an address-confirmation email. No sign-in;
                  opening it only reads the change, the button confirms it. */}
              <Route path="/coach/confirm-address" element={<CoachConfirmAddressScreen />} />
              {/* Admin drill-in: a leader's dashboard in the coaching-dashboard
                  design (Home / Sessions / Trends), wired to that leader's data.
                  The classic management screen (coaching notes + recording
                  links) stays reachable at .../manage. */}
              <Route path="/coach/leader/:coachId" element={<CoachDashboardScreen />} />
              <Route path="/coach/leader/:coachId/sessions" element={<CoachSessionsScreen />} />
              <Route path="/coach/leader/:coachId/trends" element={<CoachTrendsScreen />} />
              <Route path="/coach/leader/:coachId/manage" element={<CoachLeaderScreen />} />
              <Route path="/coach/leader/:coachId/monthly" element={<CoachLeaderMonthlyScreen />} />
              <Route path="/coach/learning" element={<LearningPathScreen />} />
              <Route path="/coach/learning/completion" element={<LearningCompletionScreen />} />
              <Route path="/coach/learning/lessons/:id" element={<LearningLessonScreen />} />
              <Route path="/coach/learning/modules/:id/check" element={<LearningCheckScreen />} />
              <Route path="/coach/admin/learning" element={<LearningAdminScreen />} />
              <Route path="/coach/admin/learning/learners" element={<LearningAdminLearnersScreen />} />
              <Route path="/coach/admin/learning/modules/:id" element={<LearningAdminModuleScreen />} />
              <Route path="/coach/admin/learning/lessons/:id" element={<LearningAdminLessonScreen />} />
              <Route path="/coach/admin/learning/lessons/:id/preview" element={<LearningAdminPreviewScreen />} />
              </Route>
              <Route path="/menu" element={<MenuScreen behind={<ReadingScreen asBackdrop />} />} />
              <Route path="/menu/settings" element={<SettingsScreen />} />
              <Route path="/menu/about" element={<AboutScreen />} />
              <Route path="/menu/giving" element={<GivingScreen />} />
              <Route path="/menu/help" element={<HelpScreen />} />
              {/* /menu/signin kept as alias to /login during transition */}
              <Route path="/menu/signin" element={<Navigate to="/login" replace />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
          </AudioPlayerProvider>
          </PostHogProvider>
        </BrowserRouter>
      </AppProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
