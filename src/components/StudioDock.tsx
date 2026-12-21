import React from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  CloudFog,
  CloudRain,
  Copy,
  Eraser,
  Leaf,
  Mountain,
  Plus,
  RotateCcw,
  RotateCw,
  Sprout,
  Sun,
  Trash2,
  Trees,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AtmosphereState,
  CAMERA_PRESETS,
  CameraPresetId,
  SPECIMEN_CATALOG,
  SPECIMEN_KINDS,
  SpecimenKind,
  TIME_PRESETS,
  TerrariumItem,
  VESSEL_OPTIONS,
  VesselStyle,
  formatClockHour,
  getDayPhaseLabel,
} from '../terrarium/simulation';

export type DockTab = 'arrange' | 'atmosphere' | 'vessel';

interface StudioDockProps {
  activeTab: DockTab;
  onTabChange: (tab: DockTab) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  placingKind: SpecimenKind | null;
  onSelectPlacingKind: (kind: SpecimenKind | null) => void;
  onQuickAddSpecimen: (kind: SpecimenKind) => void;
  selectedItem: TerrariumItem | null;
  onUpdateSelected: (
    patch: Partial<Pick<TerrariumItem, 'rotation' | 'scale' | 'variant'>>,
  ) => void;
  onDuplicateSelected: () => void;
  onRemoveSelected: () => void;
  onDeselect: () => void;
  onResetStarter: () => void;
  onClearAll: () => void;
  atmosphere: AtmosphereState;
  onAtmosphereChange: (patch: Partial<AtmosphereState>) => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  vessel: VesselStyle;
  onVesselChange: (vessel: VesselStyle) => void;
  activeCameraPreset: CameraPresetId;
  onCameraPreset: (preset: CameraPresetId) => void;
  autoRotate: boolean;
  onToggleAutoRotate: () => void;
  itemCount: number;
}

const SPECIMEN_ICONS: Record<SpecimenKind, React.ReactNode> = {
  fern: <Leaf className="w-4 h-4 shrink-0" aria-hidden="true" />,
  moss: <Sprout className="w-4 h-4 shrink-0" aria-hidden="true" />,
  stone: <Mountain className="w-4 h-4 shrink-0" aria-hidden="true" />,
  driftwood: <Trees className="w-4 h-4 shrink-0" aria-hidden="true" />,
};

export const StudioDock: React.FC<StudioDockProps> = ({
  activeTab,
  onTabChange,
  collapsed,
  onToggleCollapse,
  placingKind,
  onSelectPlacingKind,
  onQuickAddSpecimen,
  selectedItem,
  onUpdateSelected,
  onDuplicateSelected,
  onRemoveSelected,
  onDeselect,
  onResetStarter,
  onClearAll,
  atmosphere,
  onAtmosphereChange,
  audioEnabled,
  onToggleAudio,
  vessel,
  onVesselChange,
  activeCameraPreset,
  onCameraPreset,
  autoRotate,
  onToggleAutoRotate,
  itemCount,
}) => {
  const clockLabel = formatClockHour(atmosphere.timeOfDay);
  const phaseLabel = getDayPhaseLabel(atmosphere.timeOfDay);

  return (
    <div className="fixed inset-x-0 bottom-0 z-20 pointer-events-none flex flex-col items-center px-3 pb-3 sm:pb-4">
      {/* Collapse / Expand Handle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Show Controls' : 'Hide Controls'}
        className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-md bg-[#181c18]/92 border border-[#f4f2ec]/14 px-3 py-1.5 text-xs font-medium text-[#d8ddd4] hover:text-[#f4f2ec] hover:bg-[#222822] transition-colors focus-visible:outline-2 focus-visible:outline-[#84ba8b] whitespace-nowrap shrink-0 shadow-lg"
      >
        {collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Show Controls</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Hide Controls</span>
          </>
        )}
      </button>

      {/* Collapsible Unified Bottom Dock */}
      {!collapsed && (
        <section
          aria-label="Terrarium Studio Controls"
          className="pointer-events-auto w-full max-w-[820px] rounded-xl bg-[#161a16]/94 border border-[#f4f2ec]/12 shadow-2xl overflow-hidden"
        >
          {/* Selected Specimen Inspector Strip (contextual, inline inside dock) */}
          {selectedItem && (
            <div
              data-testid="selected-inspector"
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5 bg-[#202720] border-b border-[#f4f2ec]/10"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-xs font-semibold text-[#f4f2ec] whitespace-nowrap">
                  {SPECIMEN_CATALOG[selectedItem.kind].label}
                </span>
                <span className="text-[#a5aea0] text-xs" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateSelected({ variant: (selectedItem.variant + 1) % 3 })}
                  className="text-xs text-[#9ed0a4] hover:text-[#c2e8c6] underline underline-offset-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  aria-label="Cycle specimen style"
                >
                  {SPECIMEN_CATALOG[selectedItem.kind].variants[selectedItem.variant]}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-xs text-[#c5ccc0]">
                  <span className="whitespace-nowrap">Rotate</span>
                  <input
                    type="range"
                    aria-label="Rotate selected specimen"
                    min={0}
                    max={360}
                    step={5}
                    value={Math.round((((selectedItem.rotation * 180) / Math.PI) % 360 + 360) % 360)}
                    onChange={(e) =>
                      onUpdateSelected({
                        rotation: (Number(e.target.value) * Math.PI) / 180,
                      })
                    }
                    className="studio-slider w-20"
                  />
                </label>

                <label className="flex items-center gap-2 text-xs text-[#c5ccc0]">
                  <span className="whitespace-nowrap">Scale</span>
                  <input
                    type="range"
                    aria-label="Scale selected specimen"
                    min={0.6}
                    max={1.6}
                    step={0.05}
                    value={Number(selectedItem.scale.toFixed(2))}
                    onChange={(e) => onUpdateSelected({ scale: Number(e.target.value) })}
                    className="studio-slider w-20"
                  />
                </label>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSelected({ rotation: selectedItem.rotation + Math.PI / 6 })
                    }
                    aria-label="Rotate 30 degrees"
                    title="Rotate 30° (R)"
                    className="p-1.5 rounded-md text-[#c5ccc0] hover:text-[#f4f2ec] hover:bg-[#f4f2ec]/10 transition-colors cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={onDuplicateSelected}
                    aria-label="Duplicate selected specimen"
                    title="Duplicate"
                    className="p-1.5 rounded-md text-[#c5ccc0] hover:text-[#f4f2ec] hover:bg-[#f4f2ec]/10 transition-colors cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={onRemoveSelected}
                    aria-label="Remove selected specimen"
                    title="Remove (Delete)"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-[#e9a49c] hover:text-[#ffd1cb] hover:bg-[#c85a50]/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                  <button
                    type="button"
                    onClick={onDeselect}
                    aria-label="Close specimen inspector"
                    className="p-1.5 rounded-md text-[#9ea79a] hover:text-[#f4f2ec] hover:bg-[#f4f2ec]/10 transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Top Tab Bar Row */}
          <div className="flex items-center justify-between gap-3 px-4 py-2 border-b border-[#f4f2ec]/10">
            <div role="tablist" aria-label="Studio Sections" className="flex items-center gap-1">
              {(
                [
                  { id: 'arrange', label: 'Arrange' },
                  { id: 'atmosphere', label: 'Atmosphere' },
                  { id: 'vessel', label: 'Vessel & View' },
                ] as const
              ).map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => onTabChange(tab.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#84ba8b] ${
                      isActive
                        ? 'bg-[#5c8f65] text-[#f7f6f2]'
                        : 'text-[#aeb7aa] hover:text-[#f4f2ec] hover:bg-[#f4f2ec]/8'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Quiet contextual guidance (no pills, no dots) */}
            <div className="hidden sm:flex items-center gap-2 text-xs text-[#9ca598] truncate">
              {placingKind ? (
                <>
                  <span>Click soil to plant {SPECIMEN_CATALOG[placingKind].shortLabel}</span>
                  <button
                    type="button"
                    onClick={() => onSelectPlacingKind(null)}
                    className="text-[#c8d4c4] hover:text-white underline underline-offset-2 whitespace-nowrap cursor-pointer"
                  >
                    Done
                  </button>
                </>
              ) : selectedItem ? (
                <span>Drag specimen across soil or refine above</span>
              ) : (
                <span>Drag canvas to orbit · Click any specimen to arrange</span>
              )}
            </div>
          </div>

          {/* Active Tab Body */}
          <div className="px-4 py-3">
            {activeTab === 'arrange' && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
                  {SPECIMEN_KINDS.map((kind) => {
                    const spec = SPECIMEN_CATALOG[kind];
                    const isPlacing = placingKind === kind;
                    return (
                      <div key={kind} className="flex items-stretch rounded-lg overflow-hidden border border-[#f4f2ec]/12">
                        <button
                          type="button"
                          aria-pressed={isPlacing}
                          onClick={() => onSelectPlacingKind(isPlacing ? null : kind)}
                          className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#84ba8b] ${
                            isPlacing
                              ? 'bg-[#5c8f65] text-white'
                              : 'bg-[#212621] text-[#e2e5de] hover:bg-[#2a312a]'
                          }`}
                        >
                          {SPECIMEN_ICONS[kind]}
                          <span>{spec.shortLabel}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onQuickAddSpecimen(kind)}
                          aria-label={`Quick add ${spec.label}`}
                          title={`Add ${spec.label} to terrarium`}
                          className={`px-2 py-2 border-l border-[#f4f2ec]/10 transition-colors cursor-pointer ${
                            isPlacing
                              ? 'bg-[#4f7f58] text-white hover:bg-[#436f4b]'
                              : 'bg-[#1c211c] text-[#aeb7aa] hover:text-white hover:bg-[#2a312a]'
                          }`}
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2 pt-1 sm:pt-0 border-t sm:border-t-0 border-[#f4f2ec]/8">
                  <button
                    type="button"
                    onClick={onResetStarter}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-[#cfd5cb] bg-[#212621] hover:bg-[#2b322b] border border-[#f4f2ec]/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Starter Layout</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClearAll}
                    disabled={itemCount === 0}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-[#cfd5cb] bg-[#212621] hover:bg-[#2b322b] disabled:opacity-40 disabled:pointer-events-none border border-[#f4f2ec]/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Clear</span>
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'atmosphere' && (
              <div className="space-y-3">
                {/* Sunlight presets + Sound toggle */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {TIME_PRESETS.map((preset) => {
                      const active = Math.abs(atmosphere.timeOfDay - preset.hour) < 0.7;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => onAtmosphereChange({ timeOfDay: preset.hour })}
                          className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? 'bg-[#5c8f65] text-white'
                              : 'bg-[#212621] text-[#c7cec2] hover:text-white hover:bg-[#2b322b]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    aria-pressed={audioEnabled}
                    onClick={onToggleAudio}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      audioEnabled
                        ? 'bg-[#5c8f65] border-[#78ae81] text-white'
                        : 'bg-[#212621] border-[#f4f2ec]/10 text-[#c7cec2] hover:bg-[#2b322b]'
                    }`}
                  >
                    {audioEnabled ? (
                      <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{audioEnabled ? 'Rain Audio On' : 'Rain Audio Off'}</span>
                  </button>
                </div>

                {/* 3 Climate Sliders */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-5">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label
                        htmlFor="sunlight-slider"
                        className="inline-flex items-center gap-1.5 text-[#d7ddd3] font-medium"
                      >
                        <Sun className="w-3.5 h-3.5 text-[#d8b878]" aria-hidden="true" />
                        <span>Sunlight</span>
                      </label>
                      <span className="font-mono-tabular text-[#a6b0a1]">
                        {clockLabel} · {phaseLabel}
                      </span>
                    </div>
                    <input
                      id="sunlight-slider"
                      type="range"
                      min={0}
                      max={23.75}
                      step={0.25}
                      value={atmosphere.timeOfDay}
                      onChange={(e) =>
                        onAtmosphereChange({ timeOfDay: Number(e.target.value) })
                      }
                      className="studio-slider w-full"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label
                        htmlFor="mist-slider"
                        className="inline-flex items-center gap-1.5 text-[#d7ddd3] font-medium"
                      >
                        <CloudFog className="w-3.5 h-3.5 text-[#a4c5bd]" aria-hidden="true" />
                        <span>Mist</span>
                      </label>
                      <span className="font-mono-tabular text-[#a6b0a1]">
                        {Math.round(atmosphere.mist * 100)}%
                      </span>
                    </div>
                    <input
                      id="mist-slider"
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={atmosphere.mist}
                      onChange={(e) => onAtmosphereChange({ mist: Number(e.target.value) })}
                      className="studio-slider w-full"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label
                        htmlFor="rain-slider"
                        className="inline-flex items-center gap-1.5 text-[#d7ddd3] font-medium"
                      >
                        <CloudRain className="w-3.5 h-3.5 text-[#8cb8cf]" aria-hidden="true" />
                        <span>Gentle Rain</span>
                      </label>
                      <span className="font-mono-tabular text-[#a6b0a1]">
                        {Math.round(atmosphere.rain * 100)}%
                      </span>
                    </div>
                    <input
                      id="rain-slider"
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={atmosphere.rain}
                      onChange={(e) => onAtmosphereChange({ rain: Number(e.target.value) })}
                      className="studio-slider w-full"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'vessel' && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                {/* Vessel Shapes */}
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
                  <span className="text-xs text-[#9aa497] mr-0.5 whitespace-nowrap">Vessel</span>
                  {VESSEL_OPTIONS.map((opt) => {
                    const active = vessel === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onVesselChange(opt.id)}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-[#5c8f65] text-white'
                            : 'bg-[#212621] text-[#cfd5cb] hover:text-white hover:bg-[#2b322b]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {/* Camera Presets + Auto Orbit */}
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 pt-1.5 sm:pt-0 border-t sm:border-t-0 border-[#f4f2ec]/8">
                  <Camera className="w-3.5 h-3.5 text-[#9aa497] shrink-0" aria-hidden="true" />
                  {CAMERA_PRESETS.map((preset) => {
                    const active = activeCameraPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => onCameraPreset(preset.id)}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-[#2e3a2f] text-[#eaf1e8] border border-[#6ca074]/50'
                            : 'bg-[#212621] text-[#c7cec2] hover:text-white hover:bg-[#2b322b]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    aria-pressed={autoRotate}
                    onClick={onToggleAutoRotate}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      autoRotate
                        ? 'bg-[#5c8f65] text-white'
                        : 'bg-[#212621] text-[#c7cec2] hover:text-white hover:bg-[#2b322b]'
                    }`}
                  >
                    {autoRotate ? 'Orbiting' : 'Orbit'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
