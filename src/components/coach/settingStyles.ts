/** The field and save-button looks of a Class settings card (SettingCard). */

import type { CSSProperties } from 'react';
import { dt } from './dashboardTheme';

export const settingInput: CSSProperties = {
  minWidth: 0,
  minHeight: 42,
  boxSizing: 'border-box',
  fontSize: 14,
  padding: '10px 12px',
  border: `1px solid ${dt.inputBorder}`,
  borderRadius: 9,
  background: dt.inputBg,
  color: dt.textPrimary,
  fontFamily: dt.sans,
  outline: 'none',
};

export function settingSave(enabled: boolean): CSSProperties {
  return {
    flex: 'none',
    minHeight: 42,
    background: enabled ? dt.brightGold : dt.barTrack,
    color: enabled ? dt.textPrimary : dt.textLight,
    fontWeight: 700,
    fontSize: 13.5,
    padding: '0 18px',
    borderRadius: 9,
    border: 'none',
    cursor: enabled ? 'pointer' : 'default',
    fontFamily: dt.sans,
  };
}
