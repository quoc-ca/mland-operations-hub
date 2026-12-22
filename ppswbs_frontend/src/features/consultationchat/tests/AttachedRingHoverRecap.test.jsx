import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { I18nProvider } from '../../../shared/i18n/I18nProvider';
import AttachedRingHoverRecap from '../ui/AttachedRingHoverRecap';

describe('AttachedRingHoverRecap Component', () => {
  const sampleConversation = {
    conversationReference: 'CONV-TEST-001',
    contextType: 'WORKSHOP_RING_DESIGN',
    contextSnapshot: {
      displayCode: 'DSG-TEST-RING',
      displayName: 'Nhẫn Bạc Đôi Tình Nhân',
      designVersion: 2,
      componentSnapshot: {
        materialReference: 'MAT-SILVER-925',
        shapeReference: 'SHP-CLASSIC-ROUND',
        ringSize: 12,
        thicknessMm: 2.0,
        bandWidthMm: 4.0,
        engraving: {
          text: 'Forever Love',
          placement: 'INNER_BAND',
        },
        components: [
          { type: 'GEMSTONE', label: 'Kim Cương CZ', quantity: 3 },
          { type: 'MILGRAIN_EDGE', label: 'Viền bi Milgrain', quantity: 1 },
        ],
      },
    },
  };

  it('renders children trigger and shows rich popover with dual-view SVG and specs on mouse enter', () => {
    render(
      <I18nProvider initialLanguage="vi">
        <AttachedRingHoverRecap conversation={sampleConversation}>
          <button data-testid="hover-trigger">Icon Thiết Kế</button>
        </AttachedRingHoverRecap>
      </I18nProvider>
    );

    const trigger = screen.getByTestId('hover-trigger');
    expect(trigger).toBeInTheDocument();

    // Hover popover should not be visible before hover
    expect(screen.queryByTestId('attached-ring-hover-recap')).not.toBeInTheDocument();

    // Trigger mouse enter
    fireEvent.mouseEnter(trigger.parentElement);

    // Now popover should appear
    const popover = screen.getByTestId('attached-ring-recap-popover');
    expect(popover).toBeInTheDocument();

    // Verify rich header details
    expect(screen.getByText(/Nhẫn Bạc Đôi Tình Nhân/)).toBeInTheDocument();
    expect(screen.getByText('v2')).toBeInTheDocument();

    // Verify dual-view SVG render
    expect(screen.getByText('Mặt chính diện (Top View)')).toBeInTheDocument();
    expect(screen.getByText('Bản ngang (Side Profile)')).toBeInTheDocument();

    // Verify full specifications table
    expect(screen.getByText('Bạc Ý 925')).toBeInTheDocument();
    expect(screen.getByText('Tròn cổ điển')).toBeInTheDocument();
    expect(screen.getByText(/Ni 12/)).toBeInTheDocument();
    expect(screen.getByText(/2 mm × 4 mm/)).toBeInTheDocument();
    expect(screen.getByText(/Forever Love/)).toBeInTheDocument();
  });
});
