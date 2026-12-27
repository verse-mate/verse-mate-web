/**
 * Theme-aware inline-style helpers.
 *
 * The values are CSS variables defined in `src/styles/prototype.css`, under
 * `:root` (light) and `.dark`. They follow the mobile app's palette. AppContext
 * puts the `dark` class on `<html>`, and `index.html` applies it before React
 * mounts so there is no flash.
 *
 * The brand gold is the same in both themes: use `vmTokens.gold` for fills
 * and `vmTokens.goldText` for words and icons.
 */

import type { CSSProperties } from 'react';

/** Raw CSS-var string accessors. Use inside `style={{...}}` props.
 *  All names below now resolve to the prototype's canonical tokens from
 *  src/styles/prototype.css (handoff source of truth), with a `.dark`
 *  override block in the same file flipping every variable for dark mode. */
export const vmTokens = {
  // Page / surfaces — mapped to prototype tokens
  pageBg: 'var(--bg-reading)',
  chromeBg: 'var(--bg-app)',
  surfaceRaisedBg: 'var(--card-bg)',
  surfaceRaisedBorder: 'var(--card-border)',
  divider: 'var(--divider)',
  // Sidebar / commentary panel — prototype's named surfaces
  sidebarBg: 'var(--bg-sidebar)',
  sidebarBorder: 'var(--bg-sidebar-border)',
  commentaryBg: 'var(--bg-commentary)',

  // Text — prototype's --fg-* family
  textPrimary: 'var(--fg-primary)',
  textSecondary: 'var(--fg-secondary)',
  textTertiary: 'var(--fg-muted)',
  textMuted: 'var(--fg-muted)',

  // Inputs reuse card surfaces
  inputBg: 'var(--float-field)',
  inputBorder: 'var(--float-field-border)',
  rowSelectedBg: 'rgba(176,154,109,0.10)', // gold-tint per .book-row.active
  hoverBg: 'var(--hover-bg)',
  faintDivider: 'var(--divider)',

  // Status
  statusError: 'var(--fg-destructive)',
  statusSuccess: 'var(--vm-status-success)',

  // Brand constants — identical in both themes per design spec
  gold: 'var(--vm-dust)',
  /** Gold words and icons: darker than the fill in the light theme, so they read on white */
  goldText: 'var(--gold-text)',
  goldHover: 'rgba(176,154,109,0.5)',
  goldOnLight: 'var(--fg-on-gold)',
  headerBg: 'var(--bg-header)',
  headerFg: 'var(--fg-on-header)',
  pillBg: 'var(--pill-bg)',
} as const;

// ─── Shared section / page layout primitives ─────────────────────────────

export const pageContainerStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  height: '100%',
  // Sub-screens (Bookmarks/Notes/Highlights/Settings/About/Giving/Help/SignIn)
  // sit inside the desktop right-panel which is the commentary surface
  // (white in light per prototype's --bg-commentary). On mobile (full-screen
  // sub-screen) the user wants the same white body, not the cream reading
  // surface. Anchored to commentaryBg so it's white in light + black in dark.
  background: vmTokens.commentaryBg,
  fontFamily: 'var(--font-ui)',
  color: vmTokens.textPrimary,
};

export const scrollContainerStyle: CSSProperties = {
  flex: 1,
  overflowY: 'auto',
  background: vmTokens.commentaryBg,
  padding: '16px 0 40px',
};

export const sectionStyle: CSSProperties = {
  marginBottom: 32,
  paddingLeft: 16,
  paddingRight: 16,
};

export const sectionLabelStyle: CSSProperties = {
  display: 'block',
  fontSize: 14,
  lineHeight: '20px',
  fontWeight: 600,
  color: vmTokens.textSecondary,
  marginBottom: 8,
};

// ─── Select / picker controls (Bible Version, Language, Theme dropdowns) ─

export const selectButtonStyle: CSSProperties = {
  display: 'flex',
  width: '100%',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  paddingTop: 12,
  paddingBottom: 12,
  paddingLeft: 16,
  paddingRight: 16,
  background: 'var(--float-field)',
  border: '1px solid var(--float-field-border)',
  borderRadius: 14,
  // minHeight (not a fixed height) so a long selected value — e.g. "New
  // American Standard Bible 1995 (NASB1995)" — wraps and grows the row
  // instead of overflowing it and overlapping the section labels above /
  // below when the panel is narrow (tablet / zoomed-in right panel).
  minHeight: 48,
  cursor: 'pointer',
  color: vmTokens.textPrimary,
  fontFamily: 'var(--font-ui)',
};

export const selectButtonTextStyle: CSSProperties = {
  flex: 1,
  minWidth: 0,
  textAlign: 'left',
  fontSize: 16,
  fontWeight: 400,
  color: vmTokens.textPrimary,
};

export const pickerContainerStyle: CSSProperties = {
  marginTop: 8,
  background: vmTokens.surfaceRaisedBg,
  border: `1px solid ${vmTokens.surfaceRaisedBorder}`,
  borderRadius: 14,
  maxHeight: 300,
  overflow: 'hidden',
};

export const pickerScrollStyle: CSSProperties = {
  maxHeight: 300,
  overflowY: 'auto',
};

export const pickerItemBaseStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '12px 16px',
  borderBottom: `1px solid ${vmTokens.surfaceRaisedBorder}`,
  background: 'transparent',
  border: 'none',
  width: '100%',
  textAlign: 'left',
  cursor: 'pointer',
  fontFamily: 'var(--font-ui)',
};

// ─── Profile (header card + form fields) ─────────────────────────────────

export const profileHeaderStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  background: vmTokens.surfaceRaisedBg,
  borderRadius: 14,
  border: `1px solid ${vmTokens.surfaceRaisedBorder}`,
  padding: 16,
  marginBottom: 16,
};

export const profileInfoStyle: CSSProperties = {
  flex: 1,
  marginLeft: 16,
};

export const profileNameStyle: CSSProperties = {
  fontSize: 16,
  fontWeight: 400,
  color: vmTokens.textPrimary,
  marginBottom: 2,
};

export const profileSubtextStyle: CSSProperties = {
  fontSize: 14,
  color: vmTokens.textSecondary,
};

export const profileErrorTextStyle: CSSProperties = {
  fontSize: 14,
  color: vmTokens.statusError,
};

export const inputLabelStyle: CSSProperties = {
  display: 'block',
  fontSize: 14,
  lineHeight: '20px',
  color: vmTokens.textSecondary,
  marginBottom: 8,
  fontWeight: 400,
};

export const textInputStyle: CSSProperties = {
  width: '100%',
  background: vmTokens.inputBg,
  border: `1px solid ${vmTokens.inputBorder}`,
  borderRadius: 14,
  padding: '12px 14px',
  color: vmTokens.textPrimary,
  fontSize: 16,
  fontFamily: 'var(--font-ui)',
  outline: 'none',
  boxSizing: 'border-box',
};

export const fieldGroupStyle: CSSProperties = {
  marginBottom: 12,
};

// ─── Generic outline / destructive button helpers ────────────────────────

export const goldOutlineButtonStyle: CSSProperties = {
  width: '100%',
  background: 'transparent',
  color: vmTokens.goldText,
  border: `1px solid ${vmTokens.gold}`,
  borderRadius: 14,
  padding: '14px 20px',
  fontSize: 16,
  fontWeight: 600,
  cursor: 'pointer',
  fontFamily: 'var(--font-ui)',
};

export const destructiveOutlineButtonStyle: CSSProperties = {
  width: '100%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
  background: 'transparent',
  color: vmTokens.statusError,
  border: `1px solid ${vmTokens.statusError}`,
  borderRadius: 14,
  padding: '12px 16px',
  fontSize: 16,
  fontWeight: 600,
  cursor: 'pointer',
  fontFamily: 'var(--font-ui)',
};

export const goldFillButtonStyle: CSSProperties = {
  background: vmTokens.gold,
  color: vmTokens.goldOnLight,
  border: 'none',
  borderRadius: 14,
  padding: '12px 32px',
  fontSize: 16,
  fontWeight: 600,
  cursor: 'pointer',
  fontFamily: 'var(--font-ui)',
};

// ─── Picker-item text helpers (used for selected vs unselected rows) ─────

export function pickerItemTextStyle(isSelected: boolean): CSSProperties {
  return {
    flex: 1,
    fontSize: 16,
    color: isSelected ? vmTokens.goldText : vmTokens.textPrimary,
    fontWeight: isSelected ? 500 : 400,
  };
}

// ─── Modal / overlay helpers ──────────────────────────────────────────────

/** Full-screen scrim for all dialog overlays. */
export const modalOverlayStyle: CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(0,0,0,0.5)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 20,
  zIndex: 1000,
};

/** Card that the modal content sits in. */
export const modalCardStyle: CSSProperties = {
  background: vmTokens.surfaceRaisedBg,
  borderRadius: 14,
  padding: 20,
  width: '100%',
  maxWidth: 400,
  boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)',
};

/** Title text inside a modal. */
export const modalTitleStyle: CSSProperties = {
  fontSize: 20,
  fontWeight: 700,
  color: vmTokens.textPrimary,
  textAlign: 'center',
};

/** Subtitle / helper text inside a modal. */
export const modalSubtitleStyle: CSSProperties = {
  fontSize: 14,
  color: vmTokens.textSecondary,
  textAlign: 'center',
  marginBottom: 20,
};

/** Inset box that lists the data that will be deleted. */
export const modalDataListStyle: CSSProperties = {
  background: vmTokens.rowSelectedBg,
  borderRadius: 14,
  padding: 16,
  marginBottom: 20,
};

/** Title row inside the data-list box. */
export const modalDataListTitleStyle: CSSProperties = {
  fontSize: 14,
  fontWeight: 600,
  color: vmTokens.textPrimary,
  marginBottom: 12,
};

/** Individual row item inside the data-list box. */
export const modalDataItemStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  marginBottom: 8,
};

/** Text alongside each data-list icon. */
export const modalDataItemTextStyle: CSSProperties = {
  fontSize: 14,
  color: vmTokens.textSecondary,
  marginLeft: 8,
};

/** Side-by-side button row at modal footer. */
export const modalButtonRowStyle: CSSProperties = {
  display: 'flex',
  gap: 12,
};

/** Cancel button — neutral, non-destructive. */
export const modalCancelButtonStyle: CSSProperties = {
  flex: 1,
  background: vmTokens.rowSelectedBg,
  color: vmTokens.textPrimary,
  padding: '12px 20px',
  border: 'none',
  borderRadius: 14,
  fontSize: 16,
  fontWeight: 600,
  cursor: 'pointer',
};

/** Primary destructive confirm button (red fill). */
export const modalDestructiveButtonStyle: CSSProperties = {
  flex: 1,
  background: vmTokens.statusError,
  color: '#ffffff',
  padding: '12px 20px',
  border: 'none',
  borderRadius: 14,
  fontSize: 16,
  fontWeight: 600,
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: 48,
};

/** Warning callout box (red-tinted, left-border accent). */
export const modalWarningBoxStyle: CSSProperties = {
  background: 'rgba(220,38,38,0.08)',
  borderLeft: `4px solid ${vmTokens.statusError}`,
  padding: 16,
  borderRadius: 14,
  marginBottom: 24,
};

/** Bold title inside the warning callout. */
export const modalWarningTitleStyle: CSSProperties = {
  fontSize: 16,
  fontWeight: 700,
  color: vmTokens.statusError,
  marginBottom: 8,
};

/** Body text inside the warning callout. */
export const modalWarningTextStyle: CSSProperties = {
  fontSize: 14,
  color: vmTokens.textSecondary,
  lineHeight: '20px',
};

/** Inline error row (icon + message). */
export const modalErrorContainerStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  background: 'rgba(220,38,38,0.08)',
  padding: '8px 12px',
  borderRadius: 6,
  marginBottom: 12,
};

/** Text inside the inline error row. */
export const modalErrorTextStyle: CSSProperties = {
  fontSize: 14,
  color: vmTokens.statusError,
  marginLeft: 6,
  flex: 1,
};
