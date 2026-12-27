import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import AppMenu, { type MenuPage } from '@/components/AppMenu';

const PATHS: Record<MenuPage, string> = {
  bookmarks: '/bookmarks',
  notes: '/notes',
  highlights: '/highlights',
  memorize: '/memorize',
  settings: '/menu/settings',
  about: '/menu/about',
  giving: '/menu/giving',
  help: '/menu/help',
};

/**
 * `/menu` on a phone: the side menu over the reader, as in the mobile app.
 * `behind` is the page that shows, dimmed, in the strip beside it.
 */
export default function MenuScreen({ behind }: { behind?: ReactNode }) {
  const navigate = useNavigate();
  const close = () => navigate('/read');

  return (
    <div className="relative h-full overflow-hidden">
      <div
        className="absolute inset-0"
        aria-hidden="true"
        ref={(el) => {
          if (el) el.inert = true;
        }}
      >
        {behind}
      </div>
      <div className="scrim" data-testid="menu-backdrop" onClick={close} />
      <div className="menu-panel" data-testid="hamburger-menu" data-nosnippet>
        <AppMenu
          onClose={close}
          onOpen={(page) => navigate(PATHS[page])}
          onSignIn={() => navigate('/login')}
          onCoaching={() => navigate('/coach')}
          onSignedOut={close}
        />
      </div>
    </div>
  );
}
