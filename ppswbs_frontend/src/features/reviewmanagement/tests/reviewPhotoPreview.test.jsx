import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { I18nProvider } from '../../../shared/i18n/I18nProvider';
import ReviewCard from '../ui/ReviewCard';

// Review photos are data: URLs; Chrome and Edge leave a new tab blank for them, so a photo opens in a popup instead.
const photo = 'data:image/png;base64,iVBORw0KGgo=';
const review = { id: 1, rating: 5, status: 'PUBLIC', maskedDisplayName: 'K*** Viên', bodyText: 'nhẫn xinh', imageUrls: [photo] };

function renderCard() {
  return render(<I18nProvider initialLanguage="en"><ReviewCard review={review} /></I18nProvider>);
}

afterEach(() => vi.restoreAllMocks());

describe('Review photo popup', () => {
  it('opens the photo enlarged on the page without opening a tab', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    renderCard();

    fireEvent.click(screen.getByAltText('Review attachment 1'));

    const dialog = screen.getByRole('dialog', { name: 'Review photo 1' });
    expect(dialog.querySelector('img')).toHaveAttribute('src', photo);
    expect(open).not.toHaveBeenCalled();
  });

  it.each([
    ['the close button', () => fireEvent.click(screen.getByRole('button', { name: 'Close photo' }))],
    ['Escape', () => fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })],
    ['a click outside the photo', () => fireEvent.click(document.querySelector('.review-photo-preview'))],
  ])('closes with %s', (_, close) => {
    renderCard();
    fireEvent.click(screen.getByAltText('Review attachment 1'));

    close();

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('stays open on a click on the photo itself', () => {
    renderCard();
    fireEvent.click(screen.getByAltText('Review attachment 1'));

    fireEvent.click(screen.getByAltText('Review photo 1'));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
