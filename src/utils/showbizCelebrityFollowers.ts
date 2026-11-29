import type {
  ArkState,
  ShowbizCelebrityFollower,
  ShowbizCelebrityFollowerCategory,
  ShowbizCelebrityFollowerPlatform,
  ShowbizPhoneContact,
  ShowbizPhonePost,
  ShowbizPhoneState,
} from '../types/ark';
import {
  formatCanonicalArtistDisplayName,
  isShowbizStrictNonRealPersonName,
  normalizeCelebrityEntityKey,
  normalizeCharacterKey,
} from './characterUtils';
import { getStoryClockStamp } from './storyClock';
import { getShowbizMcProfile } from './showbizPhone';
import { FASHION_WEEK_SHOWS } from './showbizFashionWeek';

/**
 * Quy luật Follow theo đúng thực tế giới giải trí:
 * - 'kpop_zero_following': Idol K-Pop (BLACKPINK, BTS, IVE, aespa, NewJeans, G-Dragon, IU...) giữ nguyên tắc
 *   "0 Following" ngoài đời — TUYỆT ĐỐI KHÔNG tự follow vì BXH, nhạc mới hay đi ngang lễ trao giải.
 *   Chỉ follow khi có collab phát hành chung, bấm follow trực tiếp trong truyện, hoặc quan hệ bạn thân / hẹn hò bí mật thật trong chính văn.
 * - 'us_uk_a_list': Sao hạng A US-UK / Quốc tế / V-Pop top đầu (Travis Scott, Kendrick Lamar, Drake, Ariana Grande, The Weeknd...) —
 *   KHÔNG follow ngẫu nhiên; chỉ follow khi đã từng làm việc/thu âm/ngồi Front Row/tương tác trực tiếp hoặc collab với Main trong truyện.
 * - 'scene_peer_producer': Producer, DJ, nghệ sĩ underground / cùng scene / cùng hãng đĩa (Zack Bia, Bnyx, Kenny Beats, Metro Boomin, TEDDY...) —
 *   chỉ follow khi có kết nối phòng thu, hợp tác, tiệc/club, DM hoặc tương tác thật trong chính văn.
 */
export type CelebrityFollowPolicy =
  | 'kpop_zero_following'
  | 'us_uk_a_list'
  | 'scene_peer_producer';

interface CelebrityFollowerSeed {
  id: string;
  name: string;
  handle: string;
  category: ShowbizCelebrityFollowerCategory;
  followPolicy: CelebrityFollowPolicy;
  groupOrLabel?: string;
  regionTag: string;
  platforms: ShowbizCelebrityFollowerPlatform[];
  avatarSeedColor: string;
  /** CHỈ chứa tên nghệ danh / tên thật / handle chính xác — TUYỆT ĐỐI KHÔNG chứa từ chung như 'chanel', 'rap', 'studio' */
  nameAliases: string[];
}

export const CELEBRITY_FOLLOWER_CATEGORY_LABELS: Record<
  ShowbizCelebrityFollowerCategory,
  string
> = {
  kpop: 'Idol K-Pop',
  us_uk: 'Nghệ sĩ US-UK',
  vpop: 'Sao V-Pop',
  actor_model: 'Diễn viên & Siêu mẫu',
  producer_mogul: 'Producer & DJ',
};

export const CELEBRITY_FOLLOWER_PLATFORM_LABELS: Record<
  ShowbizCelebrityFollowerPlatform,
  string
> = {
  social: 'MXH',
  youtube: 'YouTube',
  spotify: 'Spotify',
};

const CELEBRITY_FOLLOWER_SEEDS: ReadonlyArray<CelebrityFollowerSeed> = [
  // ==================== IDOL K-POP (STRICT ZERO-FOLLOWING POLICY) ====================
  {
    id: 'celeb_kpop_jennie',
    name: 'Jennie',
    handle: '@jennierubyjane',
    category: 'kpop',
    followPolicy: 'kpop_zero_following',
    groupOrLabel: 'BLACKPINK / ODD ATELIER',
    regionTag: 'Hàn Quốc',
    platforms: ['social', 'spotify'],
    avatarSeedColor: '#e11d48',
    nameAliases: ['jennie', 'jennie kim', 'jennierubyjane'],
  },
  {
    id: 'celeb_kpop_rose',
    name: 'Rosé',
    handle: '@roses_are_rosie',
    category: 'kpop',
    followPolicy: 'kpop_zero_following',
    groupOrLabel: 'BLACKPINK / THEBLACKLABEL',
    regionTag: 'Hàn Quốc / Úc',
    platforms: ['social', 'spotify', 'youtube'],
    avatarSeedColor: '#fb7185',
    nameAliases: ['rosé', 'rose blackpink', 'rose (blackpink)', 'roseanne park', 'park chaeyoung', 'chaeyoung', 'roses_are_rosie'],
  },
  {
    id: 'celeb_kpop_lisa',
    name: 'Lisa',
    handle: '@lalalalisa_m',
    category: 'kpop',
    followPolicy: 'kpop_zero_following',
    groupOrLabel: 'BLACKPINK / LLOUD',
    regionTag: 'Hàn Quốc / Thái Lan',
    platforms: ['social', 'youtube'],
    avatarSeedColor: '#f59e0b',
    nameAliases: ['lisa', 'lalisa', 'lalisa manobal', 'lalalalisa_m'],
  },
  {
    id: 'celeb_kpop_jisoo',
    name: 'Jisoo',
    handle: '@sooyaaa__',
    category: 'kpop',
    followPolicy: 'kpop_zero_following',
    groupOrLabel: 'BLACKPINK / BLISSOO',
    regionTag: 'Hàn Quốc',
    platforms: ['social'],
    avatarSeedColor: '#be123c',
    nameAliases: ['jisoo', 'kim jisoo', 'sooyaaa__'],
  },
  {
    id: 'celeb_kpop_jungkook',
    name: 'Jungkook',
    handle: '@jungkook.97',
    category: 'kpop',
    followPolicy: 'kpop_zero_following',
    groupOrLabel: 'BTS / BIGHIT MUSIC',
    regionTag: 'Hàn Quốc',
    platforms: ['spotify', 'youtube', 'social'],
    avatarSeedColor: '#7c3aed',
    nameAliases: ['jungkook', 'jeon jungkook', 'jungkook.97'],
  },
  {
    id: 'celeb_kpop_gdragon',
    name: 'G-Dragon',
    handle: '@xxxibgdrgn',
    category: 'kpop',
    followPolicy: 'kpop_zero_following',
    groupOrLabel: 'BIGBANG / PEACEMINUSONE',
    regionTag: 'Hàn Quốc',
    platforms: ['social', 'spotify'],
    avatarSeedColor: '#ef4444',
    nameAliases: ['g-dragon', 'gdragon', 'kwon jiyong', 'xxxibgdrgn'],
  },
  {
    id: 'celeb_kpop_karina',
    name: 'Karina',
    handle: '@katarinabluu',
    category: 'kpop',
    followPolicy: 'kpop_zero_following',
    groupOrLabel: 'aespa / SM Entertainment',
    regionTag: 'Hàn Quốc',
    platforms: ['social', 'spotify'],
    avatarSeedColor: '#3b82f6',
    nameAliases: ['karina', 'yu jimin', 'katarinabluu'],
  },
  {
    id: 'celeb_kpop_hanni',
    name: 'Hanni',
    handle: '@newjeans_official',
    category: 'kpop',
    followPolicy: 'kpop_zero_following',
    groupOrLabel: 'NewJeans / ADOR',
    regionTag: 'Hàn Quốc / Úc',
    platforms: ['social', 'spotify', 'youtube'],
    avatarSeedColor: '#06b6d4',
    nameAliases: ['hanni', 'hanni pham', 'pham ngoc han'],
  },
  {
    id: 'celeb_kpop_wonyoung',
    name: 'Jang Wonyoung',
    handle: '@for_everyoung10',
    category: 'kpop',
    followPolicy: 'kpop_zero_following',
    groupOrLabel: 'IVE / Starship',
    regionTag: 'Hàn Quốc',
    platforms: ['social', 'youtube'],
    avatarSeedColor: '#ec4899',
    nameAliases: ['wonyoung', 'jang wonyoung', 'for_everyoung10'],
  },
  {
    id: 'celeb_kpop_bangchan',
    name: 'Bang Chan',
    handle: '@gnabnahc',
    category: 'kpop',
    followPolicy: 'kpop_zero_following',
    groupOrLabel: 'Stray Kids / 3RACHA',
    regionTag: 'Hàn Quốc / Úc',
    platforms: ['spotify', 'youtube', 'social'],
    avatarSeedColor: '#6366f1',
    nameAliases: ['bang chan', 'bangchan', 'gnabnahc'],
  },
  {
    id: 'celeb_kpop_iu',
    name: 'IU',
    handle: '@dlwlrma',
    category: 'kpop',
    followPolicy: 'kpop_zero_following',
    groupOrLabel: 'EDAM Entertainment',
    regionTag: 'Hàn Quốc',
    platforms: ['social', 'youtube', 'spotify'],
    avatarSeedColor: '#a855f7',
    nameAliases: ['dlwlrma', 'lee jieun', 'ca sĩ iu', 'idol iu'],
  },

  // ==================== NGHỆ SĨ US-UK HẠNG A (DIRECT WORK / INTERACTION ONLY) ====================
  {
    id: 'celeb_us_travis',
    name: 'Travis Scott',
    handle: '@travisscott',
    category: 'us_uk',
    followPolicy: 'us_uk_a_list',
    groupOrLabel: 'Cactus Jack',
    regionTag: 'Mỹ',
    platforms: ['social', 'spotify', 'youtube'],
    avatarSeedColor: '#b45309',
    nameAliases: ['travis scott', 'travisscott', 'la flame'],
  },
  {
    id: 'celeb_us_kendrick',
    name: 'Kendrick Lamar',
    handle: '@kendricklamar',
    category: 'us_uk',
    followPolicy: 'us_uk_a_list',
    groupOrLabel: 'pgLang',
    regionTag: 'Mỹ',
    platforms: ['social', 'spotify'],
    avatarSeedColor: '#475569',
    nameAliases: ['kendrick lamar', 'kendrick', 'kendricklamar', 'k-dot'],
  },
  {
    id: 'celeb_us_drake',
    name: 'Drake',
    handle: '@champagnepapi',
    category: 'us_uk',
    followPolicy: 'us_uk_a_list',
    groupOrLabel: 'OVO Sound',
    regionTag: 'Canada / Mỹ',
    platforms: ['social', 'spotify'],
    avatarSeedColor: '#ca8a04',
    nameAliases: ['drake', 'aubrey graham', 'champagnepapi'],
  },
  {
    id: 'celeb_us_ariana',
    name: 'Ariana Grande',
    handle: '@arianagrande',
    category: 'us_uk',
    followPolicy: 'us_uk_a_list',
    groupOrLabel: 'Republic Records',
    regionTag: 'Mỹ',
    platforms: ['social', 'spotify'],
    avatarSeedColor: '#f472b6',
    nameAliases: ['ariana grande', 'arianagrande'],
  },
  {
    id: 'celeb_us_weeknd',
    name: 'The Weeknd',
    handle: '@theweeknd',
    category: 'us_uk',
    followPolicy: 'us_uk_a_list',
    groupOrLabel: 'XO / Republic Records',
    regionTag: 'Canada / Mỹ',
    platforms: ['social', 'spotify'],
    avatarSeedColor: '#dc2626',
    nameAliases: ['the weeknd', 'theweeknd', 'abel tesfaye'],
  },
  {
    id: 'celeb_us_billie',
    name: 'Billie Eilish',
    handle: '@billieeilish',
    category: 'us_uk',
    followPolicy: 'us_uk_a_list',
    groupOrLabel: 'Darkroom / Interscope',
    regionTag: 'Mỹ',
    platforms: ['social', 'spotify', 'youtube'],
    avatarSeedColor: '#10b981',
    nameAliases: ['billie eilish', 'billieeilish'],
  },
  {
    id: 'celeb_us_sza',
    name: 'SZA',
    handle: '@sza',
    category: 'us_uk',
    followPolicy: 'us_uk_a_list',
    groupOrLabel: 'TDE / RCA Records',
    regionTag: 'Mỹ',
    platforms: ['social', 'spotify'],
    avatarSeedColor: '#0ea5e9',
    nameAliases: ['sza', 'solana rowe'],
  },
  {
    id: 'celeb_us_sabrina',
    name: 'Sabrina Carpenter',
    handle: '@sabrinacarpenter',
    category: 'us_uk',
    followPolicy: 'us_uk_a_list',
    groupOrLabel: 'Island Records',
    regionTag: 'Mỹ',
    platforms: ['social', 'youtube', 'spotify'],
    avatarSeedColor: '#f43f5e',
    nameAliases: ['sabrina carpenter', 'sabrinacarpenter'],
  },
  {
    id: 'celeb_us_charli',
    name: 'Charli xcx',
    handle: '@charli_xcx',
    category: 'us_uk',
    followPolicy: 'us_uk_a_list',
    groupOrLabel: 'Atlantic Records',
    regionTag: 'Anh',
    platforms: ['social', 'spotify'],
    avatarSeedColor: '#84cc16',
    nameAliases: ['charli xcx', 'charli_xcx'],
  },

  // ==================== PRODUCER, DJ & CÙNG SCENE / UNDERGROUND ====================
  {
    id: 'celeb_prod_zackbia',
    name: 'Zack Bia',
    handle: '@zackbia',
    category: 'producer_mogul',
    followPolicy: 'scene_peer_producer',
    groupOrLabel: 'Field Trip Recordings · DJ / A&R',
    regionTag: 'Mỹ (LA)',
    platforms: ['social', 'spotify'],
    avatarSeedColor: '#0f766e',
    nameAliases: ['zack bia', 'zackbia'],
  },
  {
    id: 'celeb_prod_bnyx',
    name: 'BNYX',
    handle: '@bnyx',
    category: 'producer_mogul',
    followPolicy: 'scene_peer_producer',
    groupOrLabel: 'Working on Dying · Producer',
    regionTag: 'Mỹ',
    platforms: ['social', 'spotify', 'youtube'],
    avatarSeedColor: '#7c2d12',
    nameAliases: ['bnyx'],
  },
  {
    id: 'celeb_prod_kennybeats',
    name: 'Kenny Beats',
    handle: '@kennybeats',
    category: 'producer_mogul',
    followPolicy: 'scene_peer_producer',
    groupOrLabel: 'The Cave · Producer',
    regionTag: 'Mỹ (LA)',
    platforms: ['social', 'youtube', 'spotify'],
    avatarSeedColor: '#1d4ed8',
    nameAliases: ['kenny beats', 'kennybeats'],
  },
  {
    id: 'celeb_prod_kaytranada',
    name: 'Kaytranada',
    handle: '@kaytranada',
    category: 'producer_mogul',
    followPolicy: 'scene_peer_producer',
    groupOrLabel: 'Producer / DJ',
    regionTag: 'Canada / Mỹ',
    platforms: ['social', 'spotify'],
    avatarSeedColor: '#059669',
    nameAliases: ['kaytranada'],
  },
  {
    id: 'celeb_prod_metro',
    name: 'Metro Boomin',
    handle: '@metroboomin',
    category: 'producer_mogul',
    followPolicy: 'scene_peer_producer',
    groupOrLabel: 'Boominati Worldwide',
    regionTag: 'Mỹ',
    platforms: ['social', 'spotify', 'youtube'],
    avatarSeedColor: '#4f46e5',
    nameAliases: ['metro boomin', 'metroboomin'],
  },
  {
    id: 'celeb_prod_pharrell',
    name: 'Pharrell Williams',
    handle: '@pharrell',
    category: 'producer_mogul',
    followPolicy: 'us_uk_a_list',
    groupOrLabel: 'Louis Vuitton Men / Neptunes',
    regionTag: 'Mỹ / Pháp',
    platforms: ['social', 'spotify'],
    avatarSeedColor: '#d97706',
    nameAliases: ['pharrell', 'pharrell williams'],
  },
  {
    id: 'celeb_prod_teddy',
    name: 'TEDDY',
    handle: '@theblacklabel',
    category: 'producer_mogul',
    followPolicy: 'scene_peer_producer',
    groupOrLabel: 'THEBLACKLABEL · Producer',
    regionTag: 'Hàn Quốc',
    platforms: ['social', 'spotify'],
    avatarSeedColor: '#334155',
    nameAliases: ['teddy park', 'producer teddy'],
  },

  // ==================== SAO V-POP ====================
  {
    id: 'celeb_vn_sontung',
    name: 'Sơn Tùng M-TP',
    handle: '@sontungmtp',
    category: 'vpop',
    followPolicy: 'us_uk_a_list',
    groupOrLabel: 'M-TP Entertainment',
    regionTag: 'Việt Nam',
    platforms: ['social', 'youtube', 'spotify'],
    avatarSeedColor: '#2563eb',
    nameAliases: ['sơn tùng', 'son tung', 'sơn tùng m-tp', 'sontungmtp'],
  },
  {
    id: 'celeb_vn_hieuthuhai',
    name: 'HIEUTHUHAI',
    handle: '@hieuthuhai',
    category: 'vpop',
    followPolicy: 'scene_peer_producer',
    groupOrLabel: 'GERDNANG',
    regionTag: 'Việt Nam',
    platforms: ['social', 'youtube', 'spotify'],
    avatarSeedColor: '#0ea5e9',
    nameAliases: ['hieuthuhai', 'hiếu thứ hai'],
  },
  {
    id: 'celeb_vn_wrenevans',
    name: 'Wren Evans',
    handle: '@wrenevans__',
    category: 'vpop',
    followPolicy: 'scene_peer_producer',
    groupOrLabel: 'monoX',
    regionTag: 'Việt Nam',
    platforms: ['social', 'spotify'],
    avatarSeedColor: '#f97316',
    nameAliases: ['wren evans', 'wrenevans'],
  },
  {
    id: 'celeb_vn_tlinh',
    name: 'tlinh',
    handle: '@lf.tlinh',
    category: 'vpop',
    followPolicy: 'scene_peer_producer',
    groupOrLabel: 'Independent',
    regionTag: 'Việt Nam',
    platforms: ['social', 'spotify', 'youtube'],
    avatarSeedColor: '#d946ef',
    nameAliases: ['tlinh', 'lf.tlinh'],
  },
  {
    id: 'celeb_vn_soobin',
    name: 'SOOBIN',
    handle: '@soobin.hoangson',
    category: 'vpop',
    followPolicy: 'scene_peer_producer',
    groupOrLabel: 'SpaceSpeakers Label',
    regionTag: 'Việt Nam',
    platforms: ['social', 'youtube', 'spotify'],
    avatarSeedColor: '#14b8a6',
    nameAliases: ['soobin', 'soobin hoàng sơn'],
  },

  // ==================== DIỄN VIÊN & SIÊU MẪU (DIRECT INTERACTION ONLY) ====================
  {
    id: 'celeb_act_zendaya',
    name: 'Zendaya',
    handle: '@zendaya',
    category: 'actor_model',
    followPolicy: 'us_uk_a_list',
    groupOrLabel: 'Hollywood / Louis Vuitton',
    regionTag: 'Mỹ',
    platforms: ['social'],
    avatarSeedColor: '#eab308',
    nameAliases: ['zendaya'],
  },
  {
    id: 'celeb_act_bellahadid',
    name: 'Bella Hadid',
    handle: '@bellahadid',
    category: 'actor_model',
    followPolicy: 'us_uk_a_list',
    groupOrLabel: 'Supermodel / Haute Couture',
    regionTag: 'Mỹ',
    platforms: ['social'],
    avatarSeedColor: '#f43f5e',
    nameAliases: ['bella hadid', 'bellahadid'],
  },
  {
    id: 'celeb_act_songhyekyo',
    name: 'Song Hye-kyo',
    handle: '@kyo1122',
    category: 'actor_model',
    followPolicy: 'us_uk_a_list',
    groupOrLabel: 'UAA / Fendi Ambassador',
    regionTag: 'Hàn Quốc',
    platforms: ['social'],
    avatarSeedColor: '#64748b',
    nameAliases: ['song hye-kyo', 'song hye kyo', 'kyo1122'],
  },
];

// Phát hiện toàn bộ các lý do sáo rỗng / tự sinh kiểu cũ để dọn sạch khỏi dữ liệu save
const CLICHE_FOLLOW_REASON_PATTERNS: ReadonlyArray<RegExp> = [
  /gặp ở lễ trao giải/i,
  /ấn tượng vì lọt top/i,
  /nghe nhạc qua đề xuất/i,
  /chú ý tới bản hit/i,
  /chú ý khi (?:ca khúc|track|bản nhạc|sản phẩm) của bạn/i,
  /vừa nghe bản phát hành mới và bấm theo dõi/i,
  /theo dõi sau khi tên tuổi bạn phủ sóng/i,
  /bấm theo dõi sau khi nghe nhiều nghệ sĩ nhắc/i,
  /bấm theo dõi sau khi ấn tượng với hoạt động nghệ thuật/i,
  /dành sự tôn trọng cho sức bật streaming/i,
  /lưu bài hát mới của bạn vào playlist/i,
  /theo dõi (?:ngầm|âm thầm)/i,
  /nghe thử sản phẩm mới ra mắt và lập tức bấm theo dõi/i,
  /thích mê giai điệu lọt top/i,
  /chúc mừng thầm bằng nút follow/i,
  /thả tim và bấm theo dõi khi track/i,
  /ủng hộ khi thấy sản phẩm của bạn leo top/i,
  /bấm theo dõi sau khi bạn trở thành tâm điểm/i,
  /quan tâm phong cách biểu diễn & sức ảnh hưởng/i,
  /ấn tượng với thứ hạng streaming/i,
  /cực thích màu sắc giai điệu trong sản phẩm mới/i,
  /nhấn theo dõi sau màn gặp gỡ\/nhắc tên/i,
  /ấn tượng sau tương tác gần đây trong mạch truyện & phong cách nghệ thuật riêng/i,
  /theo dõi sau cuộc trò chuyện đồng điệu về âm nhạc trong truyện/i,
  /theo dõi ngay sau khi tương tác trong lịch trình showbiz gần đây/i,
  /đánh giá cao tư duy sáng tạo & bản sắc cá nhân sau khi tiếp xúc/i,
  /nhấn theo dõi sau tương tác thú vị được fan bàn tán/i,
  /theo dõi sau khi có dịp giao lưu tự nhiên trong sự kiện gần đây/i,
  /theo dõi sau màn xuất hiện chung gây bão mạng xã hội/i,
  /nhấn theo dõi sau màn trao đổi tâm đắc về sản xuất beat/i,
  /theo dõi sau khi ấn tượng với câu chuyện nghệ sĩ của bạn/i,
  /bấm theo dõi sau cuộc chạm mặt & trao đổi về âm thanh đêm tối/i,
  /theo dõi ngay sau khi kết nối cùng tần số sáng tạo/i,
  /theo dõi sau khi ấn tượng với năng lượng sân khấu/i,
  /theo dõi sau khi khen ngợi gu âm nhạc của bạn trong hậu trường/i,
  /theo dõi sau màn tương tác duyên dáng được truyền thông/i,
  /bấm theo dõi sau khi bàn chuyện remix & thẩm mỹ club/i,
  /bấm theo dõi sau khi chạm mặt tại sự kiện thời trang & thảm đỏ/i,
  /theo dõi ngay sau khi chú ý tới gu ăn mặc của bạn tại sự kiện/i,
  /nhấn theo dõi sau màn gặp gỡ lịch thiệp tại sự kiện thương hiệu/i,
  /theo dõi sau khi nghe thử demo & đánh giá cao tư duy làm nhạc/i,
  /theo dõi sau khi ấn tượng với giao điểm giữa âm nhạc và thời trang/i,
  /theo dõi sau khi nghe nhắc tới khả năng tạo hit/i,
  /theo dõi để săn kèo làm beat/i,
  /theo dõi để mở cơ hội kết nối sản xuất/i,
  /theo dõi để cập nhật các dự án tự sáng tác/i,
  /theo dõi tiến trình phát triển sự nghiệp/i,
  /dành sự quan tâm cho một nhân tố nổi bật/i,
  /bấm theo dõi vì nhìn thấy tiềm năng biểu tượng/i,
  /thích cá tính nghệ thuật không rập khuôn/i,
  /quan tâm các đợt drop thời trang & dự án âm nhạc/i,
  /chú ý khi bạn liên tục xuất hiện trên tab thịnh hành/i,
  /thích đoạn điệp khúc bắt tai trong sản phẩm mới/i,
  /nghe phần drop & bass nặng đô của bạn/i,
  /gật gù với phần drum & mix-master/i,
  /đánh giá cao không gian synth/i,
  /bị cuốn hút bởi cách xử lý vocal/i,
  /khen ngợi trên livestream khi thấy bài của bạn/i,
  /cực mê cảm xúc chân thật trong sản phẩm/i,
  /đánh giá cao độ bắt tai & cấu trúc hiện đại/i,
  /theo dõi vì thích chất nhạc độc bản/i,
  /theo dõi vì cùng gu thẩm mỹ/i,
  /theo dõi vì đồng điệu vibe/i,
  /dùng nhạc của bạn làm nền story/i,
  /cực thích thẩm mỹ lookbook/i,
  /quan tâm thương hiệu thời trang riêng/i,
  /ấn tượng với phong cách hình ảnh đậm chất điện ảnh/i,
  /bất ngờ trước màn leo hạng cực gắt/i,
  /chú ý tới cú bứt tốc thứ hạng/i,
  /theo dõi kênh sau khi xem sản phẩm âm nhạc/i,
  /nghe thử track mới phát hành và bấm theo dõi/i,
  /ấn tượng với độ phủ sóng nhanh chóng/i,
  /cực thích cách xử lý âm thanh tươi mới/i,
  /thích vibe tự do, phóng khoáng/i,
  /quan tâm hành trình tự chủ sáng tác/i,
  /đánh giá cao phần xử lý thanh nhạc/i,
  /nhấn theo dõi sau khi ấn tượng với phong thái trình diễn/i,
  /theo dõi ngay sau màn giao lưu thoải mái/i,
  /bấm theo dõi sau khi trò chuyện ăn ý về sản xuất nhạc/i,
  /theo dõi sau lần tương tác giàu năng lượng/i,
  /nhấn theo dõi sau khi đánh giá cao tham vọng/i,
];

export function isClicheCelebrityFollowReason(reason?: string): boolean {
  const clean = (reason || '').trim();
  if (!clean || clean.length < 8) return true;
  return CLICHE_FOLLOW_REASON_PATTERNS.some((re) => re.test(clean));
}

function escapeRegExp(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeSearchText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ')
    .trim();
}

interface AliasMatcherSet {
  normMatchers: RegExp[];
  rawMatchers: RegExp[];
}

function buildAliasMatchers(aliases: string[]): AliasMatcherSet {
  const normMatchers: RegExp[] = [];
  const rawMatchers: RegExp[] = [];
  const seenNorm = new Set<string>();
  const seenRaw = new Set<string>();
  for (const raw of aliases) {
    const clean = raw.trim();
    if (clean.length < 2) continue;
    const lowerRaw = clean.toLowerCase();
    // Tránh khớp nhầm từ tiếng Anh phổ thông "rose" (hoa hồng) với Rosé (BLACKPINK)
    if (lowerRaw === 'rosé') {
      if (!seenRaw.has('rosé')) {
        seenRaw.add('rosé');
        rawMatchers.push(/(^|[^a-z0-9_\u00C0-\u024F])rosé(?=$|[^a-z0-9_\u00C0-\u024F])/i);
      }
      continue;
    }
    const norm = normalizeSearchText(clean);
    if (!norm || norm.length < 2 || norm === 'rose' || seenNorm.has(norm)) continue;
    seenNorm.add(norm);
    normMatchers.push(new RegExp(`(^|[^a-z0-9_])${escapeRegExp(norm)}(?=$|[^a-z0-9_])`, 'i'));
  }
  return { normMatchers, rawMatchers };
}

function textMatchesAnyAlias(
  normText: string,
  matchers: AliasMatcherSet,
  rawText?: string,
): boolean {
  if (!normText) return false;
  if (matchers.normMatchers.some((re) => re.test(normText))) return true;
  if (rawText && matchers.rawMatchers.some((re) => re.test(rawText))) return true;
  return false;
}

function resolveCelebrityPolicy(
  name: string,
  category?: ShowbizCelebrityFollowerCategory,
  groupOrLabel?: string,
  role?: string,
): CelebrityFollowPolicy {
  const key = normalizeCelebrityEntityKey(name);
  const seed = CELEBRITY_FOLLOWER_SEEDS.find(
    (s) =>
      normalizeCelebrityEntityKey(s.name) === key ||
      s.nameAliases.some((a) => normalizeCelebrityEntityKey(a) === key),
  );
  if (seed) return seed.followPolicy;

  const metaBlob = normalizeSearchText(`${name} ${groupOrLabel || ''} ${role || ''}`);
  if (
    category === 'kpop' ||
    /\b(blackpink|bts|twice|ive|aespa|newjeans|stray kids|bigbang|exo|seventeen|red velvet|le sserafim|itzy|babymonster|nct|enhypen|txt|yg|sm entertainment|jyp|hybe|bighit|ador|theblacklabel|starship|odd atelier|lloud|blissoo|kpop|k-pop|idol han|nhom nhac han)\b/i.test(
      metaBlob,
    )
  ) {
    return 'kpop_zero_following';
  }
  if (
    category === 'producer_mogul' ||
    /\b(producer|dj|beatmaker|mix|master|engineer|sound|a&r|underground|indie|nha san xuat|phong thu|cung hang|labelmate|dong nghiep)\b/i.test(
      metaBlob,
    )
  ) {
    return 'scene_peer_producer';
  }
  return 'us_uk_a_list';
}

interface VerifiedStoryEvidence {
  qualifies: boolean;
  reason: string;
  evidenceKind:
    | 'collab_release'
    | 'explicit_follow'
    | 'kpop_close_relation'
    | 'fashion_week_front_row'
    | 'studio_work'
    | 'direct_interaction'
    | 'dm_exchange'
    | 'none';
}

// Dấu hiệu hành động follow trực tiếp trong chính văn
const EXPLICIT_FOLLOW_ACTION_RE =
  /(?:bam\s*follow|nhan\s*follow|an\s*follow|vua\s*follow|da\s*follow|bam\s*theo\s*doi|nhan\s*theo\s*doi|an\s*theo\s*doi|vua\s*theo\s*doi|da\s*theo\s*doi|followed\s+back|started\s+following|hit\s+follow|theo\s*doi\s*tai\s*khoan|theo\s*doi\s*instagram|theo\s*doi\s*ig)/i;

// Dấu hiệu quan hệ đặc biệt bắt buộc cho Idol K-Pop (ngoài collab chính thức / explicit follow)
const KPOP_DEEP_BOND_RE =
  /(?:hen\s*ho|bi\s*mat|ban\s*than|than\s*thiet|nguoi\s*yeu|ban\s*gai|ban\s*trai|om\s*(?:chat|nhau|lay)|hon\s*(?:nhau|moi|ma)|cung\s*thu\s*am|thu\s*am\s*chung|phong\s*thu\s*rieng|collab|song\s*ca|featuring|ft\.|an\s*toi\s*rieng|di\s*choi\s*rieng|o\s*rieng|can\s*ho\s*rieng|khach\s*san\s*rieng|qua\s*dem|tro\s*chuyen\s*rieng|tam\s*su\s*rieng|nhan\s*tin\s*rieng|trao\s*doi\s*so|so\s*dien\s*thoai\s*rieng|kakaotalk)/i;

// Dấu hiệu tương tác làm việc / gặp trực tiếp thật trong truyện (US-UK / Producer / Scene Peer)
const DIRECT_WORK_OR_SCENE_INTERACTION_RE =
  /(?:phong\s*thu|studio|thu\s*am|lam\s*beat|phoi\s*khi|mix|master|demo|collab|hop\s*tac|featuring|song\s*ca|front\s*row|hang\s*ghe\s*dau|fashion\s*week|tuan\s*le\s*thoi\s*trang|show\s*dien|hau\s*truong|backstage|afterparty|after\s*party|tiec\s*rieng|club|dj\s*set|ngoi\s*canh|ngoi\s*cung|tro\s*chuyen|noi\s*chuyen|bat\s*tay|cuoi\s*chao|chup\s*anh\s*chung|an\s*toi|ca\s*phe|uong\s*ruou|hen\s*gap|gap\s*go\s*truc\s*tiep|trao\s*doi\s*contact|trao\s*doi\s*ig|trao\s*doi\s*so|cung\s*hang\s*dia)/i;

// Tách địa điểm / sự kiện cụ thể từ đúng đoạn văn chứa cả Main và ngôi sao đó
function extractConcreteSceneReasonFromParagraph(
  rawParagraph: string,
  normParagraph: string,
  mcName: string,
  isKpopDeep: boolean,
): string {
  // 1. Show thời trang / Front Row cụ thể
  const fashionBrandMatch = rawParagraph.match(
    /(?:show(?:\s+diễn)?|sàn\s+diễn|thảm\s+đỏ|tuần\s+lễ\s+thời\s+trang|front\s*row)[^.,;\n]{0,60}?\b(Saint Laurent|YSL|Louis Vuitton|Chanel|Dior|Balenciaga|Rick Owens|Celine|Prada|Miu Miu|Gucci|Fendi|Bottega Veneta|Valentino|Givenchy|Versace|Hermès|Chrome Hearts|Off-White)\b/i,
  ) ||
    rawParagraph.match(
      /\b(Saint Laurent|YSL|Louis Vuitton|Chanel|Dior|Balenciaga|Rick Owens|Celine|Prada|Miu Miu|Gucci|Fendi|Bottega Veneta|Valentino|Givenchy|Versace|Hermès|Chrome Hearts)\b[^.,;\n]{0,50}?(?:show|front\s*row|fashion\s*week|paris|milan|seoul|new\s*york)/i,
    );
  const cityMatch = rawParagraph.match(
    /\b(West Hollywood|Beverly Hills|Los Angeles|Hollywood|New York|Brooklyn|Manhattan|Paris|Milan|Seoul|Gangnam|Hannam-dong|Cheongdam|Tokyo|London|Atlanta|Toronto|Miami|TP\.?\s*HCM|Sài Gòn|Hà Nội)\b/i,
  );
  const cityText = cityMatch ? cityMatch[1].trim() : '';

  if (
    /(?:front\s*row|hang\s*ghe\s*dau|fashion\s*week|tuan\s*le\s*thoi\s*trang|show\s*dien)/i.test(
      normParagraph,
    )
  ) {
    const brand = fashionBrandMatch ? fashionBrandMatch[1].trim() : '';
    if (brand && cityText) {
      return `Cùng ngồi Front Row tại show ${brand} ${cityText}`;
    }
    if (brand) {
      return `Cùng dự show ${brand} và trò chuyện tại hàng ghế Front Row`;
    }
    if (cityText) {
      return `Gặp gỡ trực tiếp tại Tuần lễ Thời trang ${cityText}`;
    }
    return `Cùng dự show thời trang & trò chuyện trực tiếp tại hàng ghế đầu`;
  }

  // 2. Phòng thu / thu âm / làm beat chung
  if (/(?:phong\s*thu|studio|thu\s*am|lam\s*beat|phoi\s*khi|demo|mix|master)/i.test(normParagraph)) {
    if (cityText) {
      return `Sau buổi thu âm & làm nhạc chung tại ${cityText}`;
    }
    return `Sau buổi làm việc & thu âm trực tiếp cùng ${mcName} trong phòng thu`;
  }

  // 3. Hẹn hò bí mật / gặp riêng (ưu tiên cho K-Pop hoặc tuyến tình cảm)
  if (/(?:hen\s*ho|bi\s*mat|an\s*toi\s*rieng|di\s*choi\s*rieng|can\s*ho\s*rieng|o\s*rieng)/i.test(normParagraph)) {
    if (cityText) {
      return `Sau buổi gặp gỡ riêng tư cùng ${mcName} tại ${cityText}`;
    }
    return isKpopDeep
      ? `Sau khi thân thiết & giữ liên lạc riêng với ${mcName} trong mạch truyện`
      : `Sau buổi gặp mặt riêng cùng ${mcName} trong mạch truyện`;
  }

  // 4. Afterparty / club / DJ set / tiệc riêng
  if (/(?:afterparty|after\s*party|club|dj\s*set|tiec\s*rieng|bar|lounge)/i.test(normParagraph)) {
    if (cityText) {
      return `Gặp gỡ & kết nối trực tiếp tại afterparty ở ${cityText}`;
    }
    return `Gặp gỡ & trò chuyện trực tiếp cùng ${mcName} tại buổi tiệc hậu trường`;
  }

  // 5. Hậu trường / backstage
  if (/(?:hau\s*truong|backstage)/i.test(normParagraph)) {
    if (cityText) {
      return `Trò chuyện trực tiếp cùng ${mcName} tại hậu trường ${cityText}`;
    }
    return `Trò chuyện trực tiếp cùng ${mcName} trong khu vực hậu trường`;
  }

  // 6. Hợp tác / collab được nhắc trong cảnh
  if (/(?:collab|hop\s*tac|song\s*ca|featuring)/i.test(normParagraph)) {
    return `Kết nối trực tiếp khi bàn dự án hợp tác âm nhạc cùng ${mcName}`;
  }

  // 7. Follow trực tiếp trong cảnh truyện
  if (EXPLICIT_FOLLOW_ACTION_RE.test(normParagraph)) {
    if (cityText) {
      return `Trực tiếp bấm theo dõi ${mcName} ngay trong cuộc gặp tại ${cityText}`;
    }
    return `Trực tiếp bấm theo dõi tài khoản của ${mcName} trong diễn biến chính văn`;
  }

  if (cityText) {
    return `Sau cuộc gặp gỡ & trò chuyện trực tiếp cùng ${mcName} tại ${cityText}`;
  }
  return `Sau cuộc gặp gỡ & tương tác trực tiếp cùng ${mcName} trong mạch truyện`;
}

/**
 * Đánh giá bằng chứng thực tế trong save (nhạc collab, chính văn, DM, Fashion Week, quan hệ thân thiết)
 * để quyết định một ngôi sao có ĐỦ ĐIỀU KIỆN thực tế để follow Main hay không, và rút trích lý do thật.
 */
function evaluateRealFollowEvidence(
  state: ArkState,
  phone: ShowbizPhoneState,
  candidate: {
    name: string;
    handle: string;
    policy: CelebrityFollowPolicy;
    aliases: string[];
    matchedContact?: ShowbizPhoneContact;
  },
): VerifiedStoryEvidence {
  const mc = getShowbizMcProfile(state);
  const mcName = mc.name || mc.realName || state.player?.name || 'Main';
  const mcAliases = [mc.name, mc.realName, state.player?.name, mc.handle]
    .map((s) => (s || '').trim())
    .filter((s) => s.length >= 2);
  const mcMatchers = buildAliasMatchers(mcAliases);
  const celebMatchers = buildAliasMatchers([
    candidate.name,
    candidate.handle.replace(/^@/, ''),
    ...candidate.aliases,
  ]);
  if (
    celebMatchers.normMatchers.length === 0 &&
    celebMatchers.rawMatchers.length === 0
  ) {
    return { qualifies: false, reason: '', evidenceKind: 'none' };
  }

  // 1. KIỂM TRA BÀI HÁT COLLAB CHÍNH THỨC (đủ điều kiện cho MỌI tier kể cả Idol K-Pop!)
  for (const rel of phone.musicReleases || []) {
    const featRaw = [
      rel.featuringArtist || '',
      rel.title || '',
      ...(rel.tracks || []).map((t) => `${t.featuredArtist || ''} ${t.title || ''}`),
    ].join(' ');
    const featBlob = normalizeSearchText(featRaw);
    if (textMatchesAnyAlias(featBlob, celebMatchers, featRaw)) {
      return {
        qualifies: true,
        reason: `Sau khi hợp tác phát hành ca khúc "${rel.title}" cùng ${mcName}`,
        evidenceKind: 'collab_release',
      };
    }
  }
  // Kiểm tra file thu âm chung trong Studio (.wav featuring)
  for (const wav of phone.economy?.studioWavFiles || []) {
    const wavRaw = `${wav.featuringArtist || ''} ${wav.title || ''}`;
    const wavBlob = normalizeSearchText(wavRaw);
    if (textMatchesAnyAlias(wavBlob, celebMatchers, wavRaw)) {
      return {
        qualifies: true,
        reason: `Sau buổi thu âm chung bản "${wav.title}" trong phòng thu cùng ${mcName}`,
        evidenceKind: 'studio_work',
      };
    }
  }

  // 2. KIỂM TRA QUAN HỆ HẸN HÒ / THÂN THIẾT CHÍNH THỨC VỚI MAIN TRONG ĐỜI TƯ SHOWBIZ
  for (const relRec of phone.celebrityRelationships || []) {
    if (
      relRec.status !== 'public_dating' &&
      relRec.status !== 'married_engaged'
    ) {
      continue;
    }
    const artistRaw = `${relRec.artistName || ''} ${relRec.artistHandle || ''}`;
    const partnerRaw = `${relRec.partnerName || ''}`;
    const contextRaw = `${relRec.partnerName || ''} ${relRec.headline || ''} ${relRec.detail || ''}`;
    const artistBlob = normalizeSearchText(artistRaw);
    const partnerBlob = normalizeSearchText(partnerRaw);
    const contextBlob = normalizeSearchText(contextRaw);

    const starMatchesArtist = textMatchesAnyAlias(artistBlob, celebMatchers, artistRaw);
    const starMatchesPartner = textMatchesAnyAlias(partnerBlob, celebMatchers, partnerRaw);
    const mcMatchesPartner = textMatchesAnyAlias(contextBlob, mcMatchers, contextRaw);
    const isMcWithThisStar =
      (Boolean(relRec.isMcRecord) && starMatchesPartner) ||
      (starMatchesArtist && mcMatchesPartner);

    if (isMcWithThisStar) {
      return {
        qualifies: true,
        reason: `Quan hệ tình cảm / hẹn hò trực tiếp cùng ${mcName} trong mạch truyện`,
        evidenceKind: 'kpop_close_relation',
      };
    }
  }

  // 3. QUÉT CHÍNH VĂN TRUYỆN (chỉ xét các đoạn có CẢ ngôi sao đó VÀ Main/ngôi kể tương tác trực tiếp)
  const turns = state.turns || [];
  let bestParagraphRaw = '';
  let bestParagraphNorm = '';
  let hasExplicitFollow = false;
  let hasKpopDeepBond = false;
  let hasDirectWorkOrScene = false;

  // Quét từ lượt mới nhất ngược về trước (tối đa 40 lượt gần nhất để mượt trên mobile)
  const scanTurns = turns.slice(-40);
  for (let i = scanTurns.length - 1; i >= 0; i -= 1) {
    const turn = scanTurns[i];
    const combined = `${turn.user || ''}\n${turn.assistant || ''}`;
    if (!combined.trim()) continue;
    const normTurn = normalizeSearchText(combined);
    if (!textMatchesAnyAlias(normTurn, celebMatchers, combined)) continue;

    // Tách theo đoạn văn để tránh bắt nhầm 2 phân cảnh song song ở 2 địa điểm khác nhau!
    const paragraphs = combined
      .split(/\n{1,}/)
      .map((p) => p.trim())
      .filter((p) => p.length >= 16);

    for (const para of paragraphs) {
      const normPara = normalizeSearchText(para);
      if (!textMatchesAnyAlias(normPara, celebMatchers, para)) continue;

      const paraHasMc =
        textMatchesAnyAlias(normPara, mcMatchers, para) ||
        /\b(cau|anh|toi|han|y|main)\b/i.test(normPara);
      if (!paraHasMc) continue;

      if (EXPLICIT_FOLLOW_ACTION_RE.test(normPara)) {
        hasExplicitFollow = true;
        bestParagraphRaw = para;
        bestParagraphNorm = normPara;
        break;
      }
      if (KPOP_DEEP_BOND_RE.test(normPara)) {
        hasKpopDeepBond = true;
        if (!bestParagraphRaw) {
          bestParagraphRaw = para;
          bestParagraphNorm = normPara;
        }
      }
      if (DIRECT_WORK_OR_SCENE_INTERACTION_RE.test(normPara)) {
        hasDirectWorkOrScene = true;
        if (!bestParagraphRaw) {
          bestParagraphRaw = para;
          bestParagraphNorm = normPara;
        }
      }
    }
    if (hasExplicitFollow) break;
  }

  if (hasExplicitFollow && bestParagraphRaw) {
    return {
      qualifies: true,
      reason: extractConcreteSceneReasonFromParagraph(
        bestParagraphRaw,
        bestParagraphNorm,
        mcName,
        candidate.policy === 'kpop_zero_following',
      ),
      evidenceKind: 'explicit_follow',
    };
  }

  // 4. KIỂM TRA SHOW FASHION WEEK ĐÃ THAM DỰ THẬT (chỉ áp dụng cho US-UK / Diễn viên / Siêu mẫu / Producer — KHÔNG ép K-Pop auto follow!)
  if (candidate.policy !== 'kpop_zero_following') {
    for (const att of phone.attendedFashionWeekShows || []) {
      const showDef = FASHION_WEEK_SHOWS.find((s) => s.id === att.showId);
      const guestNames = showDef ? showDef.vipGuests.map((g) => g.name) : [];
      const guestRaw = [att.houseName, ...guestNames].join(' ');
      const guestBlob = normalizeSearchText(guestRaw);
      if (textMatchesAnyAlias(guestBlob, celebMatchers, guestRaw)) {
        const cityLabel = showDef?.cityLabel || att.city.toUpperCase();
        return {
          qualifies: true,
          reason: `Cùng ngồi Front Row tại show ${att.houseName} (${cityLabel})`,
          evidenceKind: 'fashion_week_front_row',
        };
      }
    }
  }

  // 5. KIỂM TRA DM THẬT TRONG ĐIỆN THOẠI SHOWBIZ
  const matchedContact =
    candidate.matchedContact ||
    (phone.contacts || []).find((c) => {
      const cRaw = `${c.name} ${c.handle || ''}`;
      const cBlob = normalizeSearchText(cRaw);
      return textMatchesAnyAlias(cBlob, celebMatchers, cRaw);
    });
  const dmMessages = matchedContact
    ? (phone.dmThreads?.[matchedContact.id] || []).filter((m) => !m.isSystemNotice)
    : [];

  // 6. ÁP DỤNG QUY LUẬT RIÊNG THEO TỪNG NHÓM NGÀNH GIẢI TRÍ
  if (candidate.policy === 'kpop_zero_following') {
    // Idol K-Pop: CHỈ follow nếu có quan hệ thân thiết / hẹn hò bí mật thật trong truyện, hoặc nhắn tin riêng sâu (>= 4 tin)
    if (hasKpopDeepBond && bestParagraphRaw) {
      return {
        qualifies: true,
        reason: extractConcreteSceneReasonFromParagraph(
          bestParagraphRaw,
          bestParagraphNorm,
          mcName,
          true,
        ),
        evidenceKind: 'kpop_close_relation',
      };
    }
    if (dmMessages.length >= 4) {
      return {
        qualifies: true,
        reason: `Sau nhiều cuộc trò chuyện riêng thân thiết qua DM cùng ${mcName}`,
        evidenceKind: 'dm_exchange',
      };
    }
    return { qualifies: false, reason: '', evidenceKind: 'none' };
  }

  if (candidate.policy === 'us_uk_a_list') {
    // Nghệ sĩ US-UK hạng A: chỉ follow khi đã làm việc / tương tác trực tiếp trong truyện hoặc trao đổi DM thật (>= 2 tin)
    if ((hasDirectWorkOrScene || hasKpopDeepBond) && bestParagraphRaw) {
      return {
        qualifies: true,
        reason: extractConcreteSceneReasonFromParagraph(
          bestParagraphRaw,
          bestParagraphNorm,
          mcName,
          false,
        ),
        evidenceKind: 'direct_interaction',
      };
    }
    if (dmMessages.length >= 2) {
      return {
        qualifies: true,
        reason: `Sau khi nhắn tin trao đổi trực tiếp qua DM cùng ${mcName}`,
        evidenceKind: 'dm_exchange',
      };
    }
    return { qualifies: false, reason: '', evidenceKind: 'none' };
  }

  // 'scene_peer_producer': Producer, DJ, nghệ sĩ underground / cùng scene / cùng hãng đĩa
  if ((hasDirectWorkOrScene || hasKpopDeepBond) && bestParagraphRaw) {
    return {
      qualifies: true,
      reason: extractConcreteSceneReasonFromParagraph(
        bestParagraphRaw,
        bestParagraphNorm,
        mcName,
        false,
      ),
      evidenceKind: 'direct_interaction',
    };
  }
  if (dmMessages.length >= 1) {
    return {
      qualifies: true,
      reason: `Kết nối công việc & trò chuyện qua DM cùng ${mcName}`,
      evidenceKind: 'dm_exchange',
    };
  }
  if (
    matchedContact &&
    matchedContact.contactChannel !== 'fan' &&
    matchedContact.contactChannel !== 'stranger'
  ) {
    const memJoined = Array.isArray(matchedContact.memoryNotes)
      ? matchedContact.memoryNotes.filter(Boolean).join(' · ')
      : '';
    const relNote = (memJoined || matchedContact.relation || '').trim();
    if (
      relNote.length >= 10 &&
      !isClicheCelebrityFollowReason(relNote) &&
      /(?:phong\s*thu|studio|hang\s*dia|label|producer|dj|beat|mix|master|ban\s*be|dong\s*nghiep|hop\s*tac|collab|cung\s*nhom|quan\s*ly|truc\s*tiep)/i.test(
        normalizeSearchText(relNote),
      )
    ) {
      return {
        qualifies: true,
        reason: relNote.slice(0, 150),
        evidenceKind: 'studio_work',
      };
    }
  }

  return { qualifies: false, reason: '', evidenceKind: 'none' };
}

function buildSeedLookupByKey(): Map<string, CelebrityFollowerSeed> {
  const map = new Map<string, CelebrityFollowerSeed>();
  for (const s of CELEBRITY_FOLLOWER_SEEDS) {
    map.set(normalizeCelebrityEntityKey(s.name), s);
    for (const a of s.nameAliases) {
      const k = normalizeCelebrityEntityKey(a);
      if (k && !map.has(k)) map.set(k, s);
    }
  }
  return map;
}

const SEED_LOOKUP = buildSeedLookupByKey();

function inferCategoryFromContact(contact: ShowbizPhoneContact): ShowbizCelebrityFollowerCategory {
  const blob = normalizeSearchText(`${contact.role || ''} ${contact.relation || ''} ${contact.bio || ''}`);
  if (/\b(kpop|k-pop|blackpink|bts|aespa|ive|newjeans|idol han|yg|sm|jyp|hybe)\b/i.test(blob)) {
    return 'kpop';
  }
  if (/\b(producer|dj|beat|mix|master|a&r|ceo|hang dia|label|studio)\b/i.test(blob)) {
    return 'producer_mogul';
  }
  if (/\b(dien vien|actor|actress|model|sieu mau|fashion|nha thiet ke)\b/i.test(blob)) {
    return 'actor_model';
  }
  if (/\b(vpop|v-pop|viet nam|sai gon|ha noi)\b/i.test(blob)) {
    return 'vpop';
  }
  return 'us_uk';
}

function areFollowerListsEqual(
  a: ShowbizCelebrityFollower[],
  b: ShowbizCelebrityFollower[],
): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (
      a[i].id !== b[i].id ||
      a[i].name !== b[i].name ||
      a[i].reason !== b[i].reason ||
      a[i].followedBackByMc !== b[i].followedBackByMc ||
      a[i].unread !== b[i].unread
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Tìm một ngôi sao đang follow Main khớp tên/nghệ danh/handle (không phân biệt hoa/thường hay dấu).
 */
export function findMatchingCelebrityFollower(
  followers: ShowbizCelebrityFollower[] | undefined,
  nameOrHandle: string,
): ShowbizCelebrityFollower | undefined {
  if (!Array.isArray(followers) || followers.length === 0) return undefined;
  const targetKey = normalizeCelebrityEntityKey(nameOrHandle);
  const rawKey = normalizeCharacterKey(nameOrHandle);
  const cleanHandle = nameOrHandle.trim().toLowerCase().replace(/^@/, '');
  if (!targetKey && !rawKey) return undefined;

  return followers.find((f) => {
    const fKey = normalizeCelebrityEntityKey(f.name);
    const fRaw = normalizeCharacterKey(f.name);
    const fHandle = (f.handle || '').trim().toLowerCase().replace(/^@/, '');
    if (targetKey && fKey && fKey === targetKey) return true;
    if (rawKey && fRaw && fRaw === rawKey) return true;
    if (cleanHandle && fHandle && fHandle === cleanHandle) return true;
    const seed = SEED_LOOKUP.get(fKey);
    if (
      seed &&
      seed.nameAliases.some((a) => {
        const ak = normalizeCelebrityEntityKey(a);
        return Boolean(ak && (ak === targetKey || ak === rawKey));
      })
    ) {
      return true;
    }
    return false;
  });
}

/**
 * Trả về danh sách "Sao theo dõi" ĐÃ ĐƯỢC KIỂM CHỨNG THỰC TẾ (dùng chỉ đọc cho ngữ cảnh chính văn / POV
 * để đảm bảo ngay cả save cũ chưa kịp mở Điện thoại cũng không đưa sao follow ảo vào chính văn).
 */
export function getVerifiedCelebrityFollowersForStory(
  state: ArkState,
  phone: ShowbizPhoneState,
): ShowbizCelebrityFollower[] {
  const synced = syncCelebrityFollowersWithWorld(state, phone);
  return synced.celebrityFollowers || [];
}

/**
 * Đồng bộ & dọn sạch danh sách "Sao theo dõi (Celebrity Followers)" theo đúng thực tế giới giải trí:
 * 1. Tự động dọn bỏ toàn bộ lượt follow ảo/sáo rỗng cũ của sao K-Pop & US-UK chưa từng tương tác sâu/trực tiếp với Main.
 * 2. Idol K-Pop giữ nguyên tắc "0 Following" — chỉ follow khi có collab phát hành chung, bấm follow trực tiếp trong truyện, hoặc thân thiết / hẹn hò bí mật thật.
 * 3. Nghệ sĩ US-UK hạng A & Producer/DJ chỉ follow khi có làm việc, thu âm, Front Row, DM hoặc tương tác thật trong chính văn.
 * 4. 100% lý do follow được rút trích từ sự kiện có thật trong truyện, xóa sạch mẫu lý do sáo rỗng.
 */
export function syncCelebrityFollowersWithWorld(
  state: ArkState,
  phone: ShowbizPhoneState,
): ShowbizPhoneState {
  const existing = Array.isArray(phone.celebrityFollowers)
    ? phone.celebrityFollowers
    : [];
  const clockStamp = getStoryClockStamp(state.memory?.storyClock);
  const now = Date.now();
  const mc = getShowbizMcProfile(state);
  const mcKey = normalizeCelebrityEntityKey(mc.name || mc.realName || state.player?.name || '');

  const verifiedList: ShowbizCelebrityFollower[] = [];
  const seenKeys = new Set<string>();

  // BƯỚC 1: Kiểm duyệt & dọn sạch toàn bộ danh sách đang lưu trong save hiện tại
  for (const item of existing) {
    const canonKey = normalizeCelebrityEntityKey(item.name);
    if (!canonKey || canonKey === mcKey || seenKeys.has(canonKey)) continue;

    const seed = SEED_LOOKUP.get(canonKey);
    const policy =
      seed?.followPolicy ||
      resolveCelebrityPolicy(item.name, item.category, item.groupOrLabel);
    const aliases = seed ? seed.nameAliases : [item.name, item.handle.replace(/^@/, '')];

    const evidence = evaluateRealFollowEvidence(state, phone, {
      name: seed?.name || formatCanonicalArtistDisplayName(item.name),
      handle: seed?.handle || item.handle,
      policy,
      aliases,
    });

    if (!evidence.qualifies) {
      // Dọn bỏ lượt follow ảo / không có tương tác thật trong chính văn!
      continue;
    }

    seenKeys.add(canonKey);
    const cleanReason =
      !isClicheCelebrityFollowReason(item.reason) && item.reason.trim().length >= 12
        ? item.reason.trim()
        : evidence.reason;

    verifiedList.push({
      ...item,
      id: seed?.id || item.id,
      name: seed?.name || formatCanonicalArtistDisplayName(item.name),
      handle: seed?.handle || item.handle,
      category: seed?.category || item.category,
      groupOrLabel: seed?.groupOrLabel || item.groupOrLabel,
      regionTag: seed?.regionTag || item.regionTag,
      reason: cleanReason,
    });
  }

  // BƯỚC 2: Quét dàn sao trong danh mục chuẩn để thêm người THỰC SỰ đạt điều kiện trong cốt truyện
  const newlyAdded: ShowbizCelebrityFollower[] = [];
  for (const seed of CELEBRITY_FOLLOWER_SEEDS) {
    const canonKey = normalizeCelebrityEntityKey(seed.name);
    if (!canonKey || canonKey === mcKey || seenKeys.has(canonKey)) continue;

    const evidence = evaluateRealFollowEvidence(state, phone, {
      name: seed.name,
      handle: seed.handle,
      policy: seed.followPolicy,
      aliases: seed.nameAliases,
    });
    if (!evidence.qualifies) continue;

    seenKeys.add(canonKey);
    newlyAdded.push({
      id: seed.id,
      name: seed.name,
      handle: seed.handle,
      category: seed.category,
      groupOrLabel: seed.groupOrLabel,
      regionTag: seed.regionTag,
      platforms: [...seed.platforms],
      followedAt: now - newlyAdded.length * 1000,
      storyDateLabel: clockStamp.dateLabel,
      reason: evidence.reason,
      followedBackByMc: false,
      unread: true,
      avatarSeedColor: seed.avatarSeedColor,
    });
  }

  // BƯỚC 3: Quét thêm các Producer / DJ / Nghệ sĩ thật có trong danh bạ Showbiz (nhưng ngoài danh sách seed) đã làm việc hoặc tương tác trực tiếp với Main
  for (const contact of phone.contacts || []) {
    if (contact.contactChannel === 'fan' || contact.contactChannel === 'stranger') continue;
    const displayName = formatCanonicalArtistDisplayName(contact.name);
    const canonKey = normalizeCelebrityEntityKey(displayName);
    if (!canonKey || canonKey === mcKey || seenKeys.has(canonKey)) continue;
    if (isShowbizStrictNonRealPersonName(displayName)) continue;

    const category = inferCategoryFromContact(contact);
    const policy = resolveCelebrityPolicy(
      displayName,
      category,
      contact.role,
      contact.relation,
    );

    const evidence = evaluateRealFollowEvidence(state, phone, {
      name: displayName,
      handle: contact.handle || `@${canonKey.replace(/\s+/g, '')}`,
      policy,
      aliases: [displayName, contact.name, (contact.handle || '').replace(/^@/, '')],
      matchedContact: contact,
    });
    if (!evidence.qualifies) continue;

    seenKeys.add(canonKey);
    newlyAdded.push({
      id: `celeb_contact_${contact.id}`,
      name: displayName,
      handle: contact.handle || `@${canonKey.replace(/\s+/g, '')}`,
      category,
      groupOrLabel: contact.role || contact.relation || undefined,
      regionTag: category === 'vpop' ? 'Việt Nam' : category === 'kpop' ? 'Hàn Quốc' : 'Quốc tế',
      platforms: ['social', 'spotify'],
      followedAt: now - newlyAdded.length * 1000,
      storyDateLabel: clockStamp.dateLabel,
      reason: evidence.reason,
      followedBackByMc: false,
      unread: true,
      avatarSeedColor: '#6366f1',
    });
  }

  const nextList = [...newlyAdded, ...verifiedList].slice(0, 40);
  if (areFollowerListsEqual(existing, nextList)) {
    return phone;
  }

  return {
    ...phone,
    celebrityFollowers: nextList,
  };
}

export function toggleFollowBackCelebrity(
  phone: ShowbizPhoneState,
  followerId: string,
): ShowbizPhoneState {
  const list = Array.isArray(phone.celebrityFollowers) ? phone.celebrityFollowers : [];
  if (!list.some((f) => f.id === followerId)) return phone;
  return {
    ...phone,
    celebrityFollowers: list.map((f) =>
      f.id === followerId
        ? { ...f, followedBackByMc: !f.followedBackByMc, unread: false }
        : f,
    ),
  };
}

export function markCelebrityFollowersSeen(
  phone: ShowbizPhoneState,
  platform?: ShowbizCelebrityFollowerPlatform,
): ShowbizPhoneState {
  const list = Array.isArray(phone.celebrityFollowers) ? phone.celebrityFollowers : [];
  const hasUnread = list.some(
    (f) => f.unread && (!platform || f.platforms.includes(platform)),
  );
  if (!hasUnread) return phone;
  return {
    ...phone,
    celebrityFollowers: list.map((f) =>
      !platform || f.platforms.includes(platform) ? { ...f, unread: false } : f,
    ),
  };
}

export function buildCelebrityShoutoutPost(
  state: ArkState,
  phone: ShowbizPhoneState,
  follower: ShowbizCelebrityFollower,
): { nextPhone: ShowbizPhoneState; storyPrompt: string } {
  const mc = getShowbizMcProfile(state);
  const now = Date.now();
  const clockStamp = getStoryClockStamp(state.memory?.storyClock);
  const post: ShowbizPhonePost = {
    id: `sb_post_shoutout_${follower.id}_${now}`,
    authorId: 'mc',
    authorName: mc.name,
    authorHandle: mc.handle,
    authorRole: 'main',
    verified: true,
    isMc: true,
    content: `Cảm ơn ${follower.name} (${follower.handle}) — rất vui được kết nối và hẹn sớm tái ngộ trên những dự án tới nhé! 🔥✨`,
    likes: 12_400,
    shares: 1_850,
    likedByMc: false,
    createdAt: now,
    storyDateLabel: clockStamp.dateLabel,
    comments: [
      {
        id: `sb_c_shout_${follower.id}_1_${now}`,
        authorId: follower.id,
        authorName: follower.name,
        authorHandle: follower.handle,
        authorGroup: 'npc',
        authorBadge: follower.groupOrLabel || CELEBRITY_FOLLOWER_CATEGORY_LABELS[follower.category],
        text: `Hẹn gặp lại sớm nhé! 🔥🙌`,
        likes: 4_820,
        createdAt: now + 1000,
        isMc: false,
      },
      {
        id: `sb_c_shout_${follower.id}_2_${now}`,
        authorId: `fan_shout_${now}`,
        authorName: 'Pop Culture Radar',
        authorHandle: '@popradar_global',
        authorGroup: 'fan',
        text: `${follower.name} rep thẳng dưới bài của ${mc.name} luôn kìa!! Có vẻ hai người thân nhau ngoài đời thật rồi?!`,
        likes: 920,
        createdAt: now + 2000,
        isMc: false,
      },
    ],
  };

  const storyPrompt = `[TƯƠNG TÁC NGƯỜI NỔI TIẾNG] ${mc.name} vừa đăng bài tương tác trực tiếp với ${follower.name} (${follower.handle} · ${follower.groupOrLabel || CELEBRITY_FOLLOWER_CATEGORY_LABELS[follower.category]}) — người hiện đang thực sự theo dõi tài khoản MXH của ${mc.name} (Lý do thật: ${follower.reason}). ${follower.name} biết rõ ${mc.name} là ai và đã vào phản hồi trực tiếp dưới bài đăng!`;

  return {
    storyPrompt,
    nextPhone: {
      ...phone,
      posts: [post, ...(phone.posts || [])].slice(0, 45),
      celebrityFollowers: (phone.celebrityFollowers || []).map((f) =>
        f.id === follower.id ? { ...f, unread: false, followedBackByMc: true } : f,
      ),
    },
  };
}
