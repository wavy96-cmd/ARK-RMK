import React, { useMemo, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Layers,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import type {
  ShowbizFashionEditionTier,
  ShowbizFashionProductType,
  ShowbizVentureProductItem,
} from '../types/ark';
import {
  FASHION_EDITION_TIER_LABELS,
  formatUsd,
} from '../utils/showbizEconomy';
import type { VentureFashionDomain } from '../utils/showbizFashionStudio';
import {
  OUTFIT_LOOKBOOK_THEMES,
  buildLookbookOutfitSet,
  parseAiFashionInput,
  type ParsedBstFromAi,
} from '../utils/showbizFashionParser';

const SAMPLE_AI_BST_PASTE = `Tên BST: Wavy Storm Archive 01
Mã BST: BST-02
Bảng màu chủ đạo: Storm Slate / Matte Obsidian / Ash Silver
Chủ đề: Thời trang kỹ thuật cao lấy cảm hứng từ áp suất khí động học và cấu trúc áo khoác chống bão.

1. Wavy Trench Storm Shell Coat
- Kiểu phom: Technical Trench Coat
- Giá bán: $360 | Vốn SX: $92 | SL lô: 300 | Phân hạng: Limited
- Màu sắc: Matte Obsidian / Ash Silver
- Chất liệu: Vải 3 lớp Gore-Tech chống nước mờ
- Chi tiết nổi bật: Cổ cao chắn gió, khóa kéo rãnh đôi chống nước, đai eo tháo rời
- Mô tả Lookbook: Áo khoác chủ lực mở màn show diễn với phom dáng dài sắc nét.

2. Wavy Riptide Thermal/Vent Tee
- Kiểu phom: Oversized Boxy Tee
- Giá bán: $125 | Vốn SX: $30 | SL lô: 600 | Phân hạng: Core
- Màu sắc: Ash Silver / Washed Slate
- Chất liệu: Cotton Compact 380gsm phối lưới Thermal-Vent sau lưng
- Chi tiết nổi bật: Cổ bo 3cm, logo ép nhiệt phản quang
- Mô tả Lookbook: Áo thun mặc hằng ngày nhưng vẫn giữ tinh thần kỹ thuật của toàn BST.`;

const SAMPLE_AI_SINGLE_PASTE = `Tên SP: Wavy Court Low 01 — Panda
Kiểu phom: Low-Top Court Sneaker
Giá bán: $220
Vốn SX: $56
SL lô: 500
Phân hạng: Core
Màu sắc: Panda White / Obsidian Black
Chất liệu: Da bê Ý Full-Grain + Đế cao su lưu hóa
Chi tiết nổi bật: Dây sáp bản to, chữ ký dập gót kim loại
Mô tả Lookbook: Phối màu tương phản Đen-Trắng chuẩn streetstyle LA, dễ phối từ quần âu đến cargo.`;

interface FashionSmartPastePanelProps {
  mode: 'bst_batch' | 'single_item';
  brandName: string;
  defaultDomain?: VentureFashionDomain;
  defaultProductType?: ShowbizFashionProductType;
  allowBatchCommitInSingleMode?: boolean;
  onApplyParsed: (parsed: ParsedBstFromAi, strategy: 'append' | 'replace' | 'fill_single') => void;
  onClose: () => void;
}

export const FashionSmartPastePanel: React.FC<FashionSmartPastePanelProps> = ({
  mode,
  brandName,
  defaultDomain = 'all',
  defaultProductType,
  allowBatchCommitInSingleMode = false,
  onApplyParsed,
  onClose,
}) => {
  const [rawText, setRawText] = useState('');
  const [importStrategy, setImportStrategy] = useState<'append' | 'replace'>('append');

  const parsed = useMemo(
    () =>
      parseAiFashionInput(rawText, {
        defaultDomain,
        defaultProductType,
        brandName,
      }),
    [rawText, defaultDomain, defaultProductType, brandName],
  );

  const hasResult =
    parsed.items.length > 0 || Boolean(parsed.bstName || parsed.lore || parsed.colors);

  const formatLabel =
    parsed.format === 'json'
      ? 'JSON'
      : parsed.format === 'markdown_table'
        ? 'Bảng Markdown'
        : parsed.format === 'structured_text'
          ? 'Văn bản AI'
          : '';

  return (
    <div className="space-y-2.5 rounded-xl border border-sky-400/35 bg-[#0b1426] p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-sky-100">
            <ClipboardPaste className="h-3.5 w-3.5 shrink-0 text-sky-300" />
            <span>Dán &amp; Nhập nhanh từ AI (JSON / Bảng / Văn bản)</span>
          </div>
          <p className="mt-0.5 text-[10px] leading-snug text-slate-400">
            {mode === 'bst_batch'
              ? 'Dán thẳng câu trả lời từ Gemini (1 mẫu hoặc cả bảng nhiều mẫu) để tự bóc tách vào BST trong 1 chạm.'
              : 'Dán thông số từ Gemini (Tên SP, Giá bán $, Vốn SX, SL, Màu sắc, Chất liệu, Mô tả) để tự điền toàn bộ form.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng khung dán nhanh AI"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-slate-400 hover:bg-white/[0.12] hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <textarea
        rows={5}
        value={rawText}
        onChange={(e) => setRawText(e.target.value)}
        placeholder={
          mode === 'bst_batch'
            ? 'Dán đoạn mô tả, bảng Markdown hoặc JSON danh sách sản phẩm từ Gemini vào đây...'
            : 'VD:\nTên SP: Wavy Trench Coat\nGiá bán: $360 | Vốn SX: $90 | SL: 300 | Limited\nMàu sắc: Triple Black\nChất liệu: Da cừu Ý\nMô tả Lookbook: ...'
        }
        className="w-full resize-y rounded-lg bg-[#070d1a] px-2.5 py-2 text-[11px] leading-relaxed text-slate-100 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.1] focus:outline-none focus:ring-sky-400/55"
      />

      {/* Helper Row: Sample + Live Parse Preview */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
        <button
          type="button"
          onClick={() =>
            setRawText(mode === 'bst_batch' ? SAMPLE_AI_BST_PASTE : SAMPLE_AI_SINGLE_PASTE)
          }
          className="font-semibold text-sky-300 hover:text-sky-200 hover:underline"
        >
          Chèn mẫu định dạng chuẩn để thử
        </button>
        {rawText.trim() && (
          <span className="tabular-nums text-slate-300">
            {hasResult ? (
              <>
                Nhận diện <strong className="text-emerald-300">{parsed.items.length} mẫu</strong>
                {formatLabel ? ` · ${formatLabel}` : ''}
                {parsed.bstName ? ` · BST "${parsed.bstName}"` : ''}
              </>
            ) : (
              <span className="text-amber-300">Chưa nhận diện được thông số sản phẩm</span>
            )}
          </span>
        )}
      </div>

      {/* Compact Live Preview of Parsed Items */}
      {parsed.items.length > 0 && (
        <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg bg-[#070d1a] p-2 ring-1 ring-white/[0.06]">
          {parsed.items.map((it, idx) => (
            <div
              key={`${it.name}_${idx}`}
              className="flex items-center justify-between gap-2 border-b border-white/[0.05] pb-1 last:border-b-0 last:pb-0 text-[10.5px]"
            >
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold text-slate-100">
                  {idx + 1}. {it.name}
                </div>
                <div className="truncate text-[9.5px] text-slate-400">
                  {[
                    it.subStyle,
                    it.colorPattern || 'Chưa rõ màu',
                    it.editionTier === 'limited'
                      ? 'Limited'
                      : it.editionTier === 'collab'
                        ? 'Collab'
                        : 'Core',
                  ].join(' · ')}
                </div>
              </div>
              <div className="shrink-0 text-right text-[10px] tabular-nums">
                <div className="font-bold text-emerald-300">{formatUsd(it.unitPriceUsd)}</div>
                <div className="text-[9px] text-slate-400">
                  Vốn {formatUsd(it.unitCostUsd)} · {it.batchQty.toLocaleString('en-US')} sp
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        {mode === 'bst_batch' ? (
          <div className="inline-flex rounded-lg bg-[#070d1a] p-0.5 ring-1 ring-white/[0.08]">
            <button
              type="button"
              onClick={() => setImportStrategy('append')}
              className={`min-h-[28px] rounded-md px-2 text-[10px] font-semibold transition-colors ${
                importStrategy === 'append'
                  ? 'bg-sky-500/25 text-sky-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Thêm vào DS
            </button>
            <button
              type="button"
              onClick={() => setImportStrategy('replace')}
              className={`min-h-[28px] rounded-md px-2 text-[10px] font-semibold transition-colors ${
                importStrategy === 'replace'
                  ? 'bg-amber-500/25 text-amber-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Thay thế DS
            </button>
          </div>
        ) : (
          <span className="text-[9.5px] text-slate-400">
            Hỗ trợ JSON, bảng Markdown hoặc đoạn liệt kê tự nhiên
          </span>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          {mode === 'single_item' && allowBatchCommitInSingleMode && parsed.items.length > 1 && (
            <button
              type="button"
              disabled={!hasResult}
              onClick={() => onApplyParsed(parsed, 'append')}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-emerald-500/24 px-2.5 text-[10.5px] font-bold text-emerald-100 ring-1 ring-inset ring-emerald-400/45 hover:bg-emerald-500/34 disabled:opacity-45"
            >
              <Sparkles className="h-3 w-3 shrink-0" />
              <span>Nhập nhanh cả {parsed.items.length} mẫu</span>
            </button>
          )}
          <button
            type="button"
            disabled={!hasResult}
            onClick={() =>
              onApplyParsed(parsed, mode === 'bst_batch' ? importStrategy : 'fill_single')
            }
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-sky-500/28 px-3 text-[11px] font-bold text-sky-50 ring-1 ring-inset ring-sky-400/50 hover:bg-sky-500/38 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Wand2 className="h-3.5 w-3.5 shrink-0" />
            <span>
              {mode === 'bst_batch'
                ? parsed.items.length > 1
                  ? `Bóc tách & Nhập ${parsed.items.length} mẫu`
                  : 'Bóc tách & Điền vào BST'
                : 'Tự điền vào Form'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface FashionOutfitLookbookPanelProps {
  brandName: string;
  storyDateLabel?: string;
  fashionHouseId?: string;
  fashionHouseName?: string;
  allowShoesInSet?: boolean;
  onConfirmSet: (result: {
    setLabel: string;
    colorway: string;
    styleVibe: string;
    lore: string;
    items: ShowbizVentureProductItem[];
  }) => void;
  onClose: () => void;
}

export const FashionOutfitLookbookPanel: React.FC<FashionOutfitLookbookPanelProps> = ({
  brandName,
  storyDateLabel,
  fashionHouseId,
  fashionHouseName,
  allowShoesInSet = true,
  onConfirmSet,
  onClose,
}) => {
  const [themeId, setThemeId] = useState<string>(OUTFIT_LOOKBOOK_THEMES[0].id);
  const [customColorway, setCustomColorway] = useState<string>('');
  const [includeShoes, setIncludeShoes] = useState<boolean>(allowShoesInSet);
  const [editionTier, setEditionTier] = useState<ShowbizFashionEditionTier>('gr');
  const [baseQty, setBaseQty] = useState<number>(300);

  const previewSet = useMemo(
    () =>
      buildLookbookOutfitSet({
        themeId,
        customColorway,
        brandName,
        includeShoes: allowShoesInSet && includeShoes,
        editionTier,
        baseQty,
        storyDateLabel,
        fashionHouseId,
        fashionHouseName,
      }),
    [
      themeId,
      customColorway,
      brandName,
      allowShoesInSet,
      includeShoes,
      editionTier,
      baseQty,
      storyDateLabel,
      fashionHouseId,
      fashionHouseName,
    ],
  );

  const totalCostUsd = useMemo(
    () =>
      previewSet.items.reduce(
        (sum, it) => sum + it.unitCostUsd * it.batchQty,
        0,
      ),
    [previewSet.items],
  );
  const totalUnits = useMemo(
    () => previewSet.items.reduce((sum, it) => sum + it.batchQty, 0),
    [previewSet.items],
  );

  return (
    <div className="space-y-2.5 rounded-xl border border-fuchsia-400/35 bg-[#0c1326] p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-fuchsia-100">
            <Layers className="h-3.5 w-3.5 shrink-0 text-fuchsia-300" />
            <span>Tạo nhanh cả Set Outfit / Lookbook đồng bộ</span>
          </div>
          <p className="mt-0.5 text-[10px] leading-snug text-slate-400">
            Tạo liền 3–4 món (Áo khoác + Áo thun + Quần{allowShoesInSet ? ' + Giày' : ''}) chung phối màu và liên kết đồng bộ thành 1 bộ Lookbook.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng khung tạo bộ Outfit"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-slate-400 hover:bg-white/[0.12] hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Theme / Colorway Presets */}
      <div className="space-y-1.5">
        <span className="block text-[10px] font-semibold text-slate-300">
          Chọn chủ đề &amp; Phối màu Lookbook
        </span>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {OUTFIT_LOOKBOOK_THEMES.map((t) => {
            const active = themeId === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setThemeId(t.id)}
                className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ring-1 ring-inset ${
                  active
                    ? 'bg-fuchsia-500/20 text-fuchsia-50 ring-fuchsia-400/55'
                    : 'bg-[#080e1c] text-slate-300 ring-white/[0.08] hover:bg-white/[0.04]'
                }`}
              >
                <div className="min-w-0">
                  <div className="truncate text-[10.5px] font-bold">{t.label}</div>
                  <div className="truncate text-[9.5px] text-slate-400">{t.colorway}</div>
                </div>
                {active && <Check className="h-3.5 w-3.5 shrink-0 text-fuchsia-300" />}
              </button>
            );
          })}
        </div>
        <input
          type="text"
          value={customColorway}
          onChange={(e) => setCustomColorway(e.target.value)}
          placeholder="Hoặc ghi đè phối màu riêng (VD: Moss Green / Bone, Crimson / Obsidian...)"
          className="min-h-[34px] w-full rounded-lg bg-[#080e1c] px-2.5 text-[11px] text-slate-100 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.09] focus:outline-none focus:ring-fuchsia-400/50"
        />
      </div>

      {/* Composition + Tier + Qty Controls */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {allowShoesInSet && (
          <div className="space-y-1">
            <span className="block text-[9.5px] font-semibold text-slate-400">Cấu trúc bộ</span>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#080e1c] p-0.5 ring-1 ring-white/[0.08]">
              <button
                type="button"
                onClick={() => setIncludeShoes(false)}
                className={`min-h-[28px] rounded-md text-[10px] font-bold ${
                  !includeShoes ? 'bg-fuchsia-500/25 text-fuchsia-100' : 'text-slate-400'
                }`}
              >
                3 món Áo/Quần
              </button>
              <button
                type="button"
                onClick={() => setIncludeShoes(true)}
                className={`min-h-[28px] rounded-md text-[10px] font-bold ${
                  includeShoes ? 'bg-fuchsia-500/25 text-fuchsia-100' : 'text-slate-400'
                }`}
              >
                4 món (+ Giày)
              </button>
            </div>
          </div>
        )}

        <div className="space-y-1">
          <span className="block text-[9.5px] font-semibold text-slate-400">Phân hạng cả bộ</span>
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#080e1c] p-0.5 ring-1 ring-white/[0.08]">
            {(['gr', 'limited', 'collab'] as ShowbizFashionEditionTier[]).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setEditionTier(tier)}
                className={`min-h-[28px] rounded-md text-[9.5px] font-bold ${
                  editionTier === tier
                    ? tier === 'limited'
                      ? 'bg-amber-500/25 text-amber-100'
                      : tier === 'collab'
                        ? 'bg-fuchsia-500/25 text-fuchsia-100'
                        : 'bg-sky-500/25 text-sky-100'
                    : 'text-slate-400'
                }`}
              >
                {tier === 'gr' ? 'Core' : tier === 'limited' ? 'Limited' : 'Collab'}
              </button>
            ))}
          </div>
        </div>

        <label className="space-y-1">
          <span className="block text-[9.5px] font-semibold text-slate-400">
            SL chuẩn mỗi món (sp)
          </span>
          <input
            type="number"
            min={20}
            max={20000}
            step={50}
            value={baseQty}
            onChange={(e) => setBaseQty(Math.max(20, Math.round(Number(e.target.value) || 200)))}
            className="min-h-[30px] w-full rounded-lg bg-[#080e1c] px-2.5 text-[11px] font-bold text-sky-200 tabular-nums ring-1 ring-inset ring-white/[0.09] focus:outline-none"
          />
        </label>
      </div>

      {/* Clean Preview of the 3-4 Coordinated Items */}
      <div className="space-y-1 rounded-lg bg-[#080e1c] p-2 ring-1 ring-white/[0.06]">
        {previewSet.items.map((it) => (
          <div
            key={it.id}
            className="flex items-center justify-between gap-2 border-b border-white/[0.05] pb-1 last:border-b-0 last:pb-0 text-[10.5px]"
          >
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold text-slate-100">{it.name}</div>
              <div className="truncate text-[9.5px] text-slate-400">
                {it.subStyle} · {it.colorPattern}
              </div>
            </div>
            <div className="shrink-0 text-right tabular-nums text-[10px]">
              <span className="font-bold text-emerald-300">{formatUsd(it.unitPriceUsd)}</span>
              <span className="text-slate-500"> · </span>
              <span className="text-slate-300">{it.batchQty.toLocaleString('en-US')} sp</span>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="text-[10px] text-slate-400 tabular-nums">
          Tổng {previewSet.items.length} món · {totalUnits.toLocaleString('en-US')} sp · Vốn SX{' '}
          <strong className="text-amber-200">{formatUsd(totalCostUsd)}</strong> ·{' '}
          <span>{FASHION_EDITION_TIER_LABELS[editionTier]}</span>
        </div>
        <button
          type="button"
          onClick={() => onConfirmSet(previewSet)}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-fuchsia-500/28 px-3.5 text-[11px] font-bold text-fuchsia-50 ring-1 ring-inset ring-fuchsia-400/50 hover:bg-fuchsia-500/38"
        >
          <Layers className="h-3.5 w-3.5 shrink-0" />
          <span>Thêm cả Set {previewSet.items.length} món</span>
        </button>
      </div>
    </div>
  );
};
