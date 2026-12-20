import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RoseCanvas, type HoveredPhrase, type SelectedPhrase } from './components/RoseCanvas';
import { LANGUAGES } from './data/languages';
import { HudOverlay } from './components/HudOverlay';
import { evaluateTimeline, type TimelineSnapshot } from './graphics/timeline';
import { soundtrack } from './audio/soundtrack';

// ?t=… links (testing / sharing a moment) skip the start screen
const SKIP_INTRO = new URLSearchParams(window.location.search).has('t');

export const App: React.FC = () => {
  const [snapshot, setSnapshot] = useState<TimelineSnapshot>(() => evaluateTimeline(0));
  const [started, setStarted] = useState(SKIP_INTRO);
  const [isPlaying, setIsPlaying] = useState(SKIP_INTRO);
  const [muted, setMuted] = useState(() => soundtrack.isMuted());
  const [isReady, setIsReady] = useState(false);
  const [hoveredPhrase, setHoveredPhrase] = useState<HoveredPhrase | null>(null);
  const [selected, setSelected] = useState<SelectedPhrase | null>(null);
  const [hasTapped, setHasTapped] = useState(false);

  const handleSelect = useCallback((sel: SelectedPhrase | null) => {
    setSelected(sel);
    if (sel) {
      setHasTapped(true);
      soundtrack.chime();
    }
  }, []);

  // browse languages one by one from the card
  const handleStep = useCallback((dir: 1 | -1) => {
    setSelected((cur) => {
      const i = cur ? (cur.languageIndex + dir + LANGUAGES.length) % LANGUAGES.length : 0;
      return { language: LANGUAGES[i], languageIndex: i };
    });
    soundtrack.chime();
  }, []);
  const [seekVersion, setSeekVersion] = useState(0);
  const seekTimeRef = useRef<number | null>(null);

  const handleSeek = useCallback((timeSec: number) => {
    seekTimeRef.current = timeSec;
    soundtrack.seek(timeSec);
    setSeekVersion((v) => v + 1);
    setSnapshot(evaluateTimeline(timeSec));
    setHoveredPhrase(null);
    setSelected(null);
    setIsPlaying(true);
  }, []);

  // Open with ?t=12 to jump straight to second 12 (handy for testing / sharing a moment)
  useEffect(() => {
    const t = Number(new URLSearchParams(window.location.search).get('t'));
    if (t > 0) handleSeek(t);
    if (new URLSearchParams(window.location.search).has('pause')) setIsPlaying(false);
  }, [handleSeek]);

  const handleReplay = useCallback(() => {
    handleSeek(0);
  }, [handleSeek]);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((p) => !p);
  }, []);

  // The song follows the animation clock (play, pause, seek, replay)
  useEffect(() => {
    if (started) soundtrack.sync(snapshot.elapsed, isPlaying);
  }, [snapshot.elapsed, isPlaying, started]);

  // First tap: unlock sound and start the rose from the very beginning, in sync with the song
  const handleStart = useCallback(() => {
    soundtrack.unlock();
    setStarted(true);
    handleSeek(0);
  }, [handleSeek]);

  const handleToggleMute = useCallback(() => {
    setMuted((m) => {
      soundtrack.setMuted(!m);
      return !m;
    });
  }, []);

  const handleReady = useCallback(() => {
    setIsReady(true);
  }, []);

  return (
    <main className="app-viewport">
      <RoseCanvas
        isPlaying={isPlaying}
        seekVersion={seekVersion}
        seekTimeRef={seekTimeRef}
        onTimelineUpdate={setSnapshot}
        onHoverPhrase={setHoveredPhrase}
        onSelectPhrase={handleSelect}
        selectedLangIndex={selected ? selected.languageIndex : -1}
        onReady={handleReady}
      />
      <HudOverlay
        snapshot={snapshot}
        isPlaying={isPlaying}
        isReady={isReady}
        hoveredPhrase={hoveredPhrase}
        selected={selected}
        showTapHint={!hasTapped && snapshot.elapsed >= 12}
        onCloseSelected={() => setSelected(null)}
        onStep={handleStep}
        onTogglePlay={handleTogglePlay}
        onReplay={handleReplay}
        onSeek={handleSeek}
        showStart={!started}
        onStart={handleStart}
        muted={muted}
        onToggleMute={handleToggleMute}
      />
    </main>
  );
};

export default App;
