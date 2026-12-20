import React from 'react';
import { PHASES, TOTAL_DURATION, type PhaseId, type TimelineSnapshot } from '../graphics/timeline';
import type { HoveredPhrase, SelectedPhrase } from './RoseCanvas';
import { LANGUAGES } from '../data/languages';
import { TOTAL_PHRASES } from '../graphics/timeline';

interface HudOverlayProps {
  snapshot: TimelineSnapshot;
  isPlaying: boolean;
  isReady: boolean;
  hoveredPhrase: HoveredPhrase | null;
  selected: SelectedPhrase | null;
  showTapHint: boolean;
  onCloseSelected: () => void;
  onStep: (dir: 1 | -1) => void;
  onTogglePlay: () => void;
  onReplay: () => void;
  onSeek: (timeSec: number) => void;
  showStart: boolean;
  onStart: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

function formatTimer(seconds: number): string {
  const clamped = Math.max(0, Math.min(TOTAL_DURATION, Math.floor(seconds)));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  snapshot,
  isPlaying,
  isReady,
  hoveredPhrase,
  selected,
  showTapHint,
  onCloseSelected,
  onStep,
  onTogglePlay,
  onReplay,
  onSeek,
  showStart,
  onStart,
  muted,
  onToggleMute,
}) => {
  const phaseOrder: PhaseId[] = ['bud', 'stem', 'bloom', 'quote'];
  const activeIdx = phaseOrder.indexOf(snapshot.activePhase);

  const handleTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(frac * TOTAL_DURATION);
  };

  return (
    <div className="hud-root">
      {/* Ultra-subtle top bar */}
      <header className="hud-top-bar">
        <span>Language_of_Love — React · Three.js</span>
      </header>

      {/* Top-Left Telemetry Counter */}
      <aside className="hud-telemetry" aria-label="Telemetry">
        <div className="telemetry-block">
          <div className="telemetry-label">sentences</div>
          <div className="telemetry-value-row">
            <span className="telemetry-value">
              {snapshot.sentenceCount.toLocaleString('en-US')}
            </span>
            <span className="telemetry-total"> / {TOTAL_PHRASES.toLocaleString('en-US')}</span>
          </div>
        </div>

        <div className="telemetry-block">
          <div className="telemetry-label">languages</div>
          <div className="telemetry-value-row">
            <span className="telemetry-value">{snapshot.languageCount}</span>
            <span className="telemetry-total"> / {LANGUAGES.length}</span>
          </div>
        </div>
      </aside>

      {/* Loading fade-in indicator while fonts & 4K atlas initialize (< 1s) */}
      {!isReady && (
        <div className="hud-initializing">
          <span>weaving {LANGUAGES.length} languages…</span>
        </div>
      )}

      {/* Act 4 Poetic Quote Reveal */}
      <div
        className="hud-quote"
        style={{
          opacity: selected ? 0 : snapshot.quoteOpacity,
          transition: 'opacity 0.35s ease',
          transform: `translate(-50%, ${(1 - snapshot.quoteOpacity) * 10}px)`,
        }}
        aria-hidden={snapshot.quoteOpacity < 0.05}
      >
        <p className="quote-line">Love has no language,</p>
        <p className="quote-line">yet every language knows how to express it.</p>
      </div>

      {/* Hover Tooltip in Free-Explore Mode */}
      {hoveredPhrase && (
        <div
          className="phrase-tooltip"
          style={{
            left: Math.min(window.innerWidth - 240, hoveredPhrase.x + 16),
            top: Math.max(16, hoveredPhrase.y - 44),
          }}
        >
          <span className="tooltip-lang">{hoveredPhrase.language.name}</span>
          <span
            className="tooltip-native"
            dir={hoveredPhrase.language.rtl ? 'rtl' : 'ltr'}
          >
            {hoveredPhrase.language.phrase}
          </span>
          {hoveredPhrase.language.pronunciation && (
            <span className="tooltip-pron">{hoveredPhrase.language.pronunciation}</span>
          )}
          <span className="tooltip-meaning">“I love you” · click to open</span>
        </div>
      )}

      {/* Start screen: one tap unlocks sound and opens the rose */}
      {showStart && (
        <button type="button" className="start-screen" onClick={onStart} disabled={!isReady}>
          <span className="start-title">Language of Love</span>
          <span className="start-sub">
            {TOTAL_PHRASES.toLocaleString('en-US')} “I love you”s · {LANGUAGES.length} languages
          </span>
          <span className="start-cta">{isReady ? 'tap to open the rose' : 'weaving the petals…'}</span>
          <span className="start-sound">🔊 best with sound on</span>
        </button>
      )}

      {/* Hint once the rose has opened */}
      {showTapHint && !selected && (
        <div className="tap-hint">tap any word to see its language ✦</div>
      )}

      {/* Language card: tapped word -> language, native phrase, pronunciation, meaning */}
      {selected && (
        <div className="lang-card" role="dialog" aria-label={`${selected.language.name}: I love you`}>
          <div className="lang-card-head">
            <span className="lang-card-name">{selected.language.name}</span>
            <span className="lang-card-count">
              {selected.languageIndex + 1} / {LANGUAGES.length}
            </span>
            <button type="button" className="lang-card-close" onClick={onCloseSelected} aria-label="Close">
              ✕
            </button>
          </div>
          <div
            className="lang-card-native"
            dir={selected.language.rtl ? 'rtl' : 'ltr'}
            style={{ fontFamily: selected.language.fontFamily }}
          >
            {selected.language.phrase}
          </div>
          {selected.language.pronunciation && (
            <div className="lang-card-pron">
              <span className="lang-card-label">say it</span>“{selected.language.pronunciation}”
            </div>
          )}
          <div className="lang-card-meaning">
            <span className="lang-card-heart">♥</span> I love you
          </div>
          {selected.language.quote && (
            <div className="lang-card-quote" key={selected.languageIndex}>
              {selected.language.quote}
            </div>
          )}
          <div className="lang-card-nav">
            <button type="button" onClick={() => onStep(-1)} aria-label="Previous language">
              ‹ prev
            </button>
            <span className="lang-card-glow">glowing on the rose</span>
            <button type="button" onClick={() => onStep(1)} aria-label="Next language">
              next ›
            </button>
          </div>
        </div>
      )}

      {/* Bottom Timeline & Phase Bar */}
      <footer className="hud-bottom">
        <div
          className="timeline-track-hit"
          onClick={handleTrackClick}
          role="slider"
          aria-label="Animation timeline"
          aria-valuemin={0}
          aria-valuemax={TOTAL_DURATION}
          aria-valuenow={Number(snapshot.elapsed.toFixed(1))}
        >
          <div className="timeline-track">
            <div
              className="timeline-fill"
              style={{ width: `${snapshot.progress * 100}%` }}
            />
          </div>
        </div>

        <div className="timeline-meta-row">
          <div className="phase-list">
            {PHASES.map((phase, idx) => {
              const isCompletedOrActive = idx <= activeIdx;
              const isCurrent = phase.id === snapshot.activePhase;
              return (
                <button
                  key={phase.id}
                  type="button"
                  onClick={() => onSeek(phase.startSec)}
                  className={`phase-btn ${isCurrent ? 'is-current' : ''} ${
                    isCompletedOrActive ? 'is-reached' : ''
                  }`}
                >
                  <span className="phase-dot" aria-hidden="true">
                    {isCompletedOrActive ? '●' : '○'}
                  </span>
                  <span>{phase.label}</span>
                </button>
              );
            })}
          </div>

          <div className="timeline-right">
            <div className="timeline-controls">
              <button
                type="button"
                className="ctrl-btn"
                onClick={onToggleMute}
                title={muted ? 'Sound on' : 'Mute'}
                aria-label={muted ? 'Turn sound on' : 'Mute sound'}
              >
                {muted ? '🔇' : '🔊'}
              </button>
              <button
                type="button"
                className="ctrl-btn"
                onClick={snapshot.isComplete ? onReplay : onTogglePlay}
                title={snapshot.isComplete ? 'Replay' : isPlaying ? 'Pause' : 'Play'}
              >
                {snapshot.isComplete ? '↺ replay' : isPlaying ? '❚❚ pause' : '▶ play'}
              </button>
              {!snapshot.isComplete && snapshot.elapsed > 0.5 && (
                <button
                  type="button"
                  className="ctrl-btn"
                  onClick={onReplay}
                  title="Restart from beginning"
                >
                  ↺
                </button>
              )}
            </div>
            <div className="timeline-timer">{formatTimer(snapshot.elapsed)}</div>
          </div>
        </div>
      </footer>
    </div>
  );
};
