// "Just signed in interactively" marker of 015 (WF-07, FR-020a). Set by the sign-in page right before it navigates
// on, read once by PersonalizationPrompt and removed at once, so a reload or a restored session never shows the
// prompt. Only this flag is stored (sessionStorage, this tab); no personal data.
const KEY = 'mland:personalization:interactive-sign-in';

/** Fired on window when the marker is set, so a layout that is already mounted can react. */
export const INTERACTIVE_SIGN_IN = 'mland:personalization:interactive-sign-in';

export function markInteractiveSignIn() {
  try {
    window.sessionStorage.setItem(KEY, '1');
  } catch {
    return;
  }
  window.dispatchEvent(new Event(INTERACTIVE_SIGN_IN));
}

/** True while the marker is set; does not remove it. */
export function hasInteractiveSignIn() {
  try {
    return window.sessionStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

/** True once after markInteractiveSignIn; the marker is removed by this call. */
export function consumeInteractiveSignIn() {
  try {
    const marked = window.sessionStorage.getItem(KEY) === '1';
    window.sessionStorage.removeItem(KEY);
    return marked;
  } catch {
    return false;
  }
}
