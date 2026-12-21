import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DockTab, StudioDock } from './components/StudioDock';
import { TerrariumEngine } from './terrarium/TerrariumEngine';
import { TerrariumAudio } from './terrarium/audio';
import {
  AtmosphereState,
  CameraPresetId,
  SpecimenKind,
  StudioState,
  TerrariumItem,
  VesselStyle,
  addItemToLayout,
  createStarterItems,
  deserializeStudioState,
  formatClockHour,
  getDayPhaseLabel,
  removeItemFromLayout,
  serializeStudioState,
  updateItemInLayout,
} from './terrarium/simulation';

const STORAGE_KEY = 'sylva-glass-studio-v1';

function loadInitialState(): StudioState {
  try {
    return deserializeStudioState(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return deserializeStudioState(null);
  }
}

export default function App() {
  const [studio, setStudio] = useState<StudioState>(() => loadInitialState());
  const [activeTab, setActiveTab] = useState<DockTab>('arrange');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [placingKind, setPlacingKind] = useState<SpecimenKind | null>(null);
  const [activeCameraPreset, setActiveCameraPreset] = useState<CameraPresetId>('overview');
  const [autoRotate, setAutoRotate] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<TerrariumEngine | null>(null);
  const audioRef = useRef<TerrariumAudio | null>(null);

  // Store latest mutable state in refs for stable canvas callbacks
  const placingKindRef = useRef<SpecimenKind | null>(placingKind);
  placingKindRef.current = placingKind;
  const vesselRef = useRef<VesselStyle>(studio.vessel);
  vesselRef.current = studio.vessel;

  // Persist studio state to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, serializeStudioState(studio));
    } catch {
      // Ignore storage quota errors
    }
  }, [studio]);

  // Mount Three.js WebGL engine once
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const audio = new TerrariumAudio();
    audioRef.current = audio;

    const engine = new TerrariumEngine(
      mountEl,
      {
        onSelectItem: (id) => {
          setSelectedId(id);
          if (id) setPlacingKind(null);
        },
        onPlaceAt: (x, z) => {
          const kind = placingKindRef.current;
          if (!kind) return;
          setStudio((prev) => {
            const { items, added } = addItemToLayout(prev.items, prev.vessel, kind, x, z);
            setSelectedId(added.id);
            return { ...prev, items };
          });
        },
        onMoveItem: (id, x, z) => {
          setStudio((prev) => ({
            ...prev,
            items: updateItemInLayout(prev.items, prev.vessel, id, { x, z }),
          }));
        },
        onContextLost: (lost) => setContextLost(lost),
      },
      {
        vessel: studio.vessel,
        atmosphere: studio.atmosphere,
        items: studio.items,
      },
    );

    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
      audio.dispose();
      audioRef.current = null;
    };
    // Mount WebGL canvas once cleanly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push incremental updates to Three.js engine without remounting
  useEffect(() => {
    engineRef.current?.syncItems(studio.items);
  }, [studio.items]);

  useEffect(() => {
    engineRef.current?.setVesselStyle(studio.vessel);
  }, [studio.vessel]);

  useEffect(() => {
    engineRef.current?.setAtmosphere(studio.atmosphere);
    audioRef.current?.updateLevels(studio.atmosphere.mist, studio.atmosphere.rain);
  }, [studio.atmosphere]);

  useEffect(() => {
    engineRef.current?.setSelectedId(selectedId);
  }, [selectedId]);

  useEffect(() => {
    engineRef.current?.setPlacingKind(placingKind);
  }, [placingKind]);

  useEffect(() => {
    engineRef.current?.setAutoRotate(autoRotate);
  }, [autoRotate]);

  const selectedItem = useMemo(
    () => studio.items.find((it) => it.id === selectedId) ?? null,
    [studio.items, selectedId],
  );

  const handleUpdateSelected = useCallback(
    (patch: Partial<Pick<TerrariumItem, 'rotation' | 'scale' | 'variant'>>) => {
      if (!selectedId) return;
      setStudio((prev) => ({
        ...prev,
        items: updateItemInLayout(prev.items, prev.vessel, selectedId, patch),
      }));
    },
    [selectedId],
  );

  const handleDuplicateSelected = useCallback(() => {
    if (!selectedItem) return;
    setStudio((prev) => {
      const { items, added } = addItemToLayout(
        prev.items,
        prev.vessel,
        selectedItem.kind,
        selectedItem.x + 0.28,
        selectedItem.z + 0.22,
        selectedItem.variant,
      );
      setSelectedId(added.id);
      return { ...prev, items };
    });
  }, [selectedItem]);

  const handleRemoveSelected = useCallback(() => {
    if (!selectedId) return;
    setStudio((prev) => ({
      ...prev,
      items: removeItemFromLayout(prev.items, selectedId),
    }));
    setSelectedId(null);
  }, [selectedId]);

  const handleQuickAddSpecimen = useCallback((kind: SpecimenKind) => {
    setStudio((prev) => {
      const idx = prev.items.length;
      const angle = idx * 2.39996;
      const radius = 0.32 + (idx % 5) * 0.24;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const { items, added } = addItemToLayout(prev.items, prev.vessel, kind, x, z, idx % 3);
      setSelectedId(added.id);
      setPlacingKind(null);
      return { ...prev, items };
    });
  }, []);

  const handleResetStarter = useCallback(() => {
    setSelectedId(null);
    setPlacingKind(null);
    setStudio((prev) => ({
      ...prev,
      items: createStarterItems(),
    }));
  }, []);

  const handleClearAll = useCallback(() => {
    setSelectedId(null);
    setPlacingKind(null);
    setStudio((prev) => ({
      ...prev,
      items: [],
    }));
  }, []);

  const handleAtmosphereChange = useCallback((patch: Partial<AtmosphereState>) => {
    setStudio((prev) => ({
      ...prev,
      atmosphere: { ...prev.atmosphere, ...patch },
    }));
  }, []);

  const handleVesselChange = useCallback((vessel: VesselStyle) => {
    setStudio((prev) => ({ ...prev, vessel }));
  }, []);

  const handleCameraPreset = useCallback((preset: CameraPresetId) => {
    setActiveCameraPreset(preset);
    engineRef.current?.goToCameraPreset(preset);
  }, []);

  const handleToggleAudio = useCallback(() => {
    setAudioEnabled((prev) => {
      const next = !prev;
      audioRef.current?.toggle(next, studio.atmosphere.mist, studio.atmosphere.rain);
      return next;
    });
  }, [studio.atmosphere.mist, studio.atmosphere.rain]);

  // Keyboard shortcuts (H hide HUD, R rotate selected, Delete remove selected, Esc cancel)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((c) => !c);
      } else if (e.key === 'Escape') {
        setPlacingKind(null);
        setSelectedId(null);
      } else if ((e.key === 'r' || e.key === 'R') && selectedId) {
        setStudio((prev) => {
          const item = prev.items.find((i) => i.id === selectedId);
          if (!item) return prev;
          return {
            ...prev,
            items: updateItemInLayout(prev.items, prev.vessel, selectedId, {
              rotation: item.rotation + Math.PI / 6,
            }),
          };
        });
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        setStudio((prev) => ({
          ...prev,
          items: removeItemFromLayout(prev.items, selectedId),
        }));
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId]);

  const phaseLabel = getDayPhaseLabel(studio.atmosphere.timeOfDay);
  const clockLabel = formatClockHour(studio.atmosphere.timeOfDay);

  return (
    <main
      className="relative w-screen h-screen overflow-hidden bg-[#141714]"
      data-vessel={studio.vessel}
      data-count={studio.items.length}
      data-selected={selectedId ?? ''}
      data-placing={placingKind ?? ''}
      data-phase={phaseLabel}
    >
      {/* Isolated Full-Bleed Three.js Canvas Mount */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* Minimal Top-Left Editorial Brand Mark & Quiet Metadata */}
      <header className="fixed top-4 left-4 sm:top-5 sm:left-6 z-10 pointer-events-none">
        <h1 className="font-display text-lg sm:text-xl font-medium tracking-tight text-[#f4f2ec] leading-tight">
          Sylva Glass
        </h1>
        <p
          data-testid="studio-summary"
          className="mt-0.5 text-xs text-[#b8c1b3] flex items-center gap-1.5"
        >
          <span className="font-mono-tabular">{studio.items.length}</span>
          <span>{studio.items.length === 1 ? 'specimen' : 'specimens'}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">{clockLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{phaseLabel}</span>
        </p>
      </header>

      {/* Graceful WebGL Context Loss Banner */}
      {contextLost && (
        <div
          role="alert"
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#141714]/92 px-6 text-center"
        >
          <div className="max-w-sm rounded-xl bg-[#1d221d] border border-[#f4f2ec]/14 p-6">
            <h2 className="font-display text-lg text-[#f4f2ec]">3D Viewport Paused</h2>
            <p className="mt-2 text-sm text-[#b8c1b3]">
              The graphics context was interrupted. Reload the page to restore the glass terrarium.
            </p>
          </div>
        </div>
      )}

      {/* Unified Collapsible Bottom Studio Dock */}
      <StudioDock
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
          if (tab !== 'arrange') setPlacingKind(null);
        }}
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((c) => !c)}
        placingKind={placingKind}
        onSelectPlacingKind={(kind) => {
          setPlacingKind(kind);
          if (kind) setSelectedId(null);
        }}
        onQuickAddSpecimen={handleQuickAddSpecimen}
        selectedItem={selectedItem}
        onUpdateSelected={handleUpdateSelected}
        onDuplicateSelected={handleDuplicateSelected}
        onRemoveSelected={handleRemoveSelected}
        onDeselect={() => setSelectedId(null)}
        onResetStarter={handleResetStarter}
        onClearAll={handleClearAll}
        atmosphere={studio.atmosphere}
        onAtmosphereChange={handleAtmosphereChange}
        audioEnabled={audioEnabled}
        onToggleAudio={handleToggleAudio}
        vessel={studio.vessel}
        onVesselChange={handleVesselChange}
        activeCameraPreset={activeCameraPreset}
        onCameraPreset={handleCameraPreset}
        autoRotate={autoRotate}
        onToggleAutoRotate={() => setAutoRotate((r) => !r)}
        itemCount={studio.items.length}
      />
    </main>
  );
}
