import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  ClipboardCheck,
  ClipboardPaste,
  Layers,
  Lightbulb,
  Lock,
  Palette,
  Pencil,
  Plus,
  Rocket,
  Save,
  ShieldAlert,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import type {
  ArkState,
  ShowbizBusinessVenture,
  ShowbizFashionEditionTier,
  ShowbizFashionProductType,
  ShowbizPhoneState,
  ShowbizVentureProductItem,
} from '../types/ark';
import {
  CUSTOM_FASHION_SILHOUETTES,
  CUSTOM_FOOTWEAR_SOLE_MATERIALS,
  CUSTOM_FOOTWEAR_UPPER_MATERIALS,
  VENTURE_FASHION_DOMAIN_LABELS,
  evaluateCustomFashionDesign,
  getCustomColorsForDomain,
  getCustomMaterialsForDomain,
  getCustomSilhouettesForDomain,
  getCustomVibesForDomain,
  getQuickFilterGroupsForDomain,
  getQuickPresetsForDomain,
  getVentureCapacityInfo,
  resolveVentureLockedFashionDomain,
  type CustomFashionDesignDraft,
  type ExpertEvaluationResult,
  type QuickFashionPreset,
} from '../utils/showbizFashionStudio';
import {
  FASHION_EDITION_TIER_LABELS,
  SHOWBIZ_FASHION_LINE_LABELS,
  formatUsd,
  type ShowbizVentureProductEditPatch,
} from '../utils/showbizEconomy';
import { compressMusicCoverBundle } from '../utils/showbizMediaEngine';
import {
  REAL_FASHION_HOUSES,
  makeMcOwnHouseId,
} from '../utils/showbizWardrobeShop';
import {
  parsedItemToVentureProductItem,
  type ParsedBstFromAi,
} from '../utils/showbizFashionParser';
import {
  FashionOutfitLookbookPanel,
  FashionSmartPastePanel,
} from './ShowbizFashionSmartTools';

export type VentureStudioTab = 'quick' | 'custom';

interface ShowbizVentureFashionStudioProps {
  state: ArkState;
  phone: ShowbizPhoneState;
  venture: ShowbizBusinessVenture;
  mcName: string;
  companyName: string;
  accountBalanceUsd: number;
  storyDateLabel: string;
  initialTab: VentureStudioTab;
  cloneSeedItem?: ShowbizVentureProductItem | null;
  editSeedItem?: ShowbizVentureProductItem | null;
  hasMxhPublisher: boolean;
  onChangeCoverImage: () => void;
  onClose: () => void;
  onCommitItem: (params: {
    item: ShowbizVentureProductItem;
    bridgeToStory: boolean;
    publishToMxh: boolean;
  }) => boolean;
  onBatchCommitItems?: (items: ShowbizVentureProductItem[], label?: string) => boolean;
  onUpdateItem?: (itemId: string, patch: ShowbizVentureProductEditPatch) => boolean;
  onDeleteItem?: (itemId: string) => boolean;
  onShowBanner?: (text: string, type?: 'info' | 'err') => void;
}

const GRADE_STYLE: Record<'S' | 'A' | 'B' | 'C' | 'D', string> = {
  S: 'bg-emerald-500/25 text-emerald-200 ring-emerald-400/50',
  A: 'bg-sky-500/22 text-sky-200 ring-sky-400/45',
  B: 'bg-indigo-500/22 text-indigo-200 ring-indigo-400/40',
  C: 'bg-amber-500/22 text-amber-200 ring-amber-400/45',
  D: 'bg-rose-500/22 text-rose-200 ring-rose-400/45',
};

export const ShowbizVentureFashionStudio: React.FC<ShowbizVentureFashionStudioProps> = React.memo(
  ({
    state,
    phone,
    venture,
    mcName,
    companyName,
    accountBalanceUsd,
    storyDateLabel,
    initialTab,
    cloneSeedItem,
    editSeedItem,
    hasMxhPublisher,
    onChangeCoverImage,
    onClose,
    onCommitItem,
    onBatchCommitItems,
    onUpdateItem,
    onDeleteItem,
    onShowBanner,
  }) => {
    const isEditMode = Boolean(editSeedItem);
    const capacity = useMemo(() => getVentureCapacityInfo(venture), [venture]);
    const lockedDomain = useMemo(() => resolveVentureLockedFashionDomain(venture), [venture]);
    const domainFilterGroups = useMemo(
      () => getQuickFilterGroupsForDomain(lockedDomain),
      [lockedDomain],
    );
    const domainSilhouettes = useMemo(
      () => getCustomSilhouettesForDomain(lockedDomain),
      [lockedDomain],
    );
    const domainMaterials = useMemo(
      () => getCustomMaterialsForDomain(lockedDomain),
      [lockedDomain],
    );
    const domainColors = useMemo(
      () => getCustomColorsForDomain(lockedDomain),
      [lockedDomain],
    );
    const domainVibes = useMemo(
      () => getCustomVibesForDomain(lockedDomain),
      [lockedDomain],
    );

    const [activeTab, setActiveTab] = useState<VentureStudioTab>(
      editSeedItem || cloneSeedItem ? 'custom' : initialTab,
    );
    const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
    const [smartPasteOpen, setSmartPasteOpen] = useState(false);
    const [outfitSetOpen, setOutfitSetOpen] = useState(false);
    const [openSections, setOpenSections] = useState<{
      identity: boolean;
      materials: boolean;
      pricing: boolean;
    }>({
      identity: true,
      materials: false,
      pricing: true,
    });
    const toggleSection = (key: 'identity' | 'materials' | 'pricing') => {
      setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
    };
    const ownHouseId = useMemo(
      () => makeMcOwnHouseId(companyName || `${mcName} Atelier`),
      [companyName, mcName],
    );
    const ownHouseName = useMemo(
      () => (companyName || `${mcName} Atelier`).trim(),
      [companyName, mcName],
    );
    const [selectedHouseId, setSelectedHouseId] = useState<string>(
      editSeedItem?.fashionHouseId ||
        cloneSeedItem?.fashionHouseId ||
        venture.fashionHouseId ||
        ownHouseId,
    );
    const selectedHouseName = useMemo(() => {
      if (selectedHouseId === ownHouseId) return ownHouseName;
      if (venture.fashionHouseId && selectedHouseId === venture.fashionHouseId && venture.fashionHouseName) {
        return venture.fashionHouseName;
      }
      const found = REAL_FASHION_HOUSES.find((h) => h.id === selectedHouseId);
      return found ? found.name : ownHouseName;
    }, [ownHouseId, ownHouseName, selectedHouseId, venture.fashionHouseId, venture.fashionHouseName]);

    // Tab 1: Quick fashion catalog states
    const [quickGroup, setQuickGroup] = useState<string>('all');
    const [quickTierMode, setQuickTierMode] = useState<'preset' | ShowbizFashionEditionTier>('preset');
    const [quickQtyById, setQuickQtyById] = useState<Record<string, number>>({});
    const [quickBridgeToStory, setQuickBridgeToStory] = useState(false);
    const [editionTier, setEditionTier] = useState<ShowbizFashionEditionTier>(() => {
      if (editSeedItem) {
        return editSeedItem.editionTier || 'gr';
      }
      if (cloneSeedItem) {
        return cloneSeedItem.editionTier === 'limited' ? 'gr' : 'limited';
      }
      return 'gr';
    });

    // Tab 2: Custom design form + edit mode + expert evaluation states
    const defaultSil = domainSilhouettes[0] || CUSTOM_FASHION_SILHOUETTES[0];
    const buildInitialDraft = (): CustomFashionDesignDraft => {
      if (editSeedItem) {
        const matchedSil =
          domainSilhouettes.find(
            (s) =>
              s.subStyle.toLowerCase() === (editSeedItem.subStyle || '').toLowerCase() ||
              s.label.toLowerCase().includes((editSeedItem.subStyle || '').toLowerCase()),
          ) ||
          domainSilhouettes.find((s) => s.productType === editSeedItem.productType) ||
          defaultSil;
        const resolvedMat =
          editSeedItem.material ||
          (editSeedItem.imageMeta?.styleOrMaterial
            ? editSeedItem.imageMeta.styleOrMaterial.split('·')[0].trim()
            : '') ||
          (lockedDomain === 'shoes'
            ? `${CUSTOM_FOOTWEAR_UPPER_MATERIALS[0]} + ${CUSTOM_FOOTWEAR_SOLE_MATERIALS[0]}`
            : domainMaterials[0] || '');
        const resolvedColor =
          editSeedItem.colorPattern || editSeedItem.imageMeta?.colors || domainColors[0] || '';
        return {
          name: editSeedItem.name || '',
          silhouetteId: matchedSil.id,
          productType: editSeedItem.productType || matchedSil.productType,
          subStyle: editSeedItem.subStyle || matchedSil.subStyle,
          material: resolvedMat,
          colorPattern: resolvedColor,
          styleVibe: editSeedItem.styleVibe || domainVibes[0] || '',
          keyDetails: editSeedItem.imageMeta?.keyDetails || '',
          unitCostUsd: editSeedItem.unitCostUsd,
          unitPriceUsd: editSeedItem.unitPriceUsd,
          batchQty: editSeedItem.batchQty,
          conceptNote: editSeedItem.conceptNote || editSeedItem.imageMeta?.caption || '',
          imageData: editSeedItem.imageData || '',
          thumbData: editSeedItem.thumbData || '',
        };
      }
      if (cloneSeedItem) {
        const matchedSil =
          domainSilhouettes.find(
            (s) =>
              s.subStyle.toLowerCase() === (cloneSeedItem.subStyle || '').toLowerCase() ||
              s.productType === cloneSeedItem.productType,
          ) || defaultSil;
        const altColor =
          domainColors.find(
            (c) => c.toLowerCase() !== (cloneSeedItem.colorPattern || '').toLowerCase(),
          ) ||
          domainColors[0] ||
          'Sail / Mocha';
        const defaultCloneMat =
          lockedDomain === 'shoes'
            ? `${CUSTOM_FOOTWEAR_UPPER_MATERIALS[0]} + ${CUSTOM_FOOTWEAR_SOLE_MATERIALS[0]}`
            : domainMaterials[0] || 'Cotton Heavyweight 500gsm';
        return {
          name: `${cloneSeedItem.name.replace(/\s*[—-]\s*Colorway.*$/i, '').slice(0, 56)} — ${altColor}`,
          silhouetteId: matchedSil.id,
          productType: matchedSil.productType,
          subStyle: cloneSeedItem.subStyle || matchedSil.subStyle,
          material: cloneSeedItem.material || defaultCloneMat,
          colorPattern: altColor,
          styleVibe: cloneSeedItem.styleVibe || domainVibes[0] || 'Street-Luxury / West Coast',
          keyDetails: cloneSeedItem.imageMeta?.keyDetails || 'Phối màu mới cùng phom gốc, nâng cấp chi tiết đặc trưng',
          unitCostUsd: cloneSeedItem.unitCostUsd,
          unitPriceUsd: cloneSeedItem.unitPriceUsd,
          batchQty: cloneSeedItem.editionTier === 'limited' ? 300 : 150,
          conceptNote: cloneSeedItem.conceptNote
            ? `Phiên bản phối màu ${altColor} phát triển từ "${cloneSeedItem.name}". ${cloneSeedItem.conceptNote}`
            : `Phiên bản phối màu ${altColor} phát triển từ "${cloneSeedItem.name}" để mở rộng dải Core / Limited cho BST.`,
          imageData: cloneSeedItem.imageData || '',
          thumbData: cloneSeedItem.thumbData || '',
        };
      }
      const midCost = Math.round((defaultSil.benchmarkCost[0] + defaultSil.benchmarkCost[1]) / 2);
      const midPrice = Math.round((defaultSil.benchmarkPrice[0] + defaultSil.benchmarkPrice[1]) / 2);
      const defaultMaterial =
        lockedDomain === 'shoes'
          ? `${CUSTOM_FOOTWEAR_UPPER_MATERIALS[0]} + ${CUSTOM_FOOTWEAR_SOLE_MATERIALS[0]}`
          : domainMaterials[0] || 'Cotton Heavyweight 500gsm';
      return {
        name: '',
        silhouetteId: defaultSil.id,
        productType: defaultSil.productType,
        subStyle: defaultSil.subStyle,
        material: defaultMaterial,
        colorPattern: domainColors[0] || (lockedDomain === 'shoes' ? 'Triple Black' : 'Đen Obsidian tối giản'),
        styleVibe: domainVibes[0] || 'Street-Luxury / West Coast',
        keyDetails: '',
        unitCostUsd: midCost,
        unitPriceUsd: midPrice,
        batchQty: defaultSil.suggestedQty,
        conceptNote: '',
        imageData: '',
        thumbData: '',
      };
    };
    const [customStep, setCustomStep] = useState<'edit' | 'review'>('edit');
    const [draft, setDraft] = useState<CustomFashionDesignDraft>(buildInitialDraft);
    const [customBridgeToStory, setCustomBridgeToStory] = useState(true);
    const [customPublishToMxh, setCustomPublishToMxh] = useState(false);
    const [evaluation, setEvaluation] = useState<ExpertEvaluationResult | null>(null);
    const customImgInputRef = useRef<HTMLInputElement | null>(null);

    // Keep silhouette, materials, colorway & vibe synchronized when switching project/domain or edit item
    useEffect(() => {
      if (editSeedItem) {
        setActiveTab('custom');
        setCustomStep('edit');
        setConfirmDeleteOpen(false);
        setEditionTier(editSeedItem.editionTier || 'gr');
        setSelectedHouseId(
          editSeedItem.fashionHouseId || venture.fashionHouseId || ownHouseId,
        );
        setDraft(buildInitialDraft());
        return;
      }
      setDraft((prev) => {
        const silStillValid = domainSilhouettes.some((s) => s.id === prev.silhouetteId);
        if (silStillValid) return prev;
        return buildInitialDraft();
      });
      setQuickGroup('all');
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [venture.id, lockedDomain, cloneSeedItem?.id, editSeedItem?.id]);

    const filteredPresets = useMemo(
      () => getQuickPresetsForDomain(lockedDomain, quickGroup),
      [lockedDomain, quickGroup],
    );

    const getPresetQty = (preset: QuickFashionPreset): number => {
      const override = quickQtyById[preset.id];
      if (typeof override === 'number' && Number.isFinite(override) && override >= 1) {
        return Math.round(override);
      }
      return preset.defaultBatchQty;
    };

    const handleQuickAdd = (preset: QuickFashionPreset) => {
      if (capacity.isSlotsFull) {
        onShowBanner?.(
          `Dự án "${venture.name}" đã đạt tối đa ${capacity.usedSlots}/${capacity.maxSlots} mẫu sản phẩm.`,
          'err',
        );
        return;
      }
      const qty = getPresetQty(preset);
      const prodCost = Number((preset.unitCostUsd * qty).toFixed(2));
      if (prodCost > accountBalanceUsd + 0.01) {
        onShowBanner?.(
          `Tài khoản ${venture.account === 'company' ? 'Công ty' : 'Cá nhân'} không đủ vốn SX (${formatUsd(prodCost)}).`,
          'err',
        );
        return;
      }

      const brandTag = mcName.trim() || 'Wavy';
      const existingNames = new Set((venture.items || []).map((x) => x.name.toLowerCase()));
      const baseName = `${brandTag} ${preset.name}`;
      const finalName = existingNames.has(baseName.toLowerCase())
        ? `${baseName} #${(venture.items?.length || 0) + 1}`
        : baseName;

      const resolvedTier: ShowbizFashionEditionTier =
        quickTierMode === 'preset' ? preset.defaultEditionTier || 'gr' : quickTierMode;

      const newItem: ShowbizVentureProductItem = {
        id: `vitem_q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: finalName.slice(0, 90),
        productType: preset.productType,
        subStyle: preset.subStyle,
        editionTier: resolvedTier,
        unitPriceUsd: preset.unitPriceUsd,
        unitCostUsd: preset.unitCostUsd,
        batchQty: qty,
        soldQty: 0,
        origin: 'quick_catalog',
        material: preset.material,
        colorPattern: preset.colorPattern,
        styleVibe: preset.styleVibe,
        conceptNote: preset.conceptNote,
        releasedStoryDate: storyDateLabel,
        fashionHouseId: selectedHouseId,
        fashionHouseName: selectedHouseName,
        imageMeta: {
          objectType: `${SHOWBIZ_FASHION_LINE_LABELS[preset.productType]} (${preset.silhouetteLabel})`,
          colors: preset.colorPattern,
          styleOrMaterial: `${preset.material} · ${preset.styleVibe}`,
          keyDetails: preset.keyDetails,
          caption: preset.conceptNote,
        },
      };

      onCommitItem({
        item: newItem,
        bridgeToStory: quickBridgeToStory,
        publishToMxh: false,
      });
    };

    const handleSelectSilhouette = (silId: string) => {
      const sil =
        domainSilhouettes.find((s) => s.id === silId) ||
        CUSTOM_FASHION_SILHOUETTES.find((s) => s.id === silId);
      if (!sil) return;
      const midCost = Math.round((sil.benchmarkCost[0] + sil.benchmarkCost[1]) / 2);
      const midPrice = Math.round((sil.benchmarkPrice[0] + sil.benchmarkPrice[1]) / 2);
      setDraft((prev) => ({
        ...prev,
        silhouetteId: sil.id,
        productType: sil.productType,
        subStyle: sil.subStyle,
        // Khi đang sửa sản phẩm đã tạo, giữ nguyên giá vốn, giá bán và SL kho hiện tại của mẫu
        ...(isEditMode
          ? {}
          : {
              unitCostUsd: midCost,
              unitPriceUsd: midPrice,
              batchQty: sil.suggestedQty,
            }),
      }));
      setEvaluation(null);
    };

    const updateDraft = (patch: Partial<CustomFashionDesignDraft>) => {
      setDraft((prev) => ({ ...prev, ...patch }));
      if (evaluation) setEvaluation(null);
    };

    const handlePickFootwearMaterial = (mat: string, kind: 'upper' | 'sole') => {
      setDraft((prev) => {
        const parts = prev.material
          .split('+')
          .map((p) => p.trim())
          .filter(Boolean);
        const existingUpper = parts.find((p) =>
          CUSTOM_FOOTWEAR_UPPER_MATERIALS.some((u) => u.toLowerCase() === p.toLowerCase()),
        );
        const existingSole = parts.find((p) =>
          CUSTOM_FOOTWEAR_SOLE_MATERIALS.some((s) => s.toLowerCase() === p.toLowerCase()),
        );
        let nextMat = mat;
        if (kind === 'upper') {
          nextMat = existingSole ? `${mat} + ${existingSole}` : mat;
        } else {
          nextMat = existingUpper ? `${existingUpper} + ${mat}` : mat;
        }
        return { ...prev, material: nextMat };
      });
      if (evaluation) setEvaluation(null);
    };

    const handlePickCustomImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      try {
        const bundle = await compressMusicCoverBundle(file);
        updateDraft({
          imageData: bundle.coverAvatarData || '',
          thumbData: bundle.coverThumbData || '',
        });
        onShowBanner?.('Đã gắn ảnh bản vẽ / mẫu tự thiết kế.', 'info');
      } catch (err) {
        onShowBanner?.(err instanceof Error ? err.message : 'Không tải được ảnh mẫu.', 'err');
      }
    };

    const customTotalCost = Number(
      (Math.max(0, draft.unitCostUsd) * Math.max(0, Math.round(draft.batchQty || 0))).toFixed(2),
    );
    const customMarginPct =
      draft.unitPriceUsd > 0
        ? Math.round(((draft.unitPriceUsd - draft.unitCostUsd) / draft.unitPriceUsd) * 100)
        : 0;
    const customExceedsCap = capacity.isSlotsFull;
    const customExceedsBalance = customTotalCost > accountBalanceUsd + 0.01;

    const handleRequestExpertReview = () => {
      if (!draft.name.trim()) {
        onShowBanner?.('Hãy đặt tên cho mẫu tự thiết kế trước khi gửi Hội đồng Chuyên gia.', 'err');
        return;
      }
      const res = evaluateCustomFashionDesign({
        state,
        phone,
        venture,
        accountBalanceUsd,
        mcName,
        draft,
      });
      setEvaluation(res);
      setCustomStep('review');
    };

    const commitCurrentCustomDraft = (preEvaluated?: ExpertEvaluationResult | null) => {
      const cleanName = draft.name.trim();
      if (!cleanName) {
        onShowBanner?.('Hãy nhập tên mẫu tự thiết kế trước khi thêm vào BST.', 'err');
        return;
      }
      const freshEval =
        preEvaluated ||
        evaluateCustomFashionDesign({
          state,
          phone,
          venture,
          accountBalanceUsd,
          mcName,
          draft,
        });
      setEvaluation(freshEval);
      if (!freshEval.canRelease) {
        onShowBanner?.(
          freshEval.hardBlockers[0] || 'Cần kiểm tra lại thông số hoặc số dư tài khoản trước khi tạo mẫu.',
          'err',
        );
        return;
      }

      const sil =
        domainSilhouettes.find((s) => s.id === draft.silhouetteId) ||
        CUSTOM_FASHION_SILHOUETTES.find((s) => s.id === draft.silhouetteId) ||
        defaultSil;
      const resolvedProductType: ShowbizFashionProductType =
        lockedDomain === 'shoes'
          ? 'shoes'
          : lockedDomain === 'accessories'
            ? 'accessories'
            : (draft.productType as ShowbizFashionProductType);

      const newItem: ShowbizVentureProductItem = {
        id: `vitem_custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName.slice(0, 90),
        productType: resolvedProductType,
        subStyle: draft.subStyle.trim() || sil.subStyle,
        editionTier,
        unitPriceUsd: Math.max(1, Number(draft.unitPriceUsd) || 100),
        unitCostUsd: Math.max(0, Number(draft.unitCostUsd) || 35),
        batchQty: Math.max(1, Math.round(Number(draft.batchQty) || 100)),
        soldQty: 0,
        origin: 'custom_design',
        material: draft.material.trim() || undefined,
        colorPattern: draft.colorPattern.trim() || undefined,
        styleVibe: draft.styleVibe.trim() || undefined,
        conceptNote: draft.conceptNote.trim() || undefined,
        expertReview: freshEval.review,
        releasedStoryDate: storyDateLabel,
        fashionHouseId: selectedHouseId,
        fashionHouseName: selectedHouseName,
        ...(draft.imageData ? { imageData: draft.imageData } : {}),
        ...(draft.thumbData ? { thumbData: draft.thumbData } : {}),
        imageMeta: {
          objectType: `${SHOWBIZ_FASHION_LINE_LABELS[resolvedProductType]} (${draft.subStyle.trim() || sil.label})`,
          ...(draft.colorPattern.trim() ? { colors: draft.colorPattern.trim() } : {}),
          styleOrMaterial: [draft.material.trim(), draft.styleVibe.trim()]
            .filter(Boolean)
            .join(' · '),
          ...(draft.keyDetails.trim() ? { keyDetails: draft.keyDetails.trim() } : {}),
          ...(draft.conceptNote.trim() ? { caption: draft.conceptNote.trim() } : {}),
        },
      };

      const ok = onCommitItem({
        item: newItem,
        bridgeToStory: customBridgeToStory,
        publishToMxh: customPublishToMxh,
      });
      if (ok) {
        setDraft((prev) => ({
          ...prev,
          name: '',
          keyDetails: '',
          conceptNote: '',
          imageData: '',
          thumbData: '',
        }));
        setEvaluation(null);
        setCustomStep('edit');
      }
    };

    const handleDirectCreateAndAdd = () => {
      commitCurrentCustomDraft(null);
    };

    const handleSaveEditedItem = () => {
      if (!editSeedItem || !onUpdateItem) return;
      const cleanName = draft.name.trim();
      if (!cleanName) {
        onShowBanner?.('Tên sản phẩm không được để trống.', 'err');
        return;
      }
      const nextPrice = Math.max(1, Number(draft.unitPriceUsd) || 0);
      if (!Number.isFinite(nextPrice) || nextPrice < 1) {
        onShowBanner?.('Giá bán lẻ đề xuất phải từ $1 trở lên.', 'err');
        return;
      }
      const sil =
        domainSilhouettes.find((s) => s.id === draft.silhouetteId) ||
        CUSTOM_FASHION_SILHOUETTES.find((s) => s.id === draft.silhouetteId) ||
        defaultSil;
      const resolvedProductType: ShowbizFashionProductType =
        lockedDomain === 'shoes'
          ? 'shoes'
          : lockedDomain === 'accessories'
            ? 'accessories'
            : (draft.productType as ShowbizFashionProductType);
      const ok = onUpdateItem(editSeedItem.id, {
        name: cleanName.slice(0, 90),
        productType: resolvedProductType,
        subStyle: draft.subStyle.trim() || sil.subStyle,
        material: draft.material.trim(),
        colorPattern: draft.colorPattern.trim(),
        styleVibe: draft.styleVibe.trim(),
        editionTier,
        unitPriceUsd: nextPrice,
        keyDetails: draft.keyDetails.trim(),
        conceptNote: draft.conceptNote.trim(),
        imageData: draft.imageData || '',
        thumbData: draft.thumbData || '',
        fashionHouseId: selectedHouseId,
        fashionHouseName: selectedHouseName,
      });
      if (ok) {
        setConfirmDeleteOpen(false);
        onClose();
      }
    };

    const handleConfirmDeleteItem = () => {
      if (!editSeedItem || !onDeleteItem) return;
      const ok = onDeleteItem(editSeedItem.id);
      if (ok) {
        setConfirmDeleteOpen(false);
        onClose();
      }
    };

    const handleReleaseCustomDesign = () => {
      if (!evaluation) {
        handleRequestExpertReview();
        return;
      }
      commitCurrentCustomDraft(null);
    };

    const handleApplySmartPaste = (
      parsed: ParsedBstFromAi,
      strategy: 'append' | 'replace' | 'fill_single',
    ) => {
      if (parsed.items.length === 0) {
        onShowBanner?.('Không tìm thấy thông số sản phẩm hợp lệ trong đoạn dán.', 'err');
        return;
      }

      if (strategy === 'append' && !isEditMode && onBatchCommitItems && parsed.items.length > 1) {
        const mappedItems = parsed.items.map((pi) => {
          const forcedType: ShowbizFashionProductType =
            lockedDomain === 'shoes'
              ? 'shoes'
              : lockedDomain === 'accessories'
                ? 'accessories'
                : pi.productType;
          return parsedItemToVentureProductItem(
            { ...pi, productType: forcedType },
            {
              storyDateLabel,
              fashionHouseId: selectedHouseId,
              fashionHouseName: selectedHouseName,
              origin: 'custom_design',
            },
          );
        });
        const ok = onBatchCommitItems(mappedItems, 'Smart Paste AI');
        if (ok) {
          setSmartPasteOpen(false);
        }
        return;
      }

      const first = parsed.items[0];
      const matchedSil =
        domainSilhouettes.find((s) => s.id === first.silhouetteId) ||
        domainSilhouettes.find((s) => s.productType === first.productType) ||
        defaultSil;

      setDraft((prev) => ({
        ...prev,
        name: first.name || prev.name,
        silhouetteId: matchedSil.id,
        productType:
          lockedDomain === 'shoes'
            ? 'shoes'
            : lockedDomain === 'accessories'
              ? 'accessories'
              : matchedSil.productType,
        subStyle: first.subStyle || matchedSil.subStyle,
        material: first.material || prev.material,
        colorPattern: first.colorPattern || prev.colorPattern,
        styleVibe: first.styleVibe || prev.styleVibe,
        keyDetails: first.keyDetails || prev.keyDetails,
        conceptNote: first.conceptNote || prev.conceptNote,
        unitPriceUsd: first.unitPriceUsd > 0 ? first.unitPriceUsd : prev.unitPriceUsd,
        ...(isEditMode
          ? {}
          : {
              unitCostUsd: first.unitCostUsd > 0 ? first.unitCostUsd : prev.unitCostUsd,
              batchQty: first.batchQty > 0 ? first.batchQty : prev.batchQty,
            }),
      }));
      setEditionTier(first.editionTier);
      setEvaluation(null);
      setSmartPasteOpen(false);
      onShowBanner?.(
        `Đã tự bóc tách & điền thông số "${first.name}" từ AI vào form — bạn có thể rà lại và lưu ngay.`,
        'info',
      );
    };

    const handleConfirmStudioOutfitSet = (res: {
      setLabel: string;
      colorway: string;
      styleVibe: string;
      lore: string;
      items: ShowbizVentureProductItem[];
    }) => {
      if (!onBatchCommitItems) return;
      const ok = onBatchCommitItems(res.items, `Bộ Outfit ${res.setLabel}`);
      if (ok) {
        setOutfitSetOpen(false);
      }
    };

    return (
      <div className="space-y-2.5 rounded-xl border border-sky-400/30 bg-[#09101f] p-2.5">
        <input
          ref={customImgInputRef}
          type="file"
          accept="image/*"
          onChange={handlePickCustomImage}
          className="hidden"
        />

        {/* Studio Top Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-sky-100">
              {isEditMode ? (
                <Pencil className="h-3.5 w-3.5 shrink-0 text-sky-300" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              )}
              <span className="truncate">
                {isEditMode && editSeedItem
                  ? `Chỉnh sửa mẫu · ${editSeedItem.name}`
                  : `Studio Sản phẩm · ${venture.name}`}
              </span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-400 tabular-nums">
              {isEditMode && editSeedItem ? (
                <>
                  <span>
                    BST: <strong className="text-slate-200">{venture.name}</strong>
                  </span>
                  <span>·</span>
                  <span>
                    Tồn kho:{' '}
                    <strong className="text-emerald-300">
                      {Math.max(0, editSeedItem.batchQty - editSeedItem.soldQty).toLocaleString('en-US')}/
                      {editSeedItem.batchQty.toLocaleString('en-US')}
                    </strong>{' '}
                    {lockedDomain === 'shoes' ? 'đôi' : 'sp'}
                  </span>
                  <span>·</span>
                  <span>
                    Vốn SX gốc: <strong className="text-amber-200">{formatUsd(editSeedItem.unitCostUsd)}/sp</strong>
                  </span>
                </>
              ) : (
                <>
                  <span>
                    Số mẫu:{' '}
                    <strong
                      className={
                        capacity.isSlotsFull
                          ? 'text-rose-300'
                          : capacity.remainingSlots <= 1
                            ? 'text-amber-300'
                            : 'text-slate-200'
                      }
                    >
                      {capacity.usedSlots}/{capacity.maxSlots}
                    </strong>
                  </span>
                  <span>·</span>
                  <span>
                    Giới hạn dự án:{' '}
                    <strong
                      className={
                        capacity.isUnitsFull
                          ? 'text-rose-300'
                          : capacity.isNearCap
                            ? 'text-amber-300'
                            : 'text-emerald-300'
                      }
                    >
                      {capacity.usedUnits.toLocaleString('en-US')}/
                      {capacity.maxUnits.toLocaleString('en-US')} sp
                    </strong>{' '}
                    (còn {capacity.remainingUnits.toLocaleString('en-US')} sp)
                  </span>
                  <span>·</span>
                  <span>
                    TK {venture.account === 'company' ? 'Công ty' : 'Cá nhân'}:{' '}
                    <strong className="text-sky-200">{formatUsd(accountBalanceUsd)}</strong>
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {!isEditMode && (
              <button
                type="button"
                onClick={onChangeCoverImage}
                className="rounded-lg bg-white/[0.06] px-2 py-1 text-[10px] font-semibold text-sky-200 ring-1 ring-white/10 hover:bg-white/[0.12]"
              >
                Ảnh bìa
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={isEditMode ? 'Đóng khung chỉnh sửa sản phẩm' : 'Đóng studio sản phẩm'}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/[0.06] text-slate-300 hover:bg-white/[0.14]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Hard Cap Lock Warning */}
        {!isEditMode && capacity.isHardCapped && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-400/35 bg-rose-500/12 px-2.5 py-2 text-[10.5px] text-rose-100">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-300" />
            <div>
              <span className="font-bold text-rose-200">Dự án đã chạm giới hạn sản xuất: </span>
              {capacity.isSlotsFull
                ? `Đã đạt tối đa ${capacity.usedSlots}/${capacity.maxSlots} mẫu trong dự án này.`
                : `Đã đạt trần sản lượng ${capacity.usedUnits.toLocaleString('en-US')}/${capacity.maxUnits.toLocaleString('en-US')} sản phẩm.`}{' '}
              Hãy mở BST mới hoặc chốt kỳ bán lô hiện tại.
            </div>
          </div>
        )}

        {/* 2-Tab Switcher: Quick Catalog vs Custom Design (Hidden in Edit Mode) */}
        {!isEditMode && (
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#0d1629] p-1 ring-1 ring-white/[0.07]">
            <button
              type="button"
              onClick={() => setActiveTab('quick')}
              className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg px-2 text-[11px] font-bold transition ${
                activeTab === 'quick'
                  ? 'bg-sky-500/25 text-sky-100 ring-1 ring-sky-400/45'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span>Mẫu nhanh</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('custom')}
              className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg px-2 text-[11px] font-bold transition ${
                activeTab === 'custom'
                  ? 'bg-amber-500/24 text-amber-100 ring-1 ring-amber-400/45'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Wand2 className="h-3.5 w-3.5 shrink-0" />
              <span>Tự thiết kế</span>
            </button>
          </div>
        )}

        {/* ================= TAB 1: QUICK FASHION CATALOG ================= */}
        {!isEditMode && activeTab === 'quick' && (
          <div className="space-y-2">
            {/* Domain Lock Indicator + Optional Outfit Set Trigger */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg bg-[#0d1628] px-2.5 py-1.5 text-[10px] ring-1 ring-inset ring-white/[0.08]">
              <span className="text-slate-300">
                Danh mục:{' '}
                <strong className="text-white">{VENTURE_FASHION_DOMAIN_LABELS[lockedDomain]}</strong>
                {' · '}
                <span className="text-slate-400">{filteredPresets.length} mẫu</span>
              </span>
              {onBatchCommitItems && (lockedDomain === 'apparel' || lockedDomain === 'all') && (
                <button
                  type="button"
                  onClick={() => setOutfitSetOpen((v) => !v)}
                  className={`inline-flex min-h-[26px] items-center gap-1 rounded-md px-2 text-[10px] font-bold ring-1 ring-inset transition ${
                    outfitSetOpen
                      ? 'bg-fuchsia-500/28 text-fuchsia-50 ring-fuchsia-400/55'
                      : 'bg-fuchsia-500/15 text-fuchsia-200 ring-fuchsia-400/35 hover:bg-fuchsia-500/25'
                  }`}
                >
                  <Layers className="h-3 w-3 shrink-0" />
                  <span>+ Bộ Outfit / Lookbook</span>
                </button>
              )}
            </div>

            {outfitSetOpen && onBatchCommitItems && (
              <FashionOutfitLookbookPanel
                brandName={mcName || 'Wavy'}
                storyDateLabel={storyDateLabel}
                fashionHouseId={selectedHouseId}
                fashionHouseName={selectedHouseName}
                allowShoesInSet={lockedDomain === 'all'}
                onConfirmSet={handleConfirmStudioOutfitSet}
                onClose={() => setOutfitSetOpen(false)}
              />
            )}

            {/* Group filter strip */}
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap gap-1">
                {domainFilterGroups.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setQuickGroup(g.id)}
                    className={`rounded-lg px-2 py-1 text-[10px] font-semibold transition ${
                      quickGroup === g.id
                        ? 'bg-sky-500/25 text-sky-100 ring-1 ring-sky-400/40'
                        : 'bg-[#121d33] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[10px] text-slate-300">
                <input
                  type="checkbox"
                  checked={quickBridgeToStory}
                  onChange={(e) => setQuickBridgeToStory(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-900 accent-emerald-400"
                />
                <span>Đưa vào truyện khi thêm</span>
              </label>
            </div>

            {/* Quick Edition Tier Override Row */}
            <div className="flex flex-wrap items-center gap-1 text-[9.5px]">
              <span className="font-semibold text-slate-400">Phân hạng khi thêm:</span>
              {(
                [
                  { id: 'preset', label: 'Đúng theo mẫu (Core/Limited)' },
                  { id: 'gr', label: 'Ép Bản Core (GR)' },
                  { id: 'limited', label: 'Ép Bản Limited' },
                  { id: 'collab', label: 'Ép Bản Collab' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setQuickTierMode(opt.id)}
                  className={`rounded-md px-2 py-0.5 font-semibold transition ${
                    quickTierMode === opt.id
                      ? 'bg-amber-500/22 text-amber-100 ring-1 ring-amber-400/45'
                      : 'bg-white/[0.04] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Curated Quick Presets Grid */}
            <div className="grid max-h-[340px] grid-cols-1 gap-2 overflow-y-auto pr-0.5 sm:grid-cols-2">
              {filteredPresets.map((preset) => {
                const qty = getPresetQty(preset);
                const prodCost = Number((preset.unitCostUsd * qty).toFixed(2));
                const marginPct = Math.round(
                  ((preset.unitPriceUsd - preset.unitCostUsd) / preset.unitPriceUsd) * 100,
                );
                const overBalance = prodCost > accountBalanceUsd + 0.01;
                const blocked = capacity.isSlotsFull || overBalance;
                const effectiveTier: ShowbizFashionEditionTier =
                  quickTierMode === 'preset' ? preset.defaultEditionTier || 'gr' : quickTierMode;

                return (
                  <div
                    key={preset.id}
                    className="flex flex-col justify-between gap-2 rounded-xl bg-[#101a2e] p-2.5 ring-1 ring-white/[0.08]"
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="min-w-0">
                          <div className="truncate text-[11.5px] font-bold text-slate-100">
                            {preset.name}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px]">
                            <span className="text-sky-300">{preset.silhouetteLabel}</span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[8.5px] font-bold ring-1 ${
                                effectiveTier === 'limited'
                                  ? 'bg-amber-500/20 text-amber-200 ring-amber-400/40'
                                  : effectiveTier === 'collab'
                                    ? 'bg-fuchsia-500/20 text-fuchsia-200 ring-fuchsia-400/40'
                                    : 'bg-sky-500/18 text-sky-200 ring-sky-400/35'
                              }`}
                            >
                              {FASHION_EDITION_TIER_LABELS[effectiveTier]}
                            </span>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-md bg-emerald-500/18 px-1.5 py-0.5 text-[10.5px] font-bold text-emerald-200 tabular-nums">
                          {formatUsd(preset.unitPriceUsd)}
                        </span>
                      </div>
                      <div className="text-[10px] leading-snug text-slate-300/90">
                        <span className="text-slate-400">Chất liệu:</span> {preset.material}
                      </div>
                      <div className="text-[10px] leading-snug text-slate-400">
                        <span>{preset.styleVibe}</span> · <span>{preset.colorPattern}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 text-[10px] tabular-nums text-slate-400">
                        <span>Vốn: {formatUsd(preset.unitCostUsd)}/sp</span>
                        <span>·</span>
                        <span className="text-emerald-300">Biên lãi {marginPct}%</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-1.5 border-t border-white/[0.06] pt-2">
                      <label className="flex items-center gap-1 rounded-lg bg-[#0a1120] px-2 py-1 ring-1 ring-white/[0.08]">
                        <span className="text-[9.5px] text-slate-400">SL</span>
                        <input
                          type="number"
                          min={1}
                          max={50000}
                          value={qty}
                          disabled={capacity.isSlotsFull}
                          onChange={(e) => {
                            const val = Math.max(1, Math.round(Number(e.target.value) || 1));
                            setQuickQtyById((prev) => ({ ...prev, [preset.id]: val }));
                          }}
                          className="w-12 bg-transparent text-right text-[11px] font-bold text-sky-200 tabular-nums focus:outline-none disabled:opacity-50"
                        />
                      </label>

                      <button
                        type="button"
                        disabled={blocked}
                        onClick={() => handleQuickAdd(preset)}
                        className={`inline-flex min-h-[30px] flex-1 items-center justify-center gap-1 rounded-lg px-2 text-[10.5px] font-bold transition tabular-nums ${
                          blocked
                            ? 'cursor-not-allowed bg-slate-800/80 text-slate-400 ring-1 ring-white/[0.06]'
                            : 'bg-sky-500/24 text-sky-100 ring-1 ring-sky-400/40 hover:bg-sky-500/35'
                        }`}
                      >
                        {capacity.isSlotsFull ? (
                          <>
                            <Lock className="h-3 w-3 shrink-0" />
                            <span>Chạm giới hạn</span>
                          </>
                        ) : overBalance ? (
                          <span>Thiếu vốn ({formatUsd(prodCost, { compact: true })})</span>
                        ) : (
                          <>
                            <Plus className="h-3 w-3 shrink-0" />
                            <span>Thêm ({formatUsd(prodCost, { compact: true })})</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ================= TAB 2: CUSTOM DESIGN / EDIT PRODUCT + EXPERT PANEL ================= */}
        {(isEditMode || activeTab === 'custom') && (
          <div className="space-y-2.5">
            {/* Step indicator (Only for Create mode) */}
            {!isEditMode && (
              <div className="flex items-center gap-1.5 text-[10.5px] font-semibold">
                <button
                  type="button"
                  onClick={() => setCustomStep('edit')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 ${
                    customStep === 'edit'
                      ? 'bg-amber-500/20 text-amber-100 ring-1 ring-amber-400/40'
                      : 'bg-white/[0.05] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Palette className="h-3 w-3" />
                  <span>1. Thông số tự thiết kế</span>
                </button>
                <span className="text-slate-600">→</span>
                <span
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 ${
                    customStep === 'review'
                      ? 'bg-emerald-500/20 text-emerald-100 ring-1 ring-emerald-400/40'
                      : 'bg-white/[0.04] text-slate-500'
                  }`}
                >
                  <ClipboardCheck className="h-3 w-3" />
                  <span>2. Chuyên gia đánh giá & Phát hành</span>
                </span>
              </div>
            )}

            {isEditMode || customStep === 'edit' ? (
              <div className="space-y-2">
                {/* Top Utility Strip: Smart Paste from AI + Domain Label */}
                <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg bg-[#0d1628] px-2.5 py-1.5 ring-1 ring-inset ring-white/[0.08]">
                  <span className="text-[10px] text-slate-300">
                    Dòng:{' '}
                    <strong className="text-white">
                      {VENTURE_FASHION_DOMAIN_LABELS[lockedDomain]}
                    </strong>
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSmartPasteOpen((v) => !v)}
                      className={`inline-flex min-h-[28px] items-center gap-1 rounded-lg px-2.5 text-[10.5px] font-bold ring-1 ring-inset transition ${
                        smartPasteOpen
                          ? 'bg-sky-500/30 text-sky-50 ring-sky-400/60'
                          : 'bg-sky-500/18 text-sky-100 ring-sky-400/40 hover:bg-sky-500/28'
                      }`}
                    >
                      <ClipboardPaste className="h-3 w-3 shrink-0" />
                      <span>Dán &amp; Nhập nhanh từ AI</span>
                    </button>
                    {!isEditMode && onBatchCommitItems && (lockedDomain === 'apparel' || lockedDomain === 'all') && (
                      <button
                        type="button"
                        onClick={() => setOutfitSetOpen((v) => !v)}
                        className={`inline-flex min-h-[28px] items-center gap-1 rounded-lg px-2 text-[10px] font-bold ring-1 ring-inset transition ${
                          outfitSetOpen
                            ? 'bg-fuchsia-500/28 text-fuchsia-50 ring-fuchsia-400/55'
                            : 'bg-fuchsia-500/15 text-fuchsia-200 ring-fuchsia-400/35 hover:bg-fuchsia-500/25'
                        }`}
                      >
                        <Layers className="h-3 w-3 shrink-0" />
                        <span>+ Bộ Outfit</span>
                      </button>
                    )}
                  </div>
                </div>

                {smartPasteOpen && (
                  <FashionSmartPastePanel
                    mode="single_item"
                    brandName={mcName || 'Wavy'}
                    defaultDomain={lockedDomain}
                    defaultProductType={draft.productType}
                    allowBatchCommitInSingleMode={!isEditMode && Boolean(onBatchCommitItems)}
                    onApplyParsed={handleApplySmartPaste}
                    onClose={() => setSmartPasteOpen(false)}
                  />
                )}

                {!isEditMode && outfitSetOpen && onBatchCommitItems && (
                  <FashionOutfitLookbookPanel
                    brandName={mcName || 'Wavy'}
                    storyDateLabel={storyDateLabel}
                    fashionHouseId={selectedHouseId}
                    fashionHouseName={selectedHouseName}
                    allowShoesInSet={lockedDomain === 'all'}
                    onConfirmSet={handleConfirmStudioOutfitSet}
                    onClose={() => setOutfitSetOpen(false)}
                  />
                )}

                {cloneSeedItem && (
                  <div className="rounded-lg bg-amber-500/12 px-2.5 py-1.5 text-[10px] text-amber-100 ring-1 ring-inset ring-amber-400/35">
                    Đang nhân bản phối màu mới từ{' '}
                    <strong className="text-white">"{cloneSeedItem.name}"</strong> — chọn phối màu, phân hạng Core / Limited và bấm <strong>Tạo &amp; Thêm vào BST</strong>.
                  </div>
                )}

                {/* SECTION 1: Định danh, Phom dáng & Phân hạng */}
                <div className="overflow-hidden rounded-xl bg-[#0d1628] ring-1 ring-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => toggleSection('identity')}
                    className="flex min-h-[38px] w-full items-center justify-between gap-2 px-2.5 py-2 text-left hover:bg-white/[0.03]"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-slate-100">
                        1. Định danh, Phom dáng &amp; Phân hạng
                      </div>
                      {!openSections.identity && (
                        <div className="truncate text-[9.5px] text-slate-400">
                          {[
                            draft.name.trim() || 'Chưa đặt tên',
                            draft.subStyle || defaultSil.subStyle,
                            FASHION_EDITION_TIER_LABELS[editionTier],
                          ].join(' · ')}
                        </div>
                      )}
                    </div>
                    {openSections.identity ? (
                      <ChevronUp className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    )}
                  </button>

                  {openSections.identity && (
                    <div className="space-y-2 border-t border-white/[0.06] p-2.5">
                      {/* Image + Name */}
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => customImgInputRef.current?.click()}
                          title="Gắn ảnh bản phác thảo / mẫu tự thiết kế"
                          className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#131d31] ring-1 ring-white/15 hover:ring-amber-400/50"
                        >
                          {draft.imageData ? (
                            <img
                              src={draft.imageData}
                              alt="Mẫu tự thiết kế"
                              className="h-full w-full object-cover object-[50%_20%]"
                            />
                          ) : (
                            <Camera className="h-4 w-4 text-slate-400" />
                          )}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="mb-0.5 flex items-center justify-between gap-2">
                            <label className="block text-[9.5px] font-semibold text-slate-400">
                              {lockedDomain === 'shoes'
                                ? 'Tên mẫu giày *'
                                : lockedDomain === 'accessories'
                                  ? 'Tên mẫu phụ kiện *'
                                  : 'Tên sản phẩm *'}
                            </label>
                            {draft.colorPattern.trim() && (
                              <button
                                type="button"
                                onClick={() => {
                                  const base =
                                    draft.name.trim() ||
                                    `${mcName} ${draft.subStyle.trim() || defaultSil.subStyle} 01`;
                                  const stripped = base.replace(/\s*—\s*[^—]+$/, '').trim();
                                  updateDraft({ name: `${stripped} — ${draft.colorPattern.trim()}` });
                                }}
                                className="text-[9px] font-semibold text-sky-300 hover:text-sky-200"
                              >
                                + Ghép màu
                              </button>
                            )}
                          </div>
                          <input
                            type="text"
                            value={draft.name}
                            onChange={(e) => updateDraft({ name: e.target.value })}
                            placeholder={
                              lockedDomain === 'shoes'
                                ? `VD: ${mcName} Court Low 01 — Sail / Mocha`
                                : lockedDomain === 'accessories'
                                  ? `VD: ${mcName} Obsidian Acetate Shades 01`
                                  : `VD: ${mcName} Trench Storm Shell 01`
                            }
                            className="min-h-[34px] w-full rounded-lg bg-[#131d31] px-2.5 text-[11.5px] font-semibold text-slate-100 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.09] focus:outline-none focus:ring-amber-400/50"
                          />
                        </div>
                      </div>

                      {/* Silhouette + Specific Substyle */}
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        <label className="block">
                          <span className="mb-0.5 block text-[9.5px] font-semibold text-slate-400">
                            {lockedDomain === 'shoes'
                              ? 'Kiểu phom giày (Silhouette)'
                              : lockedDomain === 'accessories'
                                ? 'Loại phụ kiện'
                                : 'Kiểu dáng (Silhouette)'}
                          </span>
                          <select
                            value={draft.silhouetteId}
                            onChange={(e) => handleSelectSilhouette(e.target.value)}
                            className="min-h-[34px] w-full rounded-lg bg-[#131d31] px-2 text-[11px] font-semibold text-slate-100 ring-1 ring-inset ring-white/[0.09] focus:outline-none focus:ring-amber-400/50"
                          >
                            {domainSilhouettes.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="block">
                          <span className="mb-0.5 block text-[9.5px] font-semibold text-slate-400">
                            Tên phom cụ thể
                          </span>
                          <input
                            type="text"
                            value={draft.subStyle}
                            onChange={(e) => updateDraft({ subStyle: e.target.value })}
                            placeholder={
                              lockedDomain === 'shoes'
                                ? 'Low-Top Court, Chunky Runner...'
                                : 'Technical Trench, Boxy Tee, Cargo...'
                            }
                            className="min-h-[34px] w-full rounded-lg bg-[#131d31] px-2.5 text-[11px] text-slate-100 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.09] focus:outline-none"
                          />
                        </label>
                      </div>

                      {/* Edition Tier Picker */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[9.5px]">
                          <span className="font-semibold text-slate-400">Phân hạng phiên bản</span>
                          <span className="text-slate-400">
                            {editionTier === 'gr'
                              ? 'Phân phối toàn chuỗi Flagship'
                              : editionTier === 'limited'
                                ? 'Bản hiếm · Dễ Sold Out'
                                : 'Hợp tác đặc biệt · Đẩy Hype'}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(['gr', 'limited', 'collab'] as ShowbizFashionEditionTier[]).map(
                            (tier) => (
                              <button
                                key={tier}
                                type="button"
                                onClick={() => setEditionTier(tier)}
                                className={`min-h-[32px] rounded-lg px-2 text-[10px] font-bold border transition-colors ${
                                  editionTier === tier
                                    ? tier === 'limited'
                                      ? 'bg-amber-500/25 border-amber-400/55 text-amber-100'
                                      : tier === 'collab'
                                        ? 'bg-fuchsia-500/25 border-fuchsia-400/55 text-fuchsia-100'
                                        : 'bg-sky-500/25 border-sky-400/55 text-sky-100'
                                    : 'bg-[#131d31] border-white/[0.08] text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                {FASHION_EDITION_TIER_LABELS[tier]}
                              </button>
                            ),
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* SECTION 2: Chất liệu, Phối màu & Vibe (Collapsible to keep mobile clean) */}
                <div className="overflow-hidden rounded-xl bg-[#0d1628] ring-1 ring-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => toggleSection('materials')}
                    className="flex min-h-[38px] w-full items-center justify-between gap-2 px-2.5 py-2 text-left hover:bg-white/[0.03]"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-slate-100">
                        2. Chất liệu, Phối màu &amp; Vibe
                      </div>
                      <div className="truncate text-[9.5px] text-slate-400">
                        {[
                          draft.colorPattern.trim() || 'Chưa chọn màu',
                          draft.material.trim() || 'Chưa chọn chất liệu',
                        ].join(' · ')}
                      </div>
                    </div>
                    {openSections.materials ? (
                      <ChevronUp className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    )}
                  </button>

                  {openSections.materials && (
                    <div className="space-y-2 border-t border-white/[0.06] p-2.5">
                      {/* Materials */}
                      <div className="space-y-1.5">
                        <label className="block">
                          <span className="mb-0.5 block text-[9.5px] font-semibold text-slate-400">
                            {lockedDomain === 'shoes'
                              ? 'Chất liệu thân giày & Đế (Upper & Sole)'
                              : lockedDomain === 'accessories'
                                ? 'Chất liệu chế tác phụ kiện'
                                : 'Chất liệu vải / Da trang phục'}
                          </span>
                          <input
                            type="text"
                            value={draft.material}
                            onChange={(e) => updateDraft({ material: e.target.value })}
                            placeholder={
                              lockedDomain === 'shoes'
                                ? 'Da bê Ý Full-Grain + Đế Vibram dày...'
                                : 'Cotton Heavyweight 500gsm, Gore-Tech, Cashmere...'
                            }
                            className="min-h-[34px] w-full rounded-lg bg-[#131d31] px-2.5 text-[11px] text-slate-100 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.08] focus:outline-none"
                          />
                        </label>
                        {lockedDomain === 'shoes' ? (
                          <div className="space-y-1.5 rounded-lg bg-[#091122] p-2 ring-1 ring-white/[0.06]">
                            <div>
                              <div className="mb-1 text-[9px] font-semibold text-sky-300">
                                Thân giày (Upper)
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {CUSTOM_FOOTWEAR_UPPER_MATERIALS.map((mat) => {
                                  const active = draft.material
                                    .toLowerCase()
                                    .includes(mat.toLowerCase());
                                  return (
                                    <button
                                      key={mat}
                                      type="button"
                                      onClick={() => handlePickFootwearMaterial(mat, 'upper')}
                                      className={`rounded-md px-2 py-1 text-[9.5px] font-medium transition ${
                                        active
                                          ? 'bg-sky-500/25 text-sky-100 ring-1 ring-sky-400/50'
                                          : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                                      }`}
                                    >
                                      {mat}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                            <div>
                              <div className="mb-1 text-[9px] font-semibold text-amber-300">
                                Đế &amp; Đệm giày (Sole)
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {CUSTOM_FOOTWEAR_SOLE_MATERIALS.map((mat) => {
                                  const active = draft.material
                                    .toLowerCase()
                                    .includes(mat.toLowerCase());
                                  return (
                                    <button
                                      key={mat}
                                      type="button"
                                      onClick={() => handlePickFootwearMaterial(mat, 'sole')}
                                      className={`rounded-md px-2 py-1 text-[9.5px] font-medium transition ${
                                        active
                                          ? 'bg-amber-500/25 text-amber-100 ring-1 ring-amber-400/50'
                                          : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                                      }`}
                                    >
                                      {mat}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {domainMaterials.map((mat) => (
                              <button
                                key={mat}
                                type="button"
                                onClick={() => updateDraft({ material: mat })}
                                className={`rounded-md px-1.5 py-0.5 text-[9.5px] transition ${
                                  draft.material === mat
                                    ? 'bg-sky-500/25 text-sky-100 ring-1 ring-sky-400/40'
                                    : 'bg-white/[0.04] text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                {mat}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Colorway + Vibe */}
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div className="space-y-1">
                          <label className="block">
                            <span className="mb-0.5 block text-[9.5px] font-semibold text-slate-400">
                              Phối màu (Colorway)
                            </span>
                            <input
                              type="text"
                              value={draft.colorPattern}
                              onChange={(e) => updateDraft({ colorPattern: e.target.value })}
                              placeholder="Triple Black, Panda, Sail / Grey..."
                              className="min-h-[32px] w-full rounded-lg bg-[#131d31] px-2.5 text-[11px] text-slate-100 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.08] focus:outline-none"
                            />
                          </label>
                          <div className="flex flex-wrap gap-1">
                            {domainColors.map((col) => (
                              <button
                                key={col}
                                type="button"
                                onClick={() => updateDraft({ colorPattern: col })}
                                className={`rounded-md px-1.5 py-0.5 text-[9.5px] transition ${
                                  draft.colorPattern === col
                                    ? 'bg-sky-500/25 text-sky-100 ring-1 ring-sky-400/40'
                                    : 'bg-white/[0.04] text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                {col}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="block">
                            <span className="mb-0.5 block text-[9.5px] font-semibold text-slate-400">
                              Phong cách / Vibe
                            </span>
                            <input
                              type="text"
                              value={draft.styleVibe}
                              onChange={(e) => updateDraft({ styleVibe: e.target.value })}
                              placeholder="Street-Luxury, Techwear, Quiet Luxury..."
                              className="min-h-[32px] w-full rounded-lg bg-[#131d31] px-2.5 text-[11px] text-slate-100 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.08] focus:outline-none"
                            />
                          </label>
                          <div className="flex flex-wrap gap-1">
                            {domainVibes.slice(0, 5).map((vibe) => (
                              <button
                                key={vibe}
                                type="button"
                                onClick={() => updateDraft({ styleVibe: vibe })}
                                className={`rounded-md px-1.5 py-0.5 text-[9.5px] transition ${
                                  draft.styleVibe === vibe
                                    ? 'bg-amber-500/25 text-amber-100 ring-1 ring-amber-400/40'
                                    : 'bg-white/[0.04] text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                {vibe}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* SECTION 3: Định giá, Tồn lô & Mô tả Lookbook */}
                <div className="overflow-hidden rounded-xl bg-[#0d1628] ring-1 ring-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => toggleSection('pricing')}
                    className="flex min-h-[38px] w-full items-center justify-between gap-2 px-2.5 py-2 text-left hover:bg-white/[0.03]"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-slate-100">
                        3. Định giá, Chi tiết &amp; Mô tả Lookbook
                      </div>
                      <div className="truncate text-[9.5px] text-slate-400 tabular-nums">
                        Bán {formatUsd(draft.unitPriceUsd)} · Biên lãi {customMarginPct}%
                        {!isEditMode
                          ? ` · ${Math.round(draft.batchQty).toLocaleString('en-US')} sp · Vốn ${formatUsd(customTotalCost, { compact: true })}`
                          : ''}
                      </div>
                    </div>
                    {openSections.pricing ? (
                      <ChevronUp className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    )}
                  </button>

                  {openSections.pricing && (
                    <div className="space-y-2 border-t border-white/[0.06] p-2.5">
                      {isEditMode && editSeedItem ? (
                        <div className="grid grid-cols-3 gap-1.5">
                          <label className="col-span-2 flex flex-col rounded-lg bg-[#131d31] px-2.5 py-1.5 ring-1 ring-emerald-400/35">
                            <span className="text-[9.5px] font-semibold text-emerald-200">
                              Giá bán lẻ đề xuất ($)
                            </span>
                            <input
                              type="number"
                              min={1}
                              value={draft.unitPriceUsd}
                              onChange={(e) =>
                                updateDraft({
                                  unitPriceUsd: Math.max(1, Number(e.target.value) || 0),
                                })
                              }
                              className="mt-0.5 w-full bg-transparent text-[13px] font-bold text-emerald-300 tabular-nums focus:outline-none"
                            />
                          </label>
                          <div className="flex flex-col justify-center rounded-lg bg-[#0a1222] px-2 py-1.5 ring-1 ring-white/[0.07] tabular-nums">
                            <span className="text-[9px] text-slate-400">Biên lãi / Vốn</span>
                            <span
                              className={`mt-0.5 text-[11px] font-bold ${
                                customMarginPct < 40 ? 'text-amber-300' : 'text-emerald-300'
                              }`}
                            >
                              {customMarginPct}%{' '}
                              <span className="text-[9.5px] font-normal text-slate-400">
                                ({formatUsd(editSeedItem.unitCostUsd)})
                              </span>
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-3 gap-1.5">
                          <label className="flex flex-col rounded-lg bg-[#131d31] px-2 py-1.5 ring-1 ring-white/[0.09]">
                            <span className="text-[9px] text-slate-400">Giá vốn SX ($)</span>
                            <input
                              type="number"
                              min={1}
                              value={draft.unitCostUsd}
                              onChange={(e) =>
                                updateDraft({
                                  unitCostUsd: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="mt-0.5 w-full bg-transparent text-[11.5px] font-bold text-amber-200 tabular-nums focus:outline-none"
                            />
                          </label>
                          <label className="flex flex-col rounded-lg bg-[#131d31] px-2 py-1.5 ring-1 ring-white/[0.09]">
                            <span className="text-[9px] text-slate-400">Giá bán lẻ ($)</span>
                            <input
                              type="number"
                              min={1}
                              value={draft.unitPriceUsd}
                              onChange={(e) =>
                                updateDraft({
                                  unitPriceUsd: Math.max(1, Number(e.target.value) || 0),
                                })
                              }
                              className="mt-0.5 w-full bg-transparent text-[11.5px] font-bold text-emerald-300 tabular-nums focus:outline-none"
                            />
                          </label>
                          <label className="flex flex-col rounded-lg bg-[#131d31] px-2 py-1.5 ring-1 ring-white/[0.09]">
                            <span className="text-[9px] text-slate-400">
                              SL lô ({lockedDomain === 'shoes' ? 'đôi' : 'sp'})
                            </span>
                            <input
                              type="number"
                              min={1}
                              value={draft.batchQty}
                              onChange={(e) =>
                                updateDraft({
                                  batchQty: Math.max(1, Math.round(Number(e.target.value) || 0)),
                                })
                              }
                              className="mt-0.5 w-full bg-transparent text-[11.5px] font-bold text-sky-200 tabular-nums focus:outline-none"
                            />
                          </label>
                        </div>
                      )}

                      <input
                        type="text"
                        value={draft.keyDetails}
                        onChange={(e) => updateDraft({ keyDetails: e.target.value })}
                        placeholder="Chi tiết nổi bật (khóa kéo rãnh đôi, dây sáp, logo dập gót...)"
                        className="min-h-[32px] w-full rounded-lg bg-[#131d31] px-2.5 text-[11px] text-slate-100 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.08] focus:outline-none"
                      />
                      <textarea
                        rows={2}
                        value={draft.conceptNote}
                        onChange={(e) => updateDraft({ conceptNote: e.target.value })}
                        placeholder="Mô tả Lookbook / câu chuyện thiết kế..."
                        className="w-full resize-none rounded-lg bg-[#131d31] px-2.5 py-1.5 text-[11px] text-slate-100 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.08] focus:outline-none"
                      />

                      {/* Compact Storefront selector */}
                      <div className="flex items-center justify-between gap-2 rounded-lg bg-[#0a1222] px-2 py-1.5 ring-1 ring-white/[0.06]">
                        <span className="text-[10px] font-semibold text-slate-400">
                          Shop niêm yết
                        </span>
                        <select
                          value={selectedHouseId}
                          onChange={(e) => setSelectedHouseId(e.target.value)}
                          className="min-h-[28px] max-w-[195px] rounded-md bg-[#131d31] px-2 text-[10.5px] font-semibold text-emerald-200 ring-1 ring-inset ring-emerald-400/30 focus:outline-none"
                        >
                          <option value={ownHouseId}>{ownHouseName} (Nhà mốt của Main)</option>
                          {venture.fashionHouseId &&
                            venture.fashionHouseId !== ownHouseId &&
                            !REAL_FASHION_HOUSES.some((h) => h.id === venture.fashionHouseId) && (
                              <option value={venture.fashionHouseId}>
                                {venture.fashionHouseName || venture.name}
                              </option>
                            )}
                          <optgroup label="Collab với 36 Nhà mốt thực tế">
                            {REAL_FASHION_HOUSES.map((h) => (
                              <option key={h.id} value={h.id}>
                                {h.name} ({h.originCountry})
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </div>

                      {!isEditMode && (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-0.5 text-[10.5px] text-slate-300">
                          <label className="inline-flex cursor-pointer items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={customBridgeToStory}
                              onChange={(e) => setCustomBridgeToStory(e.target.checked)}
                              className="h-3.5 w-3.5 rounded accent-emerald-400"
                            />
                            <span>Đưa vào mạch truyện</span>
                          </label>
                          {hasMxhPublisher && (
                            <label className="inline-flex cursor-pointer items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={customPublishToMxh}
                                onChange={(e) => setCustomPublishToMxh(e.target.checked)}
                                className="h-3.5 w-3.5 rounded accent-sky-400"
                              />
                              <span>Đăng giới thiệu lên MXH</span>
                            </label>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Inline Delete Confirmation Dialog (Edit mode only — zero window.confirm) */}
                {isEditMode && editSeedItem && confirmDeleteOpen && (
                  <div className="space-y-2 rounded-xl border border-rose-400/50 bg-rose-950/50 p-2.5 text-[10.5px] text-rose-100">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                      <div className="leading-snug">
                        <div className="font-bold text-rose-200">
                          Xác nhận xóa mẫu "{editSeedItem.name}"?
                        </div>
                        <p className="mt-0.5 text-[10px] text-rose-100/85">
                          Mẫu này sẽ bị gỡ khỏi BST "{venture.name}", thanh chọn nhanh "Sản phẩm của tôi", danh mục Shop và chuỗi Cửa hàng Flagship. Hành động này không thể hoàn tác.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteOpen(false)}
                        className="min-h-[30px] rounded-lg bg-white/[0.08] px-2.5 text-[10.5px] font-semibold text-slate-200 hover:bg-white/[0.14]"
                      >
                        Giữ lại
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmDeleteItem}
                        className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-rose-500/85 px-3 text-[10.5px] font-bold text-white hover:bg-rose-500"
                      >
                        <Trash2 className="h-3 w-3 shrink-0" />
                        <span>Xác nhận xóa mẫu</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Primary CTA Bar */}
                {isEditMode && editSeedItem ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-2">
                    {onDeleteItem ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteOpen((v) => !v)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-rose-500/14 px-2.5 text-[11px] font-semibold text-rose-200 ring-1 ring-inset ring-rose-400/35 hover:bg-rose-500/24"
                      >
                        <Trash2 className="h-3.5 w-3.5 shrink-0" />
                        <span>Xóa mẫu</span>
                      </button>
                    ) : (
                      <span />
                    )}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={onClose}
                        className="min-h-[34px] rounded-lg px-2.5 text-[11px] font-semibold text-slate-300 hover:text-white"
                      >
                        Hủy
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveEditedItem}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-emerald-500/28 px-3.5 text-[11.5px] font-bold text-emerald-50 ring-1 ring-emerald-400/55 hover:bg-emerald-500/38"
                      >
                        <Save className="h-3.5 w-3.5 shrink-0" />
                        <span>Lưu thay đổi</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="min-h-[34px] rounded-lg px-2.5 text-[11px] text-slate-400 hover:text-slate-200"
                    >
                      Đóng
                    </button>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleRequestExpertReview}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-amber-500/20 px-3 text-[11px] font-bold text-amber-100 ring-1 ring-amber-400/45 hover:bg-amber-500/30"
                      >
                        <ClipboardCheck className="h-3.5 w-3.5 shrink-0" />
                        <span>Chuyên gia thẩm định</span>
                      </button>
                      <button
                        type="button"
                        disabled={customExceedsCap || customExceedsBalance}
                        onClick={handleDirectCreateAndAdd}
                        className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-3.5 text-[11.5px] font-bold transition ${
                          customExceedsCap || customExceedsBalance
                            ? 'cursor-not-allowed bg-slate-800/80 text-slate-400 ring-1 ring-white/[0.08]'
                            : 'bg-emerald-500/28 text-emerald-50 ring-1 ring-emerald-400/55 hover:bg-emerald-500/38'
                        }`}
                      >
                        <Rocket className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {customExceedsBalance
                            ? `Thiếu vốn (${formatUsd(customTotalCost, { compact: true })})`
                            : `Tạo & Thêm vào BST (${formatUsd(customTotalCost, { compact: true })})`}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* ================= STEP 2: EXPERT PANEL REPORT ================= */
              evaluation && (
                <div className="space-y-2.5">
                  {/* Overall Verdict Banner */}
                  <div className="rounded-xl bg-[#0f192d] p-2.5 ring-1 ring-white/[0.1]">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-extrabold ring-1 ring-inset ${
                              GRADE_STYLE[evaluation.review.grade]
                            }`}
                          >
                            <Award className="h-3 w-3 shrink-0" />
                            <span>Hạng {evaluation.review.grade}</span>
                          </span>
                          <span className="text-[12px] font-bold text-slate-50">
                            {evaluation.review.overallScore}/100 điểm
                          </span>
                          <span className="text-[10px] font-semibold text-sky-300">
                            ({evaluation.review.demandBoostDelta >= 0 ? '+' : ''}
                            {evaluation.review.demandBoostDelta} sức mua)
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] font-bold text-emerald-200">
                          {evaluation.review.verdictLabel}
                        </div>
                        <p className="mt-0.5 text-[10.5px] leading-snug text-slate-300">
                          {evaluation.review.summary}
                        </p>
                      </div>
                    </div>

                    {/* Quick Recap of Submitted Spec */}
                    <div className="mt-2 flex flex-wrap gap-x-2.5 gap-y-0.5 border-t border-white/[0.06] pt-1.5 text-[10px] text-slate-400 tabular-nums">
                      <span className="font-semibold text-slate-200">{draft.name}</span>
                      <span>·</span>
                      <span>{draft.subStyle}</span>
                      <span>·</span>
                      <span>{draft.material || 'Chưa rõ chất liệu'}</span>
                      <span>·</span>
                      <span className="text-emerald-300">Bán {formatUsd(draft.unitPriceUsd)}</span>
                      <span>·</span>
                      <span className="text-amber-200">Vốn {formatUsd(draft.unitCostUsd)}</span>
                      <span>·</span>
                      <span className="text-sky-200">
                        SL {Math.round(draft.batchQty).toLocaleString('en-US')} sp
                      </span>
                    </div>
                  </div>

                  {/* Individual Expert Panel Notes */}
                  <div className="space-y-1.5">
                    <div className="text-[10.5px] font-bold text-slate-200">
                      Nhận xét Hội đồng Chuyên gia
                    </div>
                    <div className="grid grid-cols-1 gap-1.5">
                      {evaluation.review.panelNotes.map((note) => (
                        <div
                          key={note.expertName}
                          className="rounded-lg bg-[#111c32] p-2 ring-1 ring-white/[0.07]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0 truncate text-[10.5px] font-bold text-slate-100">
                              {note.expertName}{' '}
                              <span className="font-normal text-slate-400">· {note.role}</span>
                            </div>
                            <span
                              className={`shrink-0 text-[10.5px] font-bold tabular-nums ${
                                note.score >= 82
                                  ? 'text-emerald-300'
                                  : note.score >= 66
                                    ? 'text-sky-300'
                                    : 'text-amber-300'
                              }`}
                            >
                              {note.score}/100
                            </span>
                          </div>
                          <p className="mt-0.5 text-[10px] leading-snug text-slate-300/95">
                            {note.comment}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Hard Blockers (if any) */}
                  {evaluation.hardBlockers.length > 0 && (
                    <div className="space-y-1 rounded-lg border border-rose-400/40 bg-rose-500/12 p-2 text-[10.5px] text-rose-100">
                      <div className="flex items-center gap-1 font-bold text-rose-200">
                        <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                        <span>Điểm chặn bắt buộc trước khi mở bán</span>
                      </div>
                      <ul className="list-disc space-y-0.5 pl-4 text-[10px]">
                        {evaluation.hardBlockers.map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Risk Warnings */}
                  {evaluation.review.risks.length > 0 && (
                    <div className="space-y-1 rounded-lg border border-amber-400/35 bg-amber-500/10 p-2 text-[10.5px] text-amber-100">
                      <div className="flex items-center gap-1 font-bold text-amber-200">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>Cảnh báo rủi ro thị trường & sản xuất</span>
                      </div>
                      <ul className="list-disc space-y-0.5 pl-4 text-[10px]">
                        {evaluation.review.risks.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Suggestions */}
                  {evaluation.review.suggestions.length > 0 && (
                    <div className="space-y-1 rounded-lg border border-sky-400/25 bg-sky-500/10 p-2 text-[10.5px] text-sky-100">
                      <div className="flex items-center gap-1 font-bold text-sky-200">
                        <Lightbulb className="h-3.5 w-3.5 shrink-0" />
                        <span>Gợi ý tinh chỉnh từ Hội đồng</span>
                      </div>
                      <ul className="list-disc space-y-0.5 pl-4 text-[10px]">
                        {evaluation.review.suggestions.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Step 2 Action Buttons */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-2">
                    <button
                      type="button"
                      onClick={() => setCustomStep('edit')}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-white/[0.06] px-3 text-[11px] font-semibold text-slate-200 ring-1 ring-white/10 hover:bg-white/[0.12]"
                    >
                      <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
                      <span>Quay lại chỉnh sửa</span>
                    </button>

                    <button
                      type="button"
                      disabled={!evaluation.canRelease}
                      onClick={handleReleaseCustomDesign}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-3.5 text-[11.5px] font-bold transition ${
                        evaluation.canRelease
                          ? 'bg-emerald-500/28 text-emerald-50 ring-1 ring-emerald-400/50 hover:bg-emerald-500/38'
                          : 'cursor-not-allowed bg-slate-800/80 text-slate-400 ring-1 ring-white/[0.07]'
                      }`}
                    >
                      {evaluation.canRelease ? (
                        <>
                          <Rocket className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            Tạo & Thêm vào BST ({formatUsd(customTotalCost, { compact: true })})
                          </span>
                        </>
                      ) : (
                        <>
                          <Lock className="h-3.5 w-3.5 shrink-0" />
                          <span>Chưa đủ điều kiện mở bán</span>
                        </>
                      )}
                    </button>
                  </div>
                  {evaluation.canRelease && evaluation.review.risks.length === 0 && (
                    <div className="flex items-center gap-1 text-[10px] text-emerald-300/90">
                      <CheckCircle2 className="h-3 w-3 shrink-0" />
                      <span>
                        Hồ sơ đã đạt chuẩn thẩm định — bấm “Tạo & Thêm vào BST” để niêm yết ngay vào dự án và thanh Sản phẩm của tôi.
                      </span>
                    </div>
                  )}
                </div>
              )
            )}
          </div>
        )}
      </div>
    );
  },
);
ShowbizVentureFashionStudio.displayName = 'ShowbizVentureFashionStudio';
