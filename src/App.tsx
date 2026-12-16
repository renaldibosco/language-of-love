import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RoseCanvas, type HoveredPhrase, type SelectedPhrase } from './components/RoseCanvas';
import { LANGUAGES } from './data/languages';
import { HudOverlay } from './components/HudOverlay';
import { evaluateTimeline, type TimelineSnapshot } from './graphics/timeline';

export const App: React.FC = () => {
  const [snapshot, setSnapshot] = useState<TimelineSnapshot>(() => evaluateTimeline(0));
  const [isPlaying, setIsPlaying] = useState(true);
  const [isReady, setIsReady] = useState(false);
  const [hoveredPhrase, setHoveredPhrase] = useState<HoveredPhrase | null>(null);
  const [selected, setSelected] = useState<SelectedPhrase | null>(null);
  const [hasTapped, setHasTapped] = useState(false);

  const handleSelect = useCallback((sel: SelectedPhrase | null) => {
    setSelected(sel);
    if (sel) setHasTapped(true);
  }, []);

  // browse languages one by one from the card
  const handleStep = useCallback((dir: 1 | -1) => {
    setSelected((cur) => {
      const i = cur ? (cur.languageIndex + dir + LANGUAGES.length) % LANGUAGES.length : 0;
      return { language: LANGUAGES[i], languageIndex: i };
    });
  }, []);
  const [seekVersion, setSeekVersion] = useState(0);
  const seekTimeRef = useRef<number | null>(null);

  const handleSeek = useCallback((timeSec: number) => {
    seekTimeRef.current = timeSec;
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
      />
    </main>
  );
};

export default App;
