import { useApp } from '@/contexts/AppContext';
import { useNavigate } from 'react-router-dom';
import { Bookmark, Trash2 } from 'lucide-react';
import { EmptyState } from '@/components/PageParts';
import ScreenHeader from '@/components/ScreenHeader';
import { vmTokens } from '@/styles/themeStyles';

export default function BookmarksScreen() {
  const { state, dispatch, removeBookmark } = useApp();
  const navigate = useNavigate();

  const handleOpen = (book: string, chapter: number, bookId?: number) => {
    dispatch({ type: 'SET_PASSAGE', book, chapter, bookId });
    navigate('/read');
  };

  const handleDelete = async (id: string) => {
    await removeBookmark(id);
  };

  return (
    <div className="flex flex-col h-full" style={{ backgroundColor: vmTokens.commentaryBg }}>
      <ScreenHeader title="Bookmarks" onBack={() => navigate('/menu')} backTestId="bookmarks-back-button" />

      <div data-testid="bookmarks-list" className="page-body flex flex-col">
        {state.bookmarks.length === 0 ? (
          <EmptyState
            testId="bookmarks-empty-state"
            icon={<Bookmark size={64} strokeWidth={1.25} />}
            title={state.isSignedIn ? 'No bookmarked chapters yet' : 'Log in to see your bookmarks'}
            text={
              state.isSignedIn
                ? 'Tap the bookmark icon while reading to save chapters for later.'
                : 'Save your favorite Bible chapters and find them on every device.'
            }
            action={state.isSignedIn ? undefined : { label: 'Log In', onClick: () => navigate('/login') }}
          />
        ) : (
          <div className="list-cards">
            {state.bookmarks.map(b => (
              <div key={b.id} data-testid={`bookmark-item-${b.id}`} className="list-card">
                <button type="button" onClick={() => handleOpen(b.book, b.chapter, b.bookId)} className="list-card-main">
                  <Bookmark size={24} color={vmTokens.goldText} strokeWidth={1.5} />
                  <span>
                    {b.book} {b.chapter}
                    {b.verse ? `:${b.verse}` : ''}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(b.id)}
                  aria-label="Remove Bookmark"
                  data-testid={`bookmark-delete-${b.id}`}
                  className="shrink-0 w-11 h-11 -my-2.5 -mr-3 flex items-center justify-center"
                  style={{ color: vmTokens.statusError }}
                >
                  <Trash2 size={20} strokeWidth={1.5} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
