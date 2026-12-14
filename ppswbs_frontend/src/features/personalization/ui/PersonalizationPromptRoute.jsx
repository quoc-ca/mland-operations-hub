import React from 'react';
import { Outlet } from 'react-router';
import { PersonalizationPrompt } from './PersonalizationPrompt';

/**
 * Layout route that keeps one post-sign-in personalization prompt (015 WF-07) above every page, including the home
 * page "/", which sits outside AppLayout and is where a Member lands after signing in. The prompt itself decides
 * whether to show (marker, signed in, Member, NOT_ANSWERED) and never navigates.
 */
export function PersonalizationPromptRoute() {
  return (
    <>
      <Outlet />
      <PersonalizationPrompt />
    </>
  );
}
