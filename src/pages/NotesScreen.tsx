import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '@/contexts/AppContext';
import { FileText, ChevronRight, MoreHorizontal } from 'lucide-react';
import { Note } from '@/services/types';
import EditNoteSheet from '@/components/EditNoteSheet';
import NoteOptionsSheet from '@/components/NoteOptionsSheet';
import { EmptyState } from '@/components/PageParts';
import ScreenHeader from '@/components/ScreenHeader';
import { useRightPanel } from '@/contexts/RightPanelContext';
import { vmTokens } from '@/styles/themeStyles';

export default function NotesScreen() {
  const { state, dispatch } = useApp();
  const navigate = useNavigate();
  const rightPanel = useRightPanel();
  const { book: bookParam, chapter: chapterParam } = useParams<{
    book?: string;
    chapter?: string;
  }>();
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [optionsNote, setOptionsNote] = useState<Note | null>(null);

  // When in right panel, manage sub-navigation with local state instead of URL
  const [localBook, setLocalBook] = useState<string | null>(null);
  const [localChapter, setLocalChapter] = useState<number | null>(null);
  const inRightPanel = !!rightPanel?.isRightPanel;

  const isChapterView = inRightPanel
    ? !!(localBook && localChapter)
    : !!(bookParam && chapterParam);
  const activeBook = inRightPanel
    ? (localBook || '')
    : (bookParam ? decodeURIComponent(bookParam) : '');
  const activeChapter = inRightPanel
    ? (localChapter || 0)
    : (chapterParam ? parseInt(chapterParam, 10) : 0);

  const groups = useMemo(() => {
    const map = new Map<
      string,
      { book: string; bookId: number; chapter: number; count: number }
    >();
    for (const n of state.notes) {
      const key = `${n.bookId}:${n.chapter}`;
      const existing = map.get(key);
      if (existing) existing.count += 1;
      else
        map.set(key, {
          book: n.book,
          bookId: n.bookId,
          chapter: n.chapter,
          count: 1,
        });
    }
    return Array.from(map.values()).sort((a, b) => a.bookId - b.bookId || a.chapter - b.chapter);
  }, [state.notes]);

  const notesForChapter = useMemo(
    () =>
      state.notes.filter(
        n => n.book === activeBook && n.chapter === activeChapter
      ),
    [state.notes, activeBook, activeChapter]
  );

  const openChapter = (book: string, chapter: number, bookId: number) => {
    if (inRightPanel) {
      // Don't change Bible location — Notes are independent
      setLocalBook(book);
      setLocalChapter(chapter);
    } else {
      dispatch({ type: 'SET_PASSAGE', book, chapter, bookId });
      navigate(`/notes/${encodeURIComponent(book)}/${chapter}`);
    }
  };

  const handleListBack = () => {
    if (inRightPanel) {
      rightPanel.goBack();
    } else {
      navigate('/menu');
    }
  };

  const handleChapterBack = () => {
    if (inRightPanel) {
      setLocalBook(null);
      setLocalChapter(null);
    } else {
      navigate('/notes');
    }
  };

  if (!isChapterView) {
    return (
      <div className="flex flex-col h-full relative" style={{ backgroundColor: vmTokens.commentaryBg }}>
        <ScreenHeader title="Notes" onBack={handleListBack} backTestId="notes-back-button" />

        <div data-testid="notes-list" className="page-body flex flex-col">
          {groups.length === 0 ? (
            <EmptyState
              testId="notes-empty-state"
              icon={<FileText size={64} strokeWidth={1.25} />}
              title={state.isSignedIn ? 'No notes yet' : 'Log in to see your notes'}
              text={
                state.isSignedIn
                  ? 'Start taking notes while reading chapters to see them here.'
                  : 'Write Bible study notes and find them on every device.'
              }
              action={state.isSignedIn ? undefined : { label: 'Log In', onClick: () => navigate('/login') }}
            />
          ) : (
            <div className="list-cards">
              {groups.map(g => (
                <button
                  type="button"
                  key={`${g.bookId}:${g.chapter}`}
                  onClick={() => openChapter(g.book, g.chapter, g.bookId)}
                  data-testid={`chapter-group-${g.bookId}-${g.chapter}`}
                  className="list-card"
                >
                  <FileText size={24} color={vmTokens.goldText} strokeWidth={1.5} />
                  <span className="flex-1 min-w-0">
                    {g.book} {g.chapter}
                  </span>
                  <span className="count-tag">{g.count}</span>
                  <ChevronRight size={20} color={vmTokens.textSecondary} />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full relative" style={{ backgroundColor: vmTokens.commentaryBg }}>
      <ScreenHeader
        title={`${activeBook} ${activeChapter}`}
        onBack={handleChapterBack}
        backTestId="notes-chapter-back-button"
      />

      <div data-testid="notes-chapter-list" className="page-body">
        {notesForChapter.length === 0 ? (
          <p className="py-8 text-center text-[16px]" style={{ color: vmTokens.textSecondary }}>No notes here yet.</p>
        ) : (
          <div className="list-cards">
            {notesForChapter.map(note => (
              <div key={note.id} data-testid={`note-item-${note.id}`} className="list-card">
                <button
                  onClick={() => setEditingNote(note)}
                  data-testid={`note-edit-${note.id}`}
                  className="list-card-main"
                >
                  <span className="line-clamp-2">
                    {note.text || `${note.book} ${note.chapter}:${note.verse}`}
                  </span>
                </button>
                <button
                  onClick={e => {
                    e.stopPropagation();
                    setOptionsNote(note);
                  }}
                  aria-label="Note options"
                  data-testid={`note-options-${note.id}`}
                  className="shrink-0 w-11 h-11 -my-2.5 -mr-3 flex items-center justify-center"
                  style={{ color: vmTokens.textSecondary }}
                >
                  <MoreHorizontal size={24} strokeWidth={1.5} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {editingNote && (
        <EditNoteSheet note={editingNote} onClose={() => setEditingNote(null)} />
      )}
      {optionsNote && (
        <NoteOptionsSheet
          note={optionsNote}
          onClose={() => setOptionsNote(null)}
          onEdit={() => {
            setEditingNote(optionsNote);
            setOptionsNote(null);
          }}
        />
      )}
    </div>
  );
}
