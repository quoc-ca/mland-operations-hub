import React from 'react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { I18nProvider } from '../shared/i18n/I18nProvider';
import RouteErrorFallback, { isChunkLoadError } from './RouteErrorFallback';

vi.mock('../features/ringdesignconfiguration/ui/threed/RingCanvas3DInner', () => {
  throw new TypeError('Failed to fetch dynamically imported module: https://example.com/assets/RingCanvas3DInner-old.js');
});

import RingCanvas3D from '../features/ringdesignconfiguration/ui/threed/RingCanvas3D';

function renderWithRouter(element, onReload) {
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element,
        errorElement: <RouteErrorFallback onReload={onReload} />,
      },
    ],
    { initialEntries: ['/'] },
  );
  return render(
    <I18nProvider>
      <RouterProvider router={router} />
    </I18nProvider>,
  );
}

describe('RouteErrorFallback and RingCanvas3D ErrorBoundary', () => {
  let consoleErrorSpy;

  beforeEach(() => {
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => { });
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it('detects dynamic import chunk load errors', () => {
    expect(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: /assets/a.js'))).toBe(true);
    expect(isChunkLoadError(new Error('Importing a module script failed'))).toBe(true);
    expect(isChunkLoadError(new Error('Random runtime error'))).toBe(false);
  });

  it('renders chunk-update message and triggers reload button on route error', async () => {
    const user = userEvent.setup();
    const onReload = vi.fn();

    function ExplodingRoute() {
      throw new TypeError('Failed to fetch dynamically imported module: /assets/RingCanvas3DInner-old.js');
    }

    renderWithRouter(<ExplodingRoute />, onReload);

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Unable to display this page')).toBeInTheDocument();
    expect(screen.getByText(/The app may have been updated/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reload page' }));
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it('renders generic error message for non-chunk route errors', async () => {
    function ExplodingRoute() {
      throw new Error('Unexpected null reference');
    }

    renderWithRouter(<ExplodingRoute />, vi.fn());

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/An unexpected error occurred/)).toBeInTheDocument();
  });

  it('catches RingCanvas3DInner load failure locally without crashing sibling UI', async () => {
    const user = userEvent.setup();
    const onReload = vi.fn();

    render(
      <I18nProvider>
        <div>
          <p>Surrounding page content</p>
          <RingCanvas3D height={300} onReload={onReload} />
        </div>
      </I18nProvider>,
    );

    expect(screen.getByText('Surrounding page content')).toBeInTheDocument();
    expect(await screen.findByText('Unable to load 3D preview')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reload page' }));
    expect(onReload).toHaveBeenCalledTimes(1);
  });
});
