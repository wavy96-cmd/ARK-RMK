import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Award,
  Briefcase,
  Building2,
  Camera,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Clock,
  Copy,
  CreditCard,
  Disc3,
  FileAudio,
  FileSignature,
  Globe,
  Home,
  ImagePlus,
  Landmark,
  Layers,
  Link2,
  Loader2,
  Lock,
  Mic,
  Package,
  PackagePlus,
  Pencil,
  Plus,
  Radio,
  ReceiptText,
  RefreshCw,
  Scale,
  Share2,
  Shirt,
  ShoppingBag,
  Sliders,
  Sparkles,
  Store,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
  Wallet,
  Wand2,
  Wrench,
  X,
} from 'lucide-react';
import {
  resolveMusicGenreProfile,
  SHOWBIZ_MUSIC_GENRES,
} from '../utils/showbizMusicGenres';
import { recordNetWorthSnapshot } from '../utils/showbizNetWorthEngine';
import { ShowbizFlagshipStoresPanel } from './ShowbizFlagshipStoresPanel';
import { ShowbizNetWorthDashboard } from './ShowbizNetWorthDashboard';
import type {
  ArkState,
  PersonalGarageVehicle,
  PersonalRealEstateItem,
  PersonalStudioEquipmentItem,
  PersonalStudioEquipmentSlotType,
  ShowbizBankAccountMode,
  ShowbizBusinessCategory,
  ShowbizBusinessVenture,
  ShowbizEconomyState,
  ShowbizFashionProductType,
  ShowbizPhonePost,
  ShowbizPhoneState,
  ShowbizStudioWavFile,
  ShowbizVentureProductItem,
  ShowbizVisualImageMeta,
} from '../types/ark';
import {
  SHOWBIZ_BUSINESS_TEMPLATES,
  SHOWBIZ_FASHION_LINE_LABELS,
  SHOWBIZ_FASHION_SUBSTYLE_PRESETS,
  SHOWBIZ_GARAGE_MARKET,
  SHOWBIZ_REAL_ESTATE_MARKET,
  SHOWBIZ_STUDIO_EQUIPMENT_MARKET,
  addPersonalEquipmentItem,
  addProductItemToShowbizVenture,
  advanceShowbizVenturesByStoryClock,
  buildBatchCollectionLaunchBuzz,
  buyShowbizGarageVehicle,
  buyShowbizRealEstate,
  buyShowbizStudioEquipment,
  checkCompanyIpoEligibility,
  claimPrivateCompanyDividend,
  COMPANY_INDUSTRY_LABELS,
  computeInitialBrandSharePriceUsd,
  computePassiveStudioBuff,
  computeShowbizNetWorthSummary,
  computeShowbizStudioMetrics,
  computeVentureFinancialSnapshot,
  computeWavQualityFromStages,
  createShowbizStudioWavFile,
  deleteShowbizStudioWavFile,
  deleteShowbizVentureProductItem,
  estimateFashionVentureWithAi,
  exitShowbizBusinessVenture,
  FASHION_EDITION_TIER_LABELS,
  formatStudioDurationLabel,
  formatUsd,
  formatVisualImageMetaSummary,
  formatVndApprox,
  foundMainShowbizCompany,
  getBusinessCategoryLabel,
  inferStudioGearMetadata,
  launchShowbizBusinessVenture,
  makeCompanyTicker,
  raisePrivateFundingRound,
  recordShowbizBankTransaction,
  registerCompanyIpo,
  removePersonalEquipmentItem,
  renameShowbizStudio,
  restockShowbizVentureProductItem,
  sellShowbizGarageVehicle,
  sellShowbizRealEstate,
  sellShowbizStudioEquipment,
  settleShowbizBusinessCycle,
  toggleLinkedShowbizVentures,
  toggleStudioEquipmentEquipped,
  transferBetweenShowbizAccounts,
  updateShowbizAssetImage,
  updateShowbizBusinessVenture,
  updateShowbizStudioWavFile,
  updateShowbizVentureProductItem,
  type ShowbizVentureProductEditPatch,
} from '../utils/showbizEconomy';
import {
  DEFAULT_FASHION_MAX_SLOTS,
  DEFAULT_FASHION_MAX_UNITS_CAP,
  buildProductWearInStoryPrompt,
  buildSingleProductStoryPrompt,
  getCustomColorsForDomain,
  getCustomMaterialsForDomain,
  getLinkedVentures,
  getVentureCapacityInfo,
  type VentureFashionDomain,
} from '../utils/showbizFashionStudio';
import {
  computeBalancedBstBudget,
  parsedItemToVentureProductItem,
  type ParsedBstFromAi,
} from '../utils/showbizFashionParser';
import {
  FashionOutfitLookbookPanel,
  FashionSmartPastePanel,
} from './ShowbizFashionSmartTools';
import {
  VEHICLE_TYPE_OPTIONS,
  getVehicleTypeLabel,
} from '../utils/characterPreset';
import { compressMusicCoverBundle } from '../utils/showbizMediaEngine';
import { getShowbizMcProfile } from '../utils/showbizPhone';
import { getStoryClockStamp } from '../utils/storyClock';
import { useHorizontalDragScroll } from '../utils/useHorizontalDragScroll';
import { CurrencyInput } from './CurrencyInput';
import {
  ShowbizVentureFashionStudio,
  type VentureStudioTab,
} from './ShowbizVentureFashionStudio';
import { ShowbizWardrobeAndShopView } from './ShowbizWardrobeAndShopView';
import {
  REAL_FASHION_HOUSES,
  buildPublishedShopProductFromVentureItem,
  claimPublishedProductToWardrobe,
  makeMcOwnHouseId,
} from '../utils/showbizWardrobeShop';

async function compressAssetThumbnail(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không đọc được ảnh.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Tệp không phải ảnh hợp lệ.'));
      img.onload = () => {
        const maxSide = 420;
        const ratio = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round((img.width || maxSide) * ratio));
        const h = Math.max(1, Math.round((img.height || maxSide) * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Không khởi tạo được bộ nén ảnh.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.62);
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

const AssetThumbSlot: React.FC<{
  kind: 'realestate' | 'garage' | 'equipment';
  title: string;
  imageData?: string;
  onPickImage: () => void;
  onRemoveImage: () => void;
  onZoom?: (url: string) => void;
}> = React.memo(({ kind, title, imageData, onPickImage, onRemoveImage, onZoom }) => {
  const FallbackIcon = kind === 'realestate' ? Home : kind === 'garage' ? Car : Disc3;
  const fallbackBg =
    kind === 'realestate'
      ? 'from-emerald-600/35 via-teal-700/25 to-slate-900 text-emerald-200 ring-emerald-400/25'
      : kind === 'garage'
        ? 'from-amber-600/35 via-orange-700/25 to-slate-900 text-amber-200 ring-amber-400/25'
        : 'from-sky-600/35 via-indigo-700/25 to-slate-900 text-sky-200 ring-sky-400/25';

  return (
    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl ring-1 ring-white/12 bg-[#0b1322]">
      {imageData ? (
        <>
          <button
            type="button"
            onClick={() => onZoom?.(imageData)}
            className="block h-full w-full"
            title={`Phóng to ảnh ${title}`}
          >
            <img
              src={imageData}
              alt={title}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover object-[50%_18%]"
            />
          </button>
          <button
            type="button"
            onClick={onRemoveImage}
            title="Xóa ảnh minh họa"
            className="absolute top-0.5 right-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-black/75 text-slate-200 hover:bg-rose-600 hover:text-white"
          >
            <X className="h-2.5 w-2.5" />
          </button>
          <button
            type="button"
            onClick={onPickImage}
            title="Đổi ảnh"
            className="absolute right-0.5 bottom-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-black/75 text-sky-200 hover:bg-sky-600 hover:text-white"
          >
            <Camera className="h-2.5 w-2.5" />
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={onPickImage}
          title={`Thêm ảnh minh họa nhẹ cho ${title}`}
          className={`flex h-full w-full flex-col items-center justify-center gap-0.5 bg-gradient-to-br ${fallbackBg} transition-opacity hover:opacity-90`}
        >
          <FallbackIcon className="h-4 w-4" />
          <span className="text-[8.5px] font-semibold opacity-85">+ Ảnh</span>
        </button>
      )}
    </div>
  );
});
AssetThumbSlot.displayName = 'AssetThumbSlot';

interface ShowbizBankBusinessAppProps {
  state: ArkState;
  phone: ShowbizPhoneState;
  economy: ShowbizEconomyState;
  onOpenContracts?: () => void;
  onOpenStocks?: () => void;
  onOpenDistributorWithWav?: (wavId: string) => void;
  onAdvanceStoryClock?: (minutes: number) => void;
  onOpenLightbox?: (url: string) => void;
  onUpdateEconomy: (
    updater: (prev: ShowbizEconomyState) => ShowbizEconomyState,
  ) => void;
  onUpdatePhone?: (
    updater: (prev: ShowbizPhoneState) => ShowbizPhoneState,
  ) => void;
  onBridgeToStory: (storyPrompt: string) => void;
  onPublishShowcasePost?: (post: ShowbizPhonePost) => Promise<void> | void;
  onShowBanner?: (text: string, type?: 'info' | 'err') => void;
}

function mapFashionLineToDomain(line: ShowbizFashionProductType): VentureFashionDomain {
  if (line === 'shoes') return 'shoes';
  if (line === 'tops' || line === 'bottoms_set') return 'apparel';
  if (line === 'accessories') return 'accessories';
  return 'all';
}

function createDefaultFashionDraftItem(
  productType: ShowbizFashionProductType,
  idx: number,
  brandPrefix = 'Wavy',
): ShowbizVentureProductItem {
  const presets = SHOWBIZ_FASHION_SUBSTYLE_PRESETS[productType] || ['Limited'];
  const subStyle = presets[0] || 'Limited';
  const domain = mapFashionLineToDomain(productType);
  const defaultMaterial =
    productType === 'shoes'
      ? 'Da bê Ý Full-Grain (Italian Calfskin) + Đế cao su lưu hóa / Đế Vibram dày'
      : getCustomMaterialsForDomain(domain)[0] || 'Cotton Heavyweight 500gsm';
  const defaultColor =
    getCustomColorsForDomain(domain)[idx % Math.max(1, getCustomColorsForDomain(domain).length)] ||
    (productType === 'shoes' ? 'Triple Black' : 'Đen Obsidian tối giản');
  const defaults: Record<
    ShowbizFashionProductType,
    { name: string; price: number; cost: number; qty: number }
  > = {
    shoes: {
      name: `${brandPrefix} ${subStyle} 0${idx + 1}`,
      price: 225,
      cost: 64,
      qty: 320,
    },
    tops: {
      name: `${brandPrefix} ${subStyle} 0${idx + 1}`,
      price: 145,
      cost: 40,
      qty: 400,
    },
    bottoms_set: {
      name: `${brandPrefix} ${subStyle} 0${idx + 1}`,
      price: 165,
      cost: 46,
      qty: 320,
    },
    accessories: {
      name: `${brandPrefix} ${subStyle} 0${idx + 1}`,
      price: 128,
      cost: 32,
      qty: 380,
    },
    custom: {
      name: `${brandPrefix} Limited Drop 0${idx + 1}`,
      price: 195,
      cost: 58,
      qty: 260,
    },
  };
  const d = defaults[productType];
  return {
    id: `draft_item_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    name: d.name,
    productType,
    subStyle,
    editionTier: 'gr',
    material: defaultMaterial,
    colorPattern: defaultColor,
    unitPriceUsd: d.price,
    unitCostUsd: d.cost,
    batchQty: d.qty,
    soldQty: 0,
    imageMeta: {
      objectType: `${SHOWBIZ_FASHION_LINE_LABELS[productType]} (${subStyle})`,
      colors: defaultColor,
      styleOrMaterial: defaultMaterial,
    },
  };
}

const STUDIO_SLOT_LABELS: Record<PersonalStudioEquipmentSlotType, string> = {
  mic: 'Micro & Preamp',
  mixer: 'Bàn Mixer / Interface',
  acoustic: 'Cách âm & Loa kiểm âm',
  mastering: 'Hệ thống Mastering',
  instrument: 'Nhạc cụ & Synth',
  catalog: 'Master Catalog',
  other: 'Phụ kiện Studio',
};

type BankActionDrawer = 'none' | 'record' | 'transfer' | 'new_venture';
type BankInnerTab = 'ventures' | 'flagships' | 'assets' | 'ledger';

export const ShowbizBankBusinessApp: React.FC<ShowbizBankBusinessAppProps> = React.memo(({
  state,
  phone,
  economy,
  onOpenContracts,
  onOpenStocks,
  onOpenDistributorWithWav,
  onAdvanceStoryClock,
  onOpenLightbox,
  onUpdateEconomy,
  onUpdatePhone,
  onBridgeToStory,
  onPublishShowcasePost,
  onShowBanner,
}) => {
  const mc = useMemo(
    () => getShowbizMcProfile(state),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      state.player,
      state.companions,
      state.activeCompanionId,
      state.activeStoryCompanionId,
      state.portraitBank?.portraits,
      state.showbizPhone?.customDisplayName,
      state.showbizPhone?.customHandle,
    ],
  );
  const [accountMode, setAccountMode] =
    useState<ShowbizBankAccountMode>('personal');
  const [innerTab, setInnerTab] = useState<BankInnerTab>('ventures');
  const [drawer, setDrawer] = useState<BankActionDrawer>('none');
  const [ledgerFilter, setLedgerFilter] = useState<'all' | 'personal' | 'company'>('all');
  const [ledgerDirection, setLedgerDirection] = useState<'all' | 'in' | 'out'>('all');
  const [ledgerVisibleCount, setLedgerVisibleCount] = useState<number>(12);

  // Company founding form (only shown when company is not yet founded)
  const companyFounded = Boolean(economy.companyFounded);
  const companyIsPublicListed = Boolean(economy.companyIsPublicListed);
  const ipoStatus = useMemo(
    () => checkCompanyIpoEligibility(state, phone, economy),
    [state, phone, economy],
  );
  const defaultCompanyMeta = useMemo(
    () => makeCompanyTicker(mc.name || mc.realName),
    [mc.name, mc.realName],
  );
  const [companyNameDraft, setCompanyNameDraft] = useState(
    economy.companyName || defaultCompanyMeta.companyName,
  );
  const [companyTickerDraft, setCompanyTickerDraft] = useState(
    economy.companyTicker || defaultCompanyMeta.ticker,
  );
  const [companySeedDraft, setCompanySeedDraft] = useState<number>(0);
  const estimatedIpoUsd = useMemo(
    () =>
      computeInitialBrandSharePriceUsd(
        state,
        phone,
        companyNameDraft || economy.companyName || defaultCompanyMeta.companyName,
      ),
    [state, phone, companyNameDraft, economy.companyName, defaultCompanyMeta.companyName],
  );

  // Record income/expense form
  const [txDir, setTxDir] = useState<'in' | 'out'>('in');
  const [txAmount, setTxAmount] = useState<number>(15000);
  const [txTitle, setTxTitle] = useState('');
  const [txNote, setTxNote] = useState('');

  // Internal transfer form
  const [transferAmount, setTransferAmount] = useState<number>(20000);

  // New business venture / Fashion BST multi-slot builder state
  const [templatesExpanded, setTemplatesExpanded] = useState(false);
  const [ventureCategory, setVentureCategory] =
    useState<ShowbizBusinessCategory>('fashion_brand');
  const [ventureName, setVentureName] = useState('');
  const [ventureCapital, setVentureCapital] = useState<number>(30000);
  const [ventureDropCode, setVentureDropCode] = useState('BST-01');
  const [ventureFashionLine, setVentureFashionLine] =
    useState<ShowbizFashionProductType>('shoes');
  const [ventureItems, setVentureItems] = useState<ShowbizVentureProductItem[]>(
    () => [createDefaultFashionDraftItem('shoes', 0, mc.name || 'Wavy')],
  );
  const [ventureMarketingUsd, setVentureMarketingUsd] = useState<number>(3500);
  const [ventureOperatingPerCycleUsd, setVentureOperatingPerCycleUsd] =
    useState<number>(650);
  const [ventureMaxSlots, setVentureMaxSlots] = useState<number>(DEFAULT_FASHION_MAX_SLOTS);
  const [ventureMaxUnitsCap, setVentureMaxUnitsCap] = useState<number>(
    DEFAULT_FASHION_MAX_UNITS_CAP,
  );
  const [ventureAiDemandScore, setVentureAiDemandScore] = useState<number | undefined>(undefined);
  const [ventureAiProjectionNote, setVentureAiProjectionNote] = useState('');
  const [ventureEstimating, setVentureEstimating] = useState(false);
  const [ventureCoverImageData, setVentureCoverImageData] = useState('');
  const [ventureCoverThumbData, setVentureCoverThumbData] = useState('');
  const [ventureMetaColors, setVentureMetaColors] = useState('');
  const [ventureMetaStyle, setVentureMetaStyle] = useState('');
  const [ventureMetaDetails, setVentureMetaDetails] = useState('');
  const [ventureLore, setVentureLore] = useState('');
  const [ventureLinkedIds, setVentureLinkedIds] = useState<string[]>([]);
  const [bstSmartPasteOpen, setBstSmartPasteOpen] = useState(false);
  const [bstOutfitSetOpen, setBstOutfitSetOpen] = useState(false);
  const [bstAccordion, setBstAccordion] = useState<{
    identity: boolean;
    items: boolean;
    budget: boolean;
  }>({
    identity: true,
    items: true,
    budget: false,
  });
  const [expandedDraftItemId, setExpandedDraftItemId] = useState<string | null>(null);

  // Inline fashion product studio (Quick catalog + Custom design + Expert review) per active venture
  const [editingVentureId, setEditingVentureId] = useState<string | null>(null);
  const [editingStudioTab, setEditingStudioTab] = useState<VentureStudioTab>('quick');
  const [cloneSeed, setCloneSeed] = useState<{
    ventureId: string;
    item: ShowbizVentureProductItem;
  } | null>(null);
  const [editSeed, setEditSeed] = useState<{
    ventureId: string;
    item: ShowbizVentureProductItem;
  } | null>(null);
  const [expandedReviewItemId, setExpandedReviewItemId] = useState<string | null>(null);
  const [selectedQuickProductKey, setSelectedQuickProductKey] = useState<string | null>(null);
  const [highlightedVentureId, setHighlightedVentureId] = useState<string | null>(null);
  const [linkPickerVentureId, setLinkPickerVentureId] = useState<string | null>(null);
  const [restockTarget, setRestockTarget] = useState<{
    ventureId: string;
    itemId: string;
  } | null>(null);
  const [restockQty, setRestockQty] = useState<number>(5000);
  const [restockLimitedConfirmed, setRestockLimitedConfirmed] = useState<boolean>(false);
  const quickProductShelfScroll = useHorizontalDragScroll();

  const ventureCoverInputRef = useRef<HTMLInputElement | null>(null);
  const draftItemImgInputRef = useRef<HTMLInputElement | null>(null);
  const pendingDraftItemIdRef = useRef<string | null>(null);
  const existingItemImgInputRef = useRef<HTMLInputElement | null>(null);
  const pendingExistingUploadRef = useRef<
    { kind: 'venture_cover'; ventureId: string } | { kind: 'item_img'; ventureId: string; itemId: string } | null
  >(null);

  // Overview (Net Worth Chart + Allocation + Forbes Mini) / Wardrobe / Real Estate / Garage / Equipment sub-views inside Assets tab
  const [assetSubView, setAssetSubView] = useState<
    'overview' | 'wardrobe' | 'realestate' | 'garage' | 'equipment'
  >('overview');
  const [selectedShopHouseId, setSelectedShopHouseId] = useState<string | null>(null);
  const [ventureFashionHouseId, setVentureFashionHouseId] = useState<string>(() =>
    makeMcOwnHouseId(economy.companyName || 'Wavy Atelier'),
  );
  const [showReMarket, setShowReMarket] = useState(false);
  const [reRegionFilter, setReRegionFilter] = useState<
    'all' | 'us_la' | 'korea' | 'japan' | 'china' | 'europe' | 'other'
  >('all');
  const [rePriceFilter, setRePriceFilter] = useState<
    'all' | 'under_5m' | '5m_20m' | 'ultra_20m'
  >('all');
  const [activeReDealId, setActiveReDealId] = useState<string | null>(null);
  const [reDealMode, setReDealMode] = useState<'direct' | 'lawyer'>('lawyer');
  const [reLawyerName, setReLawyerName] = useState('Luật sư Daniel Kwon');
  const [reLawyerNote, setReLawyerNote] = useState(
    'Ủy quyền thẩm định pháp lý, đàm phán kín, thanh toán qua quỹ ủy thác & hoàn tất sang tên bảo mật danh tính',
  );
  const [reBridgeAfterBuy, setReBridgeAfterBuy] = useState(true);
  const reRegionFilterDrag = useHorizontalDragScroll();
  const [showCarMarket, setShowCarMarket] = useState(false);
  const [showStudioMarket, setShowStudioMarket] = useState(false);
  const [carMarketFilter, setCarMarketFilter] = useState<
    'all' | PersonalGarageVehicle['vehicleType']
  >('all');
  const carMarketFilterDrag = useHorizontalDragScroll();
  const [newEqName, setNewEqName] = useState('');
  const [newEqCat, setNewEqCat] =
    useState<PersonalStudioEquipmentItem['category']>('studio');
  const [newEqValue, setNewEqValue] = useState<number>(15000);
  const [newEqPurchaseReal, setNewEqPurchaseReal] = useState(true);

  // Interactive Studio Room & Recording (.wav) state
  const [studioRoomOpen, setStudioRoomOpen] = useState(true);
  const [editingStudioName, setEditingStudioName] = useState(false);
  const [studioNameDraft, setStudioNameDraft] = useState(
    economy.studioName || 'Phòng thu Studio riêng',
  );
  const [recordDrawerOpen, setRecordDrawerOpen] = useState(false);
  const [wavTitle, setWavTitle] = useState('');
  const [wavGenre, setWavGenre] = useState('Hip-Hop / R&B');
  const [wavLyrics, setWavLyrics] = useState('');
  const [wavDurationMinutes, setWavDurationMinutes] = useState<number>(180);
  const [wavDoArrange, setWavDoArrange] = useState(true);
  const [wavDoMix, setWavDoMix] = useState(true);
  const [wavDoMaster, setWavDoMaster] = useState(true);
  const [wavArrangementNote, setWavArrangementNote] = useState('');
  const [wavCoverAvatar, setWavCoverAvatar] = useState<string | undefined>(undefined);
  const [wavCoverThumb, setWavCoverThumb] = useState<string | undefined>(undefined);
  const [wavCoverDesc, setWavCoverDesc] = useState('');
  const [wavFeaturingArtist, setWavFeaturingArtist] = useState('');
  const [wavFeaturingRole, setWavFeaturingRole] = useState('');
  const [wavBridgeToStory, setWavBridgeToStory] = useState(true);
  const [expandedWavId, setExpandedWavId] = useState<string | null>(null);

  const wavCoverInputRef = useRef<HTMLInputElement | null>(null);
  const assetImageInputRef = useRef<HTMLInputElement | null>(null);
  const pendingImageTargetRef = useRef<{
    kind: 'realestate' | 'garage' | 'equipment';
    id: string;
  } | null>(null);

  const netWorth = useMemo(
    () => computeShowbizNetWorthSummary(economy),
    [economy],
  );

  // Tự động nội suy & lưu mốc lịch sử tài sản ròng cho file save cũ ngay khi mở tab Tài sản
  useEffect(() => {
    if (innerTab !== 'assets') return;
    if ((economy.netWorthHistory?.length || 0) >= 2) return;
    onUpdateEconomy((prev) =>
      recordNetWorthSnapshot(state, prev, { phone }),
    );
  }, [innerTab, economy.netWorthHistory?.length, onUpdateEconomy, state, phone]);
  const studioMetrics = useMemo(
    () => computeShowbizStudioMetrics(economy),
    [economy],
  );
  const studioWavFiles = economy.studioWavFiles || [];
  const previewWavQuality = useMemo(
    () =>
      computeWavQualityFromStages(
        studioMetrics.audioQualityScore,
        wavDoMix ? 'mixed' : 'raw',
        wavDoMaster ? 'mastered' : 'unmastered',
        wavDoArrange ? 'arranged' : 'draft',
      ),
    [studioMetrics.audioQualityScore, wavDoMix, wavDoMaster, wavDoArrange],
  );

  const activeContractsCount = useMemo(
    () =>
      (economy.contracts || []).filter((c) => c.status === 'active').length,
    [economy.contracts],
  );
  const pendingOffersCount = useMemo(
    () =>
      (economy.contracts || []).filter(
        (c) => c.status === 'offer' || c.status === 'negotiating',
      ).length,
    [economy.contracts],
  );

  const ownedWardrobe = economy.wardrobe || [];
  const ownedRealEstate = economy.realEstate || [];
  const ownedGarage = economy.garage || [];
  const ownedEquipment = economy.equipmentCatalog || [];
  const totalAssetItemCount =
    ownedWardrobe.length + ownedRealEstate.length + ownedGarage.length + ownedEquipment.length;

  const handleOpenFashionHouseShop = (houseId: string) => {
    setSelectedShopHouseId(houseId);
    setAssetSubView('wardrobe');
    setInnerTab('assets');
  };

  const activeBalance =
    accountMode === 'company'
      ? economy.companyBalanceUsd
      : economy.personalBalanceUsd;

  const selectedTemplate = useMemo(
    () =>
      SHOWBIZ_BUSINESS_TEMPLATES.find((t) => t.category === ventureCategory) ||
      SHOWBIZ_BUSINESS_TEMPLATES[0],
    [ventureCategory],
  );

  const visibleTransactions = useMemo(() => {
    return economy.transactions.filter((t) => {
      if (ledgerFilter !== 'all' && t.account !== ledgerFilter) return false;
      if (ledgerDirection === 'in' && t.amountUsd < 0) return false;
      if (ledgerDirection === 'out' && t.amountUsd >= 0) return false;
      return true;
    });
  }, [economy.transactions, ledgerFilter, ledgerDirection]);

  const displayedTransactions = visibleTransactions.slice(0, ledgerVisibleCount);

  const handleSelectTemplate = (tpl: (typeof SHOWBIZ_BUSINESS_TEMPLATES)[number]) => {
    setVentureCategory(tpl.category);
    setVentureName(tpl.name);
    setVentureCapital(tpl.minCapitalUsd);
    setTemplatesExpanded(false);
  };

  const handleRecordTx = () => {
    const res = recordShowbizBankTransaction(economy, {
      account: accountMode,
      direction: txDir,
      amountUsd: txAmount,
      title: txTitle,
      note: txNote,
      type: txDir === 'in' ? 'income' : 'expense',
    });
    if (!res.ok) {
      onShowBanner?.(res.error, 'err');
      return;
    }
    onUpdateEconomy(() => res.nextEconomy);
    setTxTitle('');
    setTxNote('');
    setDrawer('none');
    onShowBanner?.('Đã ghi nhận giao dịch vào sổ ngân hàng.', 'info');
  };

  const handleFoundCompany = (bridgeAfter = false) => {
    const res = foundMainShowbizCompany(state, phone, economy, {
      companyName: companyNameDraft || defaultCompanyMeta.companyName,
      ticker: companyTickerDraft || defaultCompanyMeta.ticker,
      seedCapitalFromPersonalUsd: companySeedDraft > 0 ? companySeedDraft : 0,
      source: 'manual',
    });
    if (!res.ok) {
      onShowBanner?.(res.error, 'err');
      return;
    }
    onUpdateEconomy(() => res.nextEconomy);
    setCompanySeedDraft(0);
    onShowBanner?.(
      `Đã thành lập Công ty Tư nhân ${res.nextEconomy.companyName} (${res.nextEconomy.companyTicker}) · Định giá nội bộ ${formatUsd(res.privateValuationUsd)} (chưa IPO).`,
      'info',
    );
    if (bridgeAfter) {
      onBridgeToStory(
        `[Cập nhật từ Điện thoại Showbiz — Thành lập Công ty Tư nhân]\n${mc.name} chính thức thành lập công ty tư nhân mang tên "${res.nextEconomy.companyName}" (${res.nextEconomy.companyTicker}), định giá khởi điểm nội bộ ${formatUsd(res.privateValuationUsd)} (Main nắm 100% cổ phần, chưa IPO lên sàn chứng khoán). Hãy đưa sự kiện lập công ty này vào diễn biến truyện một cách tự nhiên.`,
      );
    }
  };

  const handleRaisePrivateFunding = (round: 'seed' | 'series_a' | 'series_b') => {
    const res = raisePrivateFundingRound(state, phone, economy, round);
    if (!res.ok) {
      onShowBanner?.(res.error, 'err');
      return;
    }
    onUpdateEconomy(() => res.nextEconomy);
    onShowBanner?.(
      `Gọi vốn ${res.round.stageLabel} thành công từ ${res.round.investorName}: +${formatUsd(res.round.raisedUsd)} vào Quỹ công ty (đổi ${res.round.equitySoldPct}% cổ phần · Định giá mới ${formatUsd(res.round.postMoneyValuationUsd)}).`,
      'info',
    );
  };

  const handleClaimPrivateDividend = () => {
    const res = claimPrivateCompanyDividend(state, phone, economy);
    if (!res.ok) {
      onShowBanner?.(res.error, 'err');
      return;
    }
    onUpdateEconomy(() => res.nextEconomy);
    onShowBanner?.(
      `Đã quyết toán lợi nhuận / cổ tức định kỳ: +${formatUsd(res.dividendUsd)} vào Quỹ công ty.`,
      'info',
    );
  };

  const handleRegisterIpo = () => {
    const res = registerCompanyIpo(state, phone, economy);
    if (!res.ok) {
      onShowBanner?.(res.error, 'err');
      return;
    }
    onUpdateEconomy(() => res.nextEconomy);
    onShowBanner?.(
      `🎉 CHÚC MỪNG IPO THÀNH CÔNG! ${res.nextEconomy.companyName} (${res.stock.symbol}) đã chính thức niêm yết trên sàn chứng khoán ở giá ${formatUsd(res.stock.priceUsd)}/cp (+${formatUsd(res.ipoProceedsUsd)} vốn IPO vào Quỹ công ty)!`,
      'info',
    );
    onBridgeToStory(
      `[SỰ KIỆN ĐỊA CHẤN — ĐĂNG KÝ IPO LÊN SÀN CHỨNG KHOÁN]\nCông ty "${res.nextEconomy.companyName}" do ${mc.name} sáng lập chính thức niêm yết IPO công khai với mã cổ phiếu ${res.stock.symbol} (giá mở sàn ${formatUsd(res.stock.priceUsd)}/cổ phiếu, thu về ${formatUsd(res.ipoProceedsUsd)} vốn IPO vào quỹ doanh nghiệp). Hãy viết phản ứng của giới truyền thông tài chính, showbiz và cộng đồng mạng trước cột mốc lịch sử này!`,
    );
  };

  const handleBatchLaunchCollection = (v: ShowbizBusinessVenture) => {
    if (!v.items || v.items.length === 0) {
      onShowBanner?.(
        'BST này chưa có mẫu sản phẩm con. Hãy bấm "+ Thêm mẫu mới vào BST này" trước khi mở bán toàn bộ BST.',
        'err',
      );
      return;
    }
    const linkedPartners = getLinkedVentures(v, economy.ventures);
    const { nextPhone, storyBridgePrompt } = buildBatchCollectionLaunchBuzz(
      state,
      phone,
      v,
      mc.name || 'Wavy',
      mc.handle || '@artist',
      linkedPartners,
    );
    const now = Date.now();
    const linkedIdsSet = new Set(linkedPartners.map((lv) => lv.id));
    onUpdateEconomy((prev) => ({
      ...prev,
      ventures: prev.ventures.map((item) => {
        if (item.id === v.id) {
          return {
            ...item,
            isCollection: true,
            launchedBatchAt: now,
            ...(linkedPartners.length > 0
              ? { aiDemandScore: Math.min(100, (item.aiDemandScore ?? 72) + 4) }
              : {}),
            lastStoryImpact:
              linkedPartners.length > 0
                ? `🚀 Mở bán toàn bộ BST (${v.items?.length || 0} mẫu) + Full Lookbook cùng ${linkedPartners.map((p) => p.name).join(', ')}!`
                : `🚀 Đã mở bán toàn bộ BST (${v.items?.length || 0} mẫu) đồng loạt lên MXH, Threads, X & Reddit!`,
            updatedAt: now,
          };
        }
        if (linkedIdsSet.has(item.id)) {
          return {
            ...item,
            aiDemandScore: Math.min(100, (item.aiDemandScore ?? 72) + 4),
            lastStoryImpact: `🔗 Hưởng sóng Full Lookbook từ đợt mở bán "${v.name}" (+4 sức mua & tăng độ phủ thương hiệu).`,
            updatedAt: now,
          };
        }
        return item;
      }),
    }));
    if (onUpdatePhone) {
      onUpdatePhone((prev) => ({
        ...prev,
        posts: nextPhone.posts,
        threadsPosts: nextPhone.threadsPosts,
        xPosts: nextPhone.xPosts,
        redditPosts: nextPhone.redditPosts,
      }));
    }
    onShowBanner?.(
      linkedPartners.length > 0
        ? `Đã mở bán toàn bộ BST "${v.name}" (${v.items.length} mẫu) kèm hiệu ứng Full Lookbook cùng ${linkedPartners.map((p) => p.name).join(', ')} — tăng độ phủ & chuyển đổi cho cả hai dự án!`
        : `Đã mở bán toàn bộ BST "${v.name}" (${v.items.length} mẫu) — tạo sóng truyền thông đồng loạt trên MXH, Threads, X, Reddit & đẩy sang truyện chính!`,
      'info',
    );
    onBridgeToStory(storyBridgePrompt);
  };

  const myCreatedProducts = useMemo(() => {
    const entries: Array<{
      key: string;
      venture: ShowbizBusinessVenture;
      item: ShowbizVentureProductItem;
      remainingQty: number;
      isSoldOut: boolean;
      sortOrder: number;
    }> = [];
    let seq = 0;
    for (const v of economy.ventures) {
      if (v.status === 'exited' || !Array.isArray(v.items) || v.items.length === 0) continue;
      for (const it of v.items) {
        const remainingQty = Math.max(0, it.batchQty - it.soldQty);
        const tsMatch = /_(\d{12,14})/.exec(it.id || '');
        const parsedTs = tsMatch ? Number(tsMatch[1]) : 0;
        entries.push({
          key: `${v.id}::${it.id}`,
          venture: v,
          item: it,
          remainingQty,
          isSoldOut: Boolean(it.soldOut || remainingQty <= 0),
          sortOrder: parsedTs || (v.updatedAt || v.createdAt || 0) + seq,
        });
        seq += 1;
      }
    }
    entries.sort((a, b) => b.sortOrder - a.sortOrder);
    return entries;
  }, [economy.ventures]);

  const activeSelectedQuickProduct = useMemo(
    () => myCreatedProducts.find((entry) => entry.key === selectedQuickProductKey) || null,
    [myCreatedProducts, selectedQuickProductKey],
  );

  const handleJumpToVenture = (targetVentureId: string) => {
    setHighlightedVentureId(targetVentureId);
    const el = document.getElementById(`venture-card-${targetVentureId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    window.setTimeout(() => {
      setHighlightedVentureId((cur) => (cur === targetVentureId ? null : cur));
    }, 2200);
  };

  const handleToggleLinkedVenture = (ventureIdA: string, ventureIdB: string) => {
    const res = toggleLinkedShowbizVentures(economy, ventureIdA, ventureIdB);
    if (!res.ok) return;
    onUpdateEconomy(() => res.nextEconomy);
    setLinkPickerVentureId(null);
    onShowBanner?.(
      res.linked
        ? `🔗 Đã liên kết Full Lookbook cùng "${res.partnerName}" — cả 2 BST cùng tăng +5 sức mua & +15% tỷ lệ chuyển đổi đơn!`
        : `Đã gỡ liên kết BST "${res.partnerName}".`,
      'info',
    );
  };

  const handleCloneProductColorway = (
    venture: ShowbizBusinessVenture,
    item: ShowbizVentureProductItem,
  ) => {
    const cap = getVentureCapacityInfo(venture);
    if (cap.isHardCapped) {
      onShowBanner?.(
        `Dự án "${venture.name}" đã chạm giới hạn (${cap.usedSlots}/${cap.maxSlots} mẫu · ${cap.usedUnits}/${cap.maxUnits} sp). Hãy mở BST mới hoặc nâng trần sản lượng.`,
        'err',
      );
      return;
    }
    setEditSeed(null);
    setCloneSeed({ ventureId: venture.id, item });
    setEditingVentureId(venture.id);
    setEditingStudioTab('custom');
    handleJumpToVenture(venture.id);
    onShowBanner?.(
      `Đã mở khung nhân bản phối màu mới từ "${item.name}" — chọn màu sắc & phân hạng Core/Limited để thêm vào ${venture.name}.`,
      'info',
    );
  };

  const handleOpenEditProduct = (
    venture: ShowbizBusinessVenture,
    item: ShowbizVentureProductItem,
  ) => {
    setRestockTarget(null);
    setCloneSeed(null);
    setEditSeed({ ventureId: venture.id, item });
    setEditingVentureId(venture.id);
    setEditingStudioTab('custom');
    handleJumpToVenture(venture.id);
    window.setTimeout(() => {
      document
        .getElementById(`venture-studio-drawer-${venture.id}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  const handleUpdateStudioItem = (
    venture: ShowbizBusinessVenture,
    itemId: string,
    patch: ShowbizVentureProductEditPatch,
  ): boolean => {
    const res = updateShowbizVentureProductItem(economy, {
      ventureId: venture.id,
      itemId,
      patch,
    });
    if (!res.ok) {
      onShowBanner?.(res.error, 'err');
      return false;
    }
    onUpdateEconomy(() => res.nextEconomy);
    setEditSeed(null);
    setEditingVentureId(null);
    const flagshipSyncNote =
      res.isCoreGr && res.ownedFlagshipCount > 0
        ? ` & ${res.ownedFlagshipCount} cửa hàng Flagship`
        : '';
    onShowBanner?.(
      `Đã lưu thay đổi "${res.updatedItem.name}" (${formatUsd(res.updatedItem.unitPriceUsd)}) — đồng bộ tức thì vào BST, Shop${flagshipSyncNote}!`,
      'info',
    );
    return true;
  };

  const handleDeleteStudioItem = (
    venture: ShowbizBusinessVenture,
    itemId: string,
  ): boolean => {
    const res = deleteShowbizVentureProductItem(economy, {
      ventureId: venture.id,
      itemId,
    });
    if (!res.ok) {
      onShowBanner?.(res.error, 'err');
      return false;
    }
    onUpdateEconomy(() => res.nextEconomy);
    setEditSeed(null);
    setEditingVentureId(null);
    if (selectedQuickProductKey === `${venture.id}:${itemId}`) {
      setSelectedQuickProductKey(null);
    }
    if (restockTarget?.ventureId === venture.id && restockTarget?.itemId === itemId) {
      setRestockTarget(null);
    }
    if (expandedReviewItemId === itemId) {
      setExpandedReviewItemId(null);
    }
    onShowBanner?.(
      `Đã xóa mẫu "${res.deletedItem.name}" khỏi ${venture.name}, Shop và danh sách sản phẩm.`,
      'info',
    );
    return true;
  };

  const handlePromoteSingleProductToMxh = (
    venture: ShowbizBusinessVenture,
    item: ShowbizVentureProductItem,
  ) => {
    if (!onPublishShowcasePost) {
      onShowBanner?.('Tính năng đăng MXH đang được kết nối.', 'err');
      return;
    }
    const now = Date.now();
    const stamp = getStoryClockStamp(state.memory?.storyClock);
    const linkedPartners = getLinkedVentures(venture, economy.ventures);
    const imageData = item.imageData || venture.coverImageData || '';
    const imageThumb = item.thumbData || venture.coverThumbData || '';
    const tierLabel = FASHION_EDITION_TIER_LABELS[item.editionTier || 'gr'];
    const remain = Math.max(0, item.batchQty - item.soldQty);
    const designBits = [
      item.subStyle ? `Phom: ${item.subStyle}` : '',
      item.material ? `Chất liệu: ${item.material}` : '',
      item.colorPattern ? `Phối màu: ${item.colorPattern}` : '',
      item.styleVibe ? `Vibe: ${item.styleVibe}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    const lookbookLine =
      linkedPartners.length > 0
        ? `🔗 Phối Full Lookbook đồng bộ cùng: ${linkedPartners
            .map((lv) => `${lv.dropCode ? `[${lv.dropCode}] ` : ''}${lv.name}`)
            .join(' + ')}`
        : '';
    const metaCaption = formatVisualImageMetaSummary(item.imageMeta);
    const post: ShowbizPhonePost = {
      id: `sb_post_promo_${item.id}_${now}`,
      authorId: 'mc',
      authorName: mc.name,
      authorHandle: mc.handle,
      authorRole: mc.role,
      authorType: 'user',
      verified: true,
      authorAvatarData: mc.avatarData,
      isMc: true,
      content: [
        `🔥 SPOTLIGHT [${tierLabel}] — ${item.name.toUpperCase()} (${venture.dropCode ? `${venture.dropCode} · ` : ''}${venture.name})`,
        designBits,
        lookbookLine,
        item.conceptNote ? `“${item.conceptNote}”` : '',
        `Giá bán lẻ: ${formatUsd(item.unitPriceUsd)} · ${remain > 0 ? `Đang lên kệ (còn ${remain.toLocaleString('en-US')}/${item.batchQty.toLocaleString('en-US')} sp)` : `ĐÃ CHÁY HÀNG ${item.batchQty.toLocaleString('en-US')} sp!`}`,
      ]
        .filter(Boolean)
        .join('\n'),
      ...(imageData ? { imageData, imageUpdatedAt: now } : {}),
      ...(imageThumb ? { coverThumbData: imageThumb } : {}),
      ...(metaCaption ? { imageCaption: metaCaption } : {}),
      ...(item.imageMeta ? { imageMeta: item.imageMeta } : {}),
      locationTag: `${item.fashionHouseName || venture.fashionHouseName || economy.companyName} Atelier`,
      hashtags: [
        venture.dropCode ? `#${venture.dropCode.replace(/[^a-zA-Z0-9]/g, '')}` : '#SpotlightDrop',
        `#${(mc.name || 'Wavy').replace(/\s+/g, '')}`,
        ...(linkedPartners.length > 0 ? ['#FullLookbook'] : ['#FashionDrop']),
      ],
      likes: linkedPartners.length > 0 ? 5_200 : 2_800,
      shares: linkedPartners.length > 0 ? 960 : 480,
      likedByMc: true,
      sharedByMc: false,
      comments: [],
      createdAt: now,
      storyClockMinutes: stamp.clockMinutes,
      storyDateLabel: stamp.dateLabel,
      storyDayKey: stamp.dayKey,
    };
    void onPublishShowcasePost(post);
    if (linkedPartners.length > 0) {
      const boostIds = new Set([venture.id, ...linkedPartners.map((p) => p.id)]);
      onUpdateEconomy((prev) => ({
        ...prev,
        ventures: prev.ventures.map((vItem) =>
          boostIds.has(vItem.id)
            ? {
                ...vItem,
                aiDemandScore: Math.min(100, (vItem.aiDemandScore ?? 72) + 2),
                updatedAt: now,
              }
            : vItem,
        ),
      }));
    }
    onShowBanner?.(
      linkedPartners.length > 0
        ? `Đã đăng bài MXH quảng bá riêng "${item.name}" kèm cộng hưởng Full Lookbook (+2 sức mua cho cả 2 BST)!`
        : `Đã đăng bài MXH quảng bá riêng mẫu "${item.name}" (${tierLabel})!`,
      'info',
    );
  };

  const handleWearProductInStory = (
    venture: ShowbizBusinessVenture,
    item: ShowbizVentureProductItem,
  ) => {
    const linkedPartners = getLinkedVentures(venture, economy.ventures);
    const pubProduct = buildPublishedShopProductFromVentureItem(economy, venture, item);
    const claimed = claimPublishedProductToWardrobe(economy, pubProduct, { autoEquip: true });
    onUpdateEconomy(() => claimed.nextEconomy);
    onShowBanner?.(
      `Đã trang bị "${item.name}" vào Tủ đồ của ${mc.name || 'Main'} và đẩy cảnh lên đồ sang truyện chính!`,
      'info',
    );
    onBridgeToStory(
      buildProductWearInStoryPrompt({
        mcName: mc.name || 'Wavy',
        companyName: economy.companyName,
        venture,
        item,
        linkedVentures: linkedPartners,
      }),
    );
  };

  const activeRestockContext = useMemo(() => {
    if (!restockTarget) return null;
    const venture = economy.ventures.find((v) => v.id === restockTarget.ventureId);
    if (!venture || venture.status === 'exited') return null;
    const item = (venture.items || []).find((it) => it.id === restockTarget.itemId);
    if (!item) return null;
    return { venture, item };
  }, [economy.ventures, restockTarget]);

  const handleOpenRestock = (
    venture: ShowbizBusinessVenture,
    item: ShowbizVentureProductItem,
  ) => {
    const isCoreGr = (item.editionTier || 'gr') === 'gr';
    setRestockTarget({ ventureId: venture.id, itemId: item.id });
    setRestockQty(isCoreGr ? 5_000 : 500);
    setRestockLimitedConfirmed(false);
    window.setTimeout(() => {
      document
        .getElementById('restock-quick-panel')
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 40);
  };

  const handleConfirmRestock = () => {
    if (!activeRestockContext) return;
    const { venture, item } = activeRestockContext;
    const res = restockShowbizVentureProductItem(economy, {
      ventureId: venture.id,
      itemId: item.id,
      addQty: restockQty,
      accountOverride: accountMode,
      confirmLimitedRerelease: restockLimitedConfirmed,
    });
    if (!res.ok) {
      onShowBanner?.(res.error, 'err');
      return;
    }
    onUpdateEconomy(() => res.nextEconomy);
    setRestockTarget(null);
    setRestockLimitedConfirmed(false);
    const flagshipNote =
      res.autoDistributedFlagshipCount > 0
        ? ` · Tự động lên kệ đồng bộ tại ${res.autoDistributedFlagshipCount} Flagship Store toàn cầu!`
        : '';
    onShowBanner?.(
      `${res.isCoreGr ? 'Đã nhập thêm kho' : `Đã mở Restock Đợt ${res.waveNumber} (Re-release)`} "${res.updatedItem.name}": +${restockQty.toLocaleString('en-US')} sp (Vốn SX -${formatUsd(res.restockCostUsd)} · Tổng lô ${res.updatedItem.batchQty.toLocaleString('en-US')} sp)${flagshipNote}`,
      'info',
    );
  };

  const handleTransfer = () => {
    if (!companyFounded) {
      onShowBanner?.(
        'Bạn chưa thành lập công ty. Hãy mở công ty trước khi chuyển vốn quỹ doanh nghiệp.',
        'err',
      );
      setAccountMode('company');
      setDrawer('none');
      return;
    }
    const res = transferBetweenShowbizAccounts(
      economy,
      accountMode,
      transferAmount,
    );
    if (!res.ok) {
      onShowBanner?.(res.error, 'err');
      return;
    }
    onUpdateEconomy(() => res.nextEconomy);
    setDrawer('none');
    onShowBanner?.(
      accountMode === 'personal'
        ? `Đã chuyển ${formatUsd(transferAmount)} sang quỹ ${economy.companyName}.`
        : `Đã rút ${formatUsd(transferAmount)} về Tài khoản cá nhân.`,
      'info',
    );
  };

  const isFashionBuilderMode = ventureCategory === 'fashion_brand';

  const draftBstSummary = useMemo(() => {
    const prodCost = ventureItems.reduce(
      (sum, it) => sum + Math.max(0, it.unitCostUsd) * Math.max(0, it.batchQty),
      0,
    );
    const estRev = ventureItems.reduce(
      (sum, it) => sum + Math.max(0, it.unitPriceUsd) * Math.max(0, it.batchQty),
      0,
    );
    const totalBatch = ventureItems.reduce(
      (sum, it) => sum + Math.max(0, it.batchQty),
      0,
    );
    const totalUpfront = prodCost + Math.max(0, ventureMarketingUsd);
    const estGrossProfit = estRev - totalUpfront;
    return {
      prodCost,
      estRev,
      totalBatch,
      totalUpfront,
      estGrossProfit,
    };
  }, [ventureItems, ventureMarketingUsd]);

  const handleUpdateDraftItem = (
    itemId: string,
    patch: Partial<ShowbizVentureProductItem>,
  ) => {
    setVentureItems((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, ...patch } : it)),
    );
  };

  const handleUpdateDraftItemMeta = (
    itemId: string,
    metaPatch: Partial<ShowbizVisualImageMeta>,
  ) => {
    setVentureItems((prev) =>
      prev.map((it) =>
        it.id === itemId
          ? {
              ...it,
              imageMeta: {
                ...(it.imageMeta || {}),
                ...metaPatch,
              },
            }
          : it,
      ),
    );
  };

  const handleAddDraftItem = (type?: ShowbizFashionProductType) => {
    const t = type || ventureFashionLine;
    const created = createDefaultFashionDraftItem(t, ventureItems.length, mc.name || 'Wavy');
    setVentureItems((prev) => [...prev, created]);
    setExpandedDraftItemId(created.id);
    setBstAccordion((prev) => ({ ...prev, items: true }));
  };

  const handleRemoveDraftItem = (itemId: string) => {
    setVentureItems((prev) => prev.filter((it) => it.id !== itemId));
    if (expandedDraftItemId === itemId) {
      setExpandedDraftItemId(null);
    }
  };

  const handleAutoBalanceBstBudget = (
    itemsOverride?: ShowbizVentureProductItem[],
    silent = false,
  ) => {
    const sourceItems = itemsOverride || ventureItems;
    const bal = computeBalancedBstBudget(sourceItems);
    setVentureMarketingUsd(bal.marketingCostUsd);
    setVentureOperatingPerCycleUsd(bal.operatingCostPerCycleUsd);
    setVentureMaxSlots(bal.maxSlots);
    setVentureMaxUnitsCap(bal.maxUnitsCap);
    if (!silent) {
      onShowBanner?.(
        `Đã tự cân bằng ngân sách & trần SP khớp ${sourceItems.length} mẫu (${bal.totalBatch.toLocaleString('en-US')} sp): Marketing ${formatUsd(bal.marketingCostUsd)}, Vận hành ${formatUsd(bal.operatingCostPerCycleUsd)}/kỳ, Trần ${bal.maxUnitsCap.toLocaleString('en-US')} sp.`,
        'info',
      );
    }
  };

  const handleApplyBstSmartPaste = (
    parsed: ParsedBstFromAi,
    strategy: 'append' | 'replace' | 'fill_single',
  ) => {
    const stamp = getStoryClockStamp(state.memory?.storyClock);
    const ownHouseId = makeMcOwnHouseId(economy.companyName || `${mc.name || 'Wavy'} Atelier`);
    const resolvedHouseId = ventureFashionHouseId || ownHouseId;
    const resolvedHouseName =
      resolvedHouseId === ownHouseId
        ? economy.companyName || `${mc.name || 'Wavy'} Atelier`
        : REAL_FASHION_HOUSES.find((h) => h.id === resolvedHouseId)?.name ||
          economy.companyName ||
          `${mc.name || 'Wavy'} Atelier`;

    if (parsed.bstName) setVentureName(parsed.bstName);
    if (parsed.dropCode) setVentureDropCode(parsed.dropCode);
    if (parsed.colors) setVentureMetaColors(parsed.colors);
    if (parsed.style) setVentureMetaStyle(parsed.style);
    if (parsed.details) setVentureMetaDetails(parsed.details);
    if (parsed.lore) setVentureLore(parsed.lore);

    const mappedItems = parsed.items.map((pi) =>
      parsedItemToVentureProductItem(pi, {
        storyDateLabel: stamp.dateLabel,
        fashionHouseId: resolvedHouseId,
        fashionHouseName: resolvedHouseName,
        origin: 'custom_design',
      }),
    );

    let nextItems = ventureItems;
    if (mappedItems.length > 0) {
      nextItems =
        strategy === 'replace' ? mappedItems : [...ventureItems, ...mappedItems];
      setVentureItems(nextItems);
      setExpandedDraftItemId(null);

      // Update fashion line if replaced or if mixed types
      const uniqueTypes = new Set(nextItems.map((it) => it.productType));
      if (uniqueTypes.size === 1) {
        setVentureFashionLine(Array.from(uniqueTypes)[0]);
      } else if (Array.from(uniqueTypes).every((t) => t === 'tops' || t === 'bottoms_set')) {
        setVentureFashionLine('bottoms_set');
      } else {
        setVentureFashionLine('custom');
      }
    }

    const bal = computeBalancedBstBudget(nextItems);
    setVentureMarketingUsd(
      parsed.marketingCostUsd && parsed.marketingCostUsd > 0
        ? parsed.marketingCostUsd
        : bal.marketingCostUsd,
    );
    setVentureOperatingPerCycleUsd(
      parsed.operatingCostPerCycleUsd && parsed.operatingCostPerCycleUsd > 0
        ? parsed.operatingCostPerCycleUsd
        : bal.operatingCostPerCycleUsd,
    );
    setVentureMaxSlots(bal.maxSlots);
    setVentureMaxUnitsCap(
      parsed.maxUnitsCap && parsed.maxUnitsCap >= bal.totalBatch
        ? parsed.maxUnitsCap
        : bal.maxUnitsCap,
    );

    setBstSmartPasteOpen(false);
    setBstAccordion((prev) => ({ ...prev, items: true }));
    onShowBanner?.(
      `Đã bóc tách & điền ${mappedItems.length > 0 ? `${mappedItems.length} mẫu sản phẩm` : 'thông tin BST'} từ AI, đồng thời tự cân bằng ngân sách & trần sản lượng!`,
      'info',
    );
  };

  const handleAddBstOutfitSet = (res: {
    setLabel: string;
    colorway: string;
    styleVibe: string;
    lore: string;
    items: ShowbizVentureProductItem[];
  }) => {
    const nextItems = [...ventureItems, ...res.items];
    setVentureItems(nextItems);
    setExpandedDraftItemId(null);

    // Ensure fashion line matches the coordinated Lookbook set
    const uniqueTypes = new Set(nextItems.map((it) => it.productType));
    if (uniqueTypes.has('shoes') && (uniqueTypes.has('tops') || uniqueTypes.has('bottoms_set'))) {
      setVentureFashionLine('custom');
    } else if (Array.from(uniqueTypes).every((t) => t === 'tops' || t === 'bottoms_set')) {
      setVentureFashionLine('bottoms_set');
    }

    if (!ventureMetaColors.trim()) setVentureMetaColors(res.colorway);
    if (!ventureMetaStyle.trim()) setVentureMetaStyle(res.styleVibe);
    if (!ventureLore.trim()) setVentureLore(res.lore);

    // Auto-link with an existing active footwear BST if this set is 3 apparel pieces without shoes
    const hasShoesInSet = res.items.some((it) => it.productType === 'shoes');
    if (!hasShoesInSet) {
      const matchingShoeVenture = economy.ventures.find(
        (ev) => ev.status === 'active' && ev.category === 'fashion_brand' && ev.fashionLine === 'shoes',
      );
      if (matchingShoeVenture && !ventureLinkedIds.includes(matchingShoeVenture.id)) {
        setVentureLinkedIds((prev) => [...prev, matchingShoeVenture.id]);
      }
    }

    handleAutoBalanceBstBudget(nextItems, true);
    setBstOutfitSetOpen(false);
    setBstAccordion((prev) => ({ ...prev, items: true }));
    onShowBanner?.(
      `Đã thêm nhanh bộ Lookbook ${res.items.length} món (${res.setLabel} · ${res.colorway}) và tự động cân bằng trần SP!`,
      'info',
    );
  };

  const handleVentureCoverFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const bundle = await compressMusicCoverBundle(file);
      setVentureCoverImageData(bundle.coverAvatarData || '');
      setVentureCoverThumbData(bundle.coverThumbData || '');
      onShowBanner?.('Đã tải ảnh bìa BST / Dự án.', 'info');
    } catch (err) {
      onShowBanner?.(
        err instanceof Error ? err.message : 'Không xử lý được ảnh.',
        'err',
      );
    }
  };

  const handleDraftItemImageFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const itemId = pendingDraftItemIdRef.current;
    pendingDraftItemIdRef.current = null;
    if (!file || !itemId) return;
    try {
      const bundle = await compressMusicCoverBundle(file);
      handleUpdateDraftItem(itemId, {
        imageData: bundle.coverAvatarData || '',
        thumbData: bundle.coverThumbData || '',
      });
      onShowBanner?.('Đã gắn ảnh mẫu sản phẩm.', 'info');
    } catch (err) {
      onShowBanner?.(
        err instanceof Error ? err.message : 'Không xử lý được ảnh mẫu.',
        'err',
      );
    }
  };

  const handleExistingUploadFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const target = pendingExistingUploadRef.current;
    pendingExistingUploadRef.current = null;
    if (!file || !target) return;
    try {
      const bundle = await compressMusicCoverBundle(file);
      if (target.kind === 'venture_cover') {
        onUpdateEconomy((prev) =>
          updateShowbizBusinessVenture(prev, target.ventureId, {
            coverImageData: bundle.coverAvatarData || '',
            coverThumbData: bundle.coverThumbData || '',
          }),
        );
        onShowBanner?.('Đã cập nhật ảnh đại diện dự án / BST.', 'info');
      } else if (target.kind === 'item_img') {
        onUpdateEconomy((prev) => {
          const v = prev.ventures.find((x) => x.id === target.ventureId);
          if (!v || !v.items) return prev;
          const nextItems = v.items.map((it) =>
            it.id === target.itemId
              ? {
                  ...it,
                  imageData: bundle.coverAvatarData || '',
                  thumbData: bundle.coverThumbData || '',
                }
              : it,
          );
          return updateShowbizBusinessVenture(prev, target.ventureId, {
            items: nextItems,
          });
        });
        onShowBanner?.('Đã cập nhật ảnh sản phẩm trong BST.', 'info');
      }
    } catch (err) {
      onShowBanner?.(
        err instanceof Error ? err.message : 'Không xử lý được ảnh.',
        'err',
      );
    }
  };

  const handleRunAiEstimate = async () => {
    if (ventureEstimating) return;
    setVentureEstimating(true);
    try {
      const itemsToEstimate =
        ventureItems.length > 0
          ? ventureItems
          : [createDefaultFashionDraftItem(ventureFashionLine, 0, mc.name || 'Wavy')];
      const est = await estimateFashionVentureWithAi(state, phone, {
        name: ventureName || `${mc.name} ${SHOWBIZ_FASHION_LINE_LABELS[ventureFashionLine]} Drop`,
        category: ventureCategory,
        fashionLine: ventureFashionLine,
        items: itemsToEstimate,
      });
      const byId = new Map(est.items.map((x) => [x.id, x]));
      setVentureItems(
        itemsToEstimate.map((it) => {
          const patch = byId.get(it.id);
          return patch
            ? {
                ...it,
                unitPriceUsd: patch.unitPriceUsd,
                unitCostUsd: patch.unitCostUsd,
                batchQty: patch.batchQty,
              }
            : it;
        }),
      );
      setVentureMarketingUsd(est.marketingCostUsd);
      setVentureOperatingPerCycleUsd(est.operatingCostPerCycleUsd);
      setVentureAiDemandScore(est.aiDemandScore);
      setVentureAiProjectionNote(est.projectionNote);
      onShowBanner?.(
        `${est.source === 'ai' ? 'AI' : 'Hệ thống'} đã ước tính giá bán, vốn SX & sức mua (${est.aiDemandScore}/100). Bạn vẫn có thể chỉnh tay mọi thông số trước khi mở bán.`,
        'info',
      );
    } finally {
      setVentureEstimating(false);
    }
  };

  const handleLaunchVenture = () => {
    const tpl = SHOWBIZ_BUSINESS_TEMPLATES.find(
      (t) => t.category === ventureCategory,
    );
    const stamp = getStoryClockStamp(state.memory?.storyClock);
    const validItems = isFashionBuilderMode
      ? ventureItems.filter((it) => it.name.trim().length > 0 && it.batchQty > 0 && it.unitPriceUsd > 0)
      : undefined;
    if (isFashionBuilderMode && (!validItems || validItems.length === 0)) {
      onShowBanner?.('Hãy thêm ít nhất 1 mẫu sản phẩm (giày/áo/phụ kiện) cho BST.', 'err');
      return;
    }
    const composedMeta: ShowbizVisualImageMeta | undefined =
      ventureMetaColors.trim() ||
      ventureMetaStyle.trim() ||
      ventureMetaDetails.trim() ||
      ventureLore.trim()
        ? {
            objectType: isFashionBuilderMode
              ? `BST Thời trang — ${SHOWBIZ_FASHION_LINE_LABELS[ventureFashionLine]}`
              : getBusinessCategoryLabel(ventureCategory),
            ...(ventureMetaColors.trim() ? { colors: ventureMetaColors.trim() } : {}),
            ...(ventureMetaStyle.trim() ? { styleOrMaterial: ventureMetaStyle.trim() } : {}),
            ...(ventureMetaDetails.trim() ? { keyDetails: ventureMetaDetails.trim() } : {}),
            ...(ventureLore.trim() ? { caption: ventureLore.trim() } : {}),
          }
        : undefined;

    const ownHouseId = makeMcOwnHouseId(economy.companyName || `${mc.name || 'Wavy'} Atelier`);
    const resolvedLaunchHouseId = isFashionBuilderMode
      ? ventureFashionHouseId || ownHouseId
      : undefined;
    const resolvedLaunchHouseName = isFashionBuilderMode
      ? resolvedLaunchHouseId === ownHouseId
        ? economy.companyName || `${mc.name || 'Wavy'} Atelier`
        : REAL_FASHION_HOUSES.find((h) => h.id === resolvedLaunchHouseId)?.name ||
          economy.companyName ||
          `${mc.name || 'Wavy'} Atelier`
      : undefined;

    const res = launchShowbizBusinessVenture(economy, {
      name:
        ventureName.trim() ||
        (isFashionBuilderMode
          ? `${mc.name} ${SHOWBIZ_FASHION_LINE_LABELS[ventureFashionLine]} Drop`
          : tpl?.name || 'Dự án Showbiz mới'),
      category: ventureCategory,
      account: accountMode,
      capitalUsd: isFashionBuilderMode ? draftBstSummary.totalUpfront : ventureCapital,
      monthlyYieldPct: tpl?.defaultYieldPct,
      riskLevel: tpl?.riskLevel,
      dropCode: isFashionBuilderMode ? ventureDropCode.trim() || undefined : undefined,
      fashionLine: isFashionBuilderMode ? ventureFashionLine : undefined,
      fashionHouseId: resolvedLaunchHouseId,
      fashionHouseName: resolvedLaunchHouseName,
      linkedVentureIds: ventureLinkedIds.length > 0 ? ventureLinkedIds : undefined,
      items: validItems,
      maxProductSlots: isFashionBuilderMode
        ? Math.max(validItems?.length || 1, Math.round(ventureMaxSlots || DEFAULT_FASHION_MAX_SLOTS))
        : undefined,
      maxTotalUnitsCap: isFashionBuilderMode
        ? Math.max(
            draftBstSummary.totalBatch || 100,
            Math.round(ventureMaxUnitsCap || DEFAULT_FASHION_MAX_UNITS_CAP),
          )
        : undefined,
      marketingCostUsd: isFashionBuilderMode ? ventureMarketingUsd : undefined,
      operatingCostPerCycleUsd: isFashionBuilderMode
        ? ventureOperatingPerCycleUsd
        : undefined,
      aiDemandScore: ventureAiDemandScore,
      aiProjectionNote: ventureAiProjectionNote || ventureLore.trim() || undefined,
      coverImageData: ventureCoverImageData || validItems?.[0]?.imageData || undefined,
      coverThumbData: ventureCoverThumbData || validItems?.[0]?.thumbData || undefined,
      imageMeta: composedMeta,
      initialStoryDayKey: stamp.dayKey,
    });
    if (!res.ok) {
      onShowBanner?.(res.error, 'err');
      return;
    }
    onUpdateEconomy(() => res.nextEconomy);
    setVentureName('');
    setVentureDropCode(`BST-0${economy.ventures.length + 2}`);
    setVentureMaxSlots(DEFAULT_FASHION_MAX_SLOTS);
    setVentureMaxUnitsCap(DEFAULT_FASHION_MAX_UNITS_CAP);
    setVentureCoverImageData('');
    setVentureCoverThumbData('');
    setVentureMetaColors('');
    setVentureMetaStyle('');
    setVentureMetaDetails('');
    setVentureLore('');
    setVentureLinkedIds([]);
    setVentureAiDemandScore(undefined);
    setVentureAiProjectionNote('');
    setBstSmartPasteOpen(false);
    setBstOutfitSetOpen(false);
    setExpandedDraftItemId(null);
    setVentureItems([createDefaultFashionDraftItem(ventureFashionLine, 0, mc.name || 'Wavy')]);
    setTemplatesExpanded(false);
    setDrawer('none');
    setInnerTab('ventures');
    onShowBanner?.(
      `Đã khởi chạy ${res.venture.dropCode ? `[${res.venture.dropCode}] ` : ''}"${res.venture.name}" (Giải ngân ${formatUsd(res.venture.investedUsd)})${res.venture.fashionHouseName ? ` · Tự động niêm yết tại Shop ${res.venture.fashionHouseName}` : ''}${res.venture.linkedVentureIds?.length ? ' · Đã kích hoạt liên kết Full Lookbook!' : ''}.`,
      'info',
    );
  };

  const handleSyncVenturesByClock = () => {
    const stamp = getStoryClockStamp(state.memory?.storyClock);
    const res = advanceShowbizVenturesByStoryClock(
      state,
      phone,
      economy,
      stamp.dayKey,
      stamp.dateLabel,
    );
    if (res.settledCount <= 0) {
      onShowBanner?.(
        `Tiến độ các dự án đã khớp với ngày truyện hiện tại (${stamp.dateLabel}). Chuyển sang ngày mới trong truyện hoặc bấm "Chốt kỳ thu tiền" để quyết toán kỳ kế tiếp.`,
        'info',
      );
      return;
    }
    onUpdateEconomy(() => res.nextEconomy);
    onShowBanner?.(
      `Đã đồng bộ ngày ${stamp.dateLabel}: ${res.settledCount} dự án bán hàng & hạch toán ${formatUsd(res.totalNetUsd, { signed: true })} (${res.summaryNotes.slice(0, 2).join(' · ')}).`,
      res.totalNetUsd >= 0 ? 'info' : 'err',
    );
  };

  const handleBatchCommitStudioItems = (
    venture: ShowbizBusinessVenture,
    items: ShowbizVentureProductItem[],
    label?: string,
  ): boolean => {
    if (items.length === 0) return false;
    let curEco = economy;
    let addedCount = 0;
    let totalCostUsd = 0;
    let stopError = '';
    let lastAddedId = '';

    for (const item of items) {
      const res = addProductItemToShowbizVenture(curEco, venture.id, item);
      if (!res.ok) {
        stopError = res.error;
        break;
      }
      curEco = res.nextEconomy;
      addedCount += 1;
      totalCostUsd += res.productionCostUsd;
      lastAddedId = res.addedItem.id;
    }

    if (addedCount === 0) {
      onShowBanner?.(stopError || 'Không thể nhập lô mẫu sản phẩm vào BST.', 'err');
      return false;
    }

    onUpdateEconomy(() => curEco);
    if (lastAddedId) {
      setSelectedQuickProductKey(`${venture.id}::${lastAddedId}`);
    }
    const partialNote = stopError ? ` (dừng giữa chừng: ${stopError})` : '';
    onShowBanner?.(
      `Đã nhập nhanh ${addedCount}/${items.length} mẫu (${label || 'Batch'}) vào "${venture.name}" · Vốn SX -${formatUsd(totalCostUsd)}${partialNote}.`,
      stopError ? 'err' : 'info',
    );
    return true;
  };

  const handleCommitStudioItem = (
    venture: ShowbizBusinessVenture,
    params: {
      item: ShowbizVentureProductItem;
      bridgeToStory: boolean;
      publishToMxh: boolean;
    },
  ): boolean => {
    const res = addProductItemToShowbizVenture(economy, venture.id, params.item);
    if (!res.ok) {
      onShowBanner?.(res.error, 'err');
      return false;
    }

    onUpdateEconomy(() => res.nextEconomy);
    const nextCap = getVentureCapacityInfo(res.updatedVenture);
    const item = res.addedItem;
    const reviewNote = item.expertReview
      ? ` · Chuyên gia ${item.expertReview.overallScore}/100 (Hạng ${item.expertReview.grade})`
      : '';
    const shopHouseNote = item.fashionHouseName || res.updatedVenture.fashionHouseName || economy.companyName;
    const ownedFlagships = res.nextEconomy.flagshipStores || [];
    const flagshipSyncNote =
      (item.editionTier || 'gr') === 'gr' && ownedFlagships.length > 0
        ? ` · Tự động lên kệ tại ${ownedFlagships.length} Flagship Store`
        : '';
    onShowBanner?.(
      `${item.origin === 'custom_design' ? 'Đã tạo & thêm mẫu tự thiết kế vào BST' : 'Đã thêm nhanh mẫu vào BST'} "${res.updatedVenture.name}": "${item.name}" (${item.batchQty.toLocaleString('en-US')} sp · Vốn SX -${formatUsd(res.productionCostUsd)}${reviewNote} · Shop ${shopHouseNote}${flagshipSyncNote} · ${nextCap.usedSlots} mẫu trong BST).`,
      'info',
    );

    const linkedPartners = getLinkedVentures(res.updatedVenture, res.nextEconomy.ventures);
    setCloneSeed(null);
    setSelectedQuickProductKey(`${res.updatedVenture.id}::${item.id}`);

    if (params.publishToMxh && onPublishShowcasePost) {
      const now = Date.now();
      const stamp = getStoryClockStamp(state.memory?.storyClock);
      const imageData = item.imageData || res.updatedVenture.coverImageData || '';
      const imageThumb = item.thumbData || res.updatedVenture.coverThumbData || '';
      const designBits = [
        item.subStyle ? `Phom: ${item.subStyle}` : '',
        item.material ? `Chất liệu: ${item.material}` : '',
        item.colorPattern ? `Màu/Họa tiết: ${item.colorPattern}` : '',
        item.styleVibe ? `Vibe: ${item.styleVibe}` : '',
      ]
        .filter(Boolean)
        .join(' · ');
      const metaCaption = formatVisualImageMetaSummary(item.imageMeta);
      const lookbookLine =
        linkedPartners.length > 0
          ? `🔗 Full Lookbook đồng bộ cùng: ${linkedPartners.map((lv) => `${lv.dropCode ? `[${lv.dropCode}] ` : ''}${lv.name}`).join(' + ')}`
          : '';
      const post: ShowbizPhonePost = {
        id: `sb_post_item_${now}`,
        authorId: 'mc',
        authorName: mc.name,
        authorHandle: mc.handle,
        authorRole: mc.role,
        authorType: 'user',
        verified: true,
        authorAvatarData: mc.avatarData,
        isMc: true,
        content: [
          `✨ RA MẮT MẪU ${item.origin === 'custom_design' ? 'TỰ THIẾT KẾ ĐỘC QUYỀN' : 'MỚI'} — ${item.name.toUpperCase()} (${res.updatedVenture.name})`,
          designBits,
          lookbookLine,
          item.conceptNote ? `“${item.conceptNote}”` : '',
          `Giá bán lẻ: ${formatUsd(item.unitPriceUsd)} · Giới hạn ${item.batchQty.toLocaleString('en-US')} sản phẩm${item.expertReview ? ` · Hội đồng thẩm định ${item.expertReview.overallScore}/100 (Hạng ${item.expertReview.grade})` : ''}.`,
        ]
          .filter(Boolean)
          .join('\n'),
        ...(imageData ? { imageData, imageUpdatedAt: now } : {}),
        ...(imageThumb ? { coverThumbData: imageThumb } : {}),
        ...(metaCaption ? { imageCaption: metaCaption } : {}),
        ...(item.imageMeta ? { imageMeta: item.imageMeta } : {}),
        locationTag: `${economy.companyName} Atelier`,
        hashtags: [
          res.updatedVenture.dropCode
            ? `#${res.updatedVenture.dropCode.replace(/[^a-zA-Z0-9]/g, '')}`
            : '#NewDrop',
          `#${(mc.name || 'Wavy').replace(/\s+/g, '')}`,
          ...(linkedPartners.length > 0 ? ['#FullLookbook'] : []),
          item.origin === 'custom_design' ? '#CustomDesign' : '#FashionDrop',
        ],
        likes: linkedPartners.length > 0 ? 4_600 : 1,
        shares: linkedPartners.length > 0 ? 840 : 0,
        likedByMc: true,
        sharedByMc: false,
        comments: [],
        createdAt: now,
        storyClockMinutes: stamp.clockMinutes,
        storyDateLabel: stamp.dateLabel,
        storyDayKey: stamp.dayKey,
      };
      void onPublishShowcasePost(post);
    }

    if (params.bridgeToStory) {
      onBridgeToStory(
        buildSingleProductStoryPrompt({
          mcName: mc.name || 'Wavy',
          companyName: economy.companyName,
          venture: res.updatedVenture,
          item,
          linkedVentures: linkedPartners,
        }),
      );
    }

    return true;
  };

  const handleShowcaseVentureToMxh = (venture: ShowbizBusinessVenture) => {
    if (!onPublishShowcasePost) {
      onShowBanner?.('Tính năng đăng MXH đang được kết nối.', 'err');
      return;
    }
    const now = Date.now();
    const stamp = getStoryClockStamp(state.memory?.storyClock);
    const snap = computeVentureFinancialSnapshot(venture);
    const leadItem = venture.items?.find((it) => it.imageData) || venture.items?.[0];
    const imageData = venture.coverImageData || leadItem?.imageData || '';
    const imageThumb = venture.coverThumbData || leadItem?.thumbData || '';
    const itemLines = (venture.items || [])
      .slice(0, 4)
      .map((it) => {
        const metaText = formatVisualImageMetaSummary(it.imageMeta);
        return `• ${it.name}${it.subStyle ? ` (${it.subStyle})` : ''} — ${formatUsd(it.unitPriceUsd)}${metaText ? ` [${metaText}]` : ''}`;
      })
      .join('\n');
    const combinedMeta: ShowbizVisualImageMeta = {
      objectType:
        venture.imageMeta?.objectType ||
        leadItem?.imageMeta?.objectType ||
        (venture.fashionLine
          ? `BST ${SHOWBIZ_FASHION_LINE_LABELS[venture.fashionLine]} — ${venture.name}`
          : venture.name),
      colors: venture.imageMeta?.colors || leadItem?.imageMeta?.colors,
      styleOrMaterial:
        venture.imageMeta?.styleOrMaterial || leadItem?.imageMeta?.styleOrMaterial,
      keyDetails: [
        venture.imageMeta?.keyDetails,
        leadItem?.imageMeta?.keyDetails,
        leadItem ? `${leadItem.name} (${formatUsd(leadItem.unitPriceUsd)})` : '',
      ]
        .filter(Boolean)
        .join(' · '),
      caption: `${venture.dropCode ? `[${venture.dropCode}] ` : ''}${venture.name}`,
    };
    const metaCaption = formatVisualImageMetaSummary(combinedMeta);
    const linkedPartners = getLinkedVentures(venture, economy.ventures);
    const lookbookLine =
      linkedPartners.length > 0
        ? `🔗 FULL LOOKBOOK ĐỒNG BỘ (Quần áo + Giày dép/Phụ kiện) liên kết cùng: ${linkedPartners
            .map((lv) => `${lv.dropCode ? `[${lv.dropCode}] ` : ''}${lv.name}`)
            .join(' + ')}`
        : '';
    const post: ShowbizPhonePost = {
      id: `sb_post_bst_${now}`,
      authorId: 'mc',
      authorName: mc.name,
      authorHandle: mc.handle,
      authorRole: mc.role,
      authorType: 'user',
      verified: true,
      authorAvatarData: mc.avatarData,
      isMc: true,
      content: [
        `🔥 CHÍNH THỨC RA MẮT ${venture.dropCode ? `[${venture.dropCode}] ` : ''}${venture.name.toUpperCase()} — ${economy.companyName}!`,
        lookbookLine,
        itemLines || `Dự án ${getBusinessCategoryLabel(venture.category)} đã chính thức mở bán.`,
        snap.totalBatchQty > 0
          ? `Số lượng giới hạn ${snap.totalBatchQty.toLocaleString('en-US')} sản phẩm (đã chốt ${snap.totalSoldQty.toLocaleString('en-US')} đơn · ${snap.sellThroughPct}%). Anh em ấn tượng mẫu nào nhất?`
          : '',
      ]
        .filter(Boolean)
        .join('\n'),
      ...(imageData ? { imageData, imageUpdatedAt: now } : {}),
      ...(imageThumb ? { coverThumbData: imageThumb } : {}),
      ...(metaCaption ? { imageCaption: metaCaption } : {}),
      imageMeta: combinedMeta,
      locationTag: `${economy.companyName} Studio`,
      hashtags: [
        venture.dropCode ? `#${venture.dropCode.replace(/[^a-zA-Z0-9]/g, '')}` : '#NewDrop',
        `#${(mc.name || 'Wavy').replace(/\s+/g, '')}`,
        ...(linkedPartners.length > 0 ? ['#FullLookbook'] : []),
        '#FashionDrop',
      ],
      likes: linkedPartners.length > 0 ? 7_400 : 1,
      shares: linkedPartners.length > 0 ? 1_450 : 0,
      likedByMc: true,
      sharedByMc: false,
      comments: [],
      createdAt: now,
      storyClockMinutes: stamp.clockMinutes,
      storyDateLabel: stamp.dateLabel,
      storyDayKey: stamp.dayKey,
    };
    void onPublishShowcasePost(post);
    if (linkedPartners.length > 0) {
      const boostIds = new Set([venture.id, ...linkedPartners.map((p) => p.id)]);
      onUpdateEconomy((prev) => ({
        ...prev,
        ventures: prev.ventures.map((vItem) =>
          boostIds.has(vItem.id)
            ? {
                ...vItem,
                aiDemandScore: Math.min(100, (vItem.aiDemandScore ?? 72) + 3),
                updatedAt: now,
              }
            : vItem,
        ),
      }));
    }
    onShowBanner?.(
      linkedPartners.length > 0
        ? `Đã đăng bài MXH Full Lookbook cho "${venture.name}" + ${linkedPartners.map((p) => p.name).join(', ')} (+3 sức mua & tăng độ phủ cho cả 2 dự án)!`
        : `Đã đăng bài giới thiệu "${venture.name}" kèm đầy đủ chi tiết thiết kế lên MXH — fan & NPC sẽ vào bình luận đúng mẫu sản phẩm!`,
      'info',
    );
  };

  const handleSettleVenture = (venture: ShowbizBusinessVenture) => {
    const res = settleShowbizBusinessCycle(state, phone, economy, venture.id);
    if (!res.ok) {
      onShowBanner?.(res.error, 'err');
      return;
    }
    onUpdateEconomy(() => res.nextEconomy);
    onShowBanner?.(
      `Chốt kỳ "${venture.name}": ${formatUsd(res.netUsd, { signed: true })} — ${res.impactNote}.`,
      res.netUsd >= 0 ? 'info' : 'err',
    );
  };

  const handleExitVenture = (venture: ShowbizBusinessVenture) => {
    const res = exitShowbizBusinessVenture(economy, venture.id);
    if (!res.ok) {
      onShowBanner?.(res.error, 'err');
      return;
    }
    onUpdateEconomy(() => res.nextEconomy);
    onShowBanner?.(
      `Đã thoái vốn "${venture.name}", thu hồi ${formatUsd(res.payoutUsd)} về tài khoản.`,
      'info',
    );
  };

  const handleBridgeVenture = (venture: ShowbizBusinessVenture) => {
    const snap = computeVentureFinancialSnapshot(venture);
    const cap = getVentureCapacityInfo(venture);
    const visualSummary = formatVisualImageMetaSummary(venture.imageMeta);
    const linkedPartners = getLinkedVentures(venture, economy.ventures);
    const lookbookBlock =
      linkedPartners.length > 0
        ? `\n🔗 FULL LOOKBOOK ĐỒNG BỘ (Liên kết chéo giữa các BST): Phối nguyên cây cùng ${linkedPartners
            .map((lv) => {
              const sampleNames = (lv.items || [])
                .slice(0, 2)
                .map((x) => x.name)
                .join(', ');
              return `${lv.dropCode ? `[${lv.dropCode}] ` : ''}"${lv.name}"${sampleNames ? ` (${sampleNames})` : ''}`;
            })
            .join(' & ')} — tăng mạnh độ phủ thương hiệu và tỷ lệ chốt đơn cho cả hai dự án.`
        : '';
    const itemsDetail =
      venture.items && venture.items.length > 0
        ? `\nDanh sách mẫu sản phẩm (${cap.usedSlots}/${cap.maxSlots} mẫu · ${cap.usedUnits.toLocaleString('en-US')}/${cap.maxUnits.toLocaleString('en-US')} sp):\n${venture.items
            .map((it) => {
              const m = formatVisualImageMetaSummary(it.imageMeta);
              const originPrefix = it.origin === 'custom_design' ? '[Tự thiết kế] ' : '';
              const reviewNote = it.expertReview
                ? ` · Chuyên gia thẩm định ${it.expertReview.overallScore}/100 (Hạng ${it.expertReview.grade})`
                : '';
              const matBits = [it.material, it.colorPattern, it.styleVibe].filter(Boolean).join(' / ');
              return `- ${originPrefix}${it.name} (${SHOWBIZ_FASHION_LINE_LABELS[it.productType]}${it.subStyle ? `/${it.subStyle}` : ''}) · Giá bán ${formatUsd(it.unitPriceUsd)} · Đã bán ${it.soldQty}/${it.batchQty}${matBits ? ` · Thiết kế: ${matBits}` : m ? ` · Ngoại hình/chi tiết: ${m}` : ''}${reviewNote}`;
            })
            .join('\n')}`
        : '';
    onBridgeToStory(
      `[Cập nhật từ Điện thoại Showbiz — Công ty & Dự án ${venture.dropCode ? `[${venture.dropCode}]` : ''}]\nDự án/BST "${venture.name}" (${getBusinessCategoryLabel(venture.category)}${venture.fashionLine ? ` — ${SHOWBIZ_FASHION_LINE_LABELS[venture.fashionLine]}` : ''}) thuộc ${venture.account === 'company' ? economy.companyName : mc.name}.${visualSummary ? `\nNhận diện thiết kế tổng thể: ${visualSummary}.` : ''}${lookbookBlock}${itemsDetail}\nTài chính hiện tại: Định giá ${formatUsd(venture.valuationUsd)}, Doanh thu thực tế ${formatUsd(snap.actualGrossRevenueUsd)}${snap.projectedGrossRevenueUsd > 0 ? ` / Dự kiến ${formatUsd(snap.projectedGrossRevenueUsd)}` : ''}, Lãi/lỗ ròng ${formatUsd(venture.totalProfitUsd, { signed: true })}${snap.totalBatchQty > 0 ? `, Tiến độ bán ${snap.totalSoldQty}/${snap.totalBatchQty} sp (${snap.sellThroughPct}%)` : ''}.${venture.lastStoryImpact ? `\nGhi nhận gần nhất: ${venture.lastStoryImpact}.` : ''}\nHãy đưa sản phẩm/BST này vào mạch truyện hiện tại và để NPC/fan nhận xét đúng tên mẫu, chất liệu, kiểu dáng, màu sắc, điểm chuyên gia và chi tiết thiết kế.`,
    );
  };

  const buildRealEstateStoryPrompt = (params: {
    name: string;
    propertyTypeLabel: string;
    location: string;
    country?: string;
    city?: string;
    priceUsd: number;
    monthlyIncomeUsd?: number;
    highlights?: string[];
    actionKind: 'bought_direct' | 'bought_lawyer' | 'delegate_negotiate' | 'owned_context' | 'owned_lawyer';
    lawyerName?: string;
    lawyerNote?: string;
  }) => {
    const countryLine = [params.city, params.country].filter(Boolean).join(', ') || params.location;
    const hlLine =
      params.highlights && params.highlights.length > 0
        ? `\n- Đặc điểm nổi bật: ${params.highlights.join(' · ')}`
        : '';
    const rentLine =
      params.monthlyIncomeUsd && params.monthlyIncomeUsd > 0
        ? ` · Dòng tiền cho thuê ~${formatUsd(params.monthlyIncomeUsd)}/tháng`
        : '';
    const counsel = (params.lawyerName || 'Luật sư đại diện').trim();
    const noteText =
      params.lawyerNote?.trim() ||
      'thẩm định pháp lý, đàm phán kín, ký quỹ thanh toán và hoàn tất thủ tục chuyển nhượng bảo mật';

    if (params.actionKind === 'bought_lawyer') {
      return `[Giao dịch BĐS qua Ủy quyền Luật sư — Điện thoại Showbiz]\n${mc.name} vừa gửi văn bản ủy quyền cho ${counsel} đại diện hoàn tất thương vụ mua bất động sản "${params.name}" (${params.propertyTypeLabel}).\n- Khu vực / Quốc gia: ${params.location} (${countryLine})\n- Mức giá chốt giao dịch: ${formatUsd(params.priceUsd)} (thanh toán từ ${accountMode === 'company' ? 'Quỹ công ty' : 'Tài khoản cá nhân'}${rentLine})${hlLine}\n- Nội dung ủy quyền luật sư: ${noteText}.\nHãy triển khai mạch truyện khớp với thương vụ mua BĐS kín đáo qua luật sư này (báo cáo tiến độ từ luật sư, ký giấy ủy quyền/chuyển khoản, bảo mật thông tin với truyền thông/paparazzi hoặc chuẩn bị bàn giao chìa khóa).`;
    }
    if (params.actionKind === 'bought_direct') {
      return `[Giao dịch Mua Bất động sản — Điện thoại Showbiz]\n${mc.name} vừa chính thức chốt mua bất động sản "${params.name}" (${params.propertyTypeLabel}).\n- Khu vực / Quốc gia: ${params.location} (${countryLine})\n- Mức giá giao dịch: ${formatUsd(params.priceUsd)} (${accountMode === 'company' ? 'Quỹ công ty' : 'Tài khoản cá nhân'}${rentLine})${hlLine}\nHãy đưa sự kiện sở hữu bất động sản này vào diễn biến hiện tại một cách tự nhiên (nhận bàn giao, tham quan tư dinh, phản ứng của ekip hoặc người thân quen).`;
    }
    if (params.actionKind === 'delegate_negotiate') {
      return `[Gửi Ủy quyền Luật sư Thẩm định & Đàm phán BĐS — Điện thoại Showbiz]\n${mc.name} vừa liên hệ và gửi ủy quyền cho ${counsel} tiến hành khảo sát, thẩm định pháp lý và đàm phán kín thương vụ mua "${params.name}" (${params.propertyTypeLabel}).\n- Khu vực / Quốc gia: ${params.location} (${countryLine})\n- Giá chào thị trường: ${formatUsd(params.priceUsd)}${hlLine}\n- Yêu cầu ủy quyền: ${noteText} (mua từ xa / giữ kín danh tính chủ sở hữu).\nHãy triển khai phản hồi của luật sư, quá trình đàm phán/kiểm tra hồ sơ pháp lý hoặc lịch xem nhà riêng tư phù hợp mạch truyện hiện tại.`;
    }
    if (params.actionKind === 'owned_lawyer') {
      return `[Ủy quyền Luật sư Xử lý Pháp lý / Quản lý BĐS — Điện thoại Showbiz]\n${mc.name} gửi yêu cầu ủy quyền cho ${counsel} đại diện xử lý thủ tục pháp lý, bảo mật thông tin sở hữu, quản lý vận hành hoặc làm việc với đối tác liên quan đến tư dinh "${params.name}" tại ${params.location} (${countryLine} · Định giá ${formatUsd(params.priceUsd)}).\n- Ghi chú ủy quyền: ${noteText}.\nHãy triển khai diễn biến xử lý ủy quyền này trong mạch truyện hiện tại.`;
    }
    return `[Cập nhật từ Showbiz Phone — Tài sản BĐS]\n${mc.name} đang sở hữu "${params.name}" (${params.propertyTypeLabel}) tại ${params.location} (${countryLine} · Định giá thị trường ${formatUsd(params.priceUsd)}${rentLine}). Hãy lồng ghép bối cảnh lưu trú, sinh hoạt hoặc tiếp khách liên quan đến bất động sản này vào mạch truyện hiện tại một cách tự nhiên.`;
  };

  const getPropertyTypeLabel = (type: PersonalRealEstateItem['propertyType']): string => {
    switch (type) {
      case 'villa':
        return 'Dinh thự / Biệt thự';
      case 'penthouse':
        return 'Penthouse';
      case 'studio_building':
        return 'Tòa nhà Studio';
      case 'commercial':
        return 'Thương mại / Flagship';
      case 'land':
        return 'Quỹ đất';
      default:
        return 'Căn hộ hạng sang';
    }
  };

  const handleBuyMarketRealEstate = (
    item: (typeof SHOWBIZ_REAL_ESTATE_MARKET)[number],
    options?: {
      mode?: 'direct' | 'lawyer';
      bridgeToStory?: boolean;
      lawyerName?: string;
      lawyerNote?: string;
    },
  ) => {
    const useLawyer = options?.mode === 'lawyer';
    const lawyerTitle = (options?.lawyerName || reLawyerName || 'Luật sư đại diện').trim();
    const combinedLawyerNote = useLawyer
      ? `${lawyerTitle}: ${(options?.lawyerNote || reLawyerNote).trim()}`
      : undefined;

    const res = buyShowbizRealEstate(
      economy,
      {
        name: item.name,
        propertyType: item.propertyType,
        location: item.location,
        country: item.country,
        city: item.city,
        regionTag: item.regionTag,
        priceUsd: item.marketPriceUsd,
        monthlyIncomeUsd: item.monthlyIncomeUsd,
        note: item.note,
        lawyerDelegated: useLawyer,
        lawyerNote: combinedLawyerNote,
      },
      accountMode,
    );
    if (!res.ok || !res.nextEconomy) {
      onShowBanner?.(res.error || 'Không thể mua BĐS.', 'err');
      return;
    }
    onUpdateEconomy(() => res.nextEconomy!);
    setActiveReDealId(null);
    setShowReMarket(false);
    onShowBanner?.(
      useLawyer
        ? `Đã ủy quyền ${lawyerTitle} chốt mua "${item.name}" (${formatUsd(item.marketPriceUsd)}).`
        : `Đã mua BĐS "${item.name}" (${formatUsd(item.marketPriceUsd)}).`,
      'info',
    );
    if (options?.bridgeToStory) {
      onBridgeToStory(
        buildRealEstateStoryPrompt({
          name: item.name,
          propertyTypeLabel: getPropertyTypeLabel(item.propertyType),
          location: item.location,
          country: item.country,
          city: item.city,
          priceUsd: item.marketPriceUsd,
          monthlyIncomeUsd: item.monthlyIncomeUsd,
          highlights: item.highlights,
          actionKind: useLawyer ? 'bought_lawyer' : 'bought_direct',
          lawyerName: lawyerTitle,
          lawyerNote: options?.lawyerNote || reLawyerNote,
        }),
      );
    }
  };

  const handleSellRealEstate = (prop: PersonalRealEstateItem) => {
    const res = sellShowbizRealEstate(economy, prop.id, accountMode);
    if (!res.ok || !res.nextEconomy) {
      onShowBanner?.(res.error || 'Không thể bán BĐS.', 'err');
      return;
    }
    onUpdateEconomy(() => res.nextEconomy!);
    onShowBanner?.(
      `Đã bán "${prop.name}", thu về ${formatUsd(res.proceedsUsd || 0)}.`,
      'info',
    );
  };

  const handleBuyMarketCar = (
    car: (typeof SHOWBIZ_GARAGE_MARKET)[number],
  ) => {
    const res = buyShowbizGarageVehicle(
      economy,
      {
        name: car.name,
        brand: car.brand,
        vehicleType: car.vehicleType,
        priceUsd: car.marketPriceUsd,
        color: car.color,
        note: car.note,
      },
      accountMode,
    );
    if (!res.ok || !res.nextEconomy) {
      onShowBanner?.(res.error || 'Không thể mua xe.', 'err');
      return;
    }
    onUpdateEconomy(() => res.nextEconomy!);
    setShowCarMarket(false);
    onShowBanner?.(
      `Đã đưa "${car.name}" vào Garage (${formatUsd(car.marketPriceUsd)}).`,
      'info',
    );
  };

  const handleSellCar = (car: PersonalGarageVehicle) => {
    const res = sellShowbizGarageVehicle(economy, car.id, accountMode);
    if (!res.ok || !res.nextEconomy) {
      onShowBanner?.(res.error || 'Không thể bán xe.', 'err');
      return;
    }
    onUpdateEconomy(() => res.nextEconomy!);
    onShowBanner?.(
      `Đã bán "${car.name}", thu về ${formatUsd(res.proceedsUsd || 0)} (giá thị trường).`,
      'info',
    );
  };

  const handleTriggerAssetPhoto = (
    kind: 'realestate' | 'garage' | 'equipment',
    id: string,
  ) => {
    pendingImageTargetRef.current = { kind, id };
    assetImageInputRef.current?.click();
  };

  const handleAssetPhotoFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const target = pendingImageTargetRef.current;
    pendingImageTargetRef.current = null;
    if (!file || !target) return;
    try {
      const compressed = await compressAssetThumbnail(file);
      onUpdateEconomy((prev) =>
        updateShowbizAssetImage(prev, target.kind, target.id, compressed),
      );
      onShowBanner?.('Đã lưu ảnh minh họa siêu nhẹ cho tài sản.', 'info');
    } catch {
      onShowBanner?.('Không thể xử lý ảnh này. Hãy chọn tệp JPG/PNG hợp lệ.', 'err');
    }
  };

  const handleRemoveAssetPhoto = (
    kind: 'realestate' | 'garage' | 'equipment',
    id: string,
  ) => {
    onUpdateEconomy((prev) => updateShowbizAssetImage(prev, kind, id, undefined));
  };

  const handleBuyMarketStudio = (
    item: (typeof SHOWBIZ_STUDIO_EQUIPMENT_MARKET)[number],
  ) => {
    const res = buyShowbizStudioEquipment(
      economy,
      {
        name: item.name,
        category: item.category,
        priceUsd: item.marketPriceUsd,
        note: item.note,
        slotType: item.slotType,
        audioQualityBonus: item.audioQualityBonus,
        mixBonus: item.mixBonus,
        masterBonus: item.masterBonus,
        arrangementBonus: item.arrangementBonus,
        equippedInStudio: false,
      },
      accountMode,
    );
    if (!res.ok || !res.nextEconomy) {
      onShowBanner?.(res.error || 'Không đủ số dư để mua thiết bị/studio.', 'err');
      return;
    }
    onUpdateEconomy(() => res.nextEconomy!);
    setStudioRoomOpen(true);
    onShowBanner?.(
      `Đã mua "${item.name}" — trừ đúng ${formatUsd(item.marketPriceUsd)} (còn ${formatUsd(res.remainingBalanceUsd ?? 0)}). Mở Phòng thu Studio để bấm lắp đặt!`,
      'info',
    );
  };

  const handleToggleEquipStudioGear = (eq: PersonalStudioEquipmentItem) => {
    const meta = inferStudioGearMetadata(eq);
    const willEquip = !meta.isEquipped;
    onUpdateEconomy((prev) => toggleStudioEquipmentEquipped(prev, eq.id, willEquip));
    onShowBanner?.(
      willEquip
        ? `Đã lắp "${eq.name}" vào Phòng thu (+${formatUsd(eq.estimatedValueUsd)}, +${meta.audioQualityBonus} điểm âm thanh).`
        : `Đã tháo "${eq.name}" khỏi Phòng thu về kho thiết bị.`,
      'info',
    );
  };

  const handleSaveStudioName = () => {
    onUpdateEconomy((prev) => renameShowbizStudio(prev, studioNameDraft));
    setEditingStudioName(false);
    onShowBanner?.('Đã cập nhật tên Phòng thu Studio.', 'info');
  };

  const handlePickWavCover = async (file: File) => {
    const res = await compressMusicCoverBundle(file);
    if (!res.ok || !res.coverAvatarData) {
      onShowBanner?.(res.error || 'Không thể nén ảnh bìa bản thu.', 'err');
      return;
    }
    setWavCoverAvatar(res.coverAvatarData);
    setWavCoverThumb(res.coverThumbData || res.coverAvatarData);
    onShowBanner?.(
      `Đã gắn ảnh bìa bản thu + thumbnail nhẹ (~${res.approxKb || 14} KB).`,
      'info',
    );
  };

  const handleCreateStudioWav = () => {
    if (!wavTitle.trim()) {
      onShowBanner?.('Hãy nhập tên bản thu âm trước khi xuất file .wav.', 'err');
      return;
    }
    const clock = state.memory?.storyClock;
    const storyTimeLabel = clock
      ? `${String(clock.hour).padStart(2, '0')}:${String(clock.minute).padStart(2, '0')} · ${clock.day}/${clock.month}/${clock.year}`
      : undefined;
    const res = createShowbizStudioWavFile(economy, {
      title: wavTitle,
      genre: wavGenre,
      lyrics: wavLyrics,
      durationMinutes: wavDurationMinutes,
      storyTimeLabel,
      mixStatus: wavDoMix ? 'mixed' : 'raw',
      masterStatus: wavDoMaster ? 'mastered' : 'unmastered',
      arrangementStatus: wavDoArrange ? 'arranged' : 'draft',
      arrangementNote: wavArrangementNote,
      coverAvatarData: wavCoverAvatar,
      coverThumbData: wavCoverThumb,
      coverDescription: wavCoverDesc,
      featuringArtist: wavFeaturingArtist,
      featuringRole: wavFeaturingRole,
      bridgedToStory: wavBridgeToStory,
    });
    if (!res.ok) {
      onShowBanner?.(res.error, 'err');
      return;
    }
    onUpdateEconomy(() => res.nextEconomy);
    if (onAdvanceStoryClock && wavDurationMinutes > 0) {
      onAdvanceStoryClock(wavDurationMinutes);
    }
    const wav = res.wavFile;
    if (wavBridgeToStory) {
      const stagesDone = [
        'Thu âm vocal/nhạc cụ',
        wav.arrangementStatus === 'arranged' ? 'Phối khí hoàn chỉnh' : 'Dựng beat nháp',
        wav.mixStatus === 'mixed' ? 'Mix cân bằng âm sắc' : 'Chưa mix',
        wav.masterStatus === 'mastered' ? 'Master xuất chuẩn phát hành' : 'Chưa master',
      ].join(' → ');
      const gearText =
        wav.equippedGearNames && wav.equippedGearNames.length > 0
          ? wav.equippedGearNames.slice(0, 5).join(', ')
          : 'dàn thu cơ bản tại phòng thu';
      const featText = wav.featuringArtist
        ? ` (ft. ${wav.featuringArtist}${wav.featuringRole ? ` · ${wav.featuringRole}` : ''})`
        : '';
      const coverText = wav.coverDescription?.trim()
        ? `Ảnh bìa thật (giữ đúng, không bịa khác): ${wav.coverDescription.trim()}\n`
        : '';
      onBridgeToStory(
        `[Lượt Truyện Phòng Thu Studio — Thu âm · Mix · Master · Xuất ${wav.fileName}]\n` +
          `${mc.name} dành ${wav.durationLabel} trong "${wav.studioNameSnapshot || studioMetrics.studioName}" (trị giá ${formatUsd(wav.studioValueAtRecordUsd || studioMetrics.studioValueUsd)}, thiết bị đang lắp: ${gearText}) để thực hiện ca khúc "${wav.title}"${featText} (${wav.genre}).\n` +
          `Quy trình hoàn thiện: ${stagesDone}.${wav.arrangementNote ? ` Ghi chú phối khí: ${wav.arrangementNote}.` : ''}\n` +
          coverText +
          `Kết quả: Xuất thành công file ${wav.fileName} đạt chất lượng âm thanh ${wav.audioQualityScore}/100.\n` +
          (wav.lyrics?.trim()
            ? `TOÀN BỘ LỜI BÀI HÁT (FULL LYRICS — BẮT BUỘC trích nguyên văn từng cụm 2–4 câu / 4 bar trước khi nhận xét):\n${wav.lyrics.trim()}\n`
            : '') +
          `Hãy viết 1 lượt truyện sống động miêu tả quá trình thu âm, điều chỉnh vocal trên micro, phối khí, mix & master và cảm xúc khi nghe lại file ${wav.fileName} hoàn chỉnh. Khi miêu tả đoạn hát/rap hoặc NPC nghe thử, BẮT BUỘC trích nguyên văn từng cụm 2–4 câu (4 bar, trong ngoặc kép hoặc blockquote \`> ...\`) từ Full Lyrics ở trên ngay trước khi nhân vật bình phẩm (lặp qua 2–3 đoạn đắt giá; CẤM tóm tắt chung chung không trích lời và KHÔNG yêu cầu người chơi dán lại lyric).`,
      );
    }
    setWavTitle('');
    setWavLyrics('');
    setWavArrangementNote('');
    setWavCoverAvatar(undefined);
    setWavCoverThumb(undefined);
    setWavCoverDesc('');
    setWavFeaturingArtist('');
    setWavFeaturingRole('');
    setRecordDrawerOpen(false);
    setExpandedWavId(wav.id);
    onShowBanner?.(
      `Đã xuất file ${wav.fileName} (${wav.audioQualityScore}/100 điểm âm thanh · ${wav.durationLabel}) vào Phòng thu Studio.`,
      'info',
    );
  };

  const handleToggleWavStage = (
    wav: ShowbizStudioWavFile,
    stage: 'mix' | 'master' | 'arrange',
  ) => {
    onUpdateEconomy((prev) =>
      updateShowbizStudioWavFile(prev, wav.id, {
        ...(stage === 'mix'
          ? { mixStatus: wav.mixStatus === 'mixed' ? 'raw' : 'mixed' }
          : {}),
        ...(stage === 'master'
          ? {
              masterStatus:
                wav.masterStatus === 'mastered' ? 'unmastered' : 'mastered',
            }
          : {}),
        ...(stage === 'arrange'
          ? {
              arrangementStatus:
                wav.arrangementStatus === 'arranged' ? 'draft' : 'arranged',
            }
          : {}),
      }),
    );
  };

  const handleSellEquipment = (eq: PersonalStudioEquipmentItem) => {
    const res = sellShowbizStudioEquipment(economy, eq.id, accountMode);
    if (!res.ok || !res.nextEconomy) {
      onShowBanner?.(res.error || 'Không thể thanh lý mục này.', 'err');
      return;
    }
    onUpdateEconomy(() => res.nextEconomy!);
    onShowBanner?.(
      `Đã thanh lý "${eq.name}", thu về ${formatUsd(res.proceedsUsd || 0)} vào ${accountMode === 'company' ? 'Quỹ công ty' : 'TK Cá nhân'}.`,
      'info',
    );
  };

  const handleAddEquipment = () => {
    if (!newEqName.trim()) {
      onShowBanner?.('Nhập tên thiết bị, phòng thu hoặc catalog bản quyền.', 'err');
      return;
    }
    if (newEqPurchaseReal && newEqValue > 0) {
      const res = buyShowbizStudioEquipment(
        economy,
        {
          name: newEqName,
          category: newEqCat,
          priceUsd: newEqValue,
          equippedInStudio: false,
        },
        accountMode,
      );
      if (!res.ok || !res.nextEconomy) {
        onShowBanner?.(res.error || 'Số dư không đủ để mua mới.', 'err');
        return;
      }
      onUpdateEconomy(() => res.nextEconomy!);
      setNewEqName('');
      setNewEqValue(15000);
      setStudioRoomOpen(true);
      onShowBanner?.(
        `Đã mua "${newEqName.trim()}" — trừ đúng ${formatUsd(newEqValue)} (còn ${formatUsd(res.remainingBalanceUsd ?? 0)}).`,
        'info',
      );
      return;
    }
    onUpdateEconomy((prev) =>
      addPersonalEquipmentItem(prev, {
        name: newEqName,
        category: newEqCat,
        estimatedValueUsd: newEqValue || 0,
      }),
    );
    setNewEqName('');
    setNewEqValue(15000);
    onShowBanner?.('Đã ghi nhận tài sản Studio / Thiết bị có sẵn vào kho.', 'info');
  };

  return (
    <div className="space-y-2.5">
      <input
        ref={assetImageInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleAssetPhotoFileChange(e)}
        className="hidden"
      />
      {/* Compact iOS Bank Card (Personal / Company Toggle + Net Worth Strip) */}
      <div
        className={`relative overflow-hidden rounded-2xl border p-3 shadow-md ${
          accountMode === 'company'
            ? 'border-amber-400/25 bg-gradient-to-br from-[#1f1b14] via-[#171923] to-[#0f172a]'
            : 'border-sky-400/25 bg-gradient-to-br from-[#0e1f3d] via-[#111c33] to-[#0b1220]'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-black/35 p-0.5 ring-1 ring-inset ring-white/[0.08]">
            <button
              type="button"
              onClick={() => setAccountMode('personal')}
              className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold transition-colors ${
                accountMode === 'personal'
                  ? 'bg-sky-500/28 text-sky-50 ring-1 ring-inset ring-sky-400/45'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Wallet className="h-3 w-3 shrink-0" />
              <span>Cá nhân</span>
            </button>
            <button
              type="button"
              onClick={() => setAccountMode('company')}
              className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold transition-colors ${
                accountMode === 'company'
                  ? 'bg-amber-500/28 text-amber-50 ring-1 ring-inset ring-amber-400/45'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Building2 className="h-3 w-3 shrink-0" />
              <span>Công ty</span>
            </button>
          </div>

          <div className="flex items-center gap-1 text-[10.5px] font-medium text-slate-300 tabular-nums">
            <CreditCard className="h-3 w-3 text-slate-400" />
            <span>•••• {economy.bankCardLast4}</span>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <div className="min-w-0">
            <div className="truncate text-[10.5px] font-medium text-slate-400">
              {accountMode === 'company'
                ? companyFounded
                  ? `Doanh nghiệp · ${economy.companyName}${economy.companyTicker ? ` (${economy.companyTicker})` : ''}`
                  : 'Doanh nghiệp · Chưa thành lập công ty'
                : `Tài khoản chính · ${mc.name}`}
            </div>
            <div className="text-xl font-bold tracking-tight text-white tabular-nums sm:text-2xl">
              {formatUsd(activeBalance)}
            </div>
          </div>
          <div className="text-[11px] font-medium text-slate-300/85 tabular-nums">
            ≈ {formatVndApprox(activeBalance)}
          </div>
        </div>

        {/* Compact Net Worth Breakdown */}
        <div className="mt-2.5 grid grid-cols-2 gap-x-2.5 gap-y-1.5 border-t border-white/[0.08] pt-2 sm:grid-cols-4">
          <button
            type="button"
            onClick={() => {
              setInnerTab('assets');
              setAssetSubView('overview');
            }}
            className="min-w-0 rounded-lg text-left transition-opacity hover:opacity-85"
            title="Xem biểu đồ tăng trưởng tài sản ròng"
          >
            <div className="truncate text-[10px] text-slate-400">
              Tài sản ròng · Biểu đồ
            </div>
            <div className="truncate text-[11.5px] font-bold text-emerald-300 tabular-nums">
              {formatUsd(netWorth.totalNetWorthUsd, { compact: true })}
            </div>
          </button>
          <div className="min-w-0">
            <div className="truncate text-[10px] text-slate-400">BĐS · Garage</div>
            <div className="truncate text-[11.5px] font-bold text-violet-200 tabular-nums">
              {formatUsd(netWorth.personalAssetsValueUsd, { compact: true })}
            </div>
          </div>
          <div className="min-w-0">
            <div className="truncate text-[10px] text-slate-400">Cổ phiếu · Coin</div>
            <div className="truncate text-[11.5px] font-bold text-sky-200 tabular-nums">
              {formatUsd(netWorth.portfolioValueUsd, { compact: true })}
            </div>
          </div>
          <div className="min-w-0">
            <div className="truncate text-[10px] text-slate-400">Dự án KD</div>
            <div className="truncate text-[11.5px] font-bold text-amber-200 tabular-nums">
              {formatUsd(netWorth.businessEquityUsd, { compact: true })}
            </div>
          </div>
        </div>

        {(onOpenContracts || (companyFounded && onOpenStocks)) && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-2 text-[11px]">
            {onOpenContracts && (
              <button
                type="button"
                onClick={onOpenContracts}
                className="inline-flex items-center gap-1.5 font-semibold text-sky-300 transition-colors hover:text-sky-200"
              >
                <FileSignature className="h-3.5 w-3.5 shrink-0" />
                <span className="tabular-nums">
                  Hợp đồng: {activeContractsCount} hiệu lực
                  {pendingOffersCount > 0 ? ` · ${pendingOffersCount} lời mời mới` : ''}
                </span>
              </button>
            )}
            {companyFounded && onOpenStocks && (
              <button
                type="button"
                onClick={onOpenStocks}
                className="inline-flex items-center gap-1 font-semibold text-amber-300 transition-colors hover:text-amber-200"
              >
                <TrendingUp className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {companyIsPublicListed
                    ? `Cổ phiếu ${economy.companyTicker || 'IPO'} (Đã lên sàn)`
                    : `Sàn Chứng khoán · ${economy.companyTicker || 'Private'} (Chưa IPO)`}
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Private Company Valuation, Fundraising, Dividend & IPO Registration Panel */}
      {accountMode === 'company' && companyFounded && (
        <div className="space-y-2.5 rounded-2xl border border-indigo-400/25 bg-[#10182b]/95 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-100">
                <Building2 className="h-3.5 w-3.5 shrink-0 text-indigo-300" />
                <span className="truncate">
                  {economy.companyName} ({economy.companyTicker || 'CO'})
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[9.5px] font-bold border ${
                    companyIsPublicListed
                      ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                      : 'bg-indigo-500/20 border-indigo-400/40 text-indigo-200'
                  }`}
                >
                  {companyIsPublicListed ? 'Đã IPO Công khai' : 'Công ty Tư nhân'}
                </span>
              </div>
              <div className="mt-0.5 text-[10.5px] text-slate-400">
                {COMPANY_INDUSTRY_LABELS[economy.companyIndustry || 'record_label']} · Main sở hữu{' '}
                <strong className="text-slate-200">
                  {economy.companyFounderEquityPct ?? 100}%
                </strong>{' '}
                cổ phần sáng lập
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setInnerTab('flagships')}
                className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-lg bg-amber-500/18 px-2.5 text-[10.5px] font-bold text-amber-200 ring-1 ring-inset ring-amber-400/35 hover:bg-amber-500/28 whitespace-nowrap"
              >
                <Store className="h-3 w-3 shrink-0" />
                <span>Flagship ({(economy.flagshipStores || []).length}/5)</span>
              </button>
              <button
                type="button"
                onClick={handleClaimPrivateDividend}
                className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-lg bg-emerald-500/18 px-2.5 text-[10.5px] font-bold text-emerald-200 ring-1 ring-inset ring-emerald-400/35 hover:bg-emerald-500/28 whitespace-nowrap"
              >
                <Sparkles className="h-3 w-3 shrink-0" />
                <span>Chia lợi nhuận định kỳ</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#090f1d] p-2.5 ring-1 ring-white/[0.06]">
            <div className="min-w-0">
              <div className="text-[9.5px] text-slate-400">Định giá nội bộ</div>
              <div className="truncate text-xs font-bold text-indigo-200 tabular-nums">
                {formatUsd(ipoStatus.valuationUsd, { compact: true })}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[9.5px] text-slate-400">Quỹ tiền mặt Cty</div>
              <div className="truncate text-xs font-bold text-emerald-300 tabular-nums">
                {formatUsd(economy.companyBalanceUsd, { compact: true })}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[9.5px] text-slate-400">Cổ phần của Main</div>
              <div className="truncate text-xs font-bold text-amber-200 tabular-nums">
                {formatUsd(
                  companyIsPublicListed
                    ? netWorth.portfolioValueUsd
                    : netWorth.founderEquityValueUsd,
                  { compact: true },
                )}
              </div>
            </div>
          </div>

          {!companyIsPublicListed && (
            <>
              {/* Private Fundraising Rounds */}
              <div className="space-y-1.5">
                <div className="text-[10.5px] font-semibold text-slate-300">
                  Gọi vốn tư nhân (Bơm tiền mặt trực tiếp vào Quỹ công ty đổi % cổ phần)
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['seed', 'Seed'],
                      ['series_a', 'Series A'],
                      ['series_b', 'Series B'],
                    ] as const
                  ).map(([stageKey, stageTitle]) => {
                    const done = (economy.companyFundingRounds || []).some(
                      (r) => r.stage === stageKey,
                    );
                    return (
                      <button
                        key={stageKey}
                        type="button"
                        disabled={done}
                        onClick={() => handleRaisePrivateFunding(stageKey)}
                        className={`min-h-[32px] rounded-lg px-2 text-[10.5px] font-bold border transition-colors ${
                          done
                            ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300/80 cursor-default'
                            : 'bg-indigo-500/18 border-indigo-400/40 text-indigo-100 hover:bg-indigo-500/30'
                        }`}
                      >
                        {done ? `✓ ${stageTitle}` : `Gọi vốn ${stageTitle}`}
                      </button>
                    );
                  })}
                </div>
                {(economy.companyFundingRounds || []).length > 0 && (
                  <div className="flex flex-wrap gap-1 text-[10px] text-slate-400">
                    {(economy.companyFundingRounds || []).map((r) => (
                      <span
                        key={r.id}
                        className="rounded bg-white/[0.04] px-1.5 py-0.5 border border-white/[0.06]"
                      >
                        {r.stageLabel}: +{formatUsd(r.raisedUsd, { compact: true })} ({r.equitySoldPct}% · {r.investorName})
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* IPO Readiness Checklist & Registration Button */}
              <div className="space-y-2 rounded-xl border border-amber-400/20 bg-amber-500/[0.05] p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-amber-200">
                    Lộ trình Đăng ký IPO lên sàn chứng khoán
                  </span>
                  <span className="text-[10px] font-semibold text-slate-300">
                    {ipoStatus.eligible ? 'Đã đủ điều kiện!' : 'Chưa đủ cột mốc'}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-3 text-[10px]">
                  <div
                    className={`rounded-lg px-2 py-1 border ${
                      ipoStatus.valuationUsd >= ipoStatus.minValuationUsd
                        ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                        : 'bg-[#090f1d] border-white/[0.06] text-slate-400'
                    }`}
                  >
                    {ipoStatus.valuationUsd >= ipoStatus.minValuationUsd ? '✓' : '○'} Định giá ≥ $100M (
                    {formatUsd(ipoStatus.valuationUsd, { compact: true })})
                  </div>
                  <div
                    className={`rounded-lg px-2 py-1 border ${
                      ipoStatus.companyCashUsd >= ipoStatus.minCashUsd
                        ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                        : 'bg-[#090f1d] border-white/[0.06] text-slate-400'
                    }`}
                  >
                    {ipoStatus.companyCashUsd >= ipoStatus.minCashUsd ? '✓' : '○'} Quỹ tiền mặt ≥ $5M (
                    {formatUsd(ipoStatus.companyCashUsd, { compact: true })})
                  </div>
                  <div
                    className={`rounded-lg px-2 py-1 border ${
                      ipoStatus.hitCount >= ipoStatus.minHits
                        ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                        : 'bg-[#090f1d] border-white/[0.06] text-slate-400'
                    }`}
                  >
                    {ipoStatus.hitCount >= ipoStatus.minHits ? '✓' : '○'} Hit/Dự án ≥ {ipoStatus.minHits} ({ipoStatus.hitCount}/{ipoStatus.minHits})
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!ipoStatus.eligible}
                  onClick={handleRegisterIpo}
                  className={`flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors ${
                    ipoStatus.eligible
                      ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 shadow-lg shadow-amber-500/20'
                      : 'bg-slate-800/80 text-slate-500 border border-white/[0.06] cursor-not-allowed'
                  }`}
                >
                  <TrendingUp className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {ipoStatus.eligible
                      ? `Đăng ký IPO lên sàn chứng khoán (${economy.companyTicker || 'IPO'})`
                      : 'Hoàn thành 3 cột mốc để mở khóa Đăng ký IPO'}
                  </span>
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Company Founding Panel when switching to Company mode before founding */}
      {accountMode === 'company' && !companyFounded && (
        <div className="space-y-2.5 rounded-2xl border border-amber-400/25 bg-[#11192a]/95 p-3">
          <div className="flex items-start gap-2">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-amber-200">
                Chưa thành lập công ty riêng
              </div>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-300">
                Khi bạn thành lập công ty tại đây, doanh nghiệp sẽ khởi chạy dưới mô hình{' '}
                <strong className="text-indigo-200">Công ty Tư nhân (chưa IPO)</strong> với định giá nội bộ riêng, gọi vốn tư nhân Seed/Series A/B và chỉ lên sàn chứng khoán khi bạn chủ động đăng ký IPO.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              type="text"
              value={companyNameDraft}
              onChange={(e) => {
                const val = e.target.value;
                setCompanyNameDraft(val);
                if (!companyTickerDraft) {
                  setCompanyTickerDraft(makeCompanyTicker(val).ticker);
                }
              }}
              placeholder={`Tên công ty (VD: ${defaultCompanyMeta.companyName})`}
              className="min-h-[38px] w-full rounded-xl bg-[#090f1d] px-3 text-xs text-slate-100 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.1] focus:outline-none focus:ring-amber-400/50 sm:col-span-2"
            />
            <input
              type="text"
              value={companyTickerDraft}
              onChange={(e) =>
                setCompanyTickerDraft(
                  e.target.value
                    .toUpperCase()
                    .replace(/[^A-Z0-9]/g, '')
                    .slice(0, 6),
                )
              }
              placeholder={`Mã CK (VD: ${defaultCompanyMeta.ticker})`}
              className="min-h-[38px] w-full rounded-xl bg-[#090f1d] px-3 text-xs font-bold uppercase tracking-wide text-amber-100 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.1] focus:outline-none focus:ring-amber-400/50"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-[160px] flex-1">
              <CurrencyInput
                value={companySeedDraft}
                onChangeValue={setCompanySeedDraft}
                placeholder="Góp vốn ban đầu từ Cá nhân (tùy chọn, USD)"
                className="min-h-[38px] w-full rounded-xl bg-[#090f1d] px-3 text-xs font-semibold text-slate-100 tabular-nums placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.1] focus:outline-none focus:ring-amber-400/50"
              />
            </div>
            <button
              type="button"
              onClick={() => handleFoundCompany(false)}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-amber-500/24 px-3.5 text-xs font-bold text-amber-50 ring-1 ring-inset ring-amber-400/45 transition-colors hover:bg-amber-500/34 whitespace-nowrap"
            >
              <Building2 className="h-3.5 w-3.5 shrink-0" />
              <span>Thành lập công ty</span>
            </button>
            <button
              type="button"
              onClick={() => handleFoundCompany(true)}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500/20 px-3 text-xs font-semibold text-emerald-100 ring-1 ring-inset ring-emerald-400/35 transition-colors hover:bg-emerald-500/30 whitespace-nowrap"
            >
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
              <span>Lập &amp; đưa vào truyện</span>
            </button>
          </div>
        </div>
      )}

      {/* Compact Quick Banking Actions */}
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => {
            setTemplatesExpanded(false);
            setDrawer((d) => (d === 'new_venture' ? 'none' : 'new_venture'));
          }}
          className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold ring-1 ring-inset transition-colors ${
            drawer === 'new_venture'
              ? 'bg-emerald-500/24 text-emerald-100 ring-emerald-400/45'
              : 'bg-[#11192a] text-slate-200 ring-white/[0.08] hover:bg-[#17233a]'
          }`}
        >
          <Plus className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
          <span className="truncate">Mở dự án</span>
        </button>

        <button
          type="button"
          onClick={() => setDrawer((d) => (d === 'record' ? 'none' : 'record'))}
          className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold ring-1 ring-inset transition-colors ${
            drawer === 'record'
              ? 'bg-sky-500/24 text-sky-100 ring-sky-400/45'
              : 'bg-[#11192a] text-slate-200 ring-white/[0.08] hover:bg-[#17233a]'
          }`}
        >
          <Landmark className="h-3.5 w-3.5 shrink-0 text-sky-300" />
          <span className="truncate">Thu / Chi</span>
        </button>

        <button
          type="button"
          onClick={() =>
            setDrawer((d) => (d === 'transfer' ? 'none' : 'transfer'))
          }
          className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold ring-1 ring-inset transition-colors ${
            drawer === 'transfer'
              ? 'bg-amber-500/24 text-amber-100 ring-amber-400/45'
              : 'bg-[#11192a] text-slate-200 ring-white/[0.08] hover:bg-[#17233a]'
          }`}
        >
          <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 text-amber-300" />
          <span className="truncate">Chuyển quỹ</span>
        </button>
      </div>

      {/* Hidden file inputs for BST / Venture / Product images */}
      <input
        ref={ventureCoverInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleVentureCoverFile(e)}
      />
      <input
        ref={draftItemImgInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleDraftItemImageFile(e)}
      />
      <input
        ref={existingItemImgInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleExistingUploadFile(e)}
      />

      {/* Collapsible Drawer: Launch New Showbiz/Fashion BST Multi-Slot Project */}
      {drawer === 'new_venture' && (
        <div className="space-y-3 rounded-2xl border border-emerald-400/25 bg-[#0f1829] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-xs font-bold text-slate-100">
                Mở dự án / BST mới (quỹ {accountMode === 'company' ? 'Công ty' : 'Cá nhân'})
              </span>
              <div className="text-[10.5px] text-slate-400 tabular-nums">
                Loại: <span className="text-emerald-300">{selectedTemplate.categoryLabel}</span> · Đa slot đồng thời · Tự đồng bộ theo ngày truyện
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTemplatesExpanded((v) => !v)}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-white/[0.06] px-2.5 text-[11px] font-semibold text-emerald-200 ring-1 ring-inset ring-emerald-400/25 hover:bg-white/[0.1]"
              >
                <span>Gói mẫu ({SHOWBIZ_BUSINESS_TEMPLATES.length})</span>
                {templatesExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setDrawer('none')}
                className="px-1.5 text-[11px] font-medium text-slate-400 hover:text-slate-200"
              >
                Đóng
              </button>
            </div>
          </div>

          {/* Compact category selector strip when full template cards are collapsed */}
          {!templatesExpanded ? (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {SHOWBIZ_BUSINESS_TEMPLATES.map((tpl) => {
                const active = ventureCategory === tpl.category;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl)}
                    className={`min-h-[32px] shrink-0 rounded-lg px-2.5 text-[11px] font-semibold ring-1 ring-inset transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-emerald-500/20 text-emerald-100 ring-emerald-400/45'
                        : 'bg-[#0a101e] text-slate-300 ring-white/[0.08] hover:bg-white/[0.05]'
                    }`}
                  >
                    {tpl.categoryLabel}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {SHOWBIZ_BUSINESS_TEMPLATES.map((tpl) => {
                const selected = ventureCategory === tpl.category;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl)}
                    className={`rounded-xl p-2 text-left ring-1 ring-inset transition-colors ${
                      selected
                        ? 'bg-emerald-500/18 ring-emerald-400/45'
                        : 'bg-[#0a101e] ring-white/[0.07] hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[11.5px] font-bold text-slate-100">
                        {tpl.name}
                      </span>
                      <span className="shrink-0 text-[10px] font-semibold text-emerald-300 tabular-nums">
                        ~{tpl.defaultYieldPct}%
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-[10px] text-slate-400 tabular-nums">
                      Vốn {formatUsd(tpl.minCapitalUsd)} · {tpl.summary}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Non-Fashion Simple Launch Row */}
          {!isFashionBuilderMode && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={ventureName}
                onChange={(e) => setVentureName(e.target.value)}
                placeholder={`Tên dự án (VD: ${selectedTemplate.name})`}
                className="min-h-[38px] w-full rounded-xl bg-[#0a101e] px-3 text-xs text-slate-100 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.1] focus:outline-none focus:ring-emerald-400/50"
              />
              <div className="flex items-center gap-1.5">
                <CurrencyInput
                  value={ventureCapital}
                  onChangeValue={setVentureCapital}
                  placeholder="Vốn (VD: 30.000)"
                  className="min-h-[38px] min-w-0 flex-1 rounded-xl bg-[#0a101e] px-3 text-xs font-semibold text-slate-100 tabular-nums ring-1 ring-inset ring-white/[0.1] focus:outline-none focus:ring-emerald-400/50"
                />
                <button
                  type="button"
                  onClick={handleLaunchVenture}
                  className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500/28 px-3.5 text-xs font-bold text-emerald-50 ring-1 ring-inset ring-emerald-400/45 hover:bg-emerald-500/38 whitespace-nowrap"
                >
                  <Briefcase className="h-3.5 w-3.5 shrink-0" />
                  <span>Giải ngân</span>
                </button>
              </div>
            </div>
          )}

          {/* FASHION BST STREAMLINED 3-BLOCK ACCORDION BUILDER */}
          {isFashionBuilderMode && (
            <div className="space-y-2.5 border-t border-white/[0.07] pt-2.5">
              {/* Top Quick Action Bar: Smart Paste from AI */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0a1120] px-2.5 py-2 ring-1 ring-inset ring-sky-400/25">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-sky-100">
                    Nhập nhanh thiết kế BST từ AI
                  </div>
                  <div className="text-[9.5px] text-slate-400">
                    Dán đoạn mô tả, bảng Markdown hoặc JSON từ Gemini để điền tự động cả BST
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setBstSmartPasteOpen((v) => !v)}
                  className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg px-3 text-[11px] font-bold ring-1 ring-inset transition whitespace-nowrap ${
                    bstSmartPasteOpen
                      ? 'bg-sky-500/30 text-sky-50 ring-sky-400/60'
                      : 'bg-sky-500/20 text-sky-100 ring-sky-400/45 hover:bg-sky-500/30'
                  }`}
                >
                  <ClipboardPaste className="h-3.5 w-3.5 shrink-0" />
                  <span>Dán &amp; Nhập nhanh từ AI</span>
                </button>
              </div>

              {bstSmartPasteOpen && (
                <FashionSmartPastePanel
                  mode="bst_batch"
                  brandName={mc.name || 'Wavy'}
                  defaultDomain={mapFashionLineToDomain(ventureFashionLine)}
                  defaultProductType={ventureFashionLine}
                  onApplyParsed={handleApplyBstSmartPaste}
                  onClose={() => setBstSmartPasteOpen(false)}
                />
              )}

              {/* ================= KHỐI 1: ĐỊNH DANH & LOOKBOOK BST ================= */}
              <div className="overflow-hidden rounded-xl bg-[#0a101e] ring-1 ring-white/[0.08]">
                <button
                  type="button"
                  onClick={() =>
                    setBstAccordion((prev) => ({ ...prev, identity: !prev.identity }))
                  }
                  className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-white/[0.03]"
                >
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-bold text-slate-100">
                      1. Định danh &amp; Lookbook BST
                    </div>
                    <div className="truncate text-[10px] text-slate-400">
                      {[
                        ventureDropCode.trim() || 'BST-01',
                        ventureName.trim() || 'Chưa đặt tên BST',
                        SHOWBIZ_FASHION_LINE_LABELS[ventureFashionLine],
                      ].join(' · ')}
                    </div>
                  </div>
                  {bstAccordion.identity ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                </button>

                {bstAccordion.identity && (
                  <div className="space-y-2.5 border-t border-white/[0.06] p-3">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={ventureName}
                        onChange={(e) => setVentureName(e.target.value)}
                        placeholder="Tên BST (VD: Wavy Storm Archive 01)"
                        className="min-h-[36px] w-full rounded-lg bg-[#131d31] px-2.5 text-xs font-semibold text-slate-100 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.09] focus:outline-none focus:ring-emerald-400/50"
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={ventureDropCode}
                          onChange={(e) => setVentureDropCode(e.target.value)}
                          placeholder="Mã BST (BST-01)"
                          className="min-h-[36px] w-full rounded-lg bg-[#131d31] px-2.5 text-xs font-semibold text-amber-200 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.09] focus:outline-none focus:ring-emerald-400/50"
                        />
                        <select
                          value={ventureFashionLine}
                          onChange={(e) => {
                            const nextLine = e.target.value as ShowbizFashionProductType;
                            setVentureFashionLine(nextLine);
                            const nextDomain = mapFashionLineToDomain(nextLine);
                            const nextPresets = SHOWBIZ_FASHION_SUBSTYLE_PRESETS[nextLine] || ['Limited'];
                            const nextMat =
                              nextLine === 'shoes'
                                ? 'Da bê Ý Full-Grain (Italian Calfskin) + Đế cao su lưu hóa / Đế Vibram dày'
                                : getCustomMaterialsForDomain(nextDomain)[0] || 'Cotton Heavyweight 500gsm';
                            const nextColors = getCustomColorsForDomain(nextDomain);
                            setVentureItems((prev) =>
                              prev.map((item, idx) => {
                                if (nextLine === 'custom') return item;
                                const subStyle = nextPresets[idx % nextPresets.length] || nextPresets[0];
                                const color = nextColors[idx % Math.max(1, nextColors.length)] || '';
                                return {
                                  ...item,
                                  productType: nextLine,
                                  subStyle,
                                  material: nextMat,
                                  colorPattern: color,
                                  imageMeta: {
                                    ...(item.imageMeta || {}),
                                    objectType: `${SHOWBIZ_FASHION_LINE_LABELS[nextLine]} (${subStyle})`,
                                    colors: color,
                                    styleOrMaterial: nextMat,
                                  },
                                };
                              }),
                            );
                          }}
                          className="min-h-[36px] w-full rounded-lg bg-[#131d31] px-2 text-xs font-semibold text-slate-100 ring-1 ring-inset ring-white/[0.09] focus:outline-none focus:ring-emerald-400/50"
                        >
                          {(
                            Object.keys(SHOWBIZ_FASHION_LINE_LABELS) as ShowbizFashionProductType[]
                          ).map((k) => (
                            <option key={k} value={k}>
                              {SHOWBIZ_FASHION_LINE_LABELS[k]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Cover Image + Visual Direction */}
                    <div className="flex items-center justify-between gap-2 rounded-lg bg-[#0d1628] p-2 ring-1 ring-white/[0.06]">
                      <div className="flex min-w-0 items-center gap-2">
                        {ventureCoverImageData ? (
                          <img
                            src={ventureCoverImageData}
                            alt="Ảnh bìa BST"
                            onClick={() => onOpenLightbox?.(ventureCoverImageData)}
                            className="h-10 w-10 shrink-0 cursor-pointer rounded-lg object-cover object-[50%_20%] ring-1 ring-white/15"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-slate-500 ring-1 ring-white/10">
                            <Package className="h-4 w-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="truncate text-[11px] font-semibold text-slate-200">
                            Ảnh bìa / Lookbook BST
                          </div>
                          <div className="truncate text-[9.5px] text-slate-400">
                            Dùng làm bìa bộ sưu tập &amp; nhận diện trên MXH / truyện
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => ventureCoverInputRef.current?.click()}
                        className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg bg-sky-500/18 px-2.5 text-[10.5px] font-semibold text-sky-200 ring-1 ring-inset ring-sky-400/30 hover:bg-sky-500/28 whitespace-nowrap"
                      >
                        <ImagePlus className="h-3.5 w-3.5 shrink-0" />
                        <span>{ventureCoverImageData ? 'Đổi ảnh' : 'Tải ảnh'}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                      <input
                        type="text"
                        value={ventureMetaColors}
                        onChange={(e) => setVentureMetaColors(e.target.value)}
                        placeholder="Bảng màu chủ đạo (VD: Obsidian, Sail, Slate)"
                        className="min-h-[32px] rounded-lg bg-[#131d31] px-2.5 text-[11px] text-slate-200 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.07] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={ventureMetaStyle}
                        onChange={(e) => setVentureMetaStyle(e.target.value)}
                        placeholder="Phong cách / Chất liệu (VD: Storm Tech-Luxe)"
                        className="min-h-[32px] rounded-lg bg-[#131d31] px-2.5 text-[11px] text-slate-200 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.07] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={ventureMetaDetails}
                        onChange={(e) => setVentureMetaDetails(e.target.value)}
                        placeholder="Chi tiết nhận diện (VD: Khóa rãnh đôi, logo nổi)"
                        className="min-h-[32px] rounded-lg bg-[#131d31] px-2.5 text-[11px] text-slate-200 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.07] focus:outline-none"
                      />
                    </div>

                    <textarea
                      rows={2}
                      value={ventureLore}
                      onChange={(e) => setVentureLore(e.target.value)}
                      placeholder="Câu chuyện chủ đề (Lore / Concept BST — cảm hứng âm nhạc, tinh thần Lookbook, thông điệp chiến dịch...)"
                      className="w-full resize-none rounded-lg bg-[#131d31] px-2.5 py-1.5 text-[11px] leading-relaxed text-slate-100 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.08] focus:outline-none focus:ring-emerald-400/45"
                    />
                  </div>
                )}
              </div>

              {/* ================= KHỐI 2: DANH SÁCH MẪU SẢN PHẨM ================= */}
              <div className="overflow-hidden rounded-xl bg-[#0a101e] ring-1 ring-white/[0.08]">
                <button
                  type="button"
                  onClick={() =>
                    setBstAccordion((prev) => ({ ...prev, items: !prev.items }))
                  }
                  className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-white/[0.03]"
                >
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-bold text-slate-100">
                      2. Danh sách mẫu sản phẩm ({ventureItems.length} mẫu)
                    </div>
                    <div className="truncate text-[10px] text-slate-400 tabular-nums">
                      Tổng {draftBstSummary.totalBatch.toLocaleString('en-US')} sp · Vốn SX{' '}
                      {formatUsd(draftBstSummary.prodCost, { compact: true })} · Chạm từng thẻ để sửa nhanh
                    </div>
                  </div>
                  {bstAccordion.items ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                </button>

                {bstAccordion.items && (
                  <div className="space-y-2 border-t border-white/[0.06] p-3">
                    {/* Compact Action Toolbar */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleAddDraftItem()}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-emerald-500/18 px-2.5 text-[10.5px] font-bold text-emerald-100 ring-1 ring-inset ring-emerald-400/35 hover:bg-emerald-500/28 whitespace-nowrap"
                      >
                        <Plus className="h-3.5 w-3.5 shrink-0" />
                        <span>Thêm mẫu</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setBstOutfitSetOpen((v) => !v)}
                        className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2.5 text-[10.5px] font-bold ring-1 ring-inset transition whitespace-nowrap ${
                          bstOutfitSetOpen
                            ? 'bg-fuchsia-500/28 text-fuchsia-50 ring-fuchsia-400/55'
                            : 'bg-fuchsia-500/16 text-fuchsia-200 ring-fuchsia-400/35 hover:bg-fuchsia-500/26'
                        }`}
                      >
                        <Layers className="h-3.5 w-3.5 shrink-0" />
                        <span>+ Thêm nhanh Bộ Outfit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRunAiEstimate()}
                        disabled={ventureEstimating}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-amber-500/16 px-2.5 text-[10.5px] font-bold text-amber-200 ring-1 ring-inset ring-amber-400/30 hover:bg-amber-500/26 disabled:opacity-50 whitespace-nowrap"
                      >
                        {ventureEstimating ? (
                          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span>AI ước tính</span>
                      </button>
                    </div>

                    {bstOutfitSetOpen && (
                      <FashionOutfitLookbookPanel
                        brandName={mc.name || 'Wavy'}
                        storyDateLabel={getStoryClockStamp(state.memory?.storyClock).dateLabel}
                        fashionHouseId={ventureFashionHouseId}
                        fashionHouseName={
                          REAL_FASHION_HOUSES.find((h) => h.id === ventureFashionHouseId)?.name ||
                          economy.companyName ||
                          `${mc.name || 'Wavy'} Atelier`
                        }
                        allowShoesInSet={true}
                        onConfirmSet={handleAddBstOutfitSet}
                        onClose={() => setBstOutfitSetOpen(false)}
                      />
                    )}

                    {ventureAiProjectionNote && (
                      <div className="rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-[10.5px] leading-snug text-amber-100 ring-1 ring-inset ring-amber-400/25">
                        <span className="font-bold text-amber-300">
                          Ước tính thị trường ({ventureAiDemandScore ?? 72}/100):{' '}
                        </span>
                        {ventureAiProjectionNote}
                      </div>
                    )}

                    {/* Compact Cards — Click 1 card to expand inline editor */}
                    <div className="space-y-1.5">
                      {ventureItems.map((it, idx) => {
                        const isExpanded = expandedDraftItemId === it.id;
                        const tier = it.editionTier || 'gr';
                        const subPresets =
                          SHOWBIZ_FASHION_SUBSTYLE_PRESETS[it.productType] || ['Limited'];
                        const itemDomain = mapFashionLineToDomain(it.productType);
                        const domainColorChips = getCustomColorsForDomain(itemDomain).slice(0, 5);
                        const domainMatChips = getCustomMaterialsForDomain(itemDomain).slice(0, 4);

                        return (
                          <div
                            key={it.id}
                            className={`overflow-hidden rounded-xl ring-1 transition-colors ${
                              isExpanded
                                ? 'bg-[#0e172a] ring-sky-400/45'
                                : 'bg-[#0d1526] ring-white/[0.07] hover:bg-[#111c32]'
                            }`}
                          >
                            {/* Collapsed / Header Summary Row */}
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={() =>
                                setExpandedDraftItemId((cur) => (cur === it.id ? null : it.id))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  setExpandedDraftItemId((cur) =>
                                    cur === it.id ? null : it.id,
                                  );
                                }
                              }}
                              className="flex min-h-[54px] cursor-pointer items-center gap-2.5 px-2.5 py-2"
                            >
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  pendingDraftItemIdRef.current = it.id;
                                  draftItemImgInputRef.current?.click();
                                }}
                                title="Tải ảnh sản phẩm"
                                className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-900 ring-1 ring-white/15 hover:ring-sky-400/50"
                              >
                                {it.imageData ? (
                                  <img
                                    src={it.imageData}
                                    alt={it.name}
                                    className="h-full w-full object-cover object-[50%_20%]"
                                  />
                                ) : (
                                  <Camera className="h-3.5 w-3.5 text-slate-400" />
                                )}
                              </button>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate text-[11.5px] font-bold text-slate-100">
                                    {it.name.trim() || `Mẫu #${idx + 1} (chưa đặt tên)`}
                                  </span>
                                  <span
                                    className={`shrink-0 text-[9.5px] font-bold ${
                                      tier === 'limited'
                                        ? 'text-amber-300'
                                        : tier === 'collab'
                                          ? 'text-fuchsia-300'
                                          : 'text-sky-300'
                                    }`}
                                  >
                                    {tier === 'limited'
                                      ? 'Limited'
                                      : tier === 'collab'
                                        ? 'Collab'
                                        : 'Core'}
                                  </span>
                                </div>
                                <div className="mt-0.5 truncate text-[10px] text-slate-400 tabular-nums">
                                  {[
                                    it.colorPattern || it.imageMeta?.colors || it.subStyle || 'Chưa rõ màu',
                                    formatUsd(it.unitPriceUsd),
                                    `${it.batchQty.toLocaleString('en-US')} sp`,
                                  ].join(' · ')}
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-1">
                                {ventureItems.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleRemoveDraftItem(it.id);
                                    }}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/20 hover:text-rose-200"
                                    aria-label="Xóa mẫu"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                                <span className="inline-flex h-8 w-7 items-center justify-center text-slate-400">
                                  {isExpanded ? (
                                    <ChevronUp className="h-4 w-4 text-sky-300" />
                                  ) : (
                                    <ChevronDown className="h-4 w-4" />
                                  )}
                                </span>
                              </div>
                            </div>

                            {/* Expanded Inline Detail Editor (Only 1 item open at a time) */}
                            {isExpanded && (
                              <div className="space-y-2 border-t border-white/[0.06] bg-[#0a1222] p-2.5">
                                <input
                                  type="text"
                                  value={it.name}
                                  onChange={(e) =>
                                    handleUpdateDraftItem(it.id, { name: e.target.value })
                                  }
                                  placeholder={`Tên mẫu #${idx + 1} (VD: Wavy Trench Coat)`}
                                  className="min-h-[34px] w-full rounded-lg bg-[#131d31] px-2.5 text-xs font-semibold text-slate-100 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.09] focus:outline-none focus:ring-sky-400/50"
                                />

                                <div className="grid grid-cols-2 gap-1.5">
                                  <select
                                    value={it.productType}
                                    onChange={(e) => {
                                      const nextType = e.target.value as ShowbizFashionProductType;
                                      const nextSub =
                                        SHOWBIZ_FASHION_SUBSTYLE_PRESETS[nextType]?.[0] || '';
                                      handleUpdateDraftItem(it.id, {
                                        productType: nextType,
                                        subStyle: nextSub,
                                        imageMeta: {
                                          ...(it.imageMeta || {}),
                                          objectType: `${SHOWBIZ_FASHION_LINE_LABELS[nextType]} (${nextSub})`,
                                        },
                                      });
                                    }}
                                    className="min-h-[32px] rounded-lg bg-[#131d31] px-2 text-[11px] text-slate-200 ring-1 ring-inset ring-white/[0.08] focus:outline-none"
                                  >
                                    {(
                                      Object.keys(
                                        SHOWBIZ_FASHION_LINE_LABELS,
                                      ) as ShowbizFashionProductType[]
                                    ).map((k) => (
                                      <option key={k} value={k}>
                                        {SHOWBIZ_FASHION_LINE_LABELS[k]}
                                      </option>
                                    ))}
                                  </select>

                                  <select
                                    value={
                                      subPresets.includes(it.subStyle || '')
                                        ? it.subStyle
                                        : subPresets[0]
                                    }
                                    onChange={(e) =>
                                      handleUpdateDraftItem(it.id, {
                                        subStyle: e.target.value,
                                        imageMeta: {
                                          ...(it.imageMeta || {}),
                                          objectType: `${SHOWBIZ_FASHION_LINE_LABELS[it.productType]} (${e.target.value})`,
                                        },
                                      })
                                    }
                                    className="min-h-[32px] rounded-lg bg-[#131d31] px-2 text-[11px] text-slate-200 ring-1 ring-inset ring-white/[0.08] focus:outline-none"
                                  >
                                    {subPresets.map((sp) => (
                                      <option key={sp} value={sp}>
                                        {sp}
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                <div className="grid grid-cols-3 gap-1.5">
                                  <label className="flex flex-col rounded-lg bg-[#131d31] px-2 py-1 ring-1 ring-inset ring-white/[0.08]">
                                    <span className="text-[9px] text-slate-400">Giá bán ($)</span>
                                    <input
                                      type="number"
                                      min={1}
                                      value={it.unitPriceUsd}
                                      onChange={(e) =>
                                        handleUpdateDraftItem(it.id, {
                                          unitPriceUsd: Math.max(1, Number(e.target.value) || 0),
                                        })
                                      }
                                      className="w-full bg-transparent text-[11.5px] font-bold text-emerald-300 tabular-nums focus:outline-none"
                                    />
                                  </label>
                                  <label className="flex flex-col rounded-lg bg-[#131d31] px-2 py-1 ring-1 ring-inset ring-white/[0.08]">
                                    <span className="text-[9px] text-slate-400">Vốn SX ($)</span>
                                    <input
                                      type="number"
                                      min={1}
                                      value={it.unitCostUsd}
                                      onChange={(e) =>
                                        handleUpdateDraftItem(it.id, {
                                          unitCostUsd: Math.max(0, Number(e.target.value) || 0),
                                        })
                                      }
                                      className="w-full bg-transparent text-[11.5px] font-bold text-amber-200 tabular-nums focus:outline-none"
                                    />
                                  </label>
                                  <label className="flex flex-col rounded-lg bg-[#131d31] px-2 py-1 ring-1 ring-inset ring-white/[0.08]">
                                    <span className="text-[9px] text-slate-400">SL lô (sp)</span>
                                    <input
                                      type="number"
                                      min={1}
                                      value={it.batchQty}
                                      onChange={(e) =>
                                        handleUpdateDraftItem(it.id, {
                                          batchQty: Math.max(1, Math.round(Number(e.target.value) || 0)),
                                        })
                                      }
                                      className="w-full bg-transparent text-[11.5px] font-bold text-sky-200 tabular-nums focus:outline-none"
                                    />
                                  </label>
                                </div>

                                <div className="grid grid-cols-3 gap-1">
                                  {(['gr', 'limited', 'collab'] as const).map((tierOpt) => (
                                    <button
                                      key={tierOpt}
                                      type="button"
                                      onClick={() =>
                                        handleUpdateDraftItem(it.id, { editionTier: tierOpt })
                                      }
                                      className={`min-h-[28px] rounded-md px-2 text-[9.5px] font-bold border transition-colors ${
                                        tier === tierOpt
                                          ? tierOpt === 'limited'
                                            ? 'bg-amber-500/25 border-amber-400/50 text-amber-100'
                                            : tierOpt === 'collab'
                                              ? 'bg-fuchsia-500/25 border-fuchsia-400/50 text-fuchsia-100'
                                              : 'bg-sky-500/25 border-sky-400/50 text-sky-100'
                                          : 'bg-[#131d31] border-white/[0.07] text-slate-400 hover:text-slate-200'
                                      }`}
                                    >
                                      {FASHION_EDITION_TIER_LABELS[tierOpt]}
                                    </button>
                                  ))}
                                </div>

                                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                                  <input
                                    type="text"
                                    value={it.colorPattern ?? it.imageMeta?.colors ?? ''}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      handleUpdateDraftItem(it.id, {
                                        colorPattern: val,
                                        imageMeta: { ...(it.imageMeta || {}), colors: val },
                                      });
                                    }}
                                    placeholder="Phối màu (Panda, Triple Black, Sail/Grey...)"
                                    className="min-h-[30px] rounded-lg bg-[#131d31] px-2.5 text-[10.5px] text-slate-200 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.07] focus:outline-none"
                                  />
                                  <input
                                    type="text"
                                    value={it.material ?? it.imageMeta?.styleOrMaterial ?? ''}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      handleUpdateDraftItem(it.id, {
                                        material: val,
                                        imageMeta: { ...(it.imageMeta || {}), styleOrMaterial: val },
                                      });
                                    }}
                                    placeholder={
                                      itemDomain === 'shoes'
                                        ? 'Thân giày & Đế (Da bê Ý, Vibram...)'
                                        : 'Chất liệu vải / Da...'
                                    }
                                    className="min-h-[30px] rounded-lg bg-[#131d31] px-2.5 text-[10.5px] text-slate-200 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.07] focus:outline-none"
                                  />
                                </div>

                                <div className="flex flex-wrap items-center gap-1">
                                  {domainColorChips.map((c) => (
                                    <button
                                      key={c}
                                      type="button"
                                      onClick={() =>
                                        handleUpdateDraftItem(it.id, {
                                          colorPattern: c,
                                          imageMeta: { ...(it.imageMeta || {}), colors: c },
                                        })
                                      }
                                      className={`rounded px-1.5 py-0.5 text-[9px] transition ${
                                        (it.colorPattern || it.imageMeta?.colors) === c
                                          ? 'bg-sky-500/25 text-sky-100 ring-1 ring-sky-400/40'
                                          : 'bg-white/[0.04] text-slate-400 hover:text-slate-200'
                                      }`}
                                    >
                                      {c}
                                    </button>
                                  ))}
                                  {domainMatChips.map((m) => (
                                    <button
                                      key={m}
                                      type="button"
                                      onClick={() =>
                                        handleUpdateDraftItem(it.id, {
                                          material: m,
                                          imageMeta: { ...(it.imageMeta || {}), styleOrMaterial: m },
                                        })
                                      }
                                      className={`rounded px-1.5 py-0.5 text-[9px] transition ${
                                        (it.material || it.imageMeta?.styleOrMaterial) === m
                                          ? 'bg-amber-500/25 text-amber-100 ring-1 ring-amber-400/40'
                                          : 'bg-white/[0.04] text-slate-400 hover:text-slate-200'
                                      }`}
                                    >
                                      {m}
                                    </button>
                                  ))}
                                </div>

                                <input
                                  type="text"
                                  value={it.imageMeta?.keyDetails || ''}
                                  onChange={(e) =>
                                    handleUpdateDraftItemMeta(it.id, {
                                      keyDetails: e.target.value,
                                    })
                                  }
                                  placeholder="Chi tiết nổi bật (khóa kéo rãnh đôi, dây sáp, logo thêu...)"
                                  className="min-h-[30px] w-full rounded-lg bg-[#131d31] px-2.5 text-[10.5px] text-slate-200 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.07] focus:outline-none"
                                />

                                <input
                                  type="text"
                                  value={it.conceptNote || ''}
                                  onChange={(e) =>
                                    handleUpdateDraftItem(it.id, {
                                      conceptNote: e.target.value,
                                      imageMeta: { ...(it.imageMeta || {}), caption: e.target.value },
                                    })
                                  }
                                  placeholder="Mô tả Lookbook ngắn cho mẫu này (tùy chọn)..."
                                  className="min-h-[30px] w-full rounded-lg bg-[#131d31] px-2.5 text-[10.5px] text-slate-200 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.07] focus:outline-none"
                                />

                                <div className="flex justify-end">
                                  <button
                                    type="button"
                                    onClick={() => setExpandedDraftItemId(null)}
                                    className="rounded-md bg-white/[0.07] px-2.5 py-1 text-[10px] font-semibold text-slate-200 hover:bg-white/[0.12]"
                                  >
                                    Thu gọn mẫu này
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* ================= KHỐI 3: NGÂN SÁCH & PHÂN PHỐI ================= */}
              <div className="overflow-hidden rounded-xl bg-[#0a101e] ring-1 ring-white/[0.08]">
                <button
                  type="button"
                  onClick={() =>
                    setBstAccordion((prev) => ({ ...prev, budget: !prev.budget }))
                  }
                  className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-white/[0.03]"
                >
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-bold text-slate-100">
                      3. Ngân sách &amp; Phân phối
                    </div>
                    <div className="truncate text-[10px] text-slate-400 tabular-nums">
                      MKT {formatUsd(ventureMarketingUsd, { compact: true })} · Vận hành{' '}
                      {formatUsd(ventureOperatingPerCycleUsd, { compact: true })}/kỳ · Trần{' '}
                      {ventureMaxUnitsCap.toLocaleString('en-US')} sp
                    </div>
                  </div>
                  {bstAccordion.budget ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                </button>

                {bstAccordion.budget && (
                  <div className="space-y-2.5 border-t border-white/[0.06] p-3">
                    {/* 1-Tap Auto-Balance Budget & Caps */}
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-emerald-500/10 px-2.5 py-2 ring-1 ring-inset ring-emerald-400/25">
                      <span className="text-[10px] text-emerald-100/90">
                        Khớp tự động theo {ventureItems.length} mẫu ({draftBstSummary.totalBatch.toLocaleString('en-US')} sp)
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAutoBalanceBstBudget()}
                        className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-emerald-500/25 px-2.5 text-[10.5px] font-bold text-emerald-50 ring-1 ring-inset ring-emerald-400/45 hover:bg-emerald-500/35 whitespace-nowrap"
                      >
                        <Scale className="h-3 w-3 shrink-0" />
                        <span>Tự động cân bằng ngân sách &amp; trần SP</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex flex-col rounded-lg bg-[#131d31] px-2.5 py-1.5 ring-1 ring-inset ring-white/[0.08]">
                        <span className="text-[10px] text-slate-400">Ngân sách Marketing ($)</span>
                        <CurrencyInput
                          value={ventureMarketingUsd}
                          onChangeValue={setVentureMarketingUsd}
                          className="mt-0.5 w-full bg-transparent text-xs font-bold text-slate-100 tabular-nums focus:outline-none"
                        />
                      </label>
                      <label className="flex flex-col rounded-lg bg-[#131d31] px-2.5 py-1.5 ring-1 ring-inset ring-white/[0.08]">
                        <span className="text-[10px] text-slate-400">Chi phí vận hành / kỳ ($)</span>
                        <CurrencyInput
                          value={ventureOperatingPerCycleUsd}
                          onChangeValue={setVentureOperatingPerCycleUsd}
                          className="mt-0.5 w-full bg-transparent text-xs font-bold text-slate-100 tabular-nums focus:outline-none"
                        />
                      </label>
                      <label className="flex flex-col rounded-lg bg-[#131d31] px-2.5 py-1.5 ring-1 ring-inset ring-white/[0.08]">
                        <span className="text-[10px] text-slate-400">Giới hạn số mẫu</span>
                        <input
                          type="number"
                          min={Math.max(1, ventureItems.length)}
                          max={24}
                          value={ventureMaxSlots}
                          onChange={(e) =>
                            setVentureMaxSlots(
                              Math.max(
                                ventureItems.length,
                                Math.min(24, Math.round(Number(e.target.value) || 8)),
                              ),
                            )
                          }
                          className="mt-0.5 w-full bg-transparent text-xs font-bold text-amber-200 tabular-nums focus:outline-none"
                        />
                      </label>
                      <label className="flex flex-col rounded-lg bg-[#131d31] px-2.5 py-1.5 ring-1 ring-inset ring-white/[0.08]">
                        <span className="text-[10px] text-slate-400">Trần sản lượng (sp)</span>
                        <input
                          type="number"
                          min={Math.max(50, draftBstSummary.totalBatch)}
                          max={100000}
                          step={100}
                          value={ventureMaxUnitsCap}
                          onChange={(e) =>
                            setVentureMaxUnitsCap(
                              Math.max(
                                draftBstSummary.totalBatch || 50,
                                Math.round(Number(e.target.value) || 3000),
                              ),
                            )
                          }
                          className="mt-0.5 w-full bg-transparent text-xs font-bold text-sky-200 tabular-nums focus:outline-none"
                        />
                      </label>
                    </div>

                    <label className="flex flex-col rounded-lg bg-[#131d31] px-2.5 py-1.5 ring-1 ring-inset ring-emerald-400/25">
                      <span className="text-[10px] text-emerald-300">
                        Nhà mốt / Cửa hàng phân phối (tự động lên Shop khi mở bán)
                      </span>
                      <select
                        value={ventureFashionHouseId}
                        onChange={(e) => setVentureFashionHouseId(e.target.value)}
                        className="mt-0.5 w-full bg-transparent text-xs font-bold text-slate-100 focus:outline-none"
                      >
                        <option
                          value={makeMcOwnHouseId(economy.companyName || `${mc.name || 'Wavy'} Atelier`)}
                          className="bg-[#0e1628]"
                        >
                          {economy.companyName || `${mc.name || 'Wavy'} Atelier`} (Nhà mốt của Main)
                        </option>
                        <optgroup label="Collab với 36 Nhà mốt thực tế" className="bg-[#0e1628]">
                          {REAL_FASHION_HOUSES.map((h) => (
                            <option key={h.id} value={h.id} className="bg-[#0e1628]">
                              {h.name} ({h.originCountry})
                            </option>
                          ))}
                        </optgroup>
                      </select>
                    </label>

                    {/* Cross-BST Full Lookbook Link Selector */}
                    {economy.ventures.some((ev) => ev.status === 'active') && (
                      <div className="space-y-1.5 rounded-lg bg-[#0d1628] px-2.5 py-2 ring-1 ring-inset ring-sky-400/25">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-sky-300">
                            <Link2 className="h-3 w-3 shrink-0" />
                            <span>Liên kết BST đồng bộ (Full Lookbook)</span>
                          </span>
                          <span className="text-[9.5px] text-emerald-300">+15% chuyển đổi</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {economy.ventures
                            .filter((ev) => ev.status === 'active')
                            .map((ev) => {
                              const isChecked = ventureLinkedIds.includes(ev.id);
                              return (
                                <button
                                  key={ev.id}
                                  type="button"
                                  onClick={() =>
                                    setVentureLinkedIds((prev) =>
                                      prev.includes(ev.id)
                                        ? prev.filter((id) => id !== ev.id)
                                        : [...prev, ev.id],
                                    )
                                  }
                                  className={`inline-flex min-h-[28px] items-center gap-1 rounded-lg px-2 text-[10px] font-semibold ring-1 ring-inset transition ${
                                    isChecked
                                      ? 'bg-sky-500/25 text-sky-50 ring-sky-400/55'
                                      : 'bg-[#131d31] text-slate-300 ring-white/[0.08] hover:text-white'
                                  }`}
                                >
                                  {isChecked && <Check className="h-3 w-3 shrink-0 text-emerald-300" />}
                                  <span>
                                    {ev.dropCode ? `[${ev.dropCode}] ` : ''}
                                    {ev.name}
                                  </span>
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Clean Bottom Summary & Launch Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-500/10 px-3 py-2.5 ring-1 ring-inset ring-emerald-400/30">
                <div className="space-y-0.5 text-[10.5px] tabular-nums">
                  <div className="text-slate-200">
                    Giải ngân (SX + MKT):{' '}
                    <span className="font-bold text-amber-200">
                      {formatUsd(draftBstSummary.totalUpfront)}
                    </span>
                  </div>
                  <div className="text-slate-400">
                    DT tối đa{' '}
                    <span className="font-semibold text-emerald-300">
                      {formatUsd(draftBstSummary.estRev, { compact: true })}
                    </span>{' '}
                    · Lãi gộp{' '}
                    <span
                      className={`font-semibold ${
                        draftBstSummary.estGrossProfit >= 0
                          ? 'text-emerald-300'
                          : 'text-rose-300'
                      }`}
                    >
                      {formatUsd(draftBstSummary.estGrossProfit, { signed: true, compact: true })}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLaunchVenture}
                  className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500/30 px-4 text-xs font-bold text-emerald-50 ring-1 ring-inset ring-emerald-400/50 hover:bg-emerald-500/40 whitespace-nowrap"
                >
                  <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
                  <span>Mở bán BST</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Collapsible Drawer: Manual Income / Expense */}
      {drawer === 'record' && (
        <div className="space-y-2 rounded-2xl border border-sky-400/25 bg-[#0f1829] p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-100">
              Ghi nhận dòng tiền ({accountMode === 'company' ? 'Công ty' : 'Cá nhân'})
            </span>
            <div className="inline-flex rounded-lg bg-[#080d18] p-0.5 ring-1 ring-inset ring-white/[0.08]">
              <button
                type="button"
                onClick={() => setTxDir('in')}
                className={`min-h-[28px] rounded-md px-2 text-[11px] font-semibold ${
                  txDir === 'in'
                    ? 'bg-emerald-500/24 text-emerald-100'
                    : 'text-slate-400'
                }`}
              >
                Tiền vào (+)
              </button>
              <button
                type="button"
                onClick={() => setTxDir('out')}
                className={`min-h-[28px] rounded-md px-2 text-[11px] font-semibold ${
                  txDir === 'out'
                    ? 'bg-rose-500/24 text-rose-100'
                    : 'text-slate-400'
                }`}
              >
                Chi ra (-)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={txTitle}
              onChange={(e) => setTxTitle(e.target.value)}
              placeholder="Nội dung (VD: Ký đại sứ thương hiệu...)"
              className="min-h-[38px] w-full rounded-xl bg-[#0a101e] px-3 text-xs text-slate-100 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.1] focus:outline-none focus:ring-sky-400/50"
            />
            <CurrencyInput
              value={txAmount}
              onChangeValue={setTxAmount}
              placeholder="Số tiền USD (VD: 15.000)"
              className="min-h-[38px] w-full rounded-xl bg-[#0a101e] px-3 text-xs font-semibold text-slate-100 tabular-nums ring-1 ring-inset ring-white/[0.1] focus:outline-none focus:ring-sky-400/50"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={txNote}
              onChange={(e) => setTxNote(e.target.value)}
              placeholder="Ghi chú thêm (tùy chọn)"
              className="min-h-[38px] min-w-0 flex-1 rounded-xl bg-[#0a101e] px-3 text-xs text-slate-100 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.1] focus:outline-none focus:ring-sky-400/50"
            />
            <button
              type="button"
              onClick={handleRecordTx}
              className="inline-flex min-h-[38px] shrink-0 items-center rounded-xl bg-sky-500/26 px-3.5 text-xs font-bold text-sky-50 ring-1 ring-inset ring-sky-400/45 hover:bg-sky-500/36"
            >
              Xác nhận
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Drawer: Internal Transfer Personal <-> Company */}
      {drawer === 'transfer' && (
        <div className="space-y-2 rounded-2xl border border-amber-400/25 bg-[#0f1829] p-3">
          {!companyFounded ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
              <span>
                Chưa có quỹ công ty để chuyển tiền. Hãy thành lập công ty trước.
              </span>
              <button
                type="button"
                onClick={() => {
                  setAccountMode('company');
                  setDrawer('none');
                }}
                className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-xl bg-amber-500/22 px-3 text-[11.5px] font-semibold text-amber-100 ring-1 ring-inset ring-amber-400/40"
              >
                <Building2 className="h-3.5 w-3.5 shrink-0" />
                <span>Mở công ty</span>
              </button>
            </div>
          ) : (
            <>
              <div className="text-xs font-bold text-slate-100">
                {accountMode === 'personal'
                  ? `Chuyển vốn từ Cá nhân → ${economy.companyName}`
                  : `Rút tiền từ ${economy.companyName} → Tài khoản Cá nhân`}
              </div>
              <div className="flex items-center gap-1.5">
                <CurrencyInput
                  value={transferAmount}
                  onChangeValue={setTransferAmount}
                  placeholder="Số tiền USD (VD: 20.000)"
                  className="min-h-[38px] min-w-0 flex-1 rounded-xl bg-[#0a101e] px-3 text-xs font-semibold text-slate-100 tabular-nums ring-1 ring-inset ring-white/[0.1] focus:outline-none focus:ring-amber-400/50"
                />
                <button
                  type="button"
                  onClick={handleTransfer}
                  className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-amber-500/26 px-3.5 text-xs font-bold text-amber-50 ring-1 ring-inset ring-amber-400/45 hover:bg-amber-500/36"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" />
                  <span>Chuyển ngay</span>
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Inner Switch: Dự án / Flagship / Tài sản / Sao kê */}
      <div className="grid grid-cols-4 gap-1 rounded-xl bg-[#090f1d] p-1 ring-1 ring-inset ring-white/[0.07]">
        <button
          type="button"
          onClick={() => setInnerTab('ventures')}
          className={`flex min-h-[38px] items-center justify-center gap-1 rounded-lg px-1 text-[10.5px] font-semibold whitespace-nowrap transition-colors ${
            innerTab === 'ventures'
              ? 'bg-sky-500/22 text-sky-100 ring-1 ring-inset ring-sky-400/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Briefcase className="h-3 w-3 shrink-0" />
          <span className="truncate">Dự án ({economy.ventures.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setInnerTab('flagships')}
          className={`flex min-h-[38px] items-center justify-center gap-1 rounded-lg px-1 text-[10.5px] font-semibold whitespace-nowrap transition-colors ${
            innerTab === 'flagships'
              ? 'bg-amber-500/22 text-amber-100 ring-1 ring-inset ring-amber-400/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Store className="h-3 w-3 shrink-0" />
          <span className="truncate">Flagship ({(economy.flagshipStores || []).length})</span>
        </button>
        <button
          type="button"
          onClick={() => setInnerTab('assets')}
          className={`flex min-h-[38px] items-center justify-center gap-1 rounded-lg px-1 text-[10.5px] font-semibold whitespace-nowrap transition-colors ${
            innerTab === 'assets'
              ? 'bg-emerald-500/22 text-emerald-100 ring-1 ring-inset ring-emerald-400/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <TrendingUp className="h-3 w-3 shrink-0" />
          <span className="truncate">Tài sản</span>
        </button>
        <button
          type="button"
          onClick={() => setInnerTab('ledger')}
          className={`flex min-h-[38px] items-center justify-center gap-1 rounded-lg px-1 text-[10.5px] font-semibold whitespace-nowrap transition-colors ${
            innerTab === 'ledger'
              ? 'bg-sky-500/22 text-sky-100 ring-1 ring-inset ring-sky-400/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <ReceiptText className="h-3 w-3 shrink-0" />
          <span className="truncate">Sao kê</span>
        </button>
      </div>

      {/* FLAGSHIP STORES: CHUỖI CỬA HÀNG TẠI 5 KINH ĐÔ THỜI TRANG */}
      {innerTab === 'flagships' && (
        <ShowbizFlagshipStoresPanel
          state={state}
          phone={phone}
          economy={economy}
          accountMode={accountMode}
          onUpdateEconomy={onUpdateEconomy}
          onBridgeToStory={onBridgeToStory}
          onPublishShowcasePost={onPublishShowcasePost}
          onShowBanner={onShowBanner}
        />
      )}

      {/* PERSONAL ASSETS: BIỂU ĐỒ TÀI SẢN RÒNG, PHÂN BỔ DANH MỤC, FORBES MINI + TỦ ĐỒ, BĐS, GARAGE & STUDIO */}
      {innerTab === 'assets' && (
        <div className="space-y-2.5">
          {/* Sub-tabs (5 single-line mobile touch buttons) */}
          <div className="grid grid-cols-5 gap-1 rounded-xl bg-[#0d1424] p-1 ring-1 ring-inset ring-white/[0.06]">
            <button
              type="button"
              onClick={() => setAssetSubView('overview')}
              className={`flex min-h-[36px] items-center justify-center gap-1 rounded-lg px-1 text-[10px] font-semibold whitespace-nowrap transition-colors ${
                assetSubView === 'overview'
                  ? 'bg-emerald-500/22 text-emerald-100 ring-1 ring-inset ring-emerald-400/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <TrendingUp className="h-3 w-3 shrink-0" />
              <span className="truncate">Biểu đồ</span>
            </button>
            <button
              type="button"
              onClick={() => setAssetSubView('wardrobe')}
              className={`flex min-h-[36px] items-center justify-center gap-1 rounded-lg px-1 text-[10px] font-semibold whitespace-nowrap transition-colors ${
                assetSubView === 'wardrobe'
                  ? 'bg-violet-500/24 text-violet-100 ring-1 ring-inset ring-violet-400/45'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Shirt className="h-3 w-3 shrink-0" />
              <span className="truncate">Tủ·Shop</span>
            </button>
            <button
              type="button"
              onClick={() => setAssetSubView('realestate')}
              className={`flex min-h-[36px] items-center justify-center gap-1 rounded-lg px-1 text-[10px] font-semibold whitespace-nowrap transition-colors ${
                assetSubView === 'realestate'
                  ? 'bg-emerald-500/22 text-emerald-100 ring-1 ring-inset ring-emerald-400/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Home className="h-3 w-3 shrink-0" />
              <span className="truncate">BĐS ({ownedRealEstate.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setAssetSubView('garage')}
              className={`flex min-h-[36px] items-center justify-center gap-1 rounded-lg px-1 text-[10px] font-semibold whitespace-nowrap transition-colors ${
                assetSubView === 'garage'
                  ? 'bg-amber-500/22 text-amber-100 ring-1 ring-inset ring-amber-400/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Car className="h-3 w-3 shrink-0" />
              <span className="truncate">Xe ({ownedGarage.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setAssetSubView('equipment')}
              className={`flex min-h-[36px] items-center justify-center gap-1 rounded-lg px-1 text-[10px] font-semibold whitespace-nowrap transition-colors ${
                assetSubView === 'equipment'
                  ? 'bg-sky-500/22 text-sky-100 ring-1 ring-inset ring-sky-400/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Disc3 className="h-3 w-3 shrink-0" />
              <span className="truncate">Studio</span>
            </button>
          </div>

          {/* NET WORTH CHART, ASSET ALLOCATION & FORBES MINI OVERVIEW */}
          {assetSubView === 'overview' && (
            <ShowbizNetWorthDashboard
              state={state}
              phone={phone}
              economy={economy}
              mcName={mc.name || 'Wavy'}
              onOpenStocks={onOpenStocks}
              onJumpToSubView={(sub) => setAssetSubView(sub)}
            />
          )}

          {/* WARDROBE & 36+ FASHION HOUSES SHOP SECTION */}
          {assetSubView === 'wardrobe' && (
            <ShowbizWardrobeAndShopView
              state={state}
              phone={phone}
              economy={economy}
              mcName={mc.name || 'Wavy'}
              accountMode={accountMode}
              initialSelectedHouseId={selectedShopHouseId}
              onClearInitialHouseId={() => setSelectedShopHouseId(null)}
              onUpdateEconomy={onUpdateEconomy}
              onOpenLightbox={onOpenLightbox}
              onBridgeToStory={onBridgeToStory}
              onShowBanner={onShowBanner}
            />
          )}

          {/* REAL ESTATE SECTION */}
          {assetSubView === 'realestate' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <div className="text-[11px] text-slate-300">
                  Tổng giá trị BĐS:{' '}
                  <span className="font-bold text-emerald-300 tabular-nums">
                    {formatUsd(netWorth.realEstateValueUsd)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowReMarket((v) => !v)}
                  className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 text-[11px] font-semibold text-emerald-100 ring-1 ring-inset ring-emerald-400/40 hover:bg-emerald-500/30"
                >
                  <Plus className="h-3 w-3 shrink-0" />
                  <span>{showReMarket ? 'Đóng sàn BĐS' : 'Sàn BĐS thực tế'}</span>
                </button>
              </div>

              {showReMarket && (() => {
                const ownedNames = new Set(
                  ownedRealEstate.map((p) => p.name.trim().toLowerCase()),
                );
                const regionTabs: Array<{
                  id: 'all' | 'us_la' | 'korea' | 'japan' | 'china' | 'europe' | 'other';
                  label: string;
                }> = [
                  { id: 'all', label: 'Tất cả' },
                  { id: 'us_la', label: 'Los Angeles (LA)' },
                  { id: 'korea', label: 'Hàn Quốc' },
                  { id: 'japan', label: 'Nhật Bản' },
                  { id: 'china', label: 'Trung Quốc / HK' },
                  { id: 'europe', label: 'Châu Âu' },
                  { id: 'other', label: 'Nội địa' },
                ];
                const filteredMarket = SHOWBIZ_REAL_ESTATE_MARKET.filter((mkt) => {
                  if (reRegionFilter !== 'all' && mkt.regionTag !== reRegionFilter) {
                    return false;
                  }
                  if (rePriceFilter === 'under_5m' && mkt.marketPriceUsd >= 5_000_000) {
                    return false;
                  }
                  if (
                    rePriceFilter === '5m_20m' &&
                    (mkt.marketPriceUsd < 5_000_000 || mkt.marketPriceUsd >= 20_000_000)
                  ) {
                    return false;
                  }
                  if (rePriceFilter === 'ultra_20m' && mkt.marketPriceUsd < 20_000_000) {
                    return false;
                  }
                  return true;
                });

                return (
                  <div className="space-y-2.5 rounded-2xl border border-emerald-400/25 bg-[#0e1a27]/95 p-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-semibold text-emerald-200">
                      <span className="inline-flex items-center gap-1">
                        <Globe className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                        <span>
                          Sàn BĐS Quốc tế &amp; Siêu sang LA ({accountMode === 'company' ? 'Quỹ công ty' : 'TK Cá nhân'})
                        </span>
                      </span>
                      <span className="tabular-nums text-emerald-300">
                        Số dư: {formatUsd(activeBalance)}
                      </span>
                    </div>

                    {/* Region / Country Filter */}
                    <div
                      {...reRegionFilterDrag}
                      className="mobile-h-tabs items-center gap-1 pb-0.5"
                    >
                      {regionTabs.map((rt) => {
                        const count =
                          rt.id === 'all'
                            ? SHOWBIZ_REAL_ESTATE_MARKET.length
                            : SHOWBIZ_REAL_ESTATE_MARKET.filter((m) => m.regionTag === rt.id)
                                .length;
                        const active = reRegionFilter === rt.id;
                        return (
                          <button
                            key={rt.id}
                            type="button"
                            onClick={() => setReRegionFilter(rt.id)}
                            className={`shrink-0 rounded-lg px-2 py-1 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                              active
                                ? 'bg-emerald-500/28 text-emerald-50 ring-1 ring-inset ring-emerald-400/50'
                                : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                            }`}
                          >
                            {rt.label} ({count})
                          </button>
                        );
                      })}
                    </div>

                    {/* Price Segment Filter */}
                    <div className="flex flex-wrap items-center gap-1">
                      {(
                        [
                          ['all', 'Mọi tầm giá'],
                          ['ultra_20m', 'Siêu sang $20M+'],
                          ['5m_20m', 'Cao cấp $5M–$20M'],
                          ['under_5m', 'Dưới $5M'],
                        ] as const
                      ).map(([pId, pLabel]) => (
                        <button
                          key={pId}
                          type="button"
                          onClick={() => setRePriceFilter(pId)}
                          className={`rounded-lg px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                            rePriceFilter === pId
                              ? 'bg-amber-500/25 text-amber-100 ring-1 ring-inset ring-amber-400/45'
                              : 'bg-white/[0.04] text-slate-400 hover:bg-white/[0.08] hover:text-slate-200'
                          }`}
                        >
                          {pLabel}
                        </button>
                      ))}
                      <span className="ml-auto text-[10px] text-slate-400 tabular-nums">
                        {filteredMarket.length} tin rao
                      </span>
                    </div>

                    {/* Listings */}
                    {filteredMarket.length === 0 ? (
                      <div className="rounded-xl border border-white/[0.06] bg-black/25 p-3 text-center text-[11px] text-slate-400">
                        Không có BĐS nào khớp bộ lọc khu vực &amp; tầm giá hiện tại.
                      </div>
                    ) : (
                      <div className="max-h-[420px] space-y-2 overflow-y-auto pr-0.5">
                        {filteredMarket.map((mkt) => {
                          const isOwned = ownedNames.has(mkt.name.trim().toLowerCase());
                          const isDealOpen = activeReDealId === mkt.id;
                          const canAfford = activeBalance >= mkt.marketPriceUsd;
                          const isHighValueOrIntl =
                            mkt.marketPriceUsd >= 10_000_000 || mkt.regionTag !== 'other';

                          return (
                            <div
                              key={mkt.id}
                              className="space-y-2 rounded-xl border border-white/[0.08] bg-black/30 p-2.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-[12px] font-bold text-slate-50">
                                      {mkt.name}
                                    </span>
                                    <span className="rounded bg-white/[0.07] px-1.5 py-0.5 text-[9.5px] font-semibold text-slate-200">
                                      {getPropertyTypeLabel(mkt.propertyType)}
                                    </span>
                                    <span className="rounded bg-sky-500/18 px-1.5 py-0.5 text-[9.5px] font-semibold text-sky-200">
                                      {mkt.country}
                                    </span>
                                    {mkt.marketPriceUsd >= 15_000_000 && (
                                      <span className="rounded bg-amber-500/22 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-200">
                                        Siêu sang
                                      </span>
                                    )}
                                    {isOwned && (
                                      <span className="rounded bg-emerald-500/24 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-200">
                                        Đã sở hữu
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10.5px] text-slate-300">
                                    {mkt.location} · Cho thuê ~{formatUsd(mkt.monthlyIncomeUsd)}/tháng
                                  </div>
                                  {mkt.highlights.length > 0 && (
                                    <div className="flex flex-wrap gap-1 pt-0.5">
                                      {mkt.highlights.map((hl) => (
                                        <span
                                          key={hl}
                                          className="rounded bg-white/[0.04] px-1.5 py-0.5 text-[9.5px] text-slate-300 ring-1 ring-inset ring-white/[0.06]"
                                        >
                                          {hl}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                  <p className="text-[10.5px] leading-snug text-slate-400">
                                    {mkt.note}
                                  </p>
                                </div>
                                <div className="shrink-0 text-right">
                                  <div className="text-[12.5px] font-extrabold text-emerald-300 tabular-nums">
                                    {formatUsd(mkt.marketPriceUsd)}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isDealOpen) {
                                        setActiveReDealId(null);
                                      } else {
                                        setActiveReDealId(mkt.id);
                                        setReDealMode(isHighValueOrIntl ? 'lawyer' : 'direct');
                                        setReBridgeAfterBuy(true);
                                      }
                                    }}
                                    className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-emerald-500/25 px-2.5 py-1.5 text-[10.5px] font-bold text-emerald-100 ring-1 ring-inset ring-emerald-400/40 hover:bg-emerald-500/35"
                                  >
                                    <span>{isDealOpen ? 'Đóng' : 'Giao dịch'}</span>
                                  </button>
                                </div>
                              </div>

                              {/* Transaction / Lawyer Delegation Drawer */}
                              {isDealOpen && (
                                <div className="space-y-2 rounded-xl border border-sky-400/25 bg-[#0b1424] p-2.5">
                                  <div className="grid grid-cols-2 gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setReDealMode('direct')}
                                      className={`flex min-h-[34px] items-center justify-center gap-1 rounded-lg px-2 text-[10.5px] font-semibold transition-colors ${
                                        reDealMode === 'direct'
                                          ? 'bg-emerald-500/24 text-emerald-100 ring-1 ring-inset ring-emerald-400/45'
                                          : 'bg-white/[0.04] text-slate-400 hover:text-slate-200'
                                      }`}
                                    >
                                      <Home className="h-3 w-3 shrink-0" />
                                      <span>Mua trực tiếp</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setReDealMode('lawyer')}
                                      className={`flex min-h-[34px] items-center justify-center gap-1 rounded-lg px-2 text-[10.5px] font-semibold transition-colors ${
                                        reDealMode === 'lawyer'
                                          ? 'bg-amber-500/24 text-amber-100 ring-1 ring-inset ring-amber-400/45'
                                          : 'bg-white/[0.04] text-slate-400 hover:text-slate-200'
                                      }`}
                                    >
                                      <Scale className="h-3 w-3 shrink-0" />
                                      <span>Ủy quyền luật sư</span>
                                    </button>
                                  </div>

                                  {reDealMode === 'lawyer' && (
                                    <div className="space-y-1.5 rounded-lg bg-black/25 p-2 ring-1 ring-inset ring-amber-400/20">
                                      <div className="text-[10px] font-semibold text-amber-200">
                                        Luật sư đại diện thẩm định, đàm phán &amp; ký quỹ kín (bảo mật danh tính)
                                      </div>
                                      <input
                                        type="text"
                                        value={reLawyerName}
                                        onChange={(e) => setReLawyerName(e.target.value)}
                                        placeholder="Tên luật sư / văn phòng đại diện"
                                        className="min-h-[32px] w-full rounded-lg bg-[#0c1322] px-2.5 text-[11px] text-slate-100 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.08] focus:outline-none focus:ring-amber-400/50"
                                      />
                                      <input
                                        type="text"
                                        value={reLawyerNote}
                                        onChange={(e) => setReLawyerNote(e.target.value)}
                                        placeholder="Nội dung ủy quyền (thẩm định pháp lý, đàm phán, chuyển nhượng...)"
                                        className="min-h-[32px] w-full rounded-lg bg-[#0c1322] px-2.5 text-[11px] text-slate-100 placeholder:text-slate-500 ring-1 ring-inset ring-white/[0.08] focus:outline-none focus:ring-amber-400/50"
                                      />
                                    </div>
                                  )}

                                  <label className="flex cursor-pointer items-center gap-2 text-[10.5px] text-slate-300">
                                    <input
                                      type="checkbox"
                                      checked={reBridgeAfterBuy}
                                      onChange={(e) => setReBridgeAfterBuy(e.target.checked)}
                                      className="h-3.5 w-3.5 rounded border-white/20 bg-slate-900 accent-sky-400"
                                    />
                                    <span>
                                      Đưa chi tiết giao dịch này vào mạch truyện ngay sau khi chốt mua
                                    </span>
                                  </label>

                                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleBuyMarketRealEstate(mkt, {
                                          mode: reDealMode,
                                          bridgeToStory: reBridgeAfterBuy,
                                          lawyerName: reLawyerName,
                                          lawyerNote: reLawyerNote,
                                        })
                                      }
                                      disabled={!canAfford}
                                      className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-500/28 px-2.5 text-[11px] font-bold text-emerald-50 ring-1 ring-inset ring-emerald-400/45 hover:bg-emerald-500/38 disabled:opacity-45"
                                    >
                                      <Check className="h-3.5 w-3.5 shrink-0" />
                                      <span>
                                        {canAfford
                                          ? reDealMode === 'lawyer'
                                            ? `Ủy quyền chốt mua (${formatUsd(mkt.marketPriceUsd, { compact: true })})`
                                            : `Chốt mua ngay (${formatUsd(mkt.marketPriceUsd, { compact: true })})`
                                          : `Thiếu ${formatUsd(mkt.marketPriceUsd - activeBalance, { compact: true })}`}
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onBridgeToStory(
                                          buildRealEstateStoryPrompt({
                                            name: mkt.name,
                                            propertyTypeLabel: getPropertyTypeLabel(mkt.propertyType),
                                            location: mkt.location,
                                            country: mkt.country,
                                            city: mkt.city,
                                            priceUsd: mkt.marketPriceUsd,
                                            monthlyIncomeUsd: mkt.monthlyIncomeUsd,
                                            highlights: mkt.highlights,
                                            actionKind: 'delegate_negotiate',
                                            lawyerName: reLawyerName,
                                            lawyerNote: reLawyerNote,
                                          }),
                                        );
                                        setActiveReDealId(null);
                                      }}
                                      className="inline-flex min-h-[34px] items-center justify-center gap-1 rounded-lg bg-sky-500/20 px-2.5 text-[10.5px] font-semibold text-sky-100 ring-1 ring-inset ring-sky-400/35 hover:bg-sky-500/30"
                                      title="Chưa trừ tiền ngay — đưa lệnh ủy quyền luật sư khảo sát & đàm phán vào truyện"
                                    >
                                      <Scale className="h-3.5 w-3.5 shrink-0" />
                                      <span>Gửi ủy quyền luật sư vào truyện</span>
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}

              {ownedRealEstate.length === 0 ? (
                <div className="rounded-2xl border border-white/[0.07] bg-[#101829]/95 p-4 text-center text-xs text-slate-400">
                  Chưa sở hữu BĐS nào. Nạp file nhân vật có sẵn BĐS hoặc mở “Sàn BĐS thực tế” để mua tư dinh LA siêu sang &amp; BĐS quốc tế.
                </div>
              ) : (
                ownedRealEstate.map((prop) => (
                  <div
                    key={prop.id}
                    className="space-y-1.5 rounded-2xl border border-white/[0.08] bg-[#101829]/95 p-2.5"
                  >
                    <div className="flex items-start gap-2.5">
                      <AssetThumbSlot
                        kind="realestate"
                        title={prop.name}
                        imageData={prop.imageData}
                        onPickImage={() => handleTriggerAssetPhoto('realestate', prop.id)}
                        onRemoveImage={() => handleRemoveAssetPhoto('realestate', prop.id)}
                        onZoom={onOpenLightbox}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate text-[12px] font-bold text-slate-50">
                                {prop.name}
                              </span>
                              {prop.country && (
                                <span className="rounded bg-sky-500/18 px-1.5 py-0.5 text-[9.5px] font-semibold text-sky-200">
                                  {prop.country}
                                </span>
                              )}
                              {prop.lawyerDelegated && (
                                <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-200">
                                  <Scale className="h-2.5 w-2.5 shrink-0" />
                                  <span>Ủy quyền luật sư</span>
                                </span>
                              )}
                            </div>
                            <div className="truncate text-[10.5px] text-slate-400">
                              {prop.location}
                              {prop.monthlyIncomeUsd
                                ? ` · Dòng tiền ${formatUsd(prop.monthlyIncomeUsd)}/tháng`
                                : ''}
                            </div>
                          </div>
                          <div className="shrink-0 text-right text-[12px] font-bold text-emerald-300 tabular-nums">
                            {formatUsd(prop.estimatedValueUsd)}
                          </div>
                        </div>
                        {prop.note && (
                          <p className="mt-1 text-[10.5px] text-slate-300/85">{prop.note}</p>
                        )}
                        {prop.lawyerNote && (
                          <p className="mt-0.5 text-[10px] text-amber-200/85">
                            ⚖️ {prop.lawyerNote}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-white/[0.06] pt-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onBridgeToStory(
                              buildRealEstateStoryPrompt({
                                name: prop.name,
                                propertyTypeLabel: getPropertyTypeLabel(prop.propertyType),
                                location: prop.location,
                                country: prop.country,
                                city: prop.city,
                                priceUsd: prop.estimatedValueUsd,
                                monthlyIncomeUsd: prop.monthlyIncomeUsd,
                                actionKind: 'owned_context',
                              }),
                            )
                          }
                          className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-white/[0.05] px-2 text-[10.5px] font-semibold text-slate-200 ring-1 ring-inset ring-white/[0.08] hover:bg-white/[0.1]"
                        >
                          <ArrowUpRight className="h-3 w-3 text-emerald-300" />
                          <span>Đưa vào truyện</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onBridgeToStory(
                              buildRealEstateStoryPrompt({
                                name: prop.name,
                                propertyTypeLabel: getPropertyTypeLabel(prop.propertyType),
                                location: prop.location,
                                country: prop.country,
                                city: prop.city,
                                priceUsd: prop.estimatedValueUsd,
                                monthlyIncomeUsd: prop.monthlyIncomeUsd,
                                actionKind: 'owned_lawyer',
                                lawyerName: reLawyerName,
                                lawyerNote: prop.lawyerNote || reLawyerNote,
                              }),
                            )
                          }
                          className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-amber-500/14 px-2 text-[10.5px] font-semibold text-amber-200 ring-1 ring-inset ring-amber-400/30 hover:bg-amber-500/24"
                        >
                          <Scale className="h-3 w-3 shrink-0" />
                          <span>Ủy quyền luật sư</span>
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSellRealEstate(prop)}
                        className="inline-flex min-h-[30px] items-center rounded-lg bg-rose-500/15 px-2.5 text-[10.5px] font-semibold text-rose-200 ring-1 ring-inset ring-rose-400/30 hover:bg-rose-500/25"
                      >
                        Bán lại
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* GARAGE SECTION */}
          {assetSubView === 'garage' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <div className="text-[11px] text-slate-300">
                  Tổng giá trị Garage:{' '}
                  <span className="font-bold text-amber-300 tabular-nums">
                    {formatUsd(netWorth.garageValueUsd)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCarMarket((v) => !v)}
                  className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-amber-500/20 px-2.5 text-[11px] font-semibold text-amber-100 ring-1 ring-inset ring-amber-400/40 hover:bg-amber-500/30"
                >
                  <Plus className="h-3 w-3 shrink-0" />
                  <span>{showCarMarket ? 'Đóng Showroom' : 'Showroom xe'}</span>
                </button>
              </div>

              {showCarMarket && (
                <div className="space-y-2 rounded-2xl border border-amber-400/25 bg-[#1b1812]/95 p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-semibold text-amber-200">
                    <span>Showroom xe thực tế</span>
                    <span className="tabular-nums text-amber-300">
                      Số dư: {formatUsd(activeBalance)}
                    </span>
                  </div>
                  <div
                    {...carMarketFilterDrag}
                    className="mobile-h-tabs items-center gap-1 pb-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => setCarMarketFilter('all')}
                      className={`shrink-0 rounded-lg px-2 py-1 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                        carMarketFilter === 'all'
                          ? 'bg-amber-500/28 text-amber-50 ring-1 ring-inset ring-amber-400/50'
                          : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                      }`}
                    >
                      Tất cả ({SHOWBIZ_GARAGE_MARKET.length})
                    </button>
                    {VEHICLE_TYPE_OPTIONS.filter(
                      (opt) =>
                        opt.value === 'luxury_coupe' ||
                        SHOWBIZ_GARAGE_MARKET.some((c) => c.vehicleType === opt.value),
                    ).map((opt) => {
                      const count = SHOWBIZ_GARAGE_MARKET.filter(
                        (c) => c.vehicleType === opt.value,
                      ).length;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setCarMarketFilter(opt.value)}
                          className={`shrink-0 rounded-lg px-2 py-1 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                            carMarketFilter === opt.value
                              ? 'bg-amber-500/28 text-amber-50 ring-1 ring-inset ring-amber-400/50'
                              : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                          }`}
                        >
                          {opt.label} ({count})
                        </button>
                      );
                    })}
                  </div>
                  {SHOWBIZ_GARAGE_MARKET.filter(
                    (car) =>
                      carMarketFilter === 'all' ||
                      car.vehicleType === carMarketFilter,
                  ).map((car) => (
                    <div
                      key={car.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-black/25 p-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[11.5px] font-bold text-slate-100">
                          {car.name}
                        </div>
                        <div className="truncate text-[10px] text-slate-400">
                          {getVehicleTypeLabel(car.vehicleType)} · {car.brand} · {car.color}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleBuyMarketCar(car)}
                        className="shrink-0 rounded-lg bg-amber-500/25 px-2.5 py-1.5 text-[10.5px] font-bold text-amber-100 ring-1 ring-inset ring-amber-400/40 hover:bg-amber-500/35 tabular-nums"
                      >
                        Mua {formatUsd(car.marketPriceUsd, { compact: true })}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {ownedGarage.length === 0 ? (
                <div className="rounded-2xl border border-white/[0.07] bg-[#101829]/95 p-4 text-center text-xs text-slate-400">
                  Garage đang trống. Nạp file nhân vật có sẵn xe hoặc mở “Showroom xe” để mua.
                </div>
              ) : (
                ownedGarage.map((car) => (
                  <div
                    key={car.id}
                    className="space-y-1.5 rounded-2xl border border-white/[0.08] bg-[#101829]/95 p-2.5"
                  >
                    <div className="flex items-start gap-2.5">
                      <AssetThumbSlot
                        kind="garage"
                        title={car.name}
                        imageData={car.imageData}
                        onPickImage={() => handleTriggerAssetPhoto('garage', car.id)}
                        onRemoveImage={() => handleRemoveAssetPhoto('garage', car.id)}
                        onZoom={onOpenLightbox}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[12px] font-bold text-slate-50">
                              {car.name}
                            </div>
                            <div className="truncate text-[10.5px] text-slate-400">
                              {getVehicleTypeLabel(car.vehicleType)} · {car.brand}
                              {car.color ? ` · ${car.color}` : ''}
                              {car.plateNumber ? ` · Biển ${car.plateNumber}` : ''}
                            </div>
                          </div>
                          <div className="shrink-0 text-right text-[12px] font-bold text-amber-300 tabular-nums">
                            {formatUsd(car.estimatedValueUsd)}
                          </div>
                        </div>
                        {car.note && (
                          <p className="mt-1 text-[10.5px] text-slate-300/85">{car.note}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-1.5 border-t border-white/[0.06] pt-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onBridgeToStory(
                            `[Cập nhật từ Showbiz Phone — Garage]\n${mc.name} lấy chiếc ${car.name}${car.color ? ` màu ${car.color}` : ''} từ garage riêng để di chuyển cho lịch trình tiếp theo. Hãy đưa chi tiết này vào mạch truyện tự nhiên.`,
                          )
                        }
                        className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-white/[0.05] px-2 text-[10.5px] font-semibold text-slate-200 ring-1 ring-inset ring-white/[0.08] hover:bg-white/[0.1]"
                      >
                        <ArrowUpRight className="h-3 w-3 text-amber-300" />
                        <span>Đưa vào truyện</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSellCar(car)}
                        className="inline-flex min-h-[30px] items-center rounded-lg bg-rose-500/15 px-2.5 text-[10.5px] font-semibold text-rose-200 ring-1 ring-inset ring-rose-400/30 hover:bg-rose-500/25"
                      >
                        Sang nhượng
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* STUDIO / EQUIPMENT / CATALOG SECTION */}
          {assetSubView === 'equipment' && (
            <div className="space-y-2.5">
              {/* Top Studio Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
                <div className="text-[11px] text-slate-300">
                  Giá trị Phòng thu đã lắp:{' '}
                  <span className="font-bold text-sky-300 tabular-nums">
                    {formatUsd(studioMetrics.studioValueUsd)}
                  </span>
                  <span className="ml-1.5 text-[10px] text-slate-400">
                    (Tổng kho {formatUsd(netWorth.equipmentValueUsd)})
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setStudioRoomOpen((v) => !v)}
                    className={`inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold ring-1 ring-inset ${
                      studioRoomOpen
                        ? 'bg-indigo-500/28 text-indigo-100 ring-indigo-400/45'
                        : 'bg-white/[0.06] text-slate-200 ring-white/[0.12] hover:bg-white/[0.12]'
                    }`}
                  >
                    <Sliders className="h-3 w-3 shrink-0" />
                    <span>{studioRoomOpen ? 'Thu gọn Phòng thu' : 'Mở Phòng thu Studio'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowStudioMarket((v) => !v)}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-sky-500/22 px-2.5 text-[11px] font-semibold text-sky-100 ring-1 ring-inset ring-sky-400/40 hover:bg-sky-500/32"
                  >
                    <ShoppingBag className="h-3 w-3 shrink-0" />
                    <span>{showStudioMarket ? 'Đóng cửa hàng' : 'Cửa hàng Studio'}</span>
                  </button>
                </div>
              </div>

              {/* INTERACTIVE STUDIO ROOM PANEL */}
              {studioRoomOpen && (
                <div className="space-y-2.5 rounded-2xl border border-indigo-400/30 bg-gradient-to-b from-[#131d36]/95 to-[#0c1324]/95 p-3 shadow-lg">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      {editingStudioName ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={studioNameDraft}
                            onChange={(e) => setStudioNameDraft(e.target.value)}
                            className="w-full rounded-lg border border-indigo-400/40 bg-black/40 px-2 py-1 text-xs font-bold text-white focus:outline-none"
                            placeholder="Tên phòng thu..."
                          />
                          <button
                            type="button"
                            onClick={handleSaveStudioName}
                            className="rounded-lg bg-emerald-500/25 px-2 py-1 text-[10.5px] font-bold text-emerald-100 ring-1 ring-inset ring-emerald-400/40"
                          >
                            Lưu
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Radio className="h-3.5 w-3.5 shrink-0 text-indigo-300" />
                          <span className="truncate text-[13px] font-extrabold text-white">
                            {studioMetrics.studioName}
                          </span>
                          <span className="rounded-md bg-indigo-500/25 px-1.5 py-0.5 text-[9.5px] font-bold text-indigo-200 ring-1 ring-inset ring-indigo-400/35">
                            {studioMetrics.tierLabel}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setStudioNameDraft(studioMetrics.studioName);
                              setEditingStudioName(true);
                            }}
                            className="text-[10px] text-slate-400 underline hover:text-sky-300"
                          >
                            Đổi tên
                          </button>
                        </div>
                      )}
                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10.5px] text-slate-300">
                        <span>
                          Định giá phòng thu:{' '}
                          <strong className="text-emerald-300 tabular-nums">
                            {formatUsd(studioMetrics.studioValueUsd)}
                          </strong>
                        </span>
                        <span>·</span>
                        <span>
                          Đang lắp:{' '}
                          <strong className="text-sky-200">
                            {studioMetrics.equippedCount} thiết bị ({studioMetrics.micCount} micro)
                          </strong>
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setRecordDrawerOpen((v) => !v)}
                      className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-500/90 to-fuchsia-500/90 px-3 text-[11.5px] font-extrabold text-white shadow-md shadow-rose-950/40 transition-transform active:scale-95"
                    >
                      <Mic className="h-3.5 w-3.5" />
                      <span>{recordDrawerOpen ? 'Đóng bảng Thu âm' : 'Thu âm'}</span>
                    </button>
                  </div>

                  {/* Stacked Quality & Technical Stats */}
                  <div className="grid grid-cols-5 gap-1.5 rounded-xl bg-black/30 p-2 ring-1 ring-inset ring-white/[0.06]">
                    {[
                      { label: 'Âm thanh', val: studioMetrics.audioQualityScore, color: 'text-emerald-300' },
                      { label: 'Vocal', val: studioMetrics.vocalClarityScore, color: 'text-sky-300' },
                      { label: 'Mix', val: studioMetrics.mixScore, color: 'text-indigo-300' },
                      { label: 'Master', val: studioMetrics.masterScore, color: 'text-fuchsia-300' },
                      { label: 'Phối khí', val: studioMetrics.arrangementScore, color: 'text-amber-300' },
                    ].map((st) => (
                      <div key={st.label} className="text-center">
                        <div className="text-[9.5px] text-slate-400">{st.label}</div>
                        <div className={`text-[13px] font-extrabold tabular-nums ${st.color}`}>
                          {st.val}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Passive Studio Buff Auto-Apply Banner */}
                  {(() => {
                    const passiveBuff = computePassiveStudioBuff(economy);
                    return (
                      <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.09] px-2.5 py-2 text-[10.5px] text-emerald-100">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="font-extrabold text-emerald-200">
                            Passive Studio Buff đang kích hoạt tự động
                          </span>
                          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-100 tabular-nums">
                            {passiveBuff.audioQualityScore}/100 · x{passiveBuff.streamMultiplier.toFixed(2)} stream · +{passiveBuff.criticScoreBonus} chuyên môn
                          </span>
                        </div>
                        <p className="mt-0.5 leading-snug text-emerald-100/85">
                          Mọi thiết bị đã mua và trang bị trong Studio đều mặc định tự động áp dụng chất lượng âm thanh, mix/master và điểm chuyên môn cho toàn bộ Single / EP / Album / MV mà không cần chọn hay upload file .wav thủ công.
                        </p>
                      </div>
                    );
                  })()}

                  {/* RECORDING -> MIX -> MASTER DEMO ARCHIVE DRAWER */}
                  {recordDrawerOpen && (
                    <div className="space-y-2 rounded-xl border border-rose-400/35 bg-[#150f24]/95 p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-rose-200">
                          <Mic className="h-3.5 w-3.5 text-rose-400" />
                          <span>Ghi nháp Thu âm → Phối khí → Mix → Master (tùy chọn)</span>
                        </div>
                        <span className="rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200 tabular-nums">
                          Dự kiến {previewWavQuality}/100 điểm
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                        <input
                          type="text"
                          value={wavTitle}
                          onChange={(e) => setWavTitle(e.target.value)}
                          placeholder="Tên bản thu / bài hát..."
                          className="sm:col-span-2 rounded-lg border border-white/10 bg-black/35 px-2.5 py-1.5 text-[11.5px] text-white placeholder-slate-500 focus:border-rose-400/50 focus:outline-none"
                        />
                        <input
                          type="text"
                          value={wavGenre}
                          onChange={(e) => setWavGenre(e.target.value)}
                          placeholder="Thể loại (Ballad, Rage, Trap, Cloudrap...)"
                          className="rounded-lg border border-white/10 bg-black/35 px-2.5 py-1.5 text-[11.5px] text-white placeholder-slate-500 focus:border-rose-400/50 focus:outline-none"
                        />
                      </div>

                      <div className="flex flex-wrap gap-1">
                        {SHOWBIZ_MUSIC_GENRES.map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => setWavGenre(g.label)}
                            className={`rounded-md px-1.5 py-0.5 text-[9.5px] font-semibold ring-1 ring-inset ${
                              wavGenre.toLowerCase() === g.label.toLowerCase()
                                ? 'bg-rose-500/25 text-rose-100 ring-rose-400/45'
                                : 'bg-white/[0.05] text-slate-300 ring-white/[0.08] hover:bg-white/[0.12]'
                            }`}
                          >
                            {g.shortLabel}
                          </button>
                        ))}
                      </div>
                      {(() => {
                        const gp = resolveMusicGenreProfile(wavGenre);
                        return (
                          <p className="text-[10px] leading-snug text-slate-400">
                            <span className="font-semibold text-rose-200">
                              {gp.label} ({gp.bpmRange}):
                            </span>{' '}
                            {gp.vibeSummary}
                          </p>
                        );
                      })()}

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 text-[10.5px] text-slate-300">
                          <Clock className="h-3 w-3 text-amber-300" />
                          Thời gian làm việc:
                        </span>
                        {[60, 120, 180, 240, 360].map((mins) => (
                          <button
                            key={mins}
                            type="button"
                            onClick={() => setWavDurationMinutes(mins)}
                            className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                              wavDurationMinutes === mins
                                ? 'bg-amber-500/25 text-amber-100 ring-1 ring-inset ring-amber-400/45'
                                : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12]'
                            }`}
                          >
                            {formatStudioDurationLabel(mins)}
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[10.5px]">
                        <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-white/[0.05] px-2 py-1 text-amber-200">
                          <input
                            type="checkbox"
                            checked={wavDoArrange}
                            onChange={(e) => setWavDoArrange(e.target.checked)}
                            className="h-3.5 w-3.5 rounded"
                          />
                          <span>Phối khí (+5)</span>
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-white/[0.05] px-2 py-1 text-indigo-200">
                          <input
                            type="checkbox"
                            checked={wavDoMix}
                            onChange={(e) => setWavDoMix(e.target.checked)}
                            className="h-3.5 w-3.5 rounded"
                          />
                          <span>Mix (+6)</span>
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-white/[0.05] px-2 py-1 text-fuchsia-200">
                          <input
                            type="checkbox"
                            checked={wavDoMaster}
                            onChange={(e) => setWavDoMaster(e.target.checked)}
                            className="h-3.5 w-3.5 rounded"
                          />
                          <span>Master (+7)</span>
                        </label>
                      </div>

                      <input
                        type="text"
                        value={wavArrangementNote}
                        onChange={(e) => setWavArrangementNote(e.target.value)}
                        placeholder="Ghi chú phối khí / beat / vocal layer (tùy chọn)..."
                        className="w-full rounded-lg border border-white/10 bg-black/35 px-2.5 py-1.5 text-[11px] text-slate-100 placeholder-slate-500 focus:border-rose-400/50 focus:outline-none"
                      />

                      {/* Featuring (ft.) & Cover Art Bundle */}
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        <input
                          type="text"
                          value={wavFeaturingArtist}
                          onChange={(e) => setWavFeaturingArtist(e.target.value)}
                          placeholder="Nghệ sĩ kết hợp ft. (tùy chọn, VD: Jennie, SZA...)"
                          className="w-full rounded-lg border border-white/10 bg-black/35 px-2.5 py-1.5 text-[11px] text-slate-100 placeholder-slate-500 focus:border-fuchsia-400/50 focus:outline-none"
                        />
                        <input
                          type="text"
                          value={wavFeaturingRole}
                          onChange={(e) => setWavFeaturingRole(e.target.value)}
                          placeholder="Vai trò ft. (VD: Verse 2, Hook, Producer...)"
                          className="w-full rounded-lg border border-white/10 bg-black/35 px-2.5 py-1.5 text-[11px] text-slate-100 placeholder-slate-500 focus:border-fuchsia-400/50 focus:outline-none"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-white/[0.08] bg-black/30 p-2">
                        <input
                          ref={wavCoverInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (f) void handlePickWavCover(f);
                          }}
                        />
                        {wavCoverThumb || wavCoverAvatar ? (
                          <img
                            src={wavCoverThumb || wavCoverAvatar}
                            alt="Ảnh bìa .wav"
                            className="aspect-square h-10 w-10 shrink-0 rounded-lg bg-slate-900 object-cover object-[50%_18%] ring-1 ring-white/15"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/[0.05] text-slate-400">
                            <Camera className="h-4 w-4" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => wavCoverInputRef.current?.click()}
                              className="rounded-md bg-sky-500/22 px-2 py-0.5 text-[10px] font-semibold text-sky-100 hover:bg-sky-500/32"
                            >
                              {wavCoverAvatar ? 'Đổi ảnh bìa' : '+ Chọn ảnh bìa (.wav)'}
                            </button>
                            {wavCoverAvatar && (
                              <button
                                type="button"
                                onClick={() => {
                                  setWavCoverAvatar(undefined);
                                  setWavCoverThumb(undefined);
                                }}
                                className="rounded-md bg-rose-500/20 px-1.5 py-0.5 text-[10px] text-rose-200 hover:bg-rose-500/30"
                              >
                                Gỡ ảnh
                              </button>
                            )}
                          </div>
                          <input
                            type="text"
                            value={wavCoverDesc}
                            onChange={(e) => setWavCoverDesc(e.target.value)}
                            placeholder="Mô tả ngắn ảnh bìa thật (để cắt cảnh NPC mô tả đúng, không bịa)..."
                            className="w-full rounded-md border border-white/10 bg-black/40 px-2 py-1 text-[10.5px] text-slate-100 placeholder-slate-500 focus:border-sky-400/50 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10.5px] text-slate-300">
                          <span>Lời bài hát đầy đủ (Full Lyrics — lưu trọn bài vào .wav)</span>
                          <span className="text-[10px] text-sky-300 tabular-nums">
                            {wavLyrics.trim()
                              ? `${wavLyrics.trim().split(/\r?\n/).filter((l) => l.trim()).length} dòng`
                              : 'Giữ nguyên toàn bộ Verse / Chorus / Bridge'}
                          </span>
                        </div>
                        <textarea
                          rows={4}
                          value={wavLyrics}
                          onChange={(e) => setWavLyrics(e.target.value)}
                          placeholder="Dán toàn bộ lời bài hát (Full Lyrics) vào đây — sẽ lưu nguyên vẹn sang Distro và khi cắt cảnh NPC nghe trọn bài..."
                          className="w-full rounded-lg border border-white/10 bg-black/40 px-2.5 py-2 text-[11.5px] leading-relaxed text-slate-100 placeholder-slate-500 focus:border-rose-400/50 focus:outline-none"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 text-[10.5px] text-slate-200">
                          <input
                            type="checkbox"
                            checked={wavBridgeToStory}
                            onChange={(e) => setWavBridgeToStory(e.target.checked)}
                            className="h-3.5 w-3.5 rounded"
                          />
                          <span>Đưa vào truyện thành 1 lượt thu âm / mix / master / phối khí</span>
                        </label>
                        <button
                          type="button"
                          onClick={handleCreateStudioWav}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-emerald-500/28 px-3 text-[11px] font-extrabold text-emerald-100 ring-1 ring-inset ring-emerald-400/45 hover:bg-emerald-500/38"
                        >
                          <FileAudio className="h-3.5 w-3.5" />
                          <span>Lưu bản thu nháp phòng thu</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* EQUIPPED SLOTS INSIDE STUDIO */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10.5px] font-semibold text-indigo-200">
                      <span>Thiết bị đang trang bị trong Phòng thu ({studioMetrics.equippedItems.length})</span>
                      <span className="text-[10px] text-slate-400">Hỗ trợ nhiều micro &amp; dàn gear cùng lúc</span>
                    </div>
                    {studioMetrics.equippedItems.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-white/15 bg-black/20 p-2.5 text-center text-[11px] text-slate-400">
                        Phòng thu chưa lắp thiết bị nào. Bấm “Lắp vào Phòng thu” ở danh sách đồ đã mua bên dưới hoặc mua thêm từ Cửa hàng Studio.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-1.5">
                        {studioMetrics.equippedItems.map((eq) => (
                          <div
                            key={eq.id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/[0.07] px-2.5 py-2"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="rounded bg-indigo-500/30 px-1.5 py-0.5 text-[9.5px] font-bold text-indigo-100">
                                  {STUDIO_SLOT_LABELS[eq.resolvedSlot]}
                                </span>
                                <span className="truncate text-[11.5px] font-bold text-white">
                                  {eq.name}
                                </span>
                              </div>
                              <div className="mt-0.5 text-[10px] text-emerald-200/90 tabular-nums">
                                +{formatUsd(eq.estimatedValueUsd)} · Âm thanh +{eq.resolvedQuality} · Mix +{eq.resolvedMix} · Master +{eq.resolvedMaster} · Phối +{eq.resolvedArrangement}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleToggleEquipStudioGear(eq)}
                              className="shrink-0 rounded-lg bg-white/[0.08] px-2 py-1 text-[10px] font-semibold text-slate-200 hover:bg-rose-500/25 hover:text-rose-100"
                            >
                              Tháo ra
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* UNEQUIPPED OWNED GEAR READY TO INSTALL */}
                  {studioMetrics.unequippedItems.length > 0 && (
                    <div className="space-y-1.5 border-t border-white/[0.07] pt-2">
                      <div className="text-[10.5px] font-semibold text-amber-200">
                        Đồ đã mua chưa lắp vào Phòng thu ({studioMetrics.unequippedItems.length})
                      </div>
                      <div className="grid grid-cols-1 gap-1.5">
                        {studioMetrics.unequippedItems.map((eq) => (
                          <div
                            key={eq.id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/20 bg-amber-500/[0.06] px-2.5 py-1.5"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-[11px] font-bold text-slate-100">
                                {eq.name}
                              </div>
                              <div className="text-[10px] text-slate-400 tabular-nums">
                                {STUDIO_SLOT_LABELS[eq.resolvedSlot]} · {formatUsd(eq.estimatedValueUsd)} · +{eq.resolvedQuality} điểm âm thanh
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleToggleEquipStudioGear(eq)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-500/25 px-2.5 py-1 text-[10.5px] font-bold text-emerald-100 ring-1 ring-inset ring-emerald-400/40 hover:bg-emerald-500/35"
                            >
                              <Wrench className="h-3 w-3" />
                              <span>Lắp vào Phòng thu</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* STUDIO DEMO RECORDING ARCHIVE */}
                  <div className="space-y-1.5 border-t border-white/[0.08] pt-2">
                    <div className="flex items-center justify-between text-[10.5px] font-semibold text-sky-200">
                      <span className="inline-flex items-center gap-1">
                        <FileAudio className="h-3.5 w-3.5 text-sky-300" />
                        Sổ bản thu Demo phòng thu ({studioWavFiles.length})
                      </span>
                      <span className="text-[10px] text-slate-400">
                        Không bắt buộc chọn file khi phát hành Distro
                      </span>
                    </div>

                    {studioWavFiles.length === 0 ? (
                      <div className="rounded-xl bg-black/25 px-3 py-2.5 text-center text-[10.5px] text-slate-400">
                        Bạn có thể phát hành nhạc trực tiếp ở mục <strong className="text-sky-300">Phân phối nhạc (Distro)</strong> — toàn bộ thiết bị Studio sẽ tự động áp dụng mà không cần tạo file .wav.
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {studioWavFiles.map((wav) => {
                          const isExp = expandedWavId === wav.id;
                          const lyricLineCount = (wav.lyrics || '')
                            .split(/\r?\n/)
                            .map((l) => l.trim())
                            .filter(Boolean).length;
                          const thumbSrc = wav.coverThumbData || wav.coverAvatarData;
                          return (
                            <div
                              key={wav.id}
                              className="space-y-1.5 rounded-xl border border-sky-400/22 bg-[#0b1324]/95 p-2.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex min-w-0 flex-1 items-start gap-2">
                                  {thumbSrc && (
                                    <img
                                      src={thumbSrc}
                                      alt={wav.title}
                                      loading="lazy"
                                      decoding="async"
                                      className="h-10 w-10 aspect-square shrink-0 rounded-lg object-cover object-[50%_18%] ring-1 ring-white/15"
                                    />
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="truncate text-[11.5px] font-extrabold text-white">
                                        {wav.fileName}
                                      </span>
                                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-200 tabular-nums">
                                        {wav.audioQualityScore}/100
                                      </span>
                                      {wav.featuringArtist && (
                                        <span className="rounded bg-fuchsia-500/22 px-1.5 py-0.5 text-[9.5px] font-bold text-fuchsia-100">
                                          ft. {wav.featuringArtist}
                                        </span>
                                      )}
                                      {wav.releasedToDistro && (
                                        <span className="rounded bg-sky-500/25 px-1.5 py-0.5 text-[9.5px] font-bold text-sky-100">
                                          Đã lên Distro
                                        </span>
                                      )}
                                    </div>
                                    <div className="mt-0.5 text-[10px] text-slate-400">
                                      “{wav.title}”
                                      {wav.featuringArtist
                                        ? ` (ft. ${wav.featuringArtist}${wav.featuringRole ? ` · ${wav.featuringRole}` : ''})`
                                        : ''}{' '}
                                      · {wav.genre} · {wav.durationLabel}
                                      {wav.storyTimeLabel ? ` · ${wav.storyTimeLabel}` : ''}
                                    </div>
                                    {wav.coverDescription && (
                                      <div className="mt-0.5 truncate text-[9.5px] text-sky-300/90">
                                        Ảnh bìa: {wav.coverDescription}
                                      </div>
                                    )}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setExpandedWavId(isExp ? null : wav.id)}
                                  className="shrink-0 rounded-lg bg-white/[0.06] px-2 py-1 text-[10px] text-slate-300 hover:bg-white/[0.12]"
                                >
                                  {isExp
                                    ? 'Ẩn lyric'
                                    : lyricLineCount > 0
                                      ? `Full lyric (${lyricLineCount} dòng)`
                                      : 'Xem lyric'}
                                </button>
                              </div>

                              {/* Interactive Mix / Master / Phối khí stage toggles */}
                              <div className="flex flex-wrap items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleToggleWavStage(wav, 'arrange')}
                                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                                    wav.arrangementStatus === 'arranged'
                                      ? 'bg-amber-500/22 text-amber-100 ring-1 ring-inset ring-amber-400/40'
                                      : 'bg-white/[0.05] text-slate-400'
                                  }`}
                                >
                                  {wav.arrangementStatus === 'arranged' && <Check className="h-2.5 w-2.5" />}
                                  <span>{wav.arrangementStatus === 'arranged' ? 'Đã phối khí' : 'Chưa phối khí'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleWavStage(wav, 'mix')}
                                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                                    wav.mixStatus === 'mixed'
                                      ? 'bg-indigo-500/22 text-indigo-100 ring-1 ring-inset ring-indigo-400/40'
                                      : 'bg-white/[0.05] text-slate-400'
                                  }`}
                                >
                                  {wav.mixStatus === 'mixed' && <Check className="h-2.5 w-2.5" />}
                                  <span>{wav.mixStatus === 'mixed' ? 'Đã Mix' : 'Chưa Mix'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleWavStage(wav, 'master')}
                                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                                    wav.masterStatus === 'mastered'
                                      ? 'bg-fuchsia-500/22 text-fuchsia-100 ring-1 ring-inset ring-fuchsia-400/40'
                                      : 'bg-white/[0.05] text-slate-400'
                                  }`}
                                >
                                  {wav.masterStatus === 'mastered' && <Check className="h-2.5 w-2.5" />}
                                  <span>{wav.masterStatus === 'mastered' ? 'Đã Master' : 'Chưa Master'}</span>
                                </button>
                              </div>

                              {isExp && (
                                <div className="max-h-60 overflow-y-auto rounded-lg bg-black/35 p-2.5 text-[10.5px] leading-relaxed text-slate-200">
                                  {wav.lyrics && wav.lyrics.trim() ? (
                                    <pre className="whitespace-pre-wrap font-sans text-[10.5px] leading-relaxed text-slate-200">
                                      {wav.lyrics.trim()}
                                    </pre>
                                  ) : (
                                    <div className="text-slate-400">Chưa nhập lyric cho bản thu này.</div>
                                  )}
                                </div>
                              )}

                              <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-white/[0.06] pt-1.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {onOpenDistributorWithWav && (
                                    <button
                                      type="button"
                                      onClick={() => onOpenDistributorWithWav(wav.id)}
                                      className="inline-flex min-h-[28px] items-center gap-1 rounded-lg bg-sky-500/25 px-2.5 text-[10.5px] font-bold text-sky-100 ring-1 ring-inset ring-sky-400/40 hover:bg-sky-500/35"
                                    >
                                      <Upload className="h-3 w-3" />
                                      <span>Gửi sang Distro</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const fullLyric = (wav.lyrics || '').trim();
                                      const ftLine = wav.featuringArtist
                                        ? `\n- Hợp tác Featuring (ft.): ${wav.featuringArtist}${wav.featuringRole ? ` (${wav.featuringRole})` : ''}`
                                        : '';
                                      const coverLine = wav.coverDescription
                                        ? `\n- Ảnh bìa thật đã lưu: ${wav.coverDescription}`
                                        : wav.coverAvatarData || wav.coverThumbData
                                          ? '\n- Ảnh bìa: Đã đính kèm ảnh bìa chính thức (không tự bịa mô tả ảnh bìa khác).'
                                          : '';
                                      onBridgeToStory(
                                        `[Phòng thu Studio — Nghe file ${wav.fileName}]\n${mc.name} mở file ${wav.fileName} ("${wav.title}" · ${wav.genre} · Chất lượng ${wav.audioQualityScore}/100 · Phối khí: ${wav.arrangementStatus === 'arranged' ? 'Đã phối' : 'Bản nháp'} / Mix: ${wav.mixStatus === 'mixed' ? 'Đã mix' : 'Thô'} / Master: ${wav.masterStatus === 'mastered' ? 'Đã master' : 'Chưa'}).${ftLine}${coverLine}\n${fullLyric ? `TOÀN BỘ LYRIC CHÍNH THỨC (BẮT BUỘC trích nguyên văn từng cụm 2–4 câu / 4 bar trong ngoặc kép hoặc blockquote \`> ...\` NGAY TRƯỚC KHI NPC phản ứng & bình phẩm, giữ nhịp nghe 2–4 câu -> hiện nguyên văn -> phản ứng ngay qua 2–3 đoạn đắt giá; CẤM tóm tắt chung chung không trích lời):\n${fullLyric}` : ''}`,
                                      );
                                    }}
                                    className="inline-flex min-h-[28px] items-center gap-1 rounded-lg bg-white/[0.06] px-2 text-[10px] font-semibold text-slate-200 hover:bg-white/[0.12]"
                                  >
                                    <ArrowUpRight className="h-3 w-3 text-sky-300" />
                                    <span>Đưa vào truyện</span>
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateEconomy((prev) =>
                                      deleteShowbizStudioWavFile(prev, wav.id),
                                    )
                                  }
                                  className="rounded-lg p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                                  title="Xóa file .wav"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {showStudioMarket && (
                <div className="space-y-1.5 rounded-2xl border border-sky-400/25 bg-[#0e172a]/95 p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-semibold text-sky-200">
                    <span>
                      Cửa hàng Studio &amp; Thiết bị ({accountMode === 'company' ? 'Quỹ công ty' : 'TK Cá nhân'})
                    </span>
                    <span className="tabular-nums text-sky-300">
                      Số dư: {formatUsd(activeBalance)}
                    </span>
                  </div>
                  {SHOWBIZ_STUDIO_EQUIPMENT_MARKET.map((item) => {
                    const canAfford = activeBalance >= item.marketPriceUsd;
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-black/25 p-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-bold text-sky-200">
                              {STUDIO_SLOT_LABELS[item.slotType]}
                            </span>
                            <span className="truncate text-[11.5px] font-bold text-slate-100">
                              {item.name}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate text-[10px] text-emerald-300/90">
                            Âm thanh +{item.audioQualityBonus} · Mix +{item.mixBonus} · Master +{item.masterBonus} · Phối +{item.arrangementBonus}
                          </div>
                          <div className="truncate text-[10px] text-slate-400">
                            {item.note}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => handleBuyMarketStudio(item)}
                          className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[10.5px] font-bold ring-1 ring-inset tabular-nums ${
                            canAfford
                              ? 'bg-sky-500/25 text-sky-100 ring-sky-400/40 hover:bg-sky-500/35'
                              : 'cursor-not-allowed bg-white/[0.04] text-slate-500 ring-white/[0.08]'
                          }`}
                        >
                          Mua -{formatUsd(item.marketPriceUsd, { compact: true })}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="rounded-2xl border border-white/[0.08] bg-[#101829]/95 p-2.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-sky-200">
                    Mua tùy chỉnh hoặc ghi nhận Studio / Catalog
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[10.5px] text-slate-300">
                    <input
                      type="checkbox"
                      checked={newEqPurchaseReal}
                      onChange={(e) => setNewEqPurchaseReal(e.target.checked)}
                      className="h-3.5 w-3.5 rounded"
                    />
                    <span>Trừ tiền thật từ {accountMode === 'company' ? 'Quỹ Cty' : 'TK Cá nhân'}</span>
                  </label>
                </div>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                  <input
                    type="text"
                    value={newEqName}
                    onChange={(e) => setNewEqName(e.target.value)}
                    placeholder="VD: Phòng thu Wav LAB, Micro U87, Catalog Master..."
                    className="sm:col-span-2 rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 text-[11.5px] text-slate-100 placeholder-slate-500 focus:border-sky-400/50 focus:outline-none"
                  />
                  <select
                    value={newEqCat}
                    onChange={(e) =>
                      setNewEqCat(
                        e.target.value as PersonalStudioEquipmentItem['category'],
                      )
                    }
                    className="rounded-lg border border-white/10 bg-[#0b1322] px-2 py-1.5 text-[11px] text-slate-100 focus:border-sky-400/50 focus:outline-none"
                  >
                    <option value="studio">Studio</option>
                    <option value="equipment">Thiết bị / Micro</option>
                    <option value="catalog">Catalog nhạc</option>
                    <option value="instrument">Nhạc cụ</option>
                    <option value="rights">Bản quyền</option>
                    <option value="other">Khác</option>
                  </select>
                </div>
                <div className="flex items-center gap-1.5">
                  <CurrencyInput
                    value={newEqValue}
                    onChangeValue={setNewEqValue}
                    placeholder="Giá trị USD (VD: 15.000)"
                    className="flex-1 rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 text-[11.5px] text-slate-100 placeholder-slate-500 focus:border-sky-400/50 focus:outline-none tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={handleAddEquipment}
                    className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg bg-sky-500/24 px-3 text-[11px] font-bold text-sky-100 ring-1 ring-inset ring-sky-400/40 hover:bg-sky-500/35"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{newEqPurchaseReal ? 'Mua & Lưu' : 'Ghi nhận'}</span>
                  </button>
                </div>
              </div>

              {ownedEquipment.length === 0 ? (
                <div className="rounded-2xl border border-white/[0.07] bg-[#101829]/95 p-4 text-center text-xs text-slate-400">
                  Chưa có thiết bị / phòng thu / catalog nào được khai báo.
                </div>
              ) : (
                ownedEquipment.map((eq) => {
                  const meta = inferStudioGearMetadata(eq);
                  return (
                    <div
                      key={eq.id}
                      className="space-y-1.5 rounded-2xl border border-white/[0.08] bg-[#101829]/95 p-2.5"
                    >
                      <div className="flex items-start gap-2.5">
                        <AssetThumbSlot
                          kind="equipment"
                          title={eq.name}
                          imageData={eq.imageData}
                          onPickImage={() => handleTriggerAssetPhoto('equipment', eq.id)}
                          onRemoveImage={() => handleRemoveAssetPhoto('equipment', eq.id)}
                          onZoom={onOpenLightbox}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1">
                                <span className="truncate text-[12px] font-bold text-slate-100">
                                  {eq.name}
                                </span>
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                                    meta.isEquipped
                                      ? 'bg-emerald-500/22 text-emerald-200'
                                      : 'bg-amber-500/18 text-amber-200'
                                  }`}
                                >
                                  {meta.isEquipped ? 'Đang lắp trong Studio' : 'Trong kho'}
                                </span>
                              </div>
                              <div className="text-[10.5px] text-slate-400">
                                {STUDIO_SLOT_LABELS[meta.slotType]} · Âm thanh +{meta.audioQualityBonus}
                                {eq.note ? ` · ${eq.note}` : ''}
                              </div>
                            </div>
                            <div className="shrink-0 text-right text-[12px] font-bold text-sky-300 tabular-nums">
                              {formatUsd(eq.estimatedValueUsd)}
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-white/[0.06] pt-1.5">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleEquipStudioGear(eq)}
                            className={`inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2.5 text-[10.5px] font-semibold ring-1 ring-inset ${
                              meta.isEquipped
                                ? 'bg-indigo-500/20 text-indigo-100 ring-indigo-400/35 hover:bg-indigo-500/30'
                                : 'bg-emerald-500/22 text-emerald-100 ring-emerald-400/40 hover:bg-emerald-500/32'
                            }`}
                          >
                            <Wrench className="h-3 w-3" />
                            <span>{meta.isEquipped ? 'Tháo khỏi Studio' : 'Lắp vào Studio'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onBridgeToStory(
                                `[Cập nhật từ Showbiz Phone — Studio & Thiết bị]\n${mc.name} làm việc với "${eq.name}" (${STUDIO_SLOT_LABELS[meta.slotType]}, trị giá ${formatUsd(eq.estimatedValueUsd)}) trong phòng thu riêng. Hãy đưa chi tiết này vào mạch truyện hiện tại một cách tự nhiên.`,
                              )
                            }
                            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-white/[0.05] px-2 text-[10.5px] font-semibold text-slate-200 ring-1 ring-inset ring-white/[0.08] hover:bg-white/[0.1]"
                          >
                            <ArrowUpRight className="h-3 w-3 text-sky-300" />
                            <span>Đưa vào truyện</span>
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {eq.estimatedValueUsd > 0 && (
                            <button
                              type="button"
                              onClick={() => handleSellEquipment(eq)}
                              className="inline-flex min-h-[30px] items-center rounded-lg bg-emerald-500/15 px-2.5 text-[10.5px] font-semibold text-emerald-200 ring-1 ring-inset ring-emerald-400/30 hover:bg-emerald-500/25"
                            >
                              Thanh lý
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateEconomy((prev) =>
                                removePersonalEquipmentItem(prev, eq.id),
                              )
                            }
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                            title="Xóa khỏi danh sách"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {/* MULTI-SLOT VENTURES & FASHION BST LIST */}
      {innerTab === 'ventures' && (
        <div id="ventures-list-container" className="space-y-2.5">
          {economy.ventures.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-[#0e1628] px-3 py-2">
              <div className="min-w-0 text-[11px] text-slate-300">
                <span className="font-bold text-emerald-300">
                  {economy.ventures.filter((v) => v.status === 'active').length} slot đang chạy
                </span>{' '}
                · Ngày truyện:{' '}
                <span className="font-semibold text-slate-100">
                  {getStoryClockStamp(state.memory?.storyClock).dateLabel}
                </span>
              </div>
              <button
                type="button"
                onClick={handleSyncVenturesByClock}
                className="inline-flex min-h-[30px] shrink-0 items-center gap-1.5 rounded-lg bg-sky-500/18 px-2.5 text-[11px] font-semibold text-sky-200 ring-1 ring-inset ring-sky-400/30 hover:bg-sky-500/28 whitespace-nowrap"
              >
                <RefreshCw className="h-3 w-3 shrink-0" />
                <span>Đồng bộ tiến độ theo ngày truyện</span>
              </button>
            </div>
          )}

          {/* Horizontal Quick-Select Shelf: Created & On-Sale Products */}
          {myCreatedProducts.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-white/[0.08] bg-[#0d1628] p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11.5px] font-bold text-slate-100">
                    Sản phẩm của tôi ({myCreatedProducts.length} mẫu vừa tạo & đang lên kệ)
                  </div>
                  <div className="text-[9.5px] text-slate-400">
                    Chạm 1 mẫu để nhân bản phối màu, đăng MXH quảng bá hoặc cho {mc.name || 'Main'} diện ngay
                  </div>
                </div>
                {activeSelectedQuickProduct && (
                  <button
                    type="button"
                    onClick={() => setSelectedQuickProductKey(null)}
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-slate-400 hover:text-white"
                    aria-label="Đóng thao tác nhanh"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div
                {...quickProductShelfScroll}
                className="flex gap-2 overflow-x-auto pb-1 select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {myCreatedProducts.map((entry) => {
                  const isSelected = selectedQuickProductKey === entry.key;
                  const tier = entry.item.editionTier || 'gr';
                  return (
                    <div
                      key={entry.key}
                      role="button"
                      tabIndex={0}
                      onClick={() =>
                        setSelectedQuickProductKey((cur) => (cur === entry.key ? null : entry.key))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedQuickProductKey((cur) =>
                            cur === entry.key ? null : entry.key,
                          );
                        }
                      }}
                      className={`flex w-[184px] shrink-0 cursor-pointer flex-col gap-1.5 rounded-xl p-2 text-left transition ring-1 ring-inset ${
                        isSelected
                          ? 'bg-sky-500/18 ring-sky-400/60'
                          : 'bg-[#121d33] ring-white/[0.07] hover:bg-[#172540]'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-900 ring-1 ring-white/10">
                          {entry.item.imageData || entry.venture.coverImageData ? (
                            <img
                              src={entry.item.imageData || entry.venture.coverImageData}
                              alt={entry.item.name}
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover object-[50%_20%]"
                            />
                          ) : (
                            <Package className="h-3.5 w-3.5 text-sky-300" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-1">
                            <div className="truncate text-[10.5px] font-bold text-slate-100">
                              {entry.item.name}
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenEditProduct(entry.venture, entry.item);
                              }}
                              title={`Sửa mẫu ${entry.item.name}`}
                              className="inline-flex h-5 shrink-0 items-center gap-0.5 rounded-md bg-white/[0.08] px-1.5 text-[9px] font-bold text-slate-200 ring-1 ring-inset ring-white/15 hover:bg-sky-500/25 hover:text-sky-100 hover:ring-sky-400/40"
                            >
                              <Pencil className="h-2.5 w-2.5 shrink-0" />
                              <span>Sửa</span>
                            </button>
                          </div>
                          <div className="truncate text-[9px] text-slate-400">
                            {entry.venture.dropCode ? `[${entry.venture.dropCode}] ` : ''}
                            {entry.venture.name}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-1 text-[9px] tabular-nums">
                        <span
                          className={`rounded px-1.5 py-0.5 font-bold ring-1 ${
                            tier === 'limited'
                              ? 'bg-amber-500/20 text-amber-200 ring-amber-400/40'
                              : tier === 'collab'
                                ? 'bg-fuchsia-500/20 text-fuchsia-200 ring-fuchsia-400/40'
                                : 'bg-sky-500/18 text-sky-200 ring-sky-400/35'
                          }`}
                        >
                          {tier === 'limited' ? 'Limited' : tier === 'collab' ? 'Collab' : 'Core'}
                        </span>
                        <span
                          className={`font-semibold ${
                            entry.isSoldOut ? 'text-rose-300' : 'text-emerald-300'
                          }`}
                        >
                          {entry.isSoldOut
                            ? 'SOLD OUT'
                            : `Còn ${entry.remainingQty}/${entry.item.batchQty}`}
                        </span>
                        <span className="font-bold text-slate-100">
                          {formatUsd(entry.item.unitPriceUsd)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Compact Quick Action Drawer for Selected Product */}
              {activeSelectedQuickProduct && (
                <div className="space-y-1.5 rounded-xl bg-[#09101f] p-2.5 ring-1 ring-inset ring-sky-400/35">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[10.5px]">
                    <div className="min-w-0 truncate font-bold text-sky-100">
                      {activeSelectedQuickProduct.item.name}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleJumpToVenture(activeSelectedQuickProduct.venture.id)}
                      className="text-[9.5px] font-semibold text-sky-300 hover:underline"
                    >
                      Đi tới {activeSelectedQuickProduct.venture.dropCode || activeSelectedQuickProduct.venture.name} →
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenEditProduct(
                          activeSelectedQuickProduct.venture,
                          activeSelectedQuickProduct.item,
                        )
                      }
                      className="inline-flex min-h-[32px] items-center justify-center gap-1.5 rounded-lg bg-white/[0.08] px-2 text-[10.5px] font-bold text-slate-100 ring-1 ring-inset ring-white/20 hover:bg-sky-500/22 hover:text-sky-100 hover:ring-sky-400/45"
                    >
                      <Pencil className="h-3.5 w-3.5 shrink-0" />
                      <span>Sửa mẫu</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenRestock(
                          activeSelectedQuickProduct.venture,
                          activeSelectedQuickProduct.item,
                        )
                      }
                      className="inline-flex min-h-[32px] items-center justify-center gap-1.5 rounded-lg bg-indigo-500/22 px-2 text-[10.5px] font-bold text-indigo-100 ring-1 ring-inset ring-indigo-400/45 hover:bg-indigo-500/32"
                    >
                      <PackagePlus className="h-3.5 w-3.5 shrink-0" />
                      <span>Restock / Nhập kho</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleCloneProductColorway(
                          activeSelectedQuickProduct.venture,
                          activeSelectedQuickProduct.item,
                        )
                      }
                      className="inline-flex min-h-[32px] items-center justify-center gap-1.5 rounded-lg bg-amber-500/18 px-2 text-[10.5px] font-bold text-amber-100 ring-1 ring-inset ring-amber-400/40 hover:bg-amber-500/28"
                    >
                      <Copy className="h-3.5 w-3.5 shrink-0" />
                      <span>Nhân bản màu mới</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handlePromoteSingleProductToMxh(
                          activeSelectedQuickProduct.venture,
                          activeSelectedQuickProduct.item,
                        )
                      }
                      className="inline-flex min-h-[32px] items-center justify-center gap-1.5 rounded-lg bg-sky-500/18 px-2 text-[10.5px] font-bold text-sky-100 ring-1 ring-inset ring-sky-400/40 hover:bg-sky-500/28"
                    >
                      <Share2 className="h-3.5 w-3.5 shrink-0" />
                      <span>Đăng MXH mẫu này</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleWearProductInStory(
                          activeSelectedQuickProduct.venture,
                          activeSelectedQuickProduct.item,
                        )
                      }
                      className="col-span-2 inline-flex min-h-[32px] items-center justify-center gap-1.5 rounded-lg bg-emerald-500/20 px-2 text-[10.5px] font-bold text-emerald-100 ring-1 ring-inset ring-emerald-400/45 hover:bg-emerald-500/30 sm:col-span-1"
                    >
                      <Shirt className="h-3.5 w-3.5 shrink-0" />
                      <span>Diện ngay trong truyện</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 1-Tap Restock / Mass Inventory Drawer */}
          {activeRestockContext && (() => {
            const { venture: rVenture, item: rItem } = activeRestockContext;
            const rTier = rItem.editionTier || 'gr';
            const isCoreGr = rTier === 'gr';
            const nextWave = (rItem.restockCount || 0) + 2;
            const remainNow = Math.max(0, rItem.batchQty - rItem.soldQty);
            const unitCost = Math.max(0, rItem.unitCostUsd || 0);
            const totalCostUsd = Number((unitCost * Math.max(0, restockQty)).toFixed(2));
            const payAcc: ShowbizBankAccountMode =
              accountMode === 'company' && economy.companyFounded ? 'company' : 'personal';
            const payBal =
              payAcc === 'company' ? economy.companyBalanceUsd : economy.personalBalanceUsd;
            const canAffordRestock = totalCostUsd <= payBal + 0.01;
            const presets = isCoreGr
              ? [1_000, 5_000, 10_000, 25_000]
              : [100, 300, 500, 1_000];
            const ownedFlagships = economy.flagshipStores || [];
            const canSubmit =
              restockQty >= 1 &&
              canAffordRestock &&
              (isCoreGr || restockLimitedConfirmed);

            return (
              <div
                id="restock-quick-panel"
                className="space-y-2.5 rounded-2xl border border-indigo-400/45 bg-[#0d182d] p-3 shadow-lg"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-bold text-indigo-100">
                      <PackagePlus className="h-4 w-4 shrink-0 text-indigo-300" />
                      <span className="truncate">
                        Restock / Nhập thêm kho — {rItem.name}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9px] font-bold ring-1 ${
                          rTier === 'limited'
                            ? 'bg-amber-500/20 text-amber-200 ring-amber-400/40'
                            : rTier === 'collab'
                              ? 'bg-fuchsia-500/20 text-fuchsia-200 ring-fuchsia-400/40'
                              : 'bg-sky-500/20 text-sky-200 ring-sky-400/40'
                        }`}
                      >
                        {FASHION_EDITION_TIER_LABELS[rTier]}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[10px] text-slate-400 tabular-nums">
                      BST {rVenture.dropCode ? `[${rVenture.dropCode}] ` : ''}
                      {rVenture.name} · Tồn hiện tại:{' '}
                      <strong className="text-slate-200">
                        {remainNow.toLocaleString('en-US')}/{rItem.batchQty.toLocaleString('en-US')} sp
                      </strong>{' '}
                      · Giá vốn SX gốc:{' '}
                      <strong className="text-amber-200">{formatUsd(unitCost)}/sp</strong> (bán{' '}
                      {formatUsd(rItem.unitPriceUsd)})
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRestockTarget(null)}
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-slate-300 hover:bg-white/[0.12]"
                    aria-label="Đóng bảng Restock"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Limited / Collab Rarity Warning & Re-release Option */}
                {!isCoreGr ? (
                  <div className="space-y-1.5 rounded-xl border border-amber-400/40 bg-amber-500/10 p-2.5 text-[10.5px] text-amber-100">
                    <div className="flex items-start gap-1.5">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                      <div className="leading-snug">
                        <strong className="text-amber-200">Cảnh báo giữ độ hiếm ({FASHION_EDITION_TIER_LABELS[rTier]}):</strong>{' '}
                        Sản phẩm giới hạn có giá trị sưu tầm cao khi giữ số lượng khan hiếm. Nếu vẫn muốn sản xuất thêm, hệ thống sẽ mở dưới dạng{' '}
                        <strong>Restock Đợt {nextWave} (Re-release)</strong>.
                      </div>
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-[10.5px] font-bold text-amber-100">
                      <input
                        type="checkbox"
                        checked={restockLimitedConfirmed}
                        onChange={(e) => setRestockLimitedConfirmed(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-amber-400/50 bg-slate-900 accent-amber-400"
                      />
                      <span>Xác nhận mở Restock Đợt {nextWave} (Re-release)</span>
                    </label>
                  </div>
                ) : (
                  <div className="flex items-start gap-1.5 rounded-xl bg-emerald-500/10 px-2.5 py-2 text-[10px] text-emerald-100 ring-1 ring-inset ring-emerald-400/30">
                    <Store className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
                    <div className="leading-snug">
                      {ownedFlagships.length > 0 ? (
                        <>
                          <strong className="text-emerald-200">Tự động phân phối toàn chuỗi Flagship:</strong>{' '}
                          Lô hàng Bản Core (GR) sẽ tự động lên kệ tại cả{' '}
                          <strong>{ownedFlagships.length} cửa hàng</strong> (
                          {ownedFlagships.map((s) => s.cityLabel).join(', ')}) và cộng hưởng tăng doanh thu bán lẻ/ngày ngay lập tức.
                        </>
                      ) : (
                        <>
                          <strong className="text-emerald-200">Chuẩn phân phối hàng loạt (Core / GR):</strong>{' '}
                          Nhập kho không cần tạo lại mẫu. Khi bạn mở Cửa hàng Flagship, mẫu Core GR này sẽ tự động lên kệ toàn chuỗi!
                        </>
                      )}
                    </div>
                  </div>
                )}

                {/* Preset Quantity Chips + Custom Number Input */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {presets.map((presetVal) => (
                      <button
                        key={presetVal}
                        type="button"
                        onClick={() => setRestockQty(presetVal)}
                        className={`min-h-[30px] rounded-lg px-2.5 text-[10.5px] font-bold tabular-nums ring-1 ring-inset transition ${
                          restockQty === presetVal
                            ? 'bg-indigo-500/30 text-indigo-50 ring-indigo-400/60'
                            : 'bg-[#131f37] text-slate-300 ring-white/[0.08] hover:text-white'
                        }`}
                      >
                        +{presetVal.toLocaleString('en-US')} sp
                      </button>
                    ))}
                    <label className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-[#09101f] px-2 ring-1 ring-inset ring-white/[0.12]">
                      <span className="text-[9.5px] text-slate-400">Tùy ý:</span>
                      <input
                        type="number"
                        min={1}
                        max={500000}
                        step={100}
                        value={restockQty}
                        onChange={(e) =>
                          setRestockQty(
                            Math.max(1, Math.min(500_000, Math.round(Number(e.target.value) || 0))),
                          )
                        }
                        className="w-20 bg-transparent text-right text-[11px] font-bold text-sky-200 tabular-nums focus:outline-none"
                      />
                    </label>
                  </div>
                </div>

                {/* Live Cost & 1-Tap Confirm */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#091120] px-2.5 py-2 ring-1 ring-inset ring-white/[0.07]">
                  <div className="space-y-0.5 text-[10.5px] tabular-nums">
                    <div className="text-slate-300">
                      Tổng vốn SX ({restockQty.toLocaleString('en-US')} × {formatUsd(unitCost)}):{' '}
                      <strong className={canAffordRestock ? 'text-amber-200' : 'text-rose-300'}>
                        {formatUsd(totalCostUsd)}
                      </strong>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {payAcc === 'company' ? `Quỹ ${economy.companyName}` : 'TK Cá nhân'}:{' '}
                      <span className="text-slate-200">{formatUsd(payBal)}</span> · Tồn sau nhập:{' '}
                      <span className="font-semibold text-emerald-300">
                        {(remainNow + restockQty).toLocaleString('en-US')} sp
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!canSubmit}
                    onClick={handleConfirmRestock}
                    className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-[11px] font-bold whitespace-nowrap transition ${
                      canSubmit
                        ? 'bg-emerald-500/26 text-emerald-50 ring-1 ring-inset ring-emerald-400/50 hover:bg-emerald-500/36'
                        : 'cursor-not-allowed bg-slate-800/80 text-slate-500 ring-1 ring-inset ring-white/[0.06]'
                    }`}
                  >
                    <PackagePlus className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {!canAffordRestock
                        ? `Thiếu ${formatUsd(totalCostUsd - payBal, { compact: true })}`
                        : isCoreGr
                          ? `Nhập kho +${restockQty.toLocaleString('en-US')} sp`
                          : `Mở Đợt ${nextWave} (+${restockQty.toLocaleString('en-US')} sp)`}
                    </span>
                  </button>
                </div>
              </div>
            );
          })()}

          {economy.ventures.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.07] bg-[#101829]/95 p-4 text-center text-xs text-slate-400">
              Chưa có dự án / BST nào. Bấm “Mở dự án” để tạo BST thời trang (Giày, Áo, Phụ kiện), dự án âm nhạc, studio hoặc sự kiện.
            </div>
          ) : (
            economy.ventures.map((v) => {
              const isExited = v.status === 'exited';
              const profitPos = v.totalProfitUsd >= 0;
              const snap = computeVentureFinancialSnapshot(v);
              const cap = getVentureCapacityInfo(v);
              const hasItems = Boolean(v.items && v.items.length > 0);
              const isEditingThis = editingVentureId === v.id;
              const linkedPartners = getLinkedVentures(v, economy.ventures);
              const linkableCandidates = economy.ventures.filter(
                (other) => other.id !== v.id && other.status === 'active',
              );
              const ventureAccountBalance =
                v.account === 'company' ? economy.companyBalanceUsd : economy.personalBalanceUsd;
              const coverSrc =
                v.coverImageData ||
                v.coverThumbData ||
                v.items?.find((x) => x.imageData)?.imageData ||
                '';
              const visualSummary = formatVisualImageMetaSummary(v.imageMeta);

              return (
                <div
                  key={v.id}
                  id={`venture-card-${v.id}`}
                  className={`space-y-2.5 rounded-2xl border p-3 transition-all ${
                    highlightedVentureId === v.id
                      ? 'border-sky-400/75 bg-[#122038] ring-2 ring-sky-400/35'
                      : isExited
                        ? 'border-white/[0.06] bg-[#0d1422]/80 opacity-75'
                        : 'border-white/[0.09] bg-[#101829]/95'
                  }`}
                >
                  {/* Header with optional Cover Thumbnail */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      {coverSrc ? (
                        <img
                          src={coverSrc}
                          alt={v.name}
                          onClick={() => onOpenLightbox?.(coverSrc)}
                          className="h-12 w-12 shrink-0 cursor-pointer rounded-xl object-cover object-[50%_20%] ring-1 ring-white/15"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            pendingExistingUploadRef.current = {
                              kind: 'venture_cover',
                              ventureId: v.id,
                            };
                            existingItemImgInputRef.current?.click();
                          }}
                          title="Gắn ảnh đại diện BST/Dự án"
                          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-slate-400 ring-1 ring-white/10 hover:text-sky-300"
                        >
                          <ImagePlus className="h-4 w-4" />
                        </button>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {v.dropCode && (
                            <span className="rounded bg-amber-500/18 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-200 ring-1 ring-inset ring-amber-400/30">
                              {v.dropCode}
                            </span>
                          )}
                          <h4 className="truncate text-[12.5px] font-bold text-slate-50">
                            {v.name}
                          </h4>
                          <span className="text-[10px] font-medium text-sky-300">
                            {getBusinessCategoryLabel(v.category)}
                            {v.fashionLine
                              ? ` · ${SHOWBIZ_FASHION_LINE_LABELS[v.fashionLine]}`
                              : ''}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[10.5px] text-slate-400 tabular-nums">
                          <span>{v.account === 'company' ? 'Công ty' : 'Cá nhân'}</span>
                          <span>·</span>
                          <span>Vốn {formatUsd(v.investedUsd, { compact: true })}</span>
                          <span>·</span>
                          <span>{v.cyclesSettled} kỳ</span>
                          {typeof v.aiDemandScore === 'number' && (
                            <>
                              <span>·</span>
                              <span className="text-amber-300">
                                Sức mua {v.aiDemandScore}/100
                              </span>
                            </>
                          )}
                        </div>
                        {visualSummary && (
                          <div className="mt-0.5 truncate text-[10px] text-sky-200/80">
                            Thiết kế: {visualSummary}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 text-right tabular-nums">
                      <div className="text-[12.5px] font-bold text-slate-50">
                        {formatUsd(v.valuationUsd)}
                      </div>
                      <div
                        className={`inline-flex items-center gap-0.5 text-[10.5px] font-semibold ${
                          profitPos ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {profitPos ? (
                          <TrendingUp className="h-3 w-3 shrink-0" />
                        ) : (
                          <TrendingDown className="h-3 w-3 shrink-0" />
                        )}
                        <span>
                          {formatUsd(v.totalProfitUsd, { signed: true })}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Cross-BST Full Lookbook Linking Bar */}
                  {!isExited && (linkedPartners.length > 0 || linkableCandidates.length > 0) && (
                    <div className="space-y-1.5 rounded-xl bg-[#0c1425] px-2.5 py-2 ring-1 ring-inset ring-white/[0.06]">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {linkedPartners.length > 0 ? (
                            linkedPartners.map((partner) => (
                              <div
                                key={partner.id}
                                className="inline-flex items-center overflow-hidden rounded-lg bg-sky-500/18 ring-1 ring-inset ring-sky-400/40"
                              >
                                <button
                                  type="button"
                                  onClick={() => handleJumpToVenture(partner.id)}
                                  className="inline-flex min-h-[26px] items-center gap-1 px-2 text-[10px] font-bold text-sky-100 hover:bg-sky-500/25"
                                  title="Nhấn để nhảy nhanh tới BST liên kết"
                                >
                                  <Link2 className="h-3 w-3 shrink-0 text-sky-300" />
                                  <span>
                                    Liên kết cùng: {partner.dropCode ? `[${partner.dropCode}] ` : ''}
                                    {partner.name}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleLinkedVenture(v.id, partner.id)}
                                  className="inline-flex h-[26px] w-6 items-center justify-center border-l border-sky-400/25 text-sky-200/80 hover:bg-rose-500/25 hover:text-rose-100"
                                  title="Gỡ liên kết"
                                  aria-label="Gỡ liên kết BST"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            ))
                          ) : (
                            <span className="text-[10px] text-slate-400">
                              Chưa liên kết BST phối đồ đồng bộ (Full Lookbook)
                            </span>
                          )}
                          {linkedPartners.length > 0 && (
                            <span className="rounded bg-emerald-500/16 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300">
                              Full Lookbook · +15% chuyển đổi
                            </span>
                          )}
                        </div>

                        {linkableCandidates.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setLinkPickerVentureId((cur) => (cur === v.id ? null : v.id))
                            }
                            className="inline-flex min-h-[26px] shrink-0 items-center gap-1 rounded-lg bg-white/[0.06] px-2 text-[10px] font-semibold text-sky-200 ring-1 ring-inset ring-white/10 hover:bg-sky-500/20 whitespace-nowrap"
                          >
                            <Link2 className="h-3 w-3 shrink-0" />
                            <span>
                              {linkPickerVentureId === v.id ? 'Đóng chọn BST' : 'Liên kết BST'}
                            </span>
                          </button>
                        )}
                      </div>

                      {linkPickerVentureId === v.id && (
                        <div className="flex flex-wrap gap-1.5 border-t border-white/[0.06] pt-1.5">
                          {linkableCandidates.map((cand) => {
                            const isLinked = linkedPartners.some((p) => p.id === cand.id);
                            return (
                              <button
                                key={cand.id}
                                type="button"
                                onClick={() => handleToggleLinkedVenture(v.id, cand.id)}
                                className={`inline-flex min-h-[28px] items-center gap-1 rounded-lg px-2 text-[10px] font-semibold ring-1 ring-inset transition ${
                                  isLinked
                                    ? 'bg-emerald-500/20 text-emerald-100 ring-emerald-400/45'
                                    : 'bg-[#131d31] text-slate-300 ring-white/[0.08] hover:text-white'
                                }`}
                              >
                                {isLinked ? (
                                  <Check className="h-3 w-3 shrink-0 text-emerald-300" />
                                ) : (
                                  <Plus className="h-3 w-3 shrink-0 text-sky-300" />
                                )}
                                <span>
                                  {cand.dropCode ? `[${cand.dropCode}] ` : ''}
                                  {cand.name}
                                  {cand.fashionLine
                                    ? ` (${SHOWBIZ_FASHION_LINE_LABELS[cand.fashionLine]})`
                                    : ''}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Project Product Catalog, Edition Cap Indicator & Items Table */}
                  {(hasItems || v.category === 'fashion_brand') && (
                    <div className="space-y-2 rounded-xl bg-[#0b1220] p-2.5 ring-1 ring-white/[0.06]">
                      {/* Edition Cap & Quick Studio Launch Row */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-2">
                        <div className="min-w-0 space-y-0.5 text-[10.5px] tabular-nums">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-slate-100">
                              Bảng mẫu sản phẩm ({cap.usedSlots}/{cap.maxSlots} mẫu)
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[9.5px] font-bold ring-1 ring-inset ${
                                cap.isHardCapped
                                  ? 'bg-rose-500/20 text-rose-200 ring-rose-400/40'
                                  : cap.isNearCap
                                    ? 'bg-amber-500/18 text-amber-200 ring-amber-400/35'
                                    : 'bg-emerald-500/15 text-emerald-200 ring-emerald-400/30'
                              }`}
                            >
                              {cap.isHardCapped
                                ? 'Đã chạm giới hạn'
                                : cap.isNearCap
                                  ? 'Sắp chạm trần'
                                  : `Còn ${cap.remainingUnits.toLocaleString('en-US')} sp`}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Giới hạn dự án: {cap.usedUnits.toLocaleString('en-US')} /{' '}
                            {cap.maxUnits.toLocaleString('en-US')} sp ({cap.unitUsagePct}%)
                          </div>
                        </div>

                        {!isExited && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleOpenFashionHouseShop(
                                  v.fashionHouseId ||
                                    makeMcOwnHouseId(economy.companyName || `${mc.name || 'Wavy'} Atelier`),
                                )
                              }
                              title={`Mở gian hàng của ${v.fashionHouseName || economy.companyName} trong Shop`}
                              className="inline-flex min-h-[28px] items-center gap-1 rounded-lg bg-emerald-500/16 px-2 text-[10.5px] font-bold text-emerald-200 ring-1 ring-inset ring-emerald-400/35 transition hover:bg-emerald-500/28"
                            >
                              <Store className="h-3 w-3 shrink-0" />
                              <span className="max-w-[115px] truncate">
                                Shop {v.fashionHouseName || economy.companyName}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setCloneSeed(null);
                                setEditSeed(null);
                                if (isEditingThis && editingStudioTab === 'quick' && !editSeed) {
                                  setEditingVentureId(null);
                                } else {
                                  setEditingVentureId(v.id);
                                  setEditingStudioTab('quick');
                                }
                              }}
                              className={`inline-flex min-h-[28px] items-center gap-1 rounded-lg px-2 text-[10.5px] font-bold ring-1 ring-inset transition ${
                                cap.isHardCapped
                                  ? 'bg-slate-800/80 text-slate-400 ring-white/10'
                                  : isEditingThis && editingStudioTab === 'quick' && !editSeed
                                    ? 'bg-sky-500/30 text-sky-50 ring-sky-400/50'
                                    : 'bg-sky-500/16 text-sky-200 ring-sky-400/30 hover:bg-sky-500/26'
                              }`}
                            >
                              {cap.isHardCapped ? (
                                <Lock className="h-3 w-3 shrink-0" />
                              ) : (
                                <Plus className="h-3 w-3 shrink-0" />
                              )}
                              <span>Mẫu nhanh</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setCloneSeed(null);
                                setEditSeed(null);
                                if (isEditingThis && editingStudioTab === 'custom' && !editSeed) {
                                  setEditingVentureId(null);
                                } else {
                                  setEditingVentureId(v.id);
                                  setEditingStudioTab('custom');
                                }
                              }}
                              className={`inline-flex min-h-[28px] items-center gap-1 rounded-lg px-2 text-[10.5px] font-bold ring-1 ring-inset transition ${
                                cap.isHardCapped
                                  ? 'bg-slate-800/80 text-slate-400 ring-white/10'
                                  : isEditingThis && editingStudioTab === 'custom' && !editSeed
                                    ? 'bg-amber-500/30 text-amber-50 ring-amber-400/55'
                                    : 'bg-amber-500/16 text-amber-200 ring-amber-400/35 hover:bg-amber-500/26'
                              }`}
                            >
                              <Wand2 className="h-3 w-3 shrink-0" />
                              <span>Tự thiết kế</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Sell-Through Progress Bar & Financial KPI Strip */}
                      {hasItems ? (
                        <>
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] tabular-nums">
                              <span className="font-semibold text-slate-200">
                                Tiến độ tiêu thụ: {snap.totalSoldQty.toLocaleString('en-US')} /{' '}
                                {snap.totalBatchQty.toLocaleString('en-US')} sp ({snap.sellThroughPct}%)
                              </span>
                              <span className="font-semibold text-emerald-300">
                                DT thực tế: {formatUsd(snap.actualGrossRevenueUsd)} /{' '}
                                <span className="text-slate-400">
                                  {formatUsd(snap.projectedGrossRevenueUsd)}
                                </span>
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-400 transition-all"
                                style={{ width: `${Math.min(100, snap.sellThroughPct)}%` }}
                              />
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-slate-400 tabular-nums">
                              <span>SX: {formatUsd(snap.totalProductionCostUsd)}</span>
                              {(v.marketingCostUsd || 0) > 0 && (
                                <span>MKT: {formatUsd(v.marketingCostUsd || 0)}</span>
                              )}
                              <span>Vận hành lũy kế: {formatUsd(snap.totalOperatingCostUsd)}</span>
                              {v.lastSettledStoryDayKey && (
                                <span>Mốc ngày: {v.lastSettledStoryDayKey}</span>
                              )}
                            </div>
                          </div>

                          {/* Concrete Product Items List */}
                          <div className="mt-1.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                            {v.items!.map((it) => {
                              const itPct =
                                it.batchQty > 0
                                  ? Math.min(100, Math.round((it.soldQty / it.batchQty) * 100))
                                  : 0;
                              const itMeta = formatVisualImageMetaSummary(it.imageMeta);
                              const isReviewExpanded = expandedReviewItemId === it.id;
                              return (
                                <div
                                  key={it.id}
                                  className="space-y-1.5 rounded-lg bg-[#121c30] p-2 ring-1 ring-white/[0.07]"
                                >
                                  <div className="flex items-start gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (it.imageData) {
                                          onOpenLightbox?.(it.imageData);
                                        } else {
                                          pendingExistingUploadRef.current = {
                                            kind: 'item_img',
                                            ventureId: v.id,
                                            itemId: it.id,
                                          };
                                          existingItemImgInputRef.current?.click();
                                        }
                                      }}
                                      title={it.imageData ? 'Xem ảnh sản phẩm' : 'Tải ảnh mẫu'}
                                      className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-900 ring-1 ring-white/10"
                                    >
                                      {it.imageData ? (
                                        <img
                                          src={it.imageData}
                                          alt={it.name}
                                          loading="lazy"
                                          decoding="async"
                                          className="h-full w-full object-cover object-[50%_20%]"
                                        />
                                      ) : (
                                        <Camera className="h-3.5 w-3.5 text-slate-500" />
                                      )}
                                    </button>
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-start justify-between gap-1">
                                        <span className="truncate text-[11px] font-bold text-slate-100">
                                          {it.name}
                                        </span>
                                        <span className="shrink-0 text-[10.5px] font-bold text-emerald-300 tabular-nums">
                                          {formatUsd(it.unitPriceUsd)}
                                        </span>
                                      </div>
                                      <div className="mt-0.5 flex flex-wrap items-center gap-1">
                                        <span
                                          className={`rounded px-1.5 py-0.5 text-[8.5px] font-bold ring-1 ${
                                            it.editionTier === 'limited'
                                              ? 'bg-amber-500/20 text-amber-200 ring-amber-400/40'
                                              : it.editionTier === 'collab'
                                                ? 'bg-fuchsia-500/20 text-fuchsia-200 ring-fuchsia-400/40'
                                                : 'bg-sky-500/18 text-sky-200 ring-sky-400/35'
                                          }`}
                                        >
                                          {FASHION_EDITION_TIER_LABELS[it.editionTier || 'gr']}
                                        </span>
                                        {(it.soldOut || it.soldQty >= it.batchQty) && (
                                          <span className="rounded bg-rose-500/25 px-1.5 py-0.5 text-[8.5px] font-extrabold text-rose-200 ring-1 ring-rose-400/50">
                                            🔥 SOLD OUT
                                          </span>
                                        )}
                                        {it.origin === 'custom_design' && (
                                          <span className="rounded bg-amber-500/20 px-1 py-0.5 text-[8.5px] font-bold text-amber-200 ring-1 ring-amber-400/35">
                                            Tự thiết kế
                                          </span>
                                        )}
                                        {it.origin === 'quick_catalog' && (
                                          <span className="rounded bg-sky-500/18 px-1 py-0.5 text-[8.5px] font-semibold text-sky-200 ring-1 ring-sky-400/30">
                                            Mẫu nhanh
                                          </span>
                                        )}
                                        {it.expertReview && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setExpandedReviewItemId((cur) =>
                                                cur === it.id ? null : it.id,
                                              )
                                            }
                                            className="inline-flex items-center gap-0.5 rounded bg-emerald-500/18 px-1.5 py-0.5 text-[8.5px] font-bold text-emerald-200 ring-1 ring-emerald-400/35 hover:bg-emerald-500/28"
                                          >
                                            <Award className="h-2.5 w-2.5 shrink-0" />
                                            <span>
                                              Chuyên gia {it.expertReview.overallScore}đ · Hạng{' '}
                                              {it.expertReview.grade}
                                            </span>
                                          </button>
                                        )}
                                      </div>
                                      <div className="mt-0.5 text-[10px] text-slate-400 tabular-nums">
                                        {it.subStyle || SHOWBIZ_FASHION_LINE_LABELS[it.productType]} · Vốn{' '}
                                        {formatUsd(it.unitCostUsd)} · Bán {it.soldQty}/{it.batchQty} ({itPct}%)
                                      </div>
                                      {(it.material || it.colorPattern || it.styleVibe) ? (
                                        <div className="mt-0.5 truncate text-[9.5px] text-sky-200/85">
                                          {[it.material, it.colorPattern, it.styleVibe]
                                            .filter(Boolean)
                                            .join(' · ')}
                                        </div>
                                      ) : (
                                        itMeta && (
                                          <div className="mt-0.5 truncate text-[9.5px] text-sky-200/80">
                                            {itMeta}
                                          </div>
                                        )
                                      )}
                                    </div>
                                  </div>

                                  {/* Expandable Saved Expert Panel Verdict */}
                                  {isReviewExpanded && it.expertReview && (
                                    <div className="space-y-1 rounded-md bg-[#0a1222] p-2 text-[9.5px] text-slate-300 ring-1 ring-emerald-400/25">
                                      <div className="font-bold text-emerald-200">
                                        {it.expertReview.verdictLabel} ({it.expertReview.overallScore}/100)
                                      </div>
                                      <p className="leading-snug text-slate-300/90">
                                        {it.expertReview.summary}
                                      </p>
                                      {it.expertReview.panelNotes.map((pn) => (
                                        <div
                                          key={pn.expertName}
                                          className="border-t border-white/[0.05] pt-1 text-[9.5px]"
                                        >
                                          <span className="font-semibold text-sky-200">
                                            {pn.expertName} ({pn.score}đ):
                                          </span>{' '}
                                          {pn.comment}
                                        </div>
                                      ))}
                                      {it.conceptNote && (
                                        <div className="border-t border-white/[0.05] pt-1 italic text-slate-400">
                                          Ý tưởng: {it.conceptNote}
                                        </div>
                                      )}
                                    </div>
                                  )}

                                  {/* Compact Quick Actions per Created Product */}
                                  {!isExited && (
                                    <div className="flex flex-wrap items-center gap-1 border-t border-white/[0.05] pt-1.5">
                                      <button
                                        type="button"
                                        onClick={() => handleOpenEditProduct(v, it)}
                                        className={`inline-flex min-h-[24px] items-center gap-1 rounded-md px-1.5 text-[9.5px] font-bold ring-1 ring-inset transition ${
                                          editSeed?.ventureId === v.id && editSeed.item.id === it.id
                                            ? 'bg-sky-500/30 text-sky-50 ring-sky-400/60'
                                            : 'bg-white/[0.08] text-slate-100 ring-white/15 hover:bg-sky-500/22 hover:text-sky-100 hover:ring-sky-400/40'
                                        }`}
                                        title="Sửa thông tin, phối màu, giá bán hoặc xóa mẫu này"
                                      >
                                        <Pencil className="h-2.5 w-2.5 shrink-0" />
                                        <span>Sửa</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleOpenRestock(v, it)}
                                        className="inline-flex min-h-[24px] items-center gap-1 rounded-md bg-indigo-500/16 px-1.5 text-[9.5px] font-bold text-indigo-100 ring-1 ring-inset ring-indigo-400/35 hover:bg-indigo-500/28"
                                        title="Nhập thêm kho (Restock hàng loạt không cần tạo lại mẫu)"
                                      >
                                        <PackagePlus className="h-2.5 w-2.5 shrink-0" />
                                        <span>
                                          Restock
                                          {(it.restockCount || 0) > 0
                                            ? ` · Đợt ${(it.restockCount || 0) + 1}`
                                            : ''}
                                        </span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleCloneProductColorway(v, it)}
                                        className="inline-flex min-h-[24px] items-center gap-1 rounded-md bg-amber-500/12 px-1.5 text-[9.5px] font-semibold text-amber-200 ring-1 ring-inset ring-amber-400/25 hover:bg-amber-500/22"
                                        title="Nhân bản phối màu mới (Core / Limited)"
                                      >
                                        <Copy className="h-2.5 w-2.5 shrink-0" />
                                        <span>Nhân bản màu</span>
                                      </button>
                                      {onPublishShowcasePost && (
                                        <button
                                          type="button"
                                          onClick={() => handlePromoteSingleProductToMxh(v, it)}
                                          className="inline-flex min-h-[24px] items-center gap-1 rounded-md bg-sky-500/12 px-1.5 text-[9.5px] font-semibold text-sky-200 ring-1 ring-inset ring-sky-400/25 hover:bg-sky-500/22"
                                          title="Đăng MXH quảng bá riêng mẫu này"
                                        >
                                          <Share2 className="h-2.5 w-2.5 shrink-0" />
                                          <span>Đăng MXH</span>
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => handleWearProductInStory(v, it)}
                                        className="inline-flex min-h-[24px] items-center gap-1 rounded-md bg-emerald-500/14 px-1.5 text-[9.5px] font-semibold text-emerald-200 ring-1 ring-inset ring-emerald-400/30 hover:bg-emerald-500/24"
                                        title="Cho Main diện ngay trong truyện"
                                      >
                                        <Shirt className="h-2.5 w-2.5 shrink-0" />
                                        <span>Diện ngay</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </>
                      ) : (
                        <div className="text-[10.5px] text-slate-400">
                          Chưa có mẫu sản phẩm nào trong bảng. Bấm <strong>Mẫu nhanh</strong> hoặc{' '}
                          <strong>Tự thiết kế</strong> để thêm mẫu vào BST này.
                        </div>
                      )}
                    </div>
                  )}

                  {v.lastStoryImpact && (
                    <p className="text-[10.5px] leading-snug text-slate-300/90">
                      {v.lastStoryImpact}
                    </p>
                  )}

                  {/* Inline Fashion Product Studio Drawer (Quick Add + Custom Design + Edit + Expert Review) */}
                  {isEditingThis && !isExited && (
                    <div id={`venture-studio-drawer-${v.id}`}>
                      <ShowbizVentureFashionStudio
                        key={`${v.id}_${editingStudioTab}_${cloneSeed?.ventureId === v.id ? cloneSeed.item.id : 'fresh'}_${editSeed?.ventureId === v.id ? editSeed.item.id : 'noedit'}`}
                        state={state}
                        phone={phone}
                        venture={v}
                        mcName={mc.name || 'Wavy'}
                        companyName={economy.companyName}
                        accountBalanceUsd={ventureAccountBalance}
                        storyDateLabel={getStoryClockStamp(state.memory?.storyClock).dateLabel}
                        initialTab={editingStudioTab}
                        cloneSeedItem={cloneSeed?.ventureId === v.id ? cloneSeed.item : null}
                        editSeedItem={editSeed?.ventureId === v.id ? editSeed.item : null}
                        hasMxhPublisher={Boolean(onPublishShowcasePost)}
                        onChangeCoverImage={() => {
                          pendingExistingUploadRef.current = {
                            kind: 'venture_cover',
                            ventureId: v.id,
                          };
                          existingItemImgInputRef.current?.click();
                        }}
                        onClose={() => {
                          setEditingVentureId(null);
                          setCloneSeed(null);
                          setEditSeed(null);
                        }}
                        onCommitItem={(payload) => handleCommitStudioItem(v, payload)}
                        onBatchCommitItems={(items, label) =>
                          handleBatchCommitStudioItems(v, items, label)
                        }
                        onUpdateItem={(itemId, patch) => handleUpdateStudioItem(v, itemId, patch)}
                        onDeleteItem={(itemId) => handleDeleteStudioItem(v, itemId)}
                        onShowBanner={onShowBanner}
                      />
                    </div>
                  )}

                  {/* Venture Slot Action Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-white/[0.06] pt-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleBridgeVenture(v)}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-xl bg-white/[0.05] px-2.5 text-[11px] font-semibold text-slate-200 ring-1 ring-inset ring-white/[0.08] hover:bg-white/[0.1]"
                      >
                        <ArrowUpRight className="h-3 w-3 shrink-0 text-emerald-300" />
                        <span>Đưa vào truyện</span>
                      </button>
                      {onPublishShowcasePost && (
                        <button
                          type="button"
                          onClick={() => handleShowcaseVentureToMxh(v)}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-xl bg-sky-500/16 px-2.5 text-[11px] font-semibold text-sky-200 ring-1 ring-inset ring-sky-400/30 hover:bg-sky-500/26"
                        >
                          <Share2 className="h-3 w-3 shrink-0" />
                          <span>Đăng MXH</span>
                        </button>
                      )}
                      {!isExited && (
                        <>
                          {(v.items?.length || 0) > 0 && (
                            <button
                              type="button"
                              onClick={() => handleBatchLaunchCollection(v)}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-xl bg-fuchsia-500/20 px-2.5 text-[11px] font-bold text-fuchsia-100 ring-1 ring-inset ring-fuchsia-400/40 hover:bg-fuchsia-500/30"
                            >
                              <Sparkles className="h-3 w-3 shrink-0 text-fuchsia-300" />
                              <span>Mở bán toàn bộ BST ({v.items?.length})</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setCloneSeed(null);
                              setEditSeed(null);
                              if (isEditingThis && editingStudioTab === 'quick' && !editSeed) {
                                setEditingVentureId(null);
                              } else {
                                setEditingVentureId(v.id);
                                setEditingStudioTab('quick');
                              }
                            }}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-xl bg-white/[0.05] px-2.5 text-[11px] font-semibold text-sky-200 ring-1 ring-inset ring-sky-400/25 hover:bg-sky-500/18"
                          >
                            <Plus className="h-3 w-3 shrink-0 text-sky-300" />
                            <span>+ Thêm mẫu mới vào BST này</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCloneSeed(null);
                              setEditSeed(null);
                              if (isEditingThis && editingStudioTab === 'custom' && !editSeed) {
                                setEditingVentureId(null);
                              } else {
                                setEditingVentureId(v.id);
                                setEditingStudioTab('custom');
                              }
                            }}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-xl bg-amber-500/14 px-2.5 text-[11px] font-semibold text-amber-200 ring-1 ring-inset ring-amber-400/30 hover:bg-amber-500/24"
                          >
                            <Wand2 className="h-3 w-3 shrink-0 text-amber-300" />
                            <span>Tự thiết kế</span>
                          </button>
                        </>
                      )}
                    </div>

                    {!isExited ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleExitVenture(v)}
                          className="inline-flex min-h-[32px] items-center rounded-xl bg-white/[0.05] px-2.5 text-[11px] font-semibold text-slate-300 ring-1 ring-inset ring-white/[0.08] hover:bg-rose-500/20 hover:text-rose-100"
                        >
                          Thoái vốn
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSettleVenture(v)}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-xl bg-emerald-500/22 px-2.5 text-[11px] font-bold text-emerald-100 ring-1 ring-inset ring-emerald-400/40 hover:bg-emerald-500/32"
                        >
                          <Sparkles className="h-3 w-3 shrink-0" />
                          <span>Chốt kỳ thu tiền</span>
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] font-semibold text-slate-400">
                        Đã thoái vốn
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* COMPACT TRANSACTION LEDGER */}
      {innerTab === 'ledger' && (
        <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101829]/95">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-3 py-2">
            <div className="inline-flex items-center gap-1">
              {(
                [
                  { id: 'all', label: 'Tất cả' },
                  { id: 'in', label: 'Thu (+)' },
                  { id: 'out', label: 'Chi (-)' },
                ] as const
              ).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setLedgerDirection(d.id)}
                  className={`min-h-[26px] rounded-lg px-2 text-[10.5px] font-semibold ${
                    ledgerDirection === d.id
                      ? d.id === 'in'
                        ? 'bg-emerald-500/22 text-emerald-100'
                        : d.id === 'out'
                          ? 'bg-rose-500/22 text-rose-100'
                          : 'bg-white/[0.1] text-slate-100'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
            <div className="inline-flex items-center gap-1">
              {(
                [
                  { id: 'all', label: 'Mọi TK' },
                  { id: 'personal', label: 'Cá nhân' },
                  { id: 'company', label: 'Công ty' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setLedgerFilter(f.id)}
                  className={`min-h-[26px] rounded-lg px-2 text-[10.5px] font-semibold ${
                    ledgerFilter === f.id
                      ? 'bg-sky-500/22 text-sky-100'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-white/[0.05]">
            {displayedTransactions.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-400">
                Chưa có giao dịch nào trong mục này.
              </div>
            ) : (
              displayedTransactions.map((tx) => {
                const isIn = tx.amountUsd >= 0;
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-2 px-3 py-2"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <div
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                          isIn
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {isIn ? (
                          <ArrowDownLeft className="h-3.5 w-3.5" />
                        ) : (
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[11.5px] font-semibold text-slate-100">
                          {tx.title}
                        </div>
                        <div className="flex items-center gap-1 text-[10px] text-slate-400">
                          <span className="shrink-0">
                            {tx.account === 'company' ? 'Công ty' : 'Cá nhân'}
                          </span>
                          {tx.note && (
                            <>
                              <span>·</span>
                              <span className="truncate">{tx.note}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div
                      className={`shrink-0 text-right text-[11.5px] font-bold tabular-nums ${
                        isIn ? 'text-emerald-400' : 'text-rose-300'
                      }`}
                    >
                      {formatUsd(tx.amountUsd, { signed: true })}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {visibleTransactions.length > ledgerVisibleCount && (
            <button
              type="button"
              onClick={() => setLedgerVisibleCount((c) => c + 12)}
              className="flex min-h-[38px] w-full items-center justify-center gap-1 border-t border-white/[0.06] bg-white/[0.02] text-[11px] font-semibold text-sky-300 transition-colors hover:bg-white/[0.05]"
            >
              <span>
                Xem thêm ({visibleTransactions.length - ledgerVisibleCount} giao dịch khác)
              </span>
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          )}
          {ledgerVisibleCount > 12 && visibleTransactions.length > 12 && (
            <button
              type="button"
              onClick={() => setLedgerVisibleCount(12)}
              className="flex min-h-[32px] w-full items-center justify-center gap-1 border-t border-white/[0.04] bg-white/[0.01] text-[10.5px] font-medium text-slate-400 transition-colors hover:text-slate-200"
            >
              <span>Thu gọn về 12 giao dịch gần nhất</span>
              <ChevronUp className="h-3 w-3" />
            </button>
          )}
        </div>
      )}
    </div>
  );
});
