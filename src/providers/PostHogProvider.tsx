import posthog from 'posthog-js';
import { PostHogProvider as PHProvider } from 'posthog-js/react';
import { Component, type ReactNode, useCallback, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { analytics } from '@/lib/analytics';
import { isInvitation, scrubEvent, scrubNetworkRequest, scrubStoredInitialInfo, stripQuery } from '@/lib/analyticsPrivacy';
import { collectErrorContext, shouldExcludeError, toReportableError } from '@/lib/errorFilters';
import { recordFirstTouch } from '@/lib/firstTouch';
import { storageAvailable } from '@/lib/storageAvailable';

const POSTHOG_KEY = (import.meta.env.VITE_POSTHOG_KEY as string | undefined) || '';
const POSTHOG_HOST =
  (import.meta.env.VITE_POSTHOG_HOST as string | undefined) || 'https://us.i.posthog.com';
const POSTHOG_SESSION_REPLAY = import.meta.env.VITE_POSTHOG_SESSION_REPLAY === 'true';

interface PostHogProviderProps {
  children: ReactNode;
}

/**
 * PostHog starts when this module loads, not in an effect: React runs a
 * parent's effects after its children's, so an init in this provider's
 * effect left the error handlers and the first pageview below looking at a
 * client that was not loaded yet. No-ops when VITE_POSTHOG_KEY is not set,
 * so dev builds don't pollute production analytics.
 */
if (POSTHOG_KEY && typeof window !== 'undefined' && !posthog.__loaded && storageAvailable(window)) {
  const returning = window.localStorage.getItem(`ph_${POSTHOG_KEY}_posthog`) !== null;
  posthog.init(POSTHOG_KEY, {
    api_host: POSTHOG_HOST,
    capture_pageview: false,
    capture_pageleave: true,
    disable_session_recording: !POSTHOG_SESSION_REPLAY || isInvitation(window.location.pathname),
    session_recording: {
      maskAllInputs: true,
      recordBody: false,
      recordHeaders: false,
      maskCapturedNetworkRequestFn: scrubNetworkRequest,
    },
    enable_recording_console_log: false,
    mask_personal_data_properties: true,
    custom_personal_data_properties: ['accessToken', 'refreshToken', 'state', 's'],
    before_send: scrubEvent,
    advanced_disable_feature_flags: true,
    capture_exceptions: false,
    persistence: 'localStorage+cookie',
    loaded: (instance) => {
      scrubStoredInitialInfo(posthog.persistence, window);
      if (import.meta.env.DEV) instance.debug();
      analytics.registerSurface(instance);
      recordFirstTouch({
        posthog: instance,
        storage: window.localStorage,
        locks: navigator.locks,
        surface: 'reader',
        url: window.location.href,
        referrer: document.referrer,
        returning,
      });
      const language = navigator.language;
      const localeParts = language.split('-');
      const country =
        localeParts.length > 1 ? localeParts[1].toUpperCase() : language.toUpperCase().slice(0, 2);
      analytics.setUserProperties({
        language_setting: language,
        country,
        is_registered: false,
      });
    },
  });
}

export function PostHogProvider({ children }: PostHogProviderProps) {
  const errorHandlersSet = useRef(false);

  return (
    <PHProvider client={posthog}>
      <PageviewTracker />
      <ErrorHandlerInstaller errorHandlersSet={errorHandlersSet} />
      <RenderErrorReporter>{children}</RenderErrorReporter>
    </PHProvider>
  );
}

class RenderErrorReporter extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    if (shouldExcludeError(error)) return;
    analytics.captureException(toReportableError(error), { ...collectErrorContext(), source: 'error-boundary' });
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function PageviewTracker() {
  const location = useLocation();
  useEffect(() => {
    if (!analytics.isEnabled()) return;
    posthog.capture('$pageview', {
      $current_url: stripQuery(window.location.href),
      pathname: location.pathname,
    });
  }, [location.pathname, location.search]);
  return null;
}

interface ErrorHandlerInstallerProps {
  errorHandlersSet: React.MutableRefObject<boolean>;
}

function ErrorHandlerInstaller({ errorHandlersSet }: ErrorHandlerInstallerProps) {
  const handleWindowError = useCallback(
    (
      message: string | Event,
      source?: string,
      lineno?: number,
      colno?: number,
      error?: Error,
    ) => {
      let errorObj: Error;
      if (error) {
        errorObj = error;
      } else if (message instanceof Event) {
        const errorEvent = message as ErrorEvent;
        errorObj = errorEvent.error || new Error(errorEvent.message || 'Unknown error');
      } else {
        errorObj = new Error(typeof message === 'string' ? message : 'Unknown error');
      }
      if (shouldExcludeError(errorObj)) return;
      analytics.captureException(errorObj, {
        ...collectErrorContext(),
        source: 'window-error',
        ...(source && { error_source: source }),
        ...(lineno !== undefined && { line_number: lineno }),
        ...(colno !== undefined && { column_number: colno }),
      });
    },
    [],
  );

  const handleUnhandledRejection = useCallback((event: PromiseRejectionEvent) => {
    const error = toReportableError(event.reason);
    if (shouldExcludeError(error)) return;
    analytics.captureException(error, {
      ...collectErrorContext(),
      source: 'unhandled-promise',
    });
  }, []);

  useEffect(() => {
    if (errorHandlersSet.current || typeof window === 'undefined') return;
    if (!analytics.isEnabled()) return;

    const originalOnError = window.onerror;
    const originalOnUnhandledRejection = window.onunhandledrejection;

    window.onerror = (message, source, lineno, colno, error) => {
      handleWindowError(message, source, lineno, colno, error);
      if (typeof originalOnError === 'function') {
        return originalOnError(message, source, lineno, colno, error);
      }
      return false;
    };

    window.onunhandledrejection = (event) => {
      handleUnhandledRejection(event);
      if (typeof originalOnUnhandledRejection === 'function') {
        return originalOnUnhandledRejection.call(window, event);
      }
    };

    errorHandlersSet.current = true;

    return () => {
      window.onerror = originalOnError;
      window.onunhandledrejection = originalOnUnhandledRejection;
      errorHandlersSet.current = false;
    };
  }, [handleWindowError, handleUnhandledRejection, errorHandlersSet]);

  return null;
}
