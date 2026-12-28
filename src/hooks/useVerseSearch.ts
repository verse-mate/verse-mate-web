import { useCallback, useEffect, useRef, useState } from 'react';
import {
  findOriginalWords,
  searchOriginalWordVerses,
  searchVerses,
  type OriginalWord,
  type VerseSearchResponse,
  type VerseSearchResult,
} from '@/services/bibleService';
import { analytics } from '@/lib/analytics';

const DEBOUNCE_MS = 250;
/** Fewer letters than this is not worth a request ("a", "I"). */
const MIN_LETTERS = 2;
/** One word in letters (a transliteration) or a Strong's number: what may name a Greek or Hebrew word */
const ORIGINAL_WORD = /^(?:\p{L}[\p{L}\p{M}.'’-]{1,39}|[GHgh]\d{1,4})$/u;

export interface VerseSearchFilters {
  testament?: 'OT' | 'NT';
  book?: number;
  /** A Greek or Hebrew word (Strong's number, G0026): its verses instead of the text matches */
  word?: string;
}

export interface VerseSearchState {
  status: 'idle' | 'loading' | 'done' | 'error';
  results: VerseSearchResult[];
  totals: VerseSearchResponse['totals'];
  books: VerseSearchResponse['books'];
  nextCursor: string | null;
  loadingMore: boolean;
}

const IDLE: VerseSearchState = {
  status: 'idle',
  results: [],
  totals: null,
  books: null,
  nextCursor: null,
  loadingMore: false,
};

export function isVerseSearchable(query: string): boolean {
  return (query.match(/[\p{L}\p{N}]/gu) ?? []).length >= MIN_LETTERS;
}

/**
 * Search-as-you-type over verse text. Waits for a 250 ms typing pause, and
 * cancels the previous request when a new one starts, so a slow answer for
 * "east and" can never overwrite the one for "east and west". The filters
 * reset whenever the text changes.
 *
 * One word may also be Greek or Hebrew ("agape", "chesed", "G26"): the words it names come with
 * the search (`originalWords`), and choosing one (`filters.word`) lists its verses in place of the
 * text matches while the text search's counts stay for the chips. A word no English verse has
 * brings up its verses by itself, once for each text.
 */
export function useVerseSearch(
  query: string,
  version: string,
  enabled: boolean,
  /** Search only this book ("Amos XYZ" → XYZ within Amos; see bookScope). */
  scopeBookId?: number,
) {
  const [filters, setFilters] = useState<VerseSearchFilters>({});
  const [state, setState] = useState<VerseSearchState>(IDLE);
  const controllerRef = useRef<AbortController | null>(null);
  // Identifies the search the current state belongs to; a response for any
  // other key is stale and dropped.
  const keyRef = useRef('');

  const trimmed = query.trim();
  const scope = scopeBookId ? { book: scopeBookId } : {};
  const active = enabled && isVerseSearchable(trimmed);
  const { testament, book, word } = filters;
  const textFilters = { testament, book };

  // The Greek and Hebrew words the text names
  const [originalWords, setOriginalWords] = useState<OriginalWord[]>([]);
  const wordsAsked = active && !scopeBookId && ORIGINAL_WORD.test(trimmed);
  useEffect(() => {
    setOriginalWords([]);
    if (!wordsAsked) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      findOriginalWords(trimmed, controller.signal)
        .then(words => {
          if (!controller.signal.aborted) setOriginalWords(words);
        })
        .catch(() => {});
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [wordsAsked, trimmed]);

  // The chosen word's verses
  const [wordState, setWordState] = useState<VerseSearchState>(IDLE);
  const wordKeyRef = useRef('');
  useEffect(() => {
    if (!active || !word) {
      wordKeyRef.current = '';
      setWordState(IDLE);
      return;
    }
    const key = JSON.stringify([version, word]);
    wordKeyRef.current = key;
    setWordState({ ...IDLE, status: 'loading' });
    const controller = new AbortController();
    searchOriginalWordVerses({ strongs: word, version, signal: controller.signal })
      .then(data => {
        if (wordKeyRef.current !== key) return;
        setWordState({
          status: 'done',
          results: data.results,
          totals: data.totals,
          books: null,
          nextCursor: data.nextCursor,
          loadingMore: false,
        });
      })
      .catch(() => {
        if (wordKeyRef.current !== key || controller.signal.aborted) return;
        setWordState(s => ({ ...s, status: 'error' }));
      });
    return () => controller.abort();
  }, [active, word, version]);

  useEffect(() => {
    setFilters({});
  }, [trimmed, scopeBookId]);

  useEffect(() => {
    controllerRef.current?.abort();
    if (!active) {
      keyRef.current = '';
      setState(IDLE);
      return;
    }
    const key = JSON.stringify([version, query, textFilters, scopeBookId]);
    keyRef.current = key;
    setState(s => ({ ...s, status: 'loading' }));
    const controller = new AbortController();
    controllerRef.current = controller;
    const timer = setTimeout(() => {
      // Send the raw text, not the trimmed one: a trailing space tells the
      // server the last word is finished (no prefix match).
      searchVerses({ q: query, version, ...textFilters, ...scope, signal: controller.signal })
        .then(data => {
          if (keyRef.current !== key) return;
          setState({
            status: 'done',
            results: data.results,
            totals: data.totals,
            books: data.books,
            nextCursor: data.nextCursor,
            loadingMore: false,
          });
          if (!testament && !book && !scopeBookId) {
            const total = (data.totals?.exact ?? 0) + (data.totals?.words ?? 0);
            // Counts only, never the search text (open question 4 of the
            // search plan: raw queries stay out of analytics until decided).
            analytics.track(total === 0 ? 'bible_search_no_results' : 'bible_search', {
              version,
              word_count: trimmed.split(/\s+/).length,
              exact_count: data.totals?.exact ?? 0,
              words_count: data.totals?.words ?? 0,
            });
          }
        })
        .catch(() => {
          if (keyRef.current !== key || controller.signal.aborted) return;
          setState(s => ({ ...s, status: 'error', loadingMore: false }));
        });
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // `trimmed` is derived from `query`; listing it would re-run for nothing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, query, version, testament, book, scopeBookId]);

  // "agape" finds no English verse: its Greek word is chosen, once for each text
  const choseFor = useRef('');
  useEffect(() => {
    // Another text since: coming back to this one may choose its word again
    if (choseFor.current && choseFor.current !== trimmed) choseFor.current = '';
    if (state.status !== 'done' || word || originalWords.length === 0) return;
    if (choseFor.current === trimmed) return;
    if ((state.totals?.exact ?? 0) + (state.totals?.words ?? 0) > 0) return;
    choseFor.current = trimmed;
    setFilters({ word: originalWords[0].strongs });
  }, [state.status, state.totals, word, originalWords, trimmed]);

  const loadMoreWord = useCallback(() => {
    const cursor = wordState.nextCursor;
    if (!cursor || wordState.loadingMore || !word) return;
    const key = wordKeyRef.current;
    setWordState(s => ({ ...s, loadingMore: true }));
    searchOriginalWordVerses({ strongs: word, version, cursor })
      .then(data => {
        if (wordKeyRef.current !== key) return;
        setWordState(s => ({
          ...s,
          results: [...s.results, ...data.results],
          nextCursor: data.nextCursor,
          loadingMore: false,
        }));
      })
      .catch(() => {
        if (wordKeyRef.current !== key) return;
        setWordState(s => ({ ...s, loadingMore: false }));
      });
  }, [wordState.nextCursor, wordState.loadingMore, word, version]);

  const loadMore = useCallback(() => {
    const cursor = state.nextCursor;
    if (!cursor || state.loadingMore) return;
    const key = keyRef.current;
    setState(s => ({ ...s, loadingMore: true }));
    searchVerses({ q: query, version, ...textFilters, ...scope, cursor })
      .then(data => {
        if (keyRef.current !== key) return;
        setState(s => ({
          ...s,
          results: [...s.results, ...data.results],
          nextCursor: data.nextCursor,
          loadingMore: false,
        }));
      })
      .catch(() => {
        if (keyRef.current !== key) return;
        setState(s => ({ ...s, loadingMore: false }));
      });
    // `scope` is derived from scopeBookId.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.nextCursor, state.loadingMore, query, version, testament, book, scopeBookId]);

  const shown = word ? wordState : state;
  return {
    ...state,
    status: shown.status,
    results: shown.results,
    nextCursor: shown.nextCursor,
    loadingMore: shown.loadingMore,
    active,
    filters,
    setFilters,
    loadMore: word ? loadMoreWord : loadMore,
    /** Greek and Hebrew words the text names, best first */
    originalWords: wordsAsked ? originalWords : [],
    /** How many verses use the chosen word, once its first page is in */
    wordTotal: word ? (wordState.totals?.words ?? null) : null,
  };
}
