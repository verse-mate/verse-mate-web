import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PdfDownload } from './CoachUi';
import { captureCoachInApp } from './coachInApp';

function renderButton(pdfUrl?: string) {
  return render(
    <MemoryRouter>
      <PdfDownload reportId="r1" pdfUrl={pdfUrl} onPrint={vi.fn()} />
    </MemoryRouter>,
  );
}

describe('the print control inside the mobile app browser', () => {
  beforeEach(() => {
    sessionStorage.clear();
    window.history.replaceState({}, '', '/coach');
  });

  it('is offered in a normal browser', () => {
    renderButton();
    expect(screen.getByTestId('coach-report-pdf-r1')).toBeInTheDocument();
  });

  it('is hidden when the address carries in_app=1', () => {
    window.history.replaceState({}, '', '/coach?in_app=1');
    renderButton();
    expect(screen.queryByTestId('coach-report-pdf-r1')).toBeNull();
  });

  it('stays hidden on a later page without the marker in the same session', () => {
    window.history.replaceState({}, '', '/coach?in_app=1');
    captureCoachInApp();
    window.history.replaceState({}, '', '/coach/sessions');
    renderButton();
    expect(screen.queryByTestId('coach-report-pdf-r1')).toBeNull();
  });

  it('does not treat other values of the parameter as the marker', () => {
    window.history.replaceState({}, '', '/coach?in_app=0');
    renderButton();
    expect(screen.getByTestId('coach-report-pdf-r1')).toBeInTheDocument();
  });

  it('keeps the download link for a stored PDF file', () => {
    window.history.replaceState({}, '', '/coach?in_app=1');
    renderButton('https://drive.google.com/file/d/abc123/view');
    expect(screen.getByTestId('coach-report-pdf-r1')).toHaveAttribute('href');
  });
});
