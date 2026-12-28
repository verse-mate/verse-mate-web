import {
  Bookmark,
  BookHeart,
  FileText,
  GraduationCap,
  Heart,
  HelpCircle,
  Highlighter,
  Info,
  KeyRound,
  LogOut,
  Settings,
  User,
  X,
} from 'lucide-react';
import ShareIcon from '@/components/ShareIcon';
import { useApp } from '@/contexts/AppContext';
import { useMemorizeEnabled } from '@/lib/featureFlags';

export type MenuPage =
  | 'bookmarks'
  | 'notes'
  | 'highlights'
  | 'memorize'
  | 'settings'
  | 'about'
  | 'giving'
  | 'help';

const ITEMS: { label: string; icon: typeof Bookmark; page: MenuPage }[] = [
  { label: 'Bookmarks', icon: Bookmark, page: 'bookmarks' },
  { label: 'Notes', icon: FileText, page: 'notes' },
  { label: 'Highlights', icon: Highlighter, page: 'highlights' },
  { label: 'Memorize', icon: BookHeart, page: 'memorize' },
  { label: 'Settings', icon: Settings, page: 'settings' },
];
const MORE_ITEMS: typeof ITEMS = [
  { label: 'About', icon: Info, page: 'about' },
  { label: 'Giving', icon: Heart, page: 'giving' },
  { label: 'Help', icon: HelpCircle, page: 'help' },
];

async function shareApp() {
  try {
    await navigator.share?.({
      title: 'VerseMate',
      text: 'Read the Bible with VerseMate',
      url: window.location.origin,
    });
  } catch {
    navigator.clipboard?.writeText(window.location.origin).catch(() => undefined);
  }
}

/** The side menu's content, the same as the mobile app's, for every layout. */
export default function AppMenu({
  onClose,
  onOpen,
  onSignIn,
  onCoaching,
  onSignedOut,
}: {
  onClose: () => void;
  onOpen: (page: MenuPage) => void;
  onSignIn: () => void;
  onCoaching: () => void;
  onSignedOut: () => void;
}) {
  const { state, signOut } = useApp();
  const signedIn = state.isSignedIn;
  // The memorize flag can turn Memorize off
  const memorizeOn = useMemorizeEnabled();

  const row = ({ label, icon: Icon, page }: (typeof ITEMS)[number]) => (
    <button key={page} onClick={() => onOpen(page)} data-testid={`menu-item-${page}`} className="menu-item">
      <Icon size={24} strokeWidth={1.5} />
      <span>{label}</span>
    </button>
  );

  return (
    <>
      <header className="menu-header">
        <h1 className="menu-title">Menu</h1>
        <button onClick={onClose} aria-label="Close menu" data-testid="menu-close-button" className="menu-close">
          <X size={18} strokeWidth={2} />
        </button>
      </header>

      <div className="menu-scroll">
        <button
          onClick={() => (signedIn ? onOpen('settings') : onSignIn())}
          data-testid="menu-profile-card"
          className="menu-profile"
        >
          <span className="menu-avatar">
            {signedIn && state.userAvatarUrl ? (
              <img
                src={state.userAvatarUrl}
                alt=""
                referrerPolicy="no-referrer"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            ) : (
              <User size={20} strokeWidth={1.5} />
            )}
          </span>
          <span className="menu-profile-text">
            <span className="menu-profile-name">
              {signedIn ? state.userName || state.userEmail?.split('@')[0] || '' : 'Guest User'}
            </span>
            <span className="menu-profile-sub">
              {signedIn ? state.userEmail || 'Loading...' : 'Sign in to sync your data'}
            </span>
          </span>
        </button>

        {/* The /coach screen shows its own notice to people who are not coaches. */}
        {signedIn && (
          <button onClick={onCoaching} data-testid="menu-item-coaching" className="menu-item">
            <GraduationCap size={24} strokeWidth={1.5} />
            <span>Coaching</span>
          </button>
        )}
        {ITEMS.filter(item => item.page !== 'memorize' || memorizeOn).map(row)}
        <button onClick={shareApp} data-testid="menu-item-share" className="menu-item">
          <span className="w-6 flex justify-center shrink-0"><ShareIcon size={22} color="currentColor" /></span>
          <span>Share VerseMate</span>
        </button>
        {MORE_ITEMS.map(row)}

        <div className="menu-footer">
          <button
            onClick={async () => {
              if (!signedIn) return onSignIn();
              await signOut();
              onSignedOut();
            }}
            data-testid={signedIn ? 'menu-item-logout' : 'menu-item-login'}
            className={`menu-item ${signedIn ? 'logout' : 'login'}`}
          >
            {signedIn ? <LogOut size={24} strokeWidth={1.5} /> : <KeyRound size={24} strokeWidth={1.5} />}
            <span>{signedIn ? 'Log Out' : 'Log In'}</span>
          </button>
        </div>
      </div>
    </>
  );
}
