import React, { useState, useRef, useEffect } from 'react';
import { Volume2, VolumeX, Maximize2, Minimize2, Settings } from 'lucide-react';

interface TopControlsProps {
  muted: boolean;
  onToggleMute: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  isTestMode: boolean;
  onStartTestMode: () => void;
  onExitTestMode: () => void;
  onOpenProfileEdit: () => void;
  isPracticeMode: boolean;
  onExitPractice: () => void;
  wibTime: string;
}

export const TopControls: React.FC<TopControlsProps> = ({
  muted,
  onToggleMute,
  isFullscreen,
  onToggleFullscreen,
  isTestMode,
  onStartTestMode,
  onExitTestMode,
  onOpenProfileEdit,
  isPracticeMode,
  onExitPractice,
  wibTime,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClickOutside);
    return () => window.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  return (
    <div
      className="fixed top-0 left-0 right-0 z-40 flex items-start justify-between p-3 sm:p-4 pointer-events-none"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
      }}
    >
      {/* Left: Quiet WIB clock & optional active mode label */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pointer-events-auto">
        <span className="font-ui text-xs sm:text-sm font-semibold tracking-wide text-[#F6E6B8]/85 drop-shadow">
          {wibTime} · WIB Yogyakarta
        </span>
        {isTestMode && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold tracking-wider text-[#F6B21A]">
              MODE TES
            </span>
            <button
              type="button"
              onClick={onExitTestMode}
              className="rounded-lg bg-[#1F2A44]/90 px-2.5 py-1 text-xs font-bold text-[#F6E6B8] border border-[#F7E7B5]/25 hover:bg-[#2B3A5E] transition-colors whitespace-nowrap"
            >
              Keluar tes
            </button>
          </div>
        )}
        {isPracticeMode && !isTestMode && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold tracking-wider text-[#8FE3F0]">
              LATIHAN
            </span>
            <button
              type="button"
              onClick={onExitPractice}
              className="rounded-lg bg-[#1F2A44]/90 px-2.5 py-1 text-xs font-bold text-[#F6E6B8] border border-[#F7E7B5]/25 hover:bg-[#2B3A5E] transition-colors whitespace-nowrap"
            >
              Kembali
            </button>
          </div>
        )}
      </div>

      {/* Right: Audio, Fullscreen, Settings gear */}
      <div ref={menuRef} className="relative flex items-center gap-2 pointer-events-auto">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'}
          title={muted ? 'Nyalakan suara' : 'Matikan suara'}
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1F2A44]/75 text-[#F6E6B8] border border-[#F7E7B5]/20 backdrop-blur-md hover:bg-[#2A395B] focus-visible:outline-2 focus-visible:outline-[#F6B21A] transition-colors"
        >
          {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
          title={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1F2A44]/75 text-[#F6E6B8] border border-[#F7E7B5]/20 backdrop-blur-md hover:bg-[#2A395B] focus-visible:outline-2 focus-visible:outline-[#F6B21A] transition-colors"
        >
          {isFullscreen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
        </button>

        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-label="Pengaturan"
          aria-expanded={menuOpen}
          title="Pengaturan"
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1F2A44]/75 text-[#F6E6B8] border border-[#F7E7B5]/20 backdrop-blur-md hover:bg-[#2A395B] focus-visible:outline-2 focus-visible:outline-[#F6B21A] transition-colors"
        >
          <Settings className="h-5 w-5" />
        </button>

        {menuOpen && (
          <div className="absolute right-0 top-12 w-56 rounded-2xl bg-[#16203E]/95 p-2 shadow-2xl border border-[#F7E7B5]/20 backdrop-blur-lg">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onStartTestMode();
              }}
              className="flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-bold text-[#F6E6B8] hover:bg-[#24376E] transition-colors"
            >
              <span>Tes countdown 15 detik</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onOpenProfileEdit();
              }}
              className="mt-1 flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold text-[#F6E6B8]/90 hover:bg-[#24376E] transition-colors"
            >
              <span>Ubah nama & harapan</span>
            </button>
            {isTestMode && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onExitTestMode();
                }}
                className="mt-1 flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold text-[#F6B21A] hover:bg-[#24376E] transition-colors"
              >
                <span>Keluar mode tes</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
