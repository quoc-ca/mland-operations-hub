import React from 'react';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { fakeSession, json, mockFetch, renderRoutes } from '../test/render';
import { workshopRoutes } from './routes';

const PACKAGE = {
  packageId: 5,
  name: 'Wax Casting',
  publicPrice: '500000',
  requiredSessionCount: 1,
  minParticipants: 1,
  maxParticipants: 4,
};

function formatYmd(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDdMm(date) {
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${d}/${m}`;
}

describe('WorkshopDetailPage default date range', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('defaults to a 5-day inclusive range (today through today + 4 days) in English', async () => {
    const today = new Date();
    const endDate = new Date(today);
    endDate.setDate(today.getDate() + 4);

    const calls = mockFetch({
      'GET /api/v1/workshop-packages/5': json(200, PACKAGE),
      'GET /api/v1/workshop-packages/5/locations': json(200, [{ id: 2, name: 'MLAND Hoan Kiem' }]),
      'GET /api/v1/workshop-packages/5/sessions': json(200, []),
    });

    renderRoutes(workshopRoutes, {
      path: '/workshops/5?locationId=2',
      session: fakeSession('signed-out'),
      language: 'en',
    });

    const rangeText = `${formatDdMm(today)} – ${formatDdMm(endDate)}`;
    const trigger = (await screen.findByText(rangeText)).closest('button');
    expect(trigger).toBeTruthy();

    await waitFor(() => {
      const sessionCall = calls.find(c => c.path === '/api/v1/workshop-packages/5/sessions');
      expect(sessionCall).toBeTruthy();
      expect(sessionCall.query.from).toBe(formatYmd(today));
      expect(sessionCall.query.to).toBe(formatYmd(endDate));
    });
  });
});
