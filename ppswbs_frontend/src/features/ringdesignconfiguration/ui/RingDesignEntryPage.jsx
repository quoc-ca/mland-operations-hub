import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useT } from '../../../shared/i18n/I18nProvider';
import { useAuth } from '../../../shared/auth/AuthProvider';
import { messages } from '../messages';
import '../ring-design.css';

const ENTRY_ENV_PREF_KEY = 'ppswbs_ring_entry_env_pref_v1';

function readStoredEnvPref() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(ENTRY_ENV_PREF_KEY);
    return raw === '2D' || raw === '3D' ? raw : null;
  } catch {
    return null;
  }
}

export default function RingDesignEntryPage() {
  const navigate = useNavigate();
  const t = useT(messages);
  const { status } = useAuth();
  const isSignedIn = status === 'signed-in';

  const [preferredEnv, setPreferredEnv] = useState(readStoredEnvPref);
  const [leavingQuestion, setLeavingQuestion] = useState(false);
  const transitionTimerRef = useRef(null);

  useEffect(() => () => {
    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current);
    }
  }, []);

  const handleChooseEnv = (choice) => {
    if (leavingQuestion) return;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(ENTRY_ENV_PREF_KEY, choice);
      }
    } catch {
      // ignore storage errors
    }
    setLeavingQuestion(true);
    transitionTimerRef.current = setTimeout(() => {
      setPreferredEnv(choice);
      setLeavingQuestion(false);
    }, 180);
  };

  const card2d = {
    key: '2D',
    testId: 'entry-2d-card',
    bg: "url('/ring-design/entry-2d.jpg')",
    title: t('entry2dTitle'),
    desc: t('entry2dDesc'),
    btnTestId: 'entry-2d-start-btn',
    btnLabel: t('startConfiguring'),
    path: '/design/rings/configure?mode=BLANK',
  };

  const card3d = {
    key: '3D',
    testId: 'entry-3d-card',
    bg: "url('/ring-design/entry-3d.jpg')",
    title: t('entry3dTitle'),
    desc: t('entry3dDesc'),
    btnTestId: 'entry-3d-start-btn',
    btnLabel: t('start3DConfiguring'),
    path: '/design/rings/configure-3d',
  };

  const orderedCards = preferredEnv === '3D' ? [card3d, card2d] : [card2d, card3d];

  return (
    <div className="ring-design-container ring-entry-page" data-testid="ring-design-entry-page">
      <div className="ring-entry-grid">
        {/* Div 1: col 1 - col 12 */}
        <div className="ring-entry-col-12 ring-design-header">
          <h1 className="ring-design-title">{t('entryWelcomeTitle')}</h1>
          <p className="ring-design-subtitle">{t('entryWelcomeDesc')}</p>
        </div>

        {/* Div 2: col 1 - col 12 (Question on first visit -> 2 centered 4-col boxes) */}
        <div className="ring-entry-col-12 ring-entry-starting-section">
          {!preferredEnv ? (
            <div
              className={`ring-entry-question-card${leavingQuestion ? ' is-leaving' : ''}`}
              data-testid="entry-env-question"
            >
              <h2 className="ring-entry-question-title">{t('entryEnvQuestion')}</h2>
              <div className="ring-entry-question-actions">
                <button
                  type="button"
                  className="ring-entry-question-btn"
                  data-testid="entry-env-choice-2d"
                  onClick={() => handleChooseEnv('2D')}
                >
                  {t('entryEnvOption2d')}
                </button>
                <button
                  type="button"
                  className="ring-entry-question-btn"
                  data-testid="entry-env-choice-3d"
                  onClick={() => handleChooseEnv('3D')}
                >
                  {t('entryEnvOption3d')}
                </button>
              </div>
            </div>
          ) : (
            <div
              className="ring-entry-col-12 ring-entry-cards-grid ring-entry-cards-grid--two ring-entry-cards-reveal"
              data-testid="entry-cards-container"
            >
              {orderedCards.map((card, idx) => (
                <div key={card.key} className="ring-entry-card-slot">
                  <div
                    className={`ring-entry-slot-label ${idx === 0 ? 'is-recommended' : 'is-explore'}`}
                    data-testid={`entry-slot-label-${idx}`}
                  >
                    {idx === 0 ? t('entryBoxRecommended') : t('entryBoxExploreMore')}
                  </div>
                  <div
                    className="ring-entry-card ring-entry-card--bg"
                    data-testid={card.testId}
                    style={{ '--ring-entry-bg-image': card.bg }}
                    onClick={() => navigate(card.path)}
                  >
                    <div className="ring-entry-card-body">
                      <h2 className="ring-entry-card-title">{card.title}</h2>
                      <p className="ring-entry-card-desc">{card.desc}</p>
                    </div>
                    <div className="ring-entry-card-actions">
                      <button
                        type="button"
                        className="ring-btn-primary"
                        data-testid={card.btnTestId}
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(card.path);
                        }}
                      >
                        {card.btnLabel}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Div 3: col 1 - col 12 (Ready models + signed-in history link) */}
        <div className="ring-entry-col-12 ring-entry-footer-bar">
          <div className="ring-entry-models-row">
            <span className="ring-entry-models-hint">{t('entryModelsHint')}</span>
            <button
              type="button"
              className="ring-btn-secondary ring-entry-models-btn"
              data-testid="entry-models-card"
              onClick={() => navigate('/design/rings/models')}
            >
              {t('entryModelsBtn')}
            </button>
          </div>
          {isSignedIn && (
            <Link
              to="/my/designs"
              className="ring-entry-history-link"
              data-testid="entry-history-link"
            >
              {t('entryHistoryLink')}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
