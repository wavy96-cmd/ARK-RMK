import type {
  ArkState,
  ShowbizBusinessVenture,
  ShowbizFashionEditionTier,
  ShowbizFashionExpertMemberNote,
  ShowbizFashionExpertReview,
  ShowbizFashionProductType,
  ShowbizPhoneState,
  ShowbizVentureProductItem,
} from '../types/ark';

export const DEFAULT_FASHION_MAX_SLOTS = 16;
export const DEFAULT_OTHER_VENTURE_MAX_SLOTS = 8;
export const DEFAULT_FASHION_MAX_UNITS_CAP = 5000;

export interface VentureCapacityInfo {
  usedSlots: number;
  maxSlots: number;
  remainingSlots: number;
  isSlotsFull: boolean;
  usedUnits: number;
  maxUnits: number;
  remainingUnits: number;
  isUnitsFull: boolean;
  slotUsagePct: number;
  unitUsagePct: number;
  isHardCapped: boolean;
  isNearCap: boolean;
}

export function getVentureCapacityInfo(venture: ShowbizBusinessVenture): VentureCapacityInfo {
  const items = Array.isArray(venture.items) ? venture.items : [];
  const usedSlots = items.length;
  const usedUnits = items.reduce((sum, it) => sum + Math.max(0, Math.round(it.batchQty || 0)), 0);

  const defaultMaxSlots =
    venture.category === 'fashion_brand'
      ? Math.max(DEFAULT_FASHION_MAX_SLOTS, usedSlots + 4)
      : Math.max(DEFAULT_OTHER_VENTURE_MAX_SLOTS, usedSlots + 2);

  const maxSlots =
    typeof venture.maxProductSlots === 'number' && venture.maxProductSlots > 0
      ? Math.max(24, Math.round(venture.maxProductSlots), usedSlots + 1)
      : Math.max(24, defaultMaxSlots);

  const defaultMaxUnits =
    usedUnits === 0
      ? DEFAULT_FASHION_MAX_UNITS_CAP
      : Math.max(DEFAULT_FASHION_MAX_UNITS_CAP, Math.ceil((usedUnits + 2000) / 500) * 500);

  const maxUnits =
    typeof venture.maxTotalUnitsCap === 'number' && venture.maxTotalUnitsCap > 0
      ? Math.max(Math.round(venture.maxTotalUnitsCap), usedUnits + 1000)
      : defaultMaxUnits;

  const remainingSlots = Math.max(0, maxSlots - usedSlots);
  const remainingUnits = Math.max(0, maxUnits - usedUnits);
  const isSlotsFull = remainingSlots <= 0;
  const isUnitsFull = remainingUnits <= 0;
  const slotUsagePct = maxSlots > 0 ? Math.min(100, Math.round((usedSlots / maxSlots) * 100)) : 100;
  const unitUsagePct = maxUnits > 0 ? Math.min(100, Math.round((usedUnits / maxUnits) * 100)) : 100;
  const isHardCapped = isSlotsFull;
  const isNearCap = !isHardCapped && remainingSlots <= 2;

  return {
    usedSlots,
    maxSlots,
    remainingSlots,
    isSlotsFull,
    usedUnits,
    maxUnits,
    remainingUnits,
    isUnitsFull,
    slotUsagePct,
    unitUsagePct,
    isHardCapped,
    isNearCap,
  };
}

export type VentureFashionDomain = 'shoes' | 'apparel' | 'accessories' | 'all';

export const VENTURE_FASHION_DOMAIN_LABELS: Record<VentureFashionDomain, string> = {
  shoes: 'Giày dép (Sneaker / Boots / Loafer)',
  apparel: 'Quần áo & Trang phục (Apparel)',
  accessories: 'Túi xách & Phụ kiện',
  all: 'Đa danh mục / Capsule',
};

export function resolveVentureLockedFashionDomain(
  venture: ShowbizBusinessVenture,
): VentureFashionDomain {
  if (venture.fashionLine === 'shoes') return 'shoes';
  if (venture.fashionLine === 'tops' || venture.fashionLine === 'bottoms_set') return 'apparel';
  if (venture.fashionLine === 'accessories') return 'accessories';

  // Suy luận từ tên dự án hoặc danh sách sản phẩm sẵn có (hỗ trợ cả dòng custom hoặc save cũ)
  const lowerName = (venture.name || '').toLowerCase();
  const hasShoeKw =
    /\b(giày|giay|sneaker|boots|boot|loafer|runner|slides|footwear|dép|sandal|derby|trainer|low-top|high-top)\b/.test(
      lowerName,
    );
  const hasApparelKw =
    /\b(quần|áo|apparel|hoodie|jacket|denim|đầm|váy|suit|tracksuit|tee|shirt|clothing|blazer|trench|bomber|varsity|cargo)\b/.test(
      lowerName,
    );
  const hasAccessoryKw =
    /\b(phụ kiện|túi|bag|kính|shades|trang sức|jewelry|chain|mũ|ví|dây chuyền|đồng hồ|eyewear)\b/.test(
      lowerName,
    );
  if (hasShoeKw && !hasApparelKw) return 'shoes';
  if (hasApparelKw && !hasShoeKw) return 'apparel';
  if (hasAccessoryKw && !hasShoeKw && !hasApparelKw) return 'accessories';

  const items = Array.isArray(venture.items) ? venture.items : [];
  if (items.length > 0) {
    const types = new Set(items.map((it) => it.productType));
    if (types.size === 1 && types.has('shoes')) return 'shoes';
    if (Array.from(types).every((t) => t === 'tops' || t === 'bottoms_set')) return 'apparel';
    if (types.size === 1 && types.has('accessories')) return 'accessories';
  }
  return 'all';
}

export function getLinkedVentures(
  venture: ShowbizBusinessVenture,
  allVentures: ShowbizBusinessVenture[],
): ShowbizBusinessVenture[] {
  const explicitIds = new Set(venture.linkedVentureIds || []);
  return allVentures.filter(
    (other) =>
      other.id !== venture.id &&
      other.status !== 'exited' &&
      (explicitIds.has(other.id) || (other.linkedVentureIds || []).includes(venture.id)),
  );
}

export interface QuickFashionPreset {
  id: string;
  name: string;
  productType: ShowbizFashionProductType;
  categoryGroup: 'outerwear_tops' | 'bottoms_dress' | 'shoes' | 'bags_accessories' | 'limited';
  footwearSubGroup?: 'sneaker' | 'boots_loafer_slides';
  defaultEditionTier?: ShowbizFashionEditionTier;
  silhouetteLabel: string;
  subStyle: string;
  material: string;
  colorPattern: string;
  styleVibe: string;
  keyDetails: string;
  unitCostUsd: number;
  unitPriceUsd: number;
  defaultBatchQty: number;
  editionTag: string;
  conceptNote: string;
}

export const QUICK_FASHION_FILTER_GROUPS: Array<{
  id: 'all' | QuickFashionPreset['categoryGroup'];
  label: string;
}> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'outerwear_tops', label: 'Áo khoác & Sơ mi' },
  { id: 'bottoms_dress', label: 'Quần âu & Đầm/Set' },
  { id: 'shoes', label: 'Giày & Boots' },
  { id: 'bags_accessories', label: 'Túi & Phụ kiện' },
  { id: 'limited', label: 'Limited' },
];

export interface DomainQuickFilterOption {
  id: string;
  label: string;
}

export function getQuickFilterGroupsForDomain(
  domain: VentureFashionDomain,
): DomainQuickFilterOption[] {
  if (domain === 'shoes') {
    return [
      { id: 'all', label: 'Tất cả Giày' },
      { id: 'core', label: 'Bản Core (GR)' },
      { id: 'limited_collab', label: 'Limited / Collab' },
      { id: 'sneaker', label: 'Sneaker' },
      { id: 'boots_loafer_slides', label: 'Boots · Loafer · Slides' },
    ];
  }
  if (domain === 'apparel') {
    return [
      { id: 'all', label: 'Tất cả Quần áo' },
      { id: 'outerwear_tops', label: 'Áo khoác & Áo' },
      { id: 'bottoms_dress', label: 'Quần & Đầm/Set' },
      { id: 'core', label: 'Bản Core (GR)' },
      { id: 'limited_collab', label: 'Limited / Collab' },
    ];
  }
  if (domain === 'accessories') {
    return [
      { id: 'all', label: 'Tất cả Phụ kiện' },
      { id: 'core', label: 'Bản Core (GR)' },
      { id: 'limited_collab', label: 'Limited / Collab' },
    ];
  }
  return QUICK_FASHION_FILTER_GROUPS;
}

export const SHOWBIZ_QUICK_FASHION_PRESETS: QuickFashionPreset[] = [
  {
    id: 'qf_moto_leather',
    name: 'Obsidian Cropped Moto Jacket',
    productType: 'tops',
    categoryGroup: 'outerwear_tops',
    silhouetteLabel: 'Áo khoác da dáng lửng',
    subStyle: 'Cropped Leather Biker',
    material: 'Da cừu Ý hạt mịn (Full-Grain Lambskin)',
    colorPattern: 'Đen Obsidian · Khóa kéo bạc mờ',
    styleVibe: 'Street-Luxury / West Coast',
    keyDetails: 'Vai độn nhẹ, khóa kéo rãnh đôi, lót lụa in monogram chìm',
    unitCostUsd: 88,
    unitPriceUsd: 345,
    defaultBatchQty: 220,
    editionTag: 'Signature Cap',
    conceptNote: 'Áo khoác chủ lực cho sân khấu và streetstyle hậu trường LA, giữ phom sắc nét nhưng mềm vai.',
  },
  {
    id: 'qf_varsity_wool',
    name: 'LA Midnight Varsity Bomber',
    productType: 'tops',
    categoryGroup: 'outerwear_tops',
    silhouetteLabel: 'Áo khoác Varsity len dạ',
    subStyle: 'Varsity Jacket',
    material: 'Dạ Wool 600gsm phối tay da bê thật',
    colorPattern: 'Đỏ Burgundy / Tay Kem Vintage',
    styleVibe: 'Hip-Hop Luxe / Collegiate',
    keyDetails: 'Logo chenille thêu nổi ngực trái, bo gân sọc 2 màu',
    unitCostUsd: 74,
    unitPriceUsd: 268,
    defaultBatchQty: 280,
    editionTag: 'Tour Capsule',
    conceptNote: 'Cảm hứng văn hóa hip-hop bờ Tây nâng tầm chất liệu couture, dễ tạo cơn sốt khi nghệ sĩ mặc ở hậu trường.',
  },
  {
    id: 'qf_silk_cuban',
    name: 'Ivory Wave Silk Cuban Shirt',
    productType: 'tops',
    categoryGroup: 'outerwear_tops',
    silhouetteLabel: 'Áo sơ mi lụa cổ Cuban',
    subStyle: 'Tailored Shirt',
    material: 'Lụa tơ tằm mờ 22 Momme thoáng nhẹ',
    colorPattern: 'Trắng Ngà / Họa tiết sóng chìm',
    styleVibe: 'Quiet Luxury / Resort',
    keyDetails: 'Cúc xà cừ thật, tà xẻ nhẹ, độ rủ cao không nhăn gắt',
    unitCostUsd: 52,
    unitPriceUsd: 198,
    defaultBatchQty: 260,
    editionTag: 'Editorial Drop',
    conceptNote: 'Sơ mi mặc từ phòng thu sang tiệc tối trên du thuyền, nhấn mạnh sự phóng khoáng tinh tế.',
  },
  {
    id: 'qf_heavy_hoodie',
    name: 'Studio 520gsm Washed Hoodie',
    productType: 'tops',
    categoryGroup: 'outerwear_tops',
    silhouetteLabel: 'Hoodie Oversized nỉ dày',
    subStyle: 'Oversized Hoodie',
    material: 'Cotton French Terry 520gsm rửa acid',
    colorPattern: 'Xám Than Wash / Chỉ nổi ánh bạc',
    styleVibe: 'Streetwear / Off-Duty',
    keyDetails: 'Mũ 2 lớp đứng phom, vai rớt boxy, tag kim loại sau cổ',
    unitCostUsd: 38,
    unitPriceUsd: 138,
    defaultBatchQty: 420,
    editionTag: 'Core Best-Seller',
    conceptNote: 'Mẫu bán chạy số lượng lớn cho cộng đồng fan, biên lãi tốt và dễ phối mọi outfit.',
  },
  {
    id: 'qf_pleated_trousers',
    name: 'Double-Pleat Cashmere Trousers',
    productType: 'bottoms_set',
    categoryGroup: 'bottoms_dress',
    silhouetteLabel: 'Quần âu xếp ly ống rộng',
    subStyle: 'Tailored Wide Trousers',
    material: 'Len Merino pha Cashmere đứng phom',
    colorPattern: 'Đen Tuyền / Sọc Pinstripe mảnh',
    styleVibe: 'Old Money / Red Carpet',
    keyDetails: '2 ly trước sâu, khóa cài ẩn, ống suông phủ mũi giày',
    unitCostUsd: 48,
    unitPriceUsd: 185,
    defaultBatchQty: 260,
    editionTag: 'Tailoring Line',
    conceptNote: 'Quần âu may đo hiện đại tôn dáng trên thảm đỏ lẫn tạp chí thời trang.',
  },
  {
    id: 'qf_selvedge_denim',
    name: 'Archive Raw Selvedge Denim',
    productType: 'bottoms_set',
    categoryGroup: 'bottoms_dress',
    silhouetteLabel: 'Quần Denim ống rộng',
    subStyle: 'Wide-Leg Denim',
    material: 'Denim Selvedge Nhật 14oz wash mài thủ công',
    colorPattern: 'Xanh Indigo Đậm / Chỉ đồng cổ điển',
    styleVibe: 'Archive Street / Y2K',
    keyDetails: 'Đinh tán khắc ký hiệu hãng, mài râu mèo nhẹ tự nhiên',
    unitCostUsd: 44,
    unitPriceUsd: 168,
    defaultBatchQty: 320,
    editionTag: 'Archive Run',
    conceptNote: 'Phom rộng chuẩn streetstyle Seoul & LA, giữ độ đứng ống đẹp theo thời gian.',
  },
  {
    id: 'qf_satin_evening_set',
    name: 'Velvet Noir Sculpted Set',
    productType: 'bottoms_set',
    categoryGroup: 'bottoms_dress',
    silhouetteLabel: 'Đầm / Set cắt xẻ dự tiệc',
    subStyle: 'Evening Dress / Set',
    material: 'Lụa Satin Duchesse bóng mờ cao cấp',
    colorPattern: 'Đỏ Ruby Đậm / Viền đen tuyền',
    styleVibe: 'Couture / After-Party',
    keyDetails: 'Đường cắt eo tạo khối, dây đai kim loại mảnh ánh vàng',
    unitCostUsd: 78,
    unitPriceUsd: 310,
    defaultBatchQty: 160,
    editionTag: 'VIP Limited',
    conceptNote: 'Thiết kế dành riêng cho các đêm tiệc sau lễ trao giải và chiến dịch lookbook cao cấp.',
  },
  {
    id: 'qf_velour_tracksuit',
    name: 'West Coast Velour Tracksuit',
    productType: 'bottoms_set',
    categoryGroup: 'bottoms_dress',
    silhouetteLabel: 'Set Tracksuit nhung lì',
    subStyle: 'Tracksuit Set',
    material: 'Nhung Velour co giãn 4 chiều mịn lì',
    colorPattern: 'Xanh Navy Đậm / Sọc Kem bên hông',
    styleVibe: 'Studio Off-Duty / West Coast',
    keyDetails: 'Áo khóa kéo 2 chiều + quần ống suông thêu ký tự ngực',
    unitCostUsd: 56,
    unitPriceUsd: 215,
    defaultBatchQty: 280,
    editionTag: 'Artist Uniform',
    conceptNote: 'Bộ đồng phục phòng thu thoải mái nhưng sang mắt khi xuất hiện trước ống kính paparazzi.',
  },
  {
    id: 'qf_carbon_runner',
    name: 'Aero Carbon Chunky Runner',
    productType: 'shoes',
    categoryGroup: 'shoes',
    footwearSubGroup: 'sneaker',
    defaultEditionTier: 'gr',
    silhouetteLabel: 'Giày Chunky Runner',
    subStyle: 'Chunky Runner',
    material: 'Da lộn Ý phối lưới kỹ thuật thoáng khí',
    colorPattern: 'Trắng Kem / Bạc Chrome phản quang',
    styleVibe: 'Tech-Streetwear / Futuristic',
    keyDetails: 'Đế 2 lớp carbon nhẹ, dây giày phản quang, logo ép nhiệt gót',
    unitCostUsd: 64,
    unitPriceUsd: 240,
    defaultBatchQty: 360,
    editionTag: 'Core Hero',
    conceptNote: 'Mẫu sneaker thương mại chủ lực dễ viral trên TikTok/Sneakerhead nhờ phối màu kem-bạc dễ mang hằng ngày.',
  },
  {
    id: 'qf_suede_lowtop',
    name: 'Espresso Suede Court Low',
    productType: 'shoes',
    categoryGroup: 'shoes',
    footwearSubGroup: 'sneaker',
    defaultEditionTier: 'gr',
    silhouetteLabel: 'Sneaker Low-Top tối giản',
    subStyle: 'Sneaker Low-Top',
    material: 'Da lộn Ý mềm + lót da thật kháng mùi',
    colorPattern: 'Nâu Espresso / Đế Gum cổ điển',
    styleVibe: 'Minimalist Luxe / Daily',
    keyDetails: 'Đường may thủ công mũi giày, dập chìm chữ ký lưỡi gà',
    unitCostUsd: 52,
    unitPriceUsd: 195,
    defaultBatchQty: 420,
    editionTag: 'Core Best-Seller',
    conceptNote: 'Sneaker cổ thấp sạch mắt, dễ tiếp cận cả tệp khách đại chúng lẫn giới chơi giày.',
  },
  {
    id: 'qf_court_hightop_core',
    name: 'Westside Leather Court High',
    productType: 'shoes',
    categoryGroup: 'shoes',
    footwearSubGroup: 'sneaker',
    defaultEditionTier: 'gr',
    silhouetteLabel: 'Sneaker High-Top bóng rổ',
    subStyle: 'Sneaker High-Top',
    material: 'Da bò nguyên tấm hạt mềm (Tumbled Leather)',
    colorPattern: 'Trắng Phấn Chalk / Đen Tuyền cổ điển',
    styleVibe: 'West Coast / Retro Court',
    keyDetails: 'Cổ đệm êm ôm mắt cá, lỗ thoáng khí mũi giày, đế khâu cupsole',
    unitCostUsd: 58,
    unitPriceUsd: 225,
    defaultBatchQty: 340,
    editionTag: 'Core Street',
    conceptNote: 'Phom High-Top kinh điển chuẩn văn hóa Hip-Hop bờ Tây, dễ phối quần ống rộng và hoodie.',
  },
  {
    id: 'qf_sculpted_slides',
    name: 'Monolith Sculpted Luxury Slides',
    productType: 'shoes',
    categoryGroup: 'shoes',
    footwearSubGroup: 'boots_loafer_slides',
    defaultEditionTier: 'gr',
    silhouetteLabel: 'Dép đúc Luxury Slides',
    subStyle: 'Luxury Slides',
    material: 'EVA cao cấp đúc nguyên khối siêu nhẹ',
    colorPattern: 'Xám Đá Slate / Đen Nhám Matte',
    styleVibe: 'Off-Duty / Resort Luxe',
    keyDetails: 'Rãnh đế sóng chống trượt, logo dập nổi thân quai bản rộng',
    unitCostUsd: 24,
    unitPriceUsd: 115,
    defaultBatchQty: 480,
    editionTag: 'Core Volume',
    conceptNote: 'Mẫu Slides dễ chốt đơn số lượng lớn cho tệp fan phổ thông, biên lợi nhuận cực cao.',
  },
  {
    id: 'qf_chunky_loafer',
    name: 'Atelier Penny Chunky Loafer',
    productType: 'shoes',
    categoryGroup: 'shoes',
    footwearSubGroup: 'boots_loafer_slides',
    defaultEditionTier: 'gr',
    silhouetteLabel: 'Loafer đế phồng sang trọng',
    subStyle: 'Chunky Loafer',
    material: 'Da bê đánh bóng Spazzolato + Đế cao su Vibram',
    colorPattern: 'Đen Bóng Gương / Khuy kim loại bạc khắc logo',
    styleVibe: 'Old Money / High-Fashion',
    keyDetails: 'Đường may viền tay moccasin, đế đôn 3.8cm tôn dáng thảm đỏ',
    unitCostUsd: 68,
    unitPriceUsd: 265,
    defaultBatchQty: 260,
    editionTag: 'Core Tailoring',
    conceptNote: 'Đôi Loafer lai streetwear & tailoring cực ăn ảnh khi phối quần âu xếp ly hoặc tất trắng.',
  },
  {
    id: 'qf_triple_black_runner_ltd',
    name: 'Obsidian Stealth Carbon Runner',
    productType: 'shoes',
    categoryGroup: 'shoes',
    footwearSubGroup: 'sneaker',
    defaultEditionTier: 'limited',
    silhouetteLabel: 'Chunky Runner bản Limited',
    subStyle: 'Chunky Runner',
    material: 'Da bê phủ sáp đen + Sợi Carbon thật + Lưới Ballistic',
    colorPattern: 'Triple Black Obsidian / Phản quang 3M ẩn',
    styleVibe: 'Dark Luxury / Stealth Tech',
    keyDetails: 'Khung gót carbon đúc nổi, hộp nam châm đen nhám đánh số lô',
    unitCostUsd: 84,
    unitPriceUsd: 330,
    defaultBatchQty: 150,
    editionTag: 'Limited 150 Đôi',
    conceptNote: 'Phối màu Triple Black sang lạnh chuyên trị paparazzi ban đêm và tệp sneakerhead sưu tầm.',
  },
  {
    id: 'qf_crimson_velvet_high_ltd',
    name: 'Crimson Velvet Stage High-Top',
    productType: 'shoes',
    categoryGroup: 'shoes',
    footwearSubGroup: 'sneaker',
    defaultEditionTier: 'limited',
    silhouetteLabel: 'High-Top nhung đỏ sân khấu',
    subStyle: 'Sneaker High-Top',
    material: 'Da lộn đỏ Crimson phối cổ nhung Ý + Đế bán trong suốt',
    colorPattern: 'Đỏ Nhung Crimson / Đen Tuyền / Đế Khói Icy',
    styleVibe: 'Stage Icon / Couture Street',
    keyDetails: 'Khóa kéo hông kim loại mạ gunmetal, chữ ký nghệ sĩ thêu gót',
    unitCostUsd: 88,
    unitPriceUsd: 345,
    defaultBatchQty: 120,
    editionTag: 'Limited Stage',
    conceptNote: 'Thiết kế sinh ra cho ánh đèn sân khấu và thảm đỏ, cực dễ tạo cơn sốt resell ngay sau khi lên kệ.',
  },
  {
    id: 'qf_vintage_chalk_low_ltd',
    name: 'Archive Distressed Leather Low',
    productType: 'shoes',
    categoryGroup: 'shoes',
    footwearSubGroup: 'sneaker',
    defaultEditionTier: 'limited',
    silhouetteLabel: 'Sneaker Low-Top mài thủ công',
    subStyle: 'Sneaker Low-Top',
    material: 'Da bê Ý nhuộm thực vật + Mài cổ điển thủ công từng đôi',
    colorPattern: 'Trắng Ngà Vintage / Xám Khói / Đế Ố Vàng',
    styleVibe: 'Archive Luxury / Paris Street',
    keyDetails: 'Dây sáp bản to, hiệu ứng mài độc bản không đôi nào giống hệt nhau',
    unitCostUsd: 76,
    unitPriceUsd: 295,
    defaultBatchQty: 160,
    editionTag: 'Limited Archive',
    conceptNote: 'Phong cách Archive Luxury đúng gu các biên tập viên thời trang Paris & Seoul.',
  },
  {
    id: 'qf_chelsea_lug',
    name: 'Noir Lug-Sole Chelsea Boots',
    productType: 'shoes',
    categoryGroup: 'shoes',
    footwearSubGroup: 'boots_loafer_slides',
    defaultEditionTier: 'limited',
    silhouetteLabel: 'Boots Chelsea đế răng cưa',
    subStyle: 'Chelsea Boots',
    material: 'Da bê nguyên tấm phủ sáp chống nước',
    colorPattern: 'Đen Bóng Mờ / Đế cao su răng cưa',
    styleVibe: 'Avant-Garde / Dark Luxury',
    keyDetails: 'Đế cao 4.5cm tôn dáng, quai kéo sau thêu chỉ đỏ',
    unitCostUsd: 78,
    unitPriceUsd: 310,
    defaultBatchQty: 180,
    editionTag: 'Limited Runway',
    conceptNote: 'Đôi boots hoàn hảo khi kết hợp quần âu ống rộng hoặc áo khoác da trên sân khấu.',
  },
  {
    id: 'qf_chrome_tech_collab',
    name: 'Cyber Chrome 3M Tech-Runner',
    productType: 'shoes',
    categoryGroup: 'shoes',
    footwearSubGroup: 'sneaker',
    defaultEditionTier: 'collab',
    silhouetteLabel: 'Runner ánh kim bản Collab',
    subStyle: 'Chunky Runner',
    material: 'Lưới ánh kim bạc Chrome + Khung TPU trong suốt + Đệm khí kép',
    colorPattern: 'Bạc Gương Chrome / Xanh Băng Ice / Trắng Bạch Kim',
    styleVibe: 'Futuristic Collab / Runway',
    keyDetails: 'Phát sáng rực dưới đèn flash paparazzi, thẻ thép khắc mã Collab',
    unitCostUsd: 96,
    unitPriceUsd: 390,
    defaultBatchQty: 100,
    editionTag: 'Collab Special',
    conceptNote: 'Đôi giày hút ống kính bậc nhất khi xuất hiện ở tuần lễ thời trang và các trang hypebeast quốc tế.',
  },
  {
    id: 'qf_numbered_collector_sneaker',
    name: '001/100 Platinum Collector High',
    productType: 'shoes',
    categoryGroup: 'shoes',
    footwearSubGroup: 'sneaker',
    defaultEditionTier: 'collab',
    silhouetteLabel: 'Sneaker Đánh số Sưu tầm',
    subStyle: 'Collector Edition Sneaker',
    material: 'Da bê Ý bạch kim + Lót da Nappa + Hộp gỗ phủ nhung',
    colorPattern: 'Trắng Bạch Kim / Đen Tuyền / Điểm nhấn Vàng Champagne',
    styleVibe: 'Ultra-Limited Collector',
    keyDetails: 'Đánh số thứ tự laser 001–100 bên gót, kèm certificate chữ ký tay',
    unitCostUsd: 122,
    unitPriceUsd: 480,
    defaultBatchQty: 100,
    editionTag: 'Numbered 100 Đôi',
    conceptNote: 'Phiên bản đinh đẩy uy tín dòng giày của Main lên phân khúc sưu tầm xa xỉ.',
  },
  {
    id: 'qf_mini_crossbody',
    name: 'Atelier Mini Crossbody Bag',
    productType: 'accessories',
    categoryGroup: 'bags_accessories',
    silhouetteLabel: 'Túi xách đeo chéo phom cứng',
    subStyle: 'Crossbody Bag',
    material: 'Da Saffiano dập vân chống xước',
    colorPattern: 'Đen Matte / Khóa vàng xước Champagne',
    styleVibe: 'Luxury Accessory / Editorial',
    keyDetails: 'Dây đeo tháo rời, khóa bấm nam châm khắc tên thương hiệu',
    unitCostUsd: 62,
    unitPriceUsd: 255,
    defaultBatchQty: 220,
    editionTag: 'Leather Goods',
    conceptNote: 'Phụ kiện da tăng giá trị thương hiệu, biên lợi nhuận cao và bền dáng.',
  },
  {
    id: 'qf_acetate_shades',
    name: 'Paparazzi Acetate Shades',
    productType: 'accessories',
    categoryGroup: 'bags_accessories',
    silhouetteLabel: 'Kính râm khung Acetate',
    subStyle: 'Sunglasses',
    material: 'Acetate Nhật thủ công & tròng UV400',
    colorPattern: 'Khói Hổ Phách / Gọng Titan mảnh',
    styleVibe: 'Rockstar / Paparazzi-Proof',
    keyDetails: 'Bản lề 5 khớp chắc tay, khắc laser logo bên càng kính',
    unitCostUsd: 26,
    unitPriceUsd: 128,
    defaultBatchQty: 380,
    editionTag: 'High-Margin Hit',
    conceptNote: 'Món phụ kiện đặc trưng của sao Hollywood, giá dễ chốt đơn và biên lãi vượt trội.',
  },
  {
    id: 'qf_cuban_chain',
    name: '925 Sterling Stage Chain',
    productType: 'accessories',
    categoryGroup: 'bags_accessories',
    silhouetteLabel: 'Dây chuyền bạc bản vừa',
    subStyle: 'Silver Chain',
    material: 'Bạc 925 nguyên khối mạ Rhodium chống xỉn',
    colorPattern: 'Bạc Gương / Khóa hộp khắc biểu tượng',
    styleVibe: 'Hip-Hop / Stage Jewelry',
    keyDetails: 'Mắt xích đánh bóng thủ công, kèm hộp nhung đánh số series',
    unitCostUsd: 42,
    unitPriceUsd: 175,
    defaultBatchQty: 240,
    editionTag: 'Numbered Series',
    conceptNote: 'Trang sức sân khấu mang đậm dấu ấn cá nhân của nghệ sĩ, cực hợp tệp fan sưu tầm.',
  },
  {
    id: 'qf_collector_trunk',
    name: 'Atelier Collector Capsule Box',
    productType: 'custom',
    categoryGroup: 'limited',
    silhouetteLabel: 'Set hộp sưu tầm giới hạn',
    subStyle: 'Collector Edition',
    material: 'Da Canvas phủ sáp + Khung góc kim loại + Nhung đỏ',
    colorPattern: 'Đen Monogram / Nội thất Đỏ Nhung',
    styleVibe: 'Ultra-Limited Collector',
    keyDetails: 'Đánh số thứ tự 001-100, thẻ chứng nhận chữ ký, quà kèm độc quyền',
    unitCostUsd: 138,
    unitPriceUsd: 495,
    defaultBatchQty: 100,
    editionTag: '100-Piece Cap',
    conceptNote: 'Ấn phẩm giới hạn tạo tiếng vang truyền thông và đẩy định giá thương hiệu lên phân khúc xa xỉ.',
  },
];

export interface CustomSilhouetteOption {
  id: string;
  label: string;
  productType: ShowbizFashionProductType;
  subStyle: string;
  benchmarkCost: [number, number];
  benchmarkPrice: [number, number];
  suggestedQty: number;
}

export const CUSTOM_FASHION_SILHOUETTES: CustomSilhouetteOption[] = [
  // ===== APPAREL (Quần áo & Trang phục) =====
  {
    id: 'sil_jacket',
    label: 'Áo khoác (Biker / Bomber / Blazer / Trench)',
    productType: 'tops',
    subStyle: 'Statement Jacket',
    benchmarkCost: [58, 130],
    benchmarkPrice: [210, 520],
    suggestedQty: 220,
  },
  {
    id: 'sil_shirt',
    label: 'Sơ mi lụa / Cuban Shirt / Áo kiểu',
    productType: 'tops',
    subStyle: 'Tailored Shirt',
    benchmarkCost: [32, 72],
    benchmarkPrice: [120, 290],
    suggestedQty: 280,
  },
  {
    id: 'sil_hoodie_tee',
    label: 'Hoodie / Áo thun Boxy Oversized',
    productType: 'tops',
    subStyle: 'Oversized Hoodie / Tee',
    benchmarkCost: [22, 52],
    benchmarkPrice: [75, 195],
    suggestedQty: 380,
  },
  {
    id: 'sil_trousers',
    label: 'Quần âu xếp ly / Quần ống rộng',
    productType: 'bottoms_set',
    subStyle: 'Tailored Wide Trousers',
    benchmarkCost: [36, 76],
    benchmarkPrice: [135, 310],
    suggestedQty: 260,
  },
  {
    id: 'sil_denim_cargo',
    label: 'Quần Denim Selvedge / Cargo Pants',
    productType: 'bottoms_set',
    subStyle: 'Wide-Leg Selvedge Denim',
    benchmarkCost: [40, 82],
    benchmarkPrice: [155, 340],
    suggestedQty: 300,
  },
  {
    id: 'sil_dress_set',
    label: 'Đầm dự tiệc / Set Outfit phối sẵn',
    productType: 'bottoms_set',
    subStyle: 'Designer Dress / Set',
    benchmarkCost: [54, 125],
    benchmarkPrice: [195, 480],
    suggestedQty: 180,
  },
  // ===== FOOTWEAR (Giày dép — 7 phom chuẩn) =====
  {
    id: 'sil_sneaker_low',
    label: 'Low-Top Court Sneaker (Cổ thấp)',
    productType: 'shoes',
    subStyle: 'Low-Top Court Sneaker',
    benchmarkCost: [48, 86],
    benchmarkPrice: [180, 340],
    suggestedQty: 320,
  },
  {
    id: 'sil_sneaker_high',
    label: 'High-Top Basketball (Cổ cao bóng rổ)',
    productType: 'shoes',
    subStyle: 'High-Top Basketball',
    benchmarkCost: [56, 98],
    benchmarkPrice: [215, 420],
    suggestedQty: 240,
  },
  {
    id: 'sil_chunky_runner',
    label: 'Chunky Dad Runner (Runner đế dày)',
    productType: 'shoes',
    subStyle: 'Chunky Dad Runner',
    benchmarkCost: [60, 108],
    benchmarkPrice: [225, 440],
    suggestedQty: 260,
  },
  {
    id: 'sil_tech_trail',
    label: 'Technical Trail Sneaker (Trail / Techwear)',
    productType: 'shoes',
    subStyle: 'Technical Trail Sneaker',
    benchmarkCost: [64, 114],
    benchmarkPrice: [240, 460],
    suggestedQty: 220,
  },
  {
    id: 'sil_chelsea_boots',
    label: 'Chelsea / Combat Boots (Boots da đế dày)',
    productType: 'shoes',
    subStyle: 'Chelsea / Combat Boots',
    benchmarkCost: [72, 128],
    benchmarkPrice: [270, 520],
    suggestedQty: 180,
  },
  {
    id: 'sil_loafer_derby',
    label: 'Penny Loafer (Giày lười cao cấp)',
    productType: 'shoes',
    subStyle: 'Penny Loafer',
    benchmarkCost: [62, 108],
    benchmarkPrice: [235, 430],
    suggestedQty: 220,
  },
  {
    id: 'sil_slides_mule',
    label: 'Luxury Slides (Dép đúc cao cấp)',
    productType: 'shoes',
    subStyle: 'Luxury Slides',
    benchmarkCost: [22, 48],
    benchmarkPrice: [95, 210],
    suggestedQty: 380,
  },
  // ===== ACCESSORIES (Túi xách & Phụ kiện) =====
  {
    id: 'sil_bag',
    label: 'Túi xách / Crossbody phom cứng',
    productType: 'accessories',
    subStyle: 'Structured Crossbody Bag',
    benchmarkCost: [52, 125],
    benchmarkPrice: [195, 540],
    suggestedQty: 200,
  },
  {
    id: 'sil_eyewear',
    label: 'Kính râm Acetate / Gọng Titan',
    productType: 'accessories',
    subStyle: 'Acetate / Titanium Shades',
    benchmarkCost: [24, 58],
    benchmarkPrice: [110, 280],
    suggestedQty: 320,
  },
  {
    id: 'sil_jewelry',
    label: 'Trang sức Bạc 925 / Cuban Chain',
    productType: 'accessories',
    subStyle: '925 Sterling Stage Jewelry',
    benchmarkCost: [36, 95],
    benchmarkPrice: [155, 420],
    suggestedQty: 240,
  },
  {
    id: 'sil_accessory',
    label: 'Mũ Cap / Beanie / Ví da thủ công',
    productType: 'accessories',
    subStyle: 'Signature Small Goods',
    benchmarkCost: [18, 55],
    benchmarkPrice: [75, 230],
    suggestedQty: 340,
  },
  // ===== CAPSULE =====
  {
    id: 'sil_capsule',
    label: 'Phiên bản Capsule / Collector Box',
    productType: 'custom',
    subStyle: 'Limited Capsule',
    benchmarkCost: [80, 190],
    benchmarkPrice: [290, 780],
    suggestedQty: 120,
  },
];

export function getQuickPresetsForDomain(
  domain: VentureFashionDomain,
  subFilter: string = 'all',
): QuickFashionPreset[] {
  const domainPool = SHOWBIZ_QUICK_FASHION_PRESETS.filter((p) => {
    if (domain === 'shoes') return p.productType === 'shoes';
    if (domain === 'apparel') return p.productType === 'tops' || p.productType === 'bottoms_set';
    if (domain === 'accessories') return p.productType === 'accessories';
    return true;
  });

  if (subFilter === 'all') return domainPool;
  if (subFilter === 'core') {
    return domainPool.filter((p) => (p.defaultEditionTier || 'gr') === 'gr');
  }
  if (subFilter === 'limited_collab') {
    return domainPool.filter(
      (p) =>
        p.defaultEditionTier === 'limited' ||
        p.defaultEditionTier === 'collab' ||
        p.categoryGroup === 'limited' ||
        /limited|collab|vip|numbered/i.test(p.editionTag),
    );
  }
  if (subFilter === 'sneaker') {
    return domainPool.filter((p) => p.footwearSubGroup === 'sneaker');
  }
  if (subFilter === 'boots_loafer_slides') {
    return domainPool.filter((p) => p.footwearSubGroup === 'boots_loafer_slides');
  }
  return domainPool.filter((p) => p.categoryGroup === subFilter);
}

export function getCustomSilhouettesForDomain(
  domain: VentureFashionDomain,
): CustomSilhouetteOption[] {
  if (domain === 'shoes') {
    return CUSTOM_FASHION_SILHOUETTES.filter((s) => s.productType === 'shoes');
  }
  if (domain === 'apparel') {
    return CUSTOM_FASHION_SILHOUETTES.filter(
      (s) => s.productType === 'tops' || s.productType === 'bottoms_set',
    );
  }
  if (domain === 'accessories') {
    return CUSTOM_FASHION_SILHOUETTES.filter((s) => s.productType === 'accessories');
  }
  return CUSTOM_FASHION_SILHOUETTES;
}

export const CUSTOM_FOOTWEAR_UPPER_MATERIALS: string[] = [
  'Da bê Ý Full-Grain (Italian Calfskin)',
  'Da lộn cao cấp (Nubuck / Suede)',
  'Da bóng Patent / Da vân cá sấu',
  'Lưới kỹ thuật thoáng khí (Engineered Mesh & Ripstop)',
];

export const CUSTOM_FOOTWEAR_SOLE_MATERIALS: string[] = [
  'Đế cao su lưu hóa / Đế Vibram dày',
  'Đệm bọt khí / Đế Carbon nguyên khối',
];

export const CUSTOM_FOOTWEAR_MATERIALS: string[] = [
  ...CUSTOM_FOOTWEAR_UPPER_MATERIALS,
  ...CUSTOM_FOOTWEAR_SOLE_MATERIALS,
];

export const CUSTOM_APPAREL_MATERIALS: string[] = [
  'Cotton Heavyweight 500gsm',
  'Denim Selvedge Nhật 14oz',
  'Da cừu Ý hạt mịn (Full-Grain Lambskin)',
  'Len Cashmere / Merino cao cấp',
  'Lụa tơ tằm Satin 22 Momme',
  'Dạ Wool 600gsm',
  'Nhung Velour mịn lì',
  'Vải dù Techwear chống nước',
];

export const CUSTOM_ACCESSORY_MATERIALS: string[] = [
  'Bạc 925 nguyên khối mạ Rhodium',
  'Titan nguyên khối đánh xước (Brushed Titanium)',
  'Da Epsom / Da Saffiano dập vân chống xước',
  'Kính Acetate Nhật thủ công & Tròng UV400',
  'Da bê Box Calf / Khóa vàng Champagne',
  'Canvas phủ sáp Monogram cao cấp',
];

export const CUSTOM_FASHION_MATERIALS: string[] = [
  ...CUSTOM_APPAREL_MATERIALS,
  ...CUSTOM_ACCESSORY_MATERIALS.slice(0, 2),
];

export function getCustomMaterialsForDomain(domain: VentureFashionDomain): string[] {
  if (domain === 'shoes') return CUSTOM_FOOTWEAR_MATERIALS;
  if (domain === 'apparel') return CUSTOM_APPAREL_MATERIALS;
  if (domain === 'accessories') return CUSTOM_ACCESSORY_MATERIALS;
  return CUSTOM_FASHION_MATERIALS;
}

export const CUSTOM_FOOTWEAR_COLORS: string[] = [
  'Triple Black',
  'Sail / Mocha',
  'Bred / Infrared',
  'Metallic Silver',
  'Panda White/Black',
  'Chalk White / Gum Sole',
  'Obsidian / Crimson Velvet',
  'Bone / Slate 3M Reflective',
];

export const CUSTOM_APPAREL_COLORS: string[] = [
  'Đen Obsidian tối giản',
  'Trắng Kem / Ivory',
  'Đỏ Burgundy / Ruby',
  'Xám Than Acid Wash',
  'Xanh Indigo Raw / Chỉ đồng',
  'Nâu Espresso / Camel',
];

export const CUSTOM_ACCESSORY_COLORS: string[] = [
  'Đen Matte / Khóa vàng Champagne',
  'Bạc Gương / Rhodium Polish',
  'Khói Hổ Phách / Gọng Titan',
  'Nâu Tan Heritage / Chỉ kem',
  'Trắng Ngà / Monogram chìm',
  'Đỏ Đô / Gunmetal',
];

export const CUSTOM_FASHION_COLORS: string[] = [
  ...CUSTOM_APPAREL_COLORS,
  'Bạc Chrome / Metallic',
  'Monogram dập chìm tone-on-tone',
];

export function getCustomColorsForDomain(domain: VentureFashionDomain): string[] {
  if (domain === 'shoes') return CUSTOM_FOOTWEAR_COLORS;
  if (domain === 'apparel') return CUSTOM_APPAREL_COLORS;
  if (domain === 'accessories') return CUSTOM_ACCESSORY_COLORS;
  return CUSTOM_FASHION_COLORS;
}

export const CUSTOM_FOOTWEAR_VIBES: string[] = [
  'Street-Luxury / Sneakerhead',
  'Retro Court / West Coast',
  'Techwear / Futuristic Runner',
  'Dark Avant-Garde / Runway',
  'Minimalist Quiet Luxury',
  'Stage Performance / Collector',
];

export const CUSTOM_ACCESSORY_VIBES: string[] = [
  'Paparazzi-Proof / Rockstar',
  'Heritage Leather / Quiet Luxury',
  'Hip-Hop / Stage Jewelry',
  'Parisian Minimalist / Editorial',
  'Avant-Garde / Dark Luxury',
];

export const CUSTOM_FASHION_VIBES: string[] = [
  'Street-Luxury / West Coast',
  'Quiet Luxury / Old Money',
  'Red Carpet / Couture',
  'Avant-Garde / Dark Luxury',
  'Y2K / Archive Street',
  'Minimalist Studio Off-Duty',
  'Stage Performance / Rockstar',
];

export function getCustomVibesForDomain(domain: VentureFashionDomain): string[] {
  if (domain === 'shoes') return CUSTOM_FOOTWEAR_VIBES;
  if (domain === 'accessories') return CUSTOM_ACCESSORY_VIBES;
  return CUSTOM_FASHION_VIBES;
}

export interface CustomFashionDesignDraft {
  name: string;
  silhouetteId: string;
  productType: ShowbizFashionProductType;
  subStyle: string;
  material: string;
  colorPattern: string;
  styleVibe: string;
  keyDetails: string;
  unitCostUsd: number;
  unitPriceUsd: number;
  batchQty: number;
  conceptNote: string;
  imageData?: string;
  thumbData?: string;
}

export interface ExpertEvaluationResult {
  review: ShowbizFashionExpertReview;
  canRelease: boolean;
  hardBlockers: string[];
}

export function evaluateCustomFashionDesign(params: {
  state: ArkState;
  phone: ShowbizPhoneState;
  venture: ShowbizBusinessVenture;
  accountBalanceUsd: number;
  mcName: string;
  draft: CustomFashionDesignDraft;
}): ExpertEvaluationResult {
  const { phone, venture, accountBalanceUsd, mcName, draft } = params;
  const capacity = getVentureCapacityInfo(venture);
  const sil =
    CUSTOM_FASHION_SILHOUETTES.find((s) => s.id === draft.silhouetteId) ||
    CUSTOM_FASHION_SILHOUETTES.find((s) => s.productType === draft.productType) ||
    CUSTOM_FASHION_SILHOUETTES[0];

  const cleanName = draft.name.trim();
  const material = draft.material.trim();
  const colorPattern = draft.colorPattern.trim();
  const styleVibe = draft.styleVibe.trim();
  const keyDetails = draft.keyDetails.trim();
  const conceptNote = draft.conceptNote.trim();
  const cost = Math.max(0, Number(draft.unitCostUsd) || 0);
  const price = Math.max(0, Number(draft.unitPriceUsd) || 0);
  const qty = Math.max(0, Math.round(Number(draft.batchQty) || 0));
  const totalProdCost = Number((cost * qty).toFixed(2));

  const followers = Math.max(
    phone.creatorStats?.instaFollowers || 0,
    phone.creatorStats?.spotifyMonthlyListeners || 0,
    25_000,
  );
  const hasTopChart =
    (phone.economy?.billboard || []).some((e) => e.isStoryArtist && e.rank <= 20) ||
    (phone.storyChartAchievements || []).some((a) => a.rank <= 10);

  const fameMultiplier =
    followers >= 10_000_000
      ? 1.48
      : followers >= 2_000_000
        ? 1.28
        : followers >= 500_000
          ? 1.12
          : 0.96;

  const risks: string[] = [];
  const suggestions: string[] = [];
  const hardBlockers: string[] = [];

  // Hard blockers
  if (!cleanName) {
    hardBlockers.push('Chưa đặt tên cho mẫu thiết kế.');
  }
  if (price <= 0) {
    hardBlockers.push('Giá bán lẻ dự kiến phải lớn hơn $0.');
  }
  if (qty <= 0) {
    hardBlockers.push('Số lượng sản xuất phải từ 1 sản phẩm trở lên.');
  }
  if (capacity.isSlotsFull) {
    hardBlockers.push(
      `Dự án "${venture.name}" đã chạm giới hạn số mẫu (${capacity.usedSlots}/${capacity.maxSlots} mẫu).`,
    );
  }
  if (totalProdCost > accountBalanceUsd + 0.01) {
    hardBlockers.push(
      `Không đủ số dư tài khoản ${venture.account === 'company' ? 'Công ty' : 'Cá nhân'} để sản xuất lô này (cần $${totalProdCost.toLocaleString('en-US')}, hiện có $${Math.floor(accountBalanceUsd).toLocaleString('en-US')}).`,
    );
    risks.push('Ngân sách sản xuất vượt số dư hiện có của tài khoản gắn với dự án.');
    suggestions.push('Giảm số lượng lô ban đầu hoặc nạp thêm tiền vào tài khoản trước khi phát hành.');
  }

  // --- PILLAR 1: Creative Director & Celebrity Stylist (Aesthetics, Material-Silhouette Fit, Brand Fit) ---
  let creativeScore = 66;
  const matLower = material.toLowerCase();
  const silLower = `${sil.label} ${draft.subStyle}`.toLowerCase();
  const vibeLower = styleVibe.toLowerCase();

  if (material.length >= 4) creativeScore += 7;
  else {
    creativeScore -= 8;
    risks.push('Chưa khai báo chất liệu cụ thể, khó định vị phân khúc sản phẩm.');
    suggestions.push(
      draft.productType === 'shoes'
        ? 'Chọn rõ chất liệu thân giày & đế (Da bê Ý Full-Grain, Da lộn Nubuck/Suede, Đế Vibram, Đế Carbon...).'
        : 'Chọn rõ chất liệu chủ đạo (Cotton 500gsm, Denim Nhật, Da cừu, Len Cashmere, Bạc 925...).',
    );
  }

  if (colorPattern.length >= 3) creativeScore += 6;
  else {
    creativeScore -= 5;
    suggestions.push('Bổ sung phối màu (Colorway) rõ ràng để tăng độ nhận diện trên lookbook & MXH.');
  }

  if (styleVibe.length >= 3) creativeScore += 6;
  if (keyDetails.length >= 6) creativeScore += 5;
  if (conceptNote.length >= 24) creativeScore += 6;
  else {
    suggestions.push('Viết thêm 1–2 câu mô tả ý tưởng thiết kế để stylist & truyền thông dễ kể câu chuyện thương hiệu.');
  }

  // Material vs Silhouette compatibility heuristics
  let materialMismatch = false;
  if (
    /(giày|sneaker|boots|loafer|slides|runner|trail|basketball|footwear|shoes)/i.test(silLower) &&
    /(lụa|satin|tơ tằm|voan|len|cashmere|cotton)/i.test(matLower) &&
    !/(da|lưới|mesh|ripstop|canvas|suede|nubuck|patent|cao su|vibram|carbon|bọt khí|eva)/i.test(matLower)
  ) {
    materialMismatch = true;
    creativeScore -= 16;
    risks.push(`Chất liệu "${material}" quá mỏng/mềm so với kết cấu ${sil.label}, dễ mất phom khi mang thực tế.`);
    suggestions.push('Đổi sang chất liệu chuyên dụng ngành giày: Da bê Ý Full-Grain, Nubuck/Suede, Engineered Mesh hoặc đế Vibram/Carbon.');
  } else if (
    /(sơ mi|shirt)/i.test(silLower) &&
    /(dạ wool 600|da bò dày|cao su|nhựa)/i.test(matLower)
  ) {
    materialMismatch = true;
    creativeScore -= 14;
    risks.push(`Chất liệu "${material}" quá nặng và bí cho phom sơ mi, giảm tính ứng dụng.`);
    suggestions.push('Dùng lụa tơ tằm, cotton poplin hoặc linen pha cao cấp để giữ độ thoáng & rủ.');
  } else if (
    /(đầm|dress|evening)/i.test(silLower) &&
    /(denim 14oz|vải dù)/i.test(matLower) &&
    !/(avant|y2k|street)/i.test(vibeLower)
  ) {
    creativeScore -= 8;
    risks.push(`Chất liệu "${material}" hơi cứng với phom ${sil.label} nếu không định hướng theo phong cách Avant-Garde/Street.`);
  } else if (
    (/(áo khoác|jacket|bomber|biker|blazer)/i.test(silLower) && /(da|dạ|wool|denim|techwear|velour)/i.test(matLower)) ||
    (/(quần âu|trousers|denim|cargo)/i.test(silLower) && /(len|cashmere|wool|cotton|denim|selvedge|lụa)/i.test(matLower)) ||
    (/(giày|boots|sneaker|runner|trail|loafer|slides|basketball)/i.test(silLower) &&
      /(da|calfskin|nubuck|suede|lộn|patent|cá sấu|canvas|lưới|mesh|ripstop|vibram|cao su|carbon|bọt khí|eva)/i.test(matLower)) ||
    (/(hoodie|tee)/i.test(silLower) && /(cotton|nỉ|french terry|velour)/i.test(matLower)) ||
    (/(đầm|set|sơ mi)/i.test(silLower) && /(lụa|satin|tơ tằm|nhung|velour|cashmere)/i.test(matLower)) ||
    (/(túi|bag|kính|shades|trang sức|chain|phụ kiện|accessory)/i.test(silLower) &&
      /(da|epsom|box calf|saffiano|bạc|acetate|titan|canvas)/i.test(matLower))
  ) {
    creativeScore += 7;
  }

  // Wavy showbiz brand-fit synergy
  if (/(street|west coast|hip-hop|luxury|quiet|stage|rockstar|avant|minimal|couture|studio|sneakerhead|retro|techwear|runway)/i.test(vibeLower)) {
    creativeScore += 4;
  }
  creativeScore = Math.max(32, Math.min(98, Math.round(creativeScore)));

  const creativeComment = materialMismatch
    ? `Ý tưởng "${cleanName || 'mẫu mới'}" có cá tính nhưng sự kết hợp giữa ${sil.label} và "${material}" đang bị lệch công năng. Cần chỉnh lại chất liệu để giữ được độ sang và cảm giác mặc thực tế.`
    : creativeScore >= 85
      ? `Phom ${sil.label} kết hợp ${material || 'chất liệu đã chọn'} cùng phối màu ${colorPattern || 'tối giản'} cực kỳ ăn nhập với hình tượng nghệ sĩ của ${mcName}. Rất dễ tạo điểm nhấn khi lên lookbook hoặc mặc đi sự kiện.`
      : `Tổng thể "${cleanName || 'mẫu mới'}" (${styleVibe || 'đương đại'}) có nền thẩm mỹ khá ổn, nhưng bổ sung thêm chi tiết nhận diện độc bản sẽ giúp fan và báo chí nhớ mặt sản phẩm ngay lần đầu thấy.`;

  // --- PILLAR 2: Master Tailor & Production Specialist (Cost realism, Material tier, Edition scarcity) ---
  let prodScore = 72;
  const isLuxuryMaterial =
    /(da cừu|da bê|calfskin|full-grain|da lộn|nubuck|suede|patent|cá sấu|vibram|carbon|cashmere|lụa|tơ tằm|epsom|box calf|saffiano|bạc 925|titan|acetate|selvedge|wool 600|cotton.*500|cotton.*520)/i.test(
      matLower,
    );
  const [minBenchCost, maxBenchCost] = sil.benchmarkCost;

  if (cost <= 0) {
    prodScore -= 25;
    risks.push('Giá vốn sản xuất đang bằng $0 — số liệu sản xuất chưa thực tế.');
  } else if (isLuxuryMaterial && cost < Math.round(minBenchCost * 0.72)) {
    prodScore -= 18;
    risks.push(
      `Giá vốn $${cost}/sp quá thấp so với chất liệu cao cấp "${material}" (mức xưởng chuẩn thường từ $${minBenchCost}+), rủi ro hoàn thiện kém và bị fan chê chất vải.`,
    );
    suggestions.push(`Nâng giá vốn sản xuất lên khoảng $${minBenchCost}–$${Math.round((minBenchCost + maxBenchCost) / 2)} để đảm bảo chất lượng xưởng.`);
  } else if (cost > maxBenchCost * 1.65) {
    prodScore -= 10;
    risks.push(`Giá vốn $${cost}/sp cao hơn đáng kể mặt bằng sản xuất ${sil.label}, dễ gây áp lực dòng tiền tồn kho.`);
    suggestions.push(`Tối ưu lại giá vốn về vùng $${minBenchCost}–$${maxBenchCost} hoặc định vị bản siêu giới hạn.`);
  } else {
    prodScore += 10;
  }

  if (capacity.isSlotsFull) {
    prodScore -= 22;
  } else if (qty >= 50 && qty <= Math.max(120, Math.round(sil.suggestedQty * 1.45))) {
    prodScore += 10;
  } else if (qty > sil.suggestedQty * 2.2) {
    prodScore -= 6;
    risks.push(`Sản lượng ${qty.toLocaleString('en-US')} sp cho một mẫu đơn lẻ khá lớn, phù hợp phân phối Core rộng hơn là bản giới hạn.`);
    suggestions.push(`Nếu định vị Bản Giới Hạn (Limited), nên giữ lô đầu quanh ${sil.suggestedQty}–${Math.round(sil.suggestedQty * 1.3)} sp để dễ tạo hiệu ứng Sold Out.`);
  } else if (qty < 25) {
    prodScore -= 4;
    suggestions.push('Lô dưới 25 sản phẩm có chi phí lên rập đơn vị cao; cân nhắc nâng lên 50–120 sp nếu không phải bản VIP.');
  }

  prodScore = Math.max(30, Math.min(97, Math.round(prodScore)));

  const prodComment =
    capacity.isSlotsFull
      ? `Dự án đã đạt tối đa số mẫu (${capacity.usedSlots}/${capacity.maxSlots} mẫu). Hãy mở BST mới để triển khai thêm dây chuyền.`
      : prodScore >= 84
        ? `Cơ cấu giá vốn $${cost}/sp cho lô ${qty.toLocaleString('en-US')} sản phẩm rất sát thực tế gia công cao cấp. Quy mô hợp lý để kiểm soát QC và biên lợi nhuận cho BST.`
        : `Định mức sản xuất hiện ở mức trung bình ($${cost}/sp · ${qty.toLocaleString('en-US')} sp). Cần rà soát lại độ khớp giữa chi phí vật tư "${material || 'chưa rõ'}" và quy mô lô trước khi ký xưởng.`;

  // --- PILLAR 3: Showbiz Market & Pricing Strategist (Price segment, Margin, Demand vs Fame) ---
  let marketScore = 70;
  const [minBenchPrice, maxBenchPrice] = sil.benchmarkPrice;
  const scaledMinPrice = Math.round(minBenchPrice * Math.max(0.85, fameMultiplier * 0.9));
  const scaledMaxPrice = Math.round(maxBenchPrice * fameMultiplier * (hasTopChart ? 1.15 : 1));
  const markup = cost > 0 ? price / cost : 0;
  const marginPct = price > 0 ? Math.round(((price - cost) / price) * 100) : 0;

  if (price <= cost) {
    marketScore -= 35;
    risks.push(`Giá bán $${price} thấp hơn hoặc bằng giá vốn $${cost} — bán ra sẽ lỗ trực tiếp từng sản phẩm!`);
    suggestions.push(`Đặt giá bán lẻ tối thiểu từ $${Math.max(scaledMinPrice, Math.round(cost * 2.5))} để có biên lãi lành mạnh.`);
  } else if (marginPct < 45) {
    marketScore -= 14;
    risks.push(`Biên lợi nhuận gộp chỉ ${marginPct}% (giá $${price} / vốn $${cost}), khá mỏng sau khi trừ chi phí vận hành & marketing.`);
    suggestions.push(`Tăng giá bán lên khoảng $${Math.round(cost * 2.8)}–$${Math.round(cost * 3.8)} để đạt biên lãi 64%–74%.`);
  } else if (markup > 7.5 || price > scaledMaxPrice * 1.45) {
    marketScore -= 18;
    risks.push(
      `Giá bán $${price} đang lệch phân khúc so với chuẩn ${sil.label} và độ phủ hiện tại của ${mcName} (vùng đẹp $${scaledMinPrice}–$${scaledMaxPrice}), dễ bị MXH soi là "ngáo giá".`,
    );
    suggestions.push(`Điều chỉnh giá lẻ về khoảng $${scaledMinPrice}–$${scaledMaxPrice} để tối ưu tốc độ cháy hàng.`);
  } else if (price < scaledMinPrice * 0.65 && isLuxuryMaterial) {
    marketScore -= 8;
    risks.push(`Định giá $${price} khá thấp so với hình ảnh xa xỉ của chất liệu "${material}", có thể làm giảm cảm nhận đẳng cấp của thương hiệu.`);
  } else if (markup >= 2.4 && markup <= 5.2 && price >= scaledMinPrice * 0.85 && price <= scaledMaxPrice * 1.15) {
    marketScore += 16;
  } else {
    marketScore += 6;
  }

  if (hasTopChart) marketScore += 6;
  if (followers >= 1_000_000) marketScore += 4;
  marketScore = Math.max(28, Math.min(98, Math.round(marketScore)));

  const marketComment =
    price <= cost
      ? `Mức giá $${price} trên vốn $${cost} là không thể thương mại hóa vì âm biên lãi. Cần chỉnh ngay khung giá trước khi niêm yết.`
      : marketScore >= 84
        ? `Điểm giá $${price} (biên lãi ${marginPct}%) nằm đúng "điểm ngọt" phân khúc của ${mcName}${hasTopChart ? ' kết hợp sức bật Top BXH' : ''}. Dự báo tốc độ tiêu thụ lô ${qty.toLocaleString('en-US')} sp sẽ rất tích cực.`
        : `Khung giá $${price} (biên lãi ${marginPct}%) cần cân chỉnh thêm để vừa giữ được hình ảnh thương hiệu ${mcName}, vừa khớp sức mua thực tế của tệp fan (vùng khuyến nghị $${scaledMinPrice}–$${scaledMaxPrice}).`;

  const overallScore = Math.max(
    25,
    Math.min(98, Math.round(creativeScore * 0.36 + prodScore * 0.28 + marketScore * 0.36)),
  );

  const grade: ShowbizFashionExpertReview['grade'] =
    overallScore >= 88
      ? 'S'
      : overallScore >= 78
        ? 'A'
        : overallScore >= 66
          ? 'B'
          : overallScore >= 52
            ? 'C'
            : 'D';

  const verdictLabel =
    grade === 'S'
      ? 'Chuẩn Flagship Showbiz — Sẵn sàng tạo cơn sốt'
      : grade === 'A'
        ? 'Rất khả thi — Khuyên đưa ra thị trường'
        : grade === 'B'
          ? 'Đạt chuẩn thương mại — Có thể mở bán'
          : grade === 'C'
            ? 'Còn rủi ro phân khúc — Nên tinh chỉnh thêm'
            : 'Rủi ro cao — Khuyến nghị sửa trước khi mở bán';

  const demandBoostDelta =
    grade === 'S' ? 8 : grade === 'A' ? 5 : grade === 'B' ? 2 : grade === 'C' ? -2 : -6;

  const summary =
    hardBlockers.length > 0
      ? `Hội đồng chấm ${overallScore}/100 (Hạng ${grade}), nhưng còn ${hardBlockers.length} điểm chặn bắt buộc cần xử lý trước khi mở bán.`
      : risks.length === 0
        ? `Hội đồng đồng thuận cao (${overallScore}/100 · Hạng ${grade}): thiết kế "${cleanName}" cân bằng xuất sắc giữa thẩm mỹ, chất liệu và bài toán lợi nhuận.`
        : `Hội đồng chấm ${overallScore}/100 (Hạng ${grade}). Mẫu có thể đưa ra thị trường, nhưng có ${risks.length} cảnh báo rủi ro nên cân nhắc tinh chỉnh.`;

  const panelNotes: ShowbizFashionExpertMemberNote[] = [
    {
      role: 'Giám đốc Sáng tạo & Stylist',
      expertName: 'Elena Vance',
      score: creativeScore,
      comment: creativeComment,
    },
    {
      role: 'Chuyên gia Sản xuất & Chất liệu',
      expertName: 'Kenji Takahashi',
      score: prodScore,
      comment: prodComment,
    },
    {
      role: 'Chiến lược Thị trường & Định giá',
      expertName: 'Marcus Sterling',
      score: marketScore,
      comment: marketComment,
    },
  ];

  return {
    review: {
      overallScore,
      grade,
      verdictLabel,
      summary,
      panelNotes,
      risks,
      suggestions:
        suggestions.length > 0
          ? suggestions
          : [
              'Có thể đẩy thêm ảnh lookbook thật và đăng bài teaser trên MXH ngay sau khi mở bán để tối đa hóa sức mua ngày đầu.',
            ],
      demandBoostDelta,
      reviewedAt: Date.now(),
    },
    canRelease: hardBlockers.length === 0,
    hardBlockers,
  };
}

export function buildSingleProductStoryPrompt(params: {
  mcName: string;
  companyName: string;
  venture: ShowbizBusinessVenture;
  item: ShowbizVentureProductItem;
  linkedVentures?: ShowbizBusinessVenture[];
}): string {
  const { mcName, companyName, venture, item, linkedVentures = [] } = params;
  const originTag =
    item.origin === 'custom_design'
      ? 'mẫu tự thiết kế độc quyền đã qua Hội đồng Chuyên gia thẩm định'
      : 'mẫu thời trang mới bổ sung vào BST';
  const details = [
    item.subStyle ? `Phom dáng: ${item.subStyle}` : '',
    item.material ? `Chất liệu: ${item.material}` : '',
    item.colorPattern ? `Màu/Họa tiết: ${item.colorPattern}` : '',
    item.styleVibe ? `Phong cách: ${item.styleVibe}` : '',
    item.imageMeta?.keyDetails ? `Điểm nhấn: ${item.imageMeta.keyDetails}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const reviewLine = item.expertReview
    ? `\n- Đánh giá Hội đồng Chuyên gia trước khi mở bán: ${item.expertReview.overallScore}/100 (Hạng ${item.expertReview.grade} — ${item.expertReview.verdictLabel}). ${item.expertReview.summary}`
    : '';
  const conceptLine = item.conceptNote ? `\n- Ý tưởng thiết kế: ${item.conceptNote}` : '';
  const lookbookLine =
    linkedVentures.length > 0
      ? `\n- Phối bộ Full Lookbook đồng bộ cùng BST liên kết: ${linkedVentures
          .map((lv) => `${lv.dropCode ? `[${lv.dropCode}] ` : ''}"${lv.name}"`)
          .join(', ')} (tăng độ phủ thương hiệu & hiệu ứng phối nguyên cây Quần áo + Giày/Phụ kiện).`
      : '';
  return `[Ra mắt Mẫu Sản phẩm Thời trang — Điện thoại Showbiz ${venture.dropCode ? `[${venture.dropCode}]` : ''}]\n${mcName} (${venture.account === 'company' ? companyName : mcName}) vừa chính thức đưa "${item.name}" (${originTag}) ra thị trường trong dự án "${venture.name}".\n- Thông số: Giá bán lẻ $${item.unitPriceUsd.toLocaleString('en-US')} (vốn SX $${item.unitCostUsd.toLocaleString('en-US')}) · Số lượng giới hạn ${item.batchQty.toLocaleString('en-US')} sản phẩm.${details ? `\n- Chi tiết thiết kế: ${details}.` : ''}${conceptLine}${reviewLine}${lookbookLine}\nHãy đưa sự kiện ra mắt sản phẩm này vào mạch truyện hiện tại một cách tự nhiên (phản ứng của ekip, stylist, người thân, fan hoặc truyền thông xoay quanh đúng tên mẫu, chất liệu, phối màu và mức giá).`;
}

export function buildProductWearInStoryPrompt(params: {
  mcName: string;
  companyName: string;
  venture: ShowbizBusinessVenture;
  item: ShowbizVentureProductItem;
  linkedVentures?: ShowbizBusinessVenture[];
}): string {
  const { mcName, companyName, venture, item, linkedVentures = [] } = params;
  const brandLabel = item.fashionHouseName || venture.fashionHouseName || companyName;
  const tierLabel =
    item.editionTier === 'limited'
      ? 'Bản Limited'
      : item.editionTier === 'collab'
        ? 'Bản Collab'
        : 'Bản Core';
  const details = [
    item.subStyle ? `phom ${item.subStyle}` : '',
    item.material ? `chất liệu ${item.material}` : '',
    item.colorPattern ? `phối màu ${item.colorPattern}` : '',
    item.styleVibe ? `vibe ${item.styleVibe}` : '',
  ]
    .filter(Boolean)
    .join(', ');
  const linkedPairItem = linkedVentures
    .flatMap((lv) => (lv.items || []).map((lit) => ({ lv, lit })))
    .find(Boolean);
  const fullLookbookLine = linkedPairItem
    ? `\n- Phối nguyên cây Full Lookbook cùng BST liên kết "${linkedPairItem.lv.name}" (kết hợp cùng mẫu "${linkedPairItem.lit.name}" tạo tổng thể đồng bộ cực hút ống kính).`
    : linkedVentures.length > 0
      ? `\n- Nằm trong hệ sinh thái Full Lookbook liên kết cùng ${linkedVentures.map((lv) => `"${lv.name}"`).join(', ')}.`
      : '';
  return `[Main Diện Sản Phẩm Thương Hiệu Riêng — Tủ đồ Showbiz]\n${mcName} chọn diện ngay mẫu "${item.name}" (${tierLabel} · thương hiệu ${brandLabel} · thuộc ${venture.dropCode ? `[${venture.dropCode}] ` : ''}BST "${venture.name}"${details ? ` — ${details}` : ''}) trong bối cảnh hiện tại của truyện.${fullLookbookLine}\nHãy miêu tả tự nhiên khoảnh khắc ${mcName} lên đồ/xỏ giày với đúng tên mẫu, phom dáng, màu sắc và chất liệu này, cùng ánh nhìn hoặc lời khen tinh tế từ những người có mặt / ống kính paparazzi nếu phù hợp bối cảnh.`;
}
