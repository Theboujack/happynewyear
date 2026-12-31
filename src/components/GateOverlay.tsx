import React from 'react';
import { MAX_NAME_LENGTH, MAX_WISH_LENGTH, sanitizeName, sanitizeWish } from '../utils/storage';

interface GateOverlayProps {
  nama: string;
  harapan: string;
  onChangeNama: (v: string) => void;
  onChangeHarapan: (v: string) => void;
  onConfirm: () => void;
  isEditOnly?: boolean;
  onCancel?: () => void;
}

export const GateOverlay: React.FC<GateOverlayProps> = ({
  nama,
  harapan,
  onChangeNama,
  onChangeHarapan,
  onConfirm,
  isEditOnly = false,
  onCancel,
}) => {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1234]/55 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl bg-[#162142]/92 p-6 sm:p-7 shadow-2xl border border-[#F7E7B5]/25"
      >
        <h1 className="font-display text-center text-3xl sm:text-4xl leading-tight text-[#F6E6B8] text-shadow-hero">
          {isEditOnly ? 'Nama & Harapan 2027' : 'Roket Tahun Baru Jogja 2027'}
        </h1>
        <p className="mt-2 text-center text-sm font-semibold text-[#F6E6B8]/80">
          {isEditOnly
            ? 'Harapanmu akan digulung di badan roket dan muncul kembali di akhir.'
            : 'Ketuk tombol di bawah untuk mengaktifkan suara kembang api & gamelan.'}
        </p>

        <div className="mt-5 space-y-4">
          <div>
            <label htmlFor="input-nama" className="block text-sm font-bold text-[#F7E7B5]">
              Nama kamu <span className="font-semibold text-[#F6E6B8]/60">(opsional)</span>
            </label>
            <input
              id="input-nama"
              type="text"
              maxLength={MAX_NAME_LENGTH}
              value={nama}
              onChange={(e) => onChangeNama(sanitizeName(e.target.value))}
              placeholder="Contoh: Sya444"
              className="mt-1.5 w-full rounded-xl bg-[#0D1530]/80 px-4 py-3 text-base font-semibold text-[#F7E7B5] placeholder:text-[#F6E6B8]/40 border border-[#F7E7B5]/25 focus:border-[#F6B21A] focus:outline-none transition-colors"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="input-harapan" className="block text-sm font-bold text-[#F7E7B5]">
                Harapan 2027 <span className="font-semibold text-[#F6E6B8]/60">(opsional)</span>
              </label>
              <span className="font-ui text-xs font-semibold text-[#F6E6B8]/60">
                {harapan.length}/{MAX_WISH_LENGTH}
              </span>
            </div>
            <input
              id="input-harapan"
              type="text"
              maxLength={MAX_WISH_LENGTH}
              value={harapan}
              onChange={(e) => onChangeHarapan(sanitizeWish(e.target.value))}
              placeholder="Sehat, bahagia, dan bisa pulang ke Jogja"
              className="mt-1.5 w-full rounded-xl bg-[#0D1530]/80 px-4 py-3 text-base font-semibold text-[#F7E7B5] placeholder:text-[#F6E6B8]/40 border border-[#F7E7B5]/25 focus:border-[#F6B21A] focus:outline-none transition-colors"
            />
          </div>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          {isEditOnly && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="min-h-12 flex-1 rounded-[14px] bg-[#1F2A44] px-5 py-3 text-base font-extrabold text-[#F6E6B8] border border-[#F7E7B5]/20 hover:bg-[#2A395D] transition-colors"
            >
              Batal
            </button>
          )}
          <button
            type="submit"
            className="min-h-12 flex-1 rounded-[14px] bg-[#F6B21A] px-6 py-3 text-base font-extrabold text-[#2D1A05] shadow-lg hover:bg-[#FFC238] active:scale-[0.98] transition-all"
          >
            {isEditOnly ? 'Simpan' : 'Siap merayakan'}
          </button>
        </div>

        <p className="mt-4 text-center text-xs font-semibold text-[#F6E6B8]/60">
          Tersimpan lokal di perangkatmu · Tidak dikirim ke mana pun
        </p>
      </form>
    </div>
  );
};
