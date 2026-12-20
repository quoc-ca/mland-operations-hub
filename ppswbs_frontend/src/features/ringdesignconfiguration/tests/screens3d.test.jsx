import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import RingDesignEntryPage from '../ui/RingDesignEntryPage';
import Design3dDetailModal from '../../designreview/components/Design3dDetailModal';
import AttachedRingHoverRecap from '../../consultationchat/ui/AttachedRingHoverRecap';

vi.mock('../../../shared/auth/AuthProvider', () => ({
  useAuth: () => ({ status: 'signed-in', userId: 1 }),
}));

vi.mock('../../../shared/i18n/I18nProvider', async () => {
  const actual = await vi.importActual('../../../shared/i18n/I18nProvider');
  return {
    ...actual,
    useLanguage: () => ({ language: 'vi', setLanguage: () => {} }),
    useT: (dict) => (key) => dict?.vi?.[key] || key,
  };
});

describe('3D Entry, Detail Modal & Chat Hover Recap Integration', () => {
  it('renders 3D & 2D mode cards on EntryPage when environment preference is stored', () => {
    window.localStorage.setItem('ppswbs_ring_entry_env_pref_v1', '3D');
    render(
      <MemoryRouter initialEntries={['/design/rings']}>
        <RingDesignEntryPage />
      </MemoryRouter>,
    );
    expect(screen.getByTestId('ring-design-entry-page')).toBeTruthy();
    expect(screen.getByTestId('entry-models-card')).toBeTruthy();
    expect(screen.getByTestId('entry-2d-card')).toBeTruthy();
    expect(screen.getByTestId('entry-3d-card')).toBeTruthy();
    expect(screen.getByTestId('entry-3d-start-btn')).toBeTruthy();
    window.localStorage.removeItem('ppswbs_ring_entry_env_pref_v1');
  });

  it('renders Design3dDetailModal with a 3D snapshot cleanly without WebGL crash', async () => {
    const snap3d = {
      renderMode: '3D',
      materialReference: 'MAT-SILVER-925',
      ringSize: '14',
      sectorCount: 2,
      sectors: [
        { sectorIndex: 0, bandWidthMm: 4.0, thicknessMm: 2.0, profileShape: 'beveled', surfaceTexture: 'ball-peen' },
        { sectorIndex: 1, bandWidthMm: 3.0, thicknessMm: 1.8, profileShape: 'domed', surfaceTexture: 'polished' },
      ],
      components: [{ reference: 'GEM-CZ-WHITE-2MM', quantity: 1 }],
      attachments: [{ reference: 'ATT-BEAD-EDGE', quantity: 1 }],
      previewImageUrl: 'data:image/webp;base64,MOCKTHUMB',
    };
    render(
      <Design3dDetailModal
        isOpen={true}
        onClose={() => {}}
        designSnapshot={snap3d}
        designReference="DSG-3D-TEST"
      />,
    );
    expect(screen.getByTestId('design-3d-detail-modal')).toBeTruthy();
    expect(await screen.findByText(/Thiết kế 3D \(2 phần\)/)).toBeTruthy();
  });

  it('renders 3D snapshot image thumbnail in Consultation Chat hover recap without spawning WebGL canvas', () => {
    const conversation = {
      contextType: 'WORKSHOP_RING_DESIGN',
      contextReference: 'DSG-3D-CHAT',
      contextVersion: 2,
      contextSnapshot: {
        displayCode: 'DSG-3D-CHAT',
        displayName: 'Nhẫn 3D 2 phần',
        designVersion: 2,
        preview: {
          summary: 'Thiết kế 3D (2 phần) · MAT-SILVER-925 · Size 14',
          imageUrl: 'data:image/webp;base64,THUMBDATA',
        },
        componentSnapshot: {
          renderMode: '3D',
          sectorCount: 2,
          materialReference: 'MAT-SILVER-925',
          ringSize: '14',
          previewImageUrl: 'data:image/webp;base64,THUMBDATA',
        },
      },
    };
    render(
      <AttachedRingHoverRecap conversation={conversation}>
        <button type="button">Hover me</button>
      </AttachedRingHoverRecap>,
    );
    fireEvent.mouseEnter(screen.getByTestId('attached-ring-hover-trigger'));
    const recapBox = screen.getByTestId('recap-3d-snapshot');
    expect(recapBox).toBeTruthy();
    expect(recapBox.querySelector('img')?.getAttribute('src')).toBe('data:image/webp;base64,THUMBDATA');
    expect(document.querySelectorAll('canvas').length).toBe(0);
  });
});
