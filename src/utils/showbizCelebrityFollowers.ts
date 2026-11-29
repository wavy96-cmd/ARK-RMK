import type {
  ArkState,
  ShowbizCelebrityFollower,
  ShowbizCelebrityFollowerCategory,
  ShowbizCelebrityFollowerPlatform,
  ShowbizPhonePost,
  ShowbizPhoneState,
} from '../types/ark';
import { getStoryClockStamp } from './storyClock';
import { getShowbizMcProfile } from './showbizPhone';

interface CelebrityFollowerSeed {
  id: string;
  name: string;
  handle: string;
  category: ShowbizCelebrityFollowerCategory;
  groupOrLabel?: string;
  regionTag: string;
  minFameTier: 1 | 2 | 3 | 4; // 1 = indie/emerging, 2 = rising hit, 3 = chart star, 4 = global icon
  platforms: ShowbizCelebrityFollowerPlatform[];
  avatarSeedColor: string;
  keywords: string[];
  reasonTemplates: {
    story: string;
    chart: string;
    release: string;
    fame: string;
  };
}

export const CELEBRITY_FOLLOWER_CATEGORY_LABELS: Record<
  ShowbizCelebrityFollowerCategory,
  string
> = {
  kpop: 'Idol K-Pop',
  us_uk: 'Nghệ sĩ US-UK',
  vpop: 'Sao V-Pop',
  actor_model: 'Diễn viên & Siêu mẫu',
  producer_mogul: 'Producer & Ông trùm',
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
  // ==================== IDOL K-POP ====================
  {
    id: 'celeb_kpop_jennie',
    name: 'JENNIE',
    handle: '@jennierubyjane',
    category: 'kpop',
    groupOrLabel: 'BLACKPINK / ODD ATELIER',
    regionTag: 'Hàn Quốc',
    minFameTier: 4,
    platforms: ['social', 'spotify'],
    avatarSeedColor: '#e11d48',
    keywords: ['jennie', 'blackpink', 'odd atelier', 'chanel'],
    reasonTemplates: {
      story: 'Ấn tượng sau tương tác gần đây trong mạch truyện & phong cách nghệ thuật riêng',
      chart: 'Chú ý tới bản hit vừa lọt bảng xếp hạng quốc tế của bạn',
      release: 'Vừa nghe bản phát hành mới và bấm theo dõi ngay trên tài khoản chính',
      fame: 'Theo dõi sau khi tên tuổi bạn phủ sóng giới thời trang & âm nhạc toàn cầu',
    },
  },
  {
    id: 'celeb_kpop_lisa',
    name: 'LISA',
    handle: '@lalalalisa_m',
    category: 'kpop',
    groupOrLabel: 'BLACKPINK / LLOUD',
    regionTag: 'Hàn Quốc / Thái Lan',
    minFameTier: 4,
    platforms: ['social', 'youtube'],
    avatarSeedColor: '#f59e0b',
    keywords: ['lisa', 'blackpink', 'lloud', 'celine', 'louis vuitton'],
    reasonTemplates: {
      story: 'Nhấn theo dõi sau màn gặp gỡ/nhắc tên bùng nổ trong sự kiện gần nhất',
      chart: 'Chú ý khi ca khúc của bạn leo top nhanh trên bảng xếp hạng toàn cầu',
      release: 'Bấm theo dõi kênh sau khi xem MV / sân khấu vừa ra mắt',
      fame: 'Quan tâm phong cách biểu diễn & sức ảnh hưởng toàn cầu của bạn',
    },
  },
  {
    id: 'celeb_kpop_rose',
    name: 'ROSÉ',
    handle: '@roses_are_rosie',
    category: 'kpop',
    groupOrLabel: 'BLACKPINK / THEBLACKLABEL',
    regionTag: 'Hàn Quốc / Úc',
    minFameTier: 3,
    platforms: ['social', 'spotify', 'youtube'],
    avatarSeedColor: '#fb7185',
    keywords: ['rose', 'rosé', 'blackpink', 'theblacklabel', 'ysl'],
    reasonTemplates: {
      story: 'Theo dõi sau cuộc trò chuyện đồng điệu về âm nhạc trong truyện',
      chart: 'Ấn tượng với thứ hạng streaming ấn tượng của bạn tuần này',
      release: 'Cực thích màu sắc giai điệu trong sản phẩm mới phát hành',
      fame: 'Bấm theo dõi sau khi nghe nhiều nghệ sĩ nhắc tới gu âm nhạc của bạn',
    },
  },
  {
    id: 'celeb_kpop_jungkook',
    name: 'JUNGKOOK',
    handle: '@jungkook.97',
    category: 'kpop',
    groupOrLabel: 'BTS / BIGHIT MUSIC',
    regionTag: 'Hàn Quốc',
    minFameTier: 4,
    platforms: ['spotify', 'youtube', 'social'],
    avatarSeedColor: '#7c3aed',
    keywords: ['jungkook', 'bts', 'bighit', 'hybe'],
    reasonTemplates: {
      story: 'Theo dõi ngay sau khi tương tác trong lịch trình showbiz gần đây',
      chart: 'Chú ý khi track của bạn cạnh tranh sát nút trên Billboard & Spotify Global',
      release: 'Lưu bài hát mới của bạn vào playlist cá nhân và bấm theo dõi',
      fame: 'Dành sự tôn trọng cho sức bật streaming quốc tế của bạn',
    },
  },
  {
    id: 'celeb_kpop_gdragon',
    name: 'G-DRAGON',
    handle: '@xxxibgdrgn',
    category: 'kpop',
    groupOrLabel: 'BIGBANG / PEACEMINUSONE',
    regionTag: 'Hàn Quốc',
    minFameTier: 3,
    platforms: ['social', 'spotify'],
    avatarSeedColor: '#ef4444',
    keywords: ['g-dragon', 'gdragon', 'bigbang', 'peaceminusone', 'streetwear'],
    reasonTemplates: {
      story: 'Đánh giá cao tư duy sáng tạo & bản sắc cá nhân sau khi tiếp xúc',
      chart: 'Chú ý tới bản hit đang khuấy đảo làng nhạc châu Á & quốc tế',
      release: 'Ấn tượng với cách sản xuất âm nhạc và thẩm mỹ thời trang của bạn',
      fame: 'Theo dõi ngầm sau khi BST thời trang & âm nhạc của bạn gây sốt',
    },
  },
  {
    id: 'celeb_kpop_karina',
    name: 'KARINA',
    handle: '@katarinabluu',
    category: 'kpop',
    groupOrLabel: 'aespa / SM Entertainment',
    regionTag: 'Hàn Quốc',
    minFameTier: 2,
    platforms: ['social', 'spotify'],
    avatarSeedColor: '#3b82f6',
    keywords: ['karina', 'aespa', 'sm'],
    reasonTemplates: {
      story: 'Nhấn theo dõi sau tương tác thú vị được fan bàn tán rầm rộ',
      chart: 'Bất ngờ trước màn leo hạng cực gắt của bạn trên BXH',
      release: 'Nghe thử sản phẩm mới ra mắt và lập tức bấm theo dõi',
      fame: 'Chú ý khi loạt bài đăng & nhạc của bạn phủ sóng bảng tin K-Pop',
    },
  },
  {
    id: 'celeb_kpop_hanni',
    name: 'HANNI',
    handle: '@newjeans_official',
    category: 'kpop',
    groupOrLabel: 'NewJeans / ADOR',
    regionTag: 'Hàn Quốc / Úc',
    minFameTier: 2,
    platforms: ['social', 'spotify', 'youtube'],
    avatarSeedColor: '#06b6d4',
    keywords: ['hanni', 'newjeans', 'ador', 'minji', 'haerin'],
    reasonTemplates: {
      story: 'Theo dõi sau khi có dịp giao lưu tự nhiên trong sự kiện gần đây',
      chart: 'Thích mê giai điệu lọt top thịnh hành tuần này của bạn',
      release: 'Nghe lặp đi lặp lại track mới phát hành trên Spotify',
      fame: 'Theo dõi vì đồng điệu vibe âm nhạc trẻ trung, giàu năng lượng',
    },
  },
  {
    id: 'celeb_kpop_wonyoung',
    name: 'JANG WONYOUNG',
    handle: '@for_everyoung10',
    category: 'kpop',
    groupOrLabel: 'IVE / Starship',
    regionTag: 'Hàn Quốc',
    minFameTier: 2,
    platforms: ['social', 'youtube'],
    avatarSeedColor: '#ec4899',
    keywords: ['wonyoung', 'ive', 'miu miu'],
    reasonTemplates: {
      story: 'Theo dõi sau màn xuất hiện chung gây bão mạng xã hội',
      chart: 'Chú ý tới bản hit viral mạnh trên các nền tảng video ngắn',
      release: 'Thích phong cách hình ảnh chỉn chu trong dự án vừa tung ra',
      fame: 'Bấm theo dõi sau khi bạn trở thành tâm điểm giới trẻ & thời trang',
    },
  },
  {
    id: 'celeb_kpop_bangchan',
    name: 'BANG CHAN',
    handle: '@gnabnahc',
    category: 'kpop',
    groupOrLabel: 'Stray Kids / 3RACHA',
    regionTag: 'Hàn Quốc / Úc',
    minFameTier: 2,
    platforms: ['spotify', 'youtube', 'social'],
    avatarSeedColor: '#6366f1',
    keywords: ['bang chan', 'stray kids', '3racha', 'jyp'],
    reasonTemplates: {
      story: 'Nhấn theo dõi sau màn trao đổi tâm đắc về sản xuất beat & mixing',
      chart: 'Khen ngợi trên livestream khi thấy bài của bạn lọt top BXH',
      release: 'Ấn tượng mạnh với cấu trúc beat & năng lượng bản phát hành mới',
      fame: 'Theo dõi để cập nhật các dự án tự sáng tác tiếp theo của bạn',
    },
  },
  {
    id: 'celeb_kpop_iu',
    name: 'IU',
    handle: '@dlwlrma',
    category: 'kpop',
    groupOrLabel: 'EDAM Entertainment',
    regionTag: 'Hàn Quốc',
    minFameTier: 3,
    platforms: ['social', 'youtube', 'spotify'],
    avatarSeedColor: '#a855f7',
    keywords: ['iu', 'dlwlrma', 'edam'],
    reasonTemplates: {
      story: 'Theo dõi sau khi ấn tượng với câu chuyện nghệ sĩ của bạn',
      chart: 'Chú ý tới ca khúc đạt vị trí cao trên BXH khu vực & Melon',
      release: 'Dành lời khen cho phần viết lời giàu cảm xúc trong sản phẩm mới',
      fame: 'Theo dõi âm thầm để đón chờ màn hợp tác tiềm năng trong tương lai',
    },
  },

  // ==================== NGHỆ SĨ US-UK ====================
  {
    id: 'celeb_us_weeknd',
    name: 'The Weeknd',
    handle: '@theweeknd',
    category: 'us_uk',
    groupOrLabel: 'XO / Republic Records',
    regionTag: 'Canada / Mỹ',
    minFameTier: 4,
    platforms: ['social', 'spotify'],
    avatarSeedColor: '#dc2626',
    keywords: ['weeknd', 'abel', 'xo', 'republic'],
    reasonTemplates: {
      story: 'Bấm theo dõi sau cuộc chạm mặt & trao đổi về âm thanh đêm tối trong truyện',
      chart: 'Chú ý khi track của bạn bám đuổi sát nút trên Billboard Hot 100',
      release: 'Đánh giá cao không gian synth & không khí điện ảnh trong bản thu mới',
      fame: 'Theo dõi khi bạn vươn tầm ngôi sao streaming hạng A toàn cầu',
    },
  },
  {
    id: 'celeb_us_billie',
    name: 'Billie Eilish',
    handle: '@billieeilish',
    category: 'us_uk',
    groupOrLabel: 'Darkroom / Interscope',
    regionTag: 'Mỹ',
    minFameTier: 4,
    platforms: ['social', 'spotify', 'youtube'],
    avatarSeedColor: '#10b981',
    keywords: ['billie', 'eilish', 'finneas', 'interscope'],
    reasonTemplates: {
      story: 'Theo dõi ngay sau khi kết nối cùng tần số sáng tạo',
      chart: 'Để ý tới ca khúc bứt phá mạnh trên bảng xếp hạng Mỹ & toàn cầu',
      release: 'Bị cuốn hút bởi cách xử lý vocal & không gian tối giản trong bài mới',
      fame: 'Thích cá tính nghệ thuật không rập khuôn của bạn',
    },
  },
  {
    id: 'celeb_us_travis',
    name: 'Travis Scott',
    handle: '@travisscott',
    category: 'us_uk',
    groupOrLabel: 'Cactus Jack',
    regionTag: 'Mỹ',
    minFameTier: 3,
    platforms: ['social', 'spotify', 'youtube'],
    avatarSeedColor: '#b45309',
    keywords: ['travis', 'scott', 'cactus jack', 'nike', 'jordan', 'sneaker'],
    reasonTemplates: {
      story: 'Theo dõi sau khi ấn tượng với năng lượng sân khấu & thời trang của bạn',
      chart: 'Chú ý tới bản hit khuấy đảo bảng xếp hạng Hip-Hop / Global',
      release: 'Nghe phần drop & bass nặng đô của bạn và bấm theo dõi liền tay',
      fame: 'Quan tâm các đợt drop thời trang & dự án âm nhạc bùng nổ của bạn',
    },
  },
  {
    id: 'celeb_us_sza',
    name: 'SZA',
    handle: '@sza',
    category: 'us_uk',
    groupOrLabel: 'TDE / RCA Records',
    regionTag: 'Mỹ',
    minFameTier: 3,
    platforms: ['social', 'spotify'],
    avatarSeedColor: '#0ea5e9',
    keywords: ['sza', 'tde', 'rnb', 'r&b'],
    reasonTemplates: {
      story: 'Theo dõi sau khi khen ngợi gu âm nhạc của bạn trong hậu trường',
      chart: 'Chú ý tới bản hit có sức sống bền bỉ trên bảng xếp hạng streaming',
      release: 'Cực mê cảm xúc chân thật trong sản phẩm âm nhạc mới nhất',
      fame: 'Theo dõi vì thích chất nhạc độc bản đang lan tỏa mạnh',
    },
  },
  {
    id: 'celeb_us_sabrina',
    name: 'Sabrina Carpenter',
    handle: '@sabrinacarpenter',
    category: 'us_uk',
    groupOrLabel: 'Island Records',
    regionTag: 'Mỹ',
    minFameTier: 2,
    platforms: ['social', 'youtube', 'spotify'],
    avatarSeedColor: '#f43f5e',
    keywords: ['sabrina', 'carpenter', 'pop'],
    reasonTemplates: {
      story: 'Theo dõi sau màn tương tác duyên dáng được truyền thông nhắc tới',
      chart: 'Chúc mừng thầm bằng nút follow khi bài bạn leo hạng ấn tượng',
      release: 'Thích đoạn điệp khúc bắt tai trong sản phẩm mới ra mắt',
      fame: 'Chú ý khi bạn liên tục xuất hiện trên tab Thịnh hành toàn cầu',
    },
  },
  {
    id: 'celeb_us_charli',
    name: 'Charli xcx',
    handle: '@charli_xcx',
    category: 'us_uk',
    groupOrLabel: 'Atlantic Records',
    regionTag: 'Anh',
    minFameTier: 2,
    platforms: ['social', 'spotify'],
    avatarSeedColor: '#84cc16',
    keywords: ['charli', 'xcx', 'club', 'electronic', 'hyperpop'],
    reasonTemplates: {
      story: 'Bấm theo dõi sau khi bàn chuyện remix & thẩm mỹ club culture',
      chart: 'Chú ý khi bản nhạc của bạn càn quét cộng đồng âm nhạc quốc tế',
      release: 'Đánh giá cao độ táo bạo trong bản phối mới tung ra',
      fame: 'Theo dõi để săn ý tưởng hợp tác remix bất ngờ',
    },
  },

  // ==================== SAO V-POP ====================
  {
    id: 'celeb_vn_sontung',
    name: 'Sơn Tùng M-TP',
    handle: '@sontungmtp',
    category: 'vpop',
    groupOrLabel: 'M-TP Entertainment',
    regionTag: 'Việt Nam',
    minFameTier: 3,
    platforms: ['social', 'youtube', 'spotify'],
    avatarSeedColor: '#2563eb',
    keywords: ['sơn tùng', 'son tung', 'mtp', 'm-tp'],
    reasonTemplates: {
      story: 'Nhấn theo dõi sau khi đánh giá cao tham vọng vươn tầm quốc tế của bạn',
      chart: 'Chú ý tới cú bứt tốc thứ hạng ấn tượng trên BXH tuần này',
      release: 'Theo dõi kênh sau khi xem sản phẩm âm nhạc chỉn chu vừa lên sóng',
      fame: 'Dành sự quan tâm cho một nhân tố nổi bật mới của làng giải trí',
    },
  },
  {
    id: 'celeb_vn_hieuthuhai',
    name: 'HIEUTHUHAI',
    handle: '@hieuthuhai',
    category: 'vpop',
    groupOrLabel: 'GERDNANG',
    regionTag: 'Việt Nam',
    minFameTier: 1,
    platforms: ['social', 'youtube', 'spotify'],
    avatarSeedColor: '#0ea5e9',
    keywords: ['hieuthuhai', 'gerdnang', 'rap'],
    reasonTemplates: {
      story: 'Theo dõi ngay sau màn giao lưu thoải mái trong hậu trường',
      chart: 'Ủng hộ khi thấy sản phẩm của bạn leo top nhanh chóng',
      release: 'Nghe thử track mới phát hành và bấm theo dõi liền tay',
      fame: 'Ấn tượng với độ phủ sóng nhanh chóng của bạn trên MXH',
    },
  },
  {
    id: 'celeb_vn_wrenevans',
    name: 'Wren Evans',
    handle: '@wrenevans__',
    category: 'vpop',
    groupOrLabel: 'monoX',
    regionTag: 'Việt Nam',
    minFameTier: 1,
    platforms: ['social', 'spotify'],
    avatarSeedColor: '#f97316',
    keywords: ['wren evans', 'wren', 'indie', 'r&b'],
    reasonTemplates: {
      story: 'Bấm theo dõi sau khi trò chuyện ăn ý về sản xuất nhạc & phối khí',
      chart: 'Chú ý tới bản nhạc có màu sắc riêng biệt trên bảng xếp hạng',
      release: 'Cực thích cách xử lý âm thanh tươi mới trong bản thu gần nhất',
      fame: 'Theo dõi vì cùng gu thẩm mỹ âm nhạc và thời trang trẻ',
    },
  },
  {
    id: 'celeb_vn_tlinh',
    name: 'tlinh',
    handle: '@lf.tlinh',
    category: 'vpop',
    groupOrLabel: 'Independent',
    regionTag: 'Việt Nam',
    minFameTier: 1,
    platforms: ['social', 'spotify', 'youtube'],
    avatarSeedColor: '#d946ef',
    keywords: ['tlinh', 'hiphop', 'rap', 'r&b'],
    reasonTemplates: {
      story: 'Theo dõi sau lần tương tác giàu năng lượng trong làng nhạc',
      chart: 'Thả tim và bấm theo dõi khi track của bạn lọt top nghe nhiều',
      release: 'Thích vibe tự do, phóng khoáng trong sản phẩm bạn mới tung',
      fame: 'Quan tâm hành trình tự chủ sáng tác đang lên mạnh của bạn',
    },
  },
  {
    id: 'celeb_vn_soobin',
    name: 'SOOBIN',
    handle: '@soobin.hoangson',
    category: 'vpop',
    groupOrLabel: 'SpaceSpeakers Label',
    regionTag: 'Việt Nam',
    minFameTier: 2,
    platforms: ['social', 'youtube', 'spotify'],
    avatarSeedColor: '#14b8a6',
    keywords: ['soobin', 'spacespeakers', 'touliver'],
    reasonTemplates: {
      story: 'Nhấn theo dõi sau khi ấn tượng với phong thái trình diễn của bạn',
      chart: 'Chú ý khi sản phẩm của bạn giữ phong độ cao trên BXH',
      release: 'Đánh giá cao phần xử lý thanh nhạc & bản phối mới phát hành',
      fame: 'Theo dõi để mở cơ hội kết nối sản xuất trong tương lai',
    },
  },

  // ==================== DIỄN VIÊN & SIÊU MẪU ====================
  {
    id: 'celeb_act_zendaya',
    name: 'Zendaya',
    handle: '@zendaya',
    category: 'actor_model',
    groupOrLabel: 'Hollywood / Louis Vuitton',
    regionTag: 'Mỹ',
    minFameTier: 4,
    platforms: ['social'],
    avatarSeedColor: '#eab308',
    keywords: ['zendaya', 'hollywood', 'louis vuitton', 'met gala', 'thảm đỏ'],
    reasonTemplates: {
      story: 'Bấm theo dõi sau khi chạm mặt tại sự kiện thời trang & thảm đỏ',
      chart: 'Thích bản nhạc của bạn đang dẫn đầu danh sách phát tuần này',
      release: 'Ấn tượng với phong cách hình ảnh đậm chất điện ảnh của bạn',
      fame: 'Theo dõi khi bạn trở thành biểu tượng thời trang & âm nhạc mới',
    },
  },
  {
    id: 'celeb_act_bellahadid',
    name: 'Bella Hadid',
    handle: '@bellahadid',
    category: 'actor_model',
    groupOrLabel: 'Supermodel / Haute Couture',
    regionTag: 'Mỹ',
    minFameTier: 3,
    platforms: ['social'],
    avatarSeedColor: '#f43f5e',
    keywords: ['bella hadid', 'hadid', 'paris fashion week', 'runway', 'bst'],
    reasonTemplates: {
      story: 'Theo dõi ngay sau khi chú ý tới gu ăn mặc của bạn tại sự kiện',
      chart: 'Dùng nhạc của bạn làm nền story và bấm theo dõi chính thức',
      release: 'Cực thích thẩm mỹ lookbook & BST thời trang vừa trình làng',
      fame: 'Quan tâm thương hiệu thời trang riêng đang gây sốt của bạn',
    },
  },
  {
    id: 'celeb_act_songhyekyo',
    name: 'Song Hye-kyo',
    handle: '@kyo1122',
    category: 'actor_model',
    groupOrLabel: 'UAA / Fendi Ambassador',
    regionTag: 'Hàn Quốc',
    minFameTier: 3,
    platforms: ['social'],
    avatarSeedColor: '#64748b',
    keywords: ['song hye kyo', 'fendi', 'chaumet', 'seoul'],
    reasonTemplates: {
      story: 'Nhấn theo dõi sau màn gặp gỡ lịch thiệp tại sự kiện thương hiệu',
      chart: 'Dành sự quan tâm khi tên tuổi bạn phủ sóng truyền thông châu Á',
      release: 'Ấn tượng với nét tinh tế trong dự án nghệ thuật mới nhất',
      fame: 'Theo dõi khi sức ảnh hưởng xa xỉ của bạn ngày càng lan rộng',
    },
  },

  // ==================== PRODUCER & ÔNG TRÙM ====================
  {
    id: 'celeb_prod_metro',
    name: 'Metro Boomin',
    handle: '@metroboomin',
    category: 'producer_mogul',
    groupOrLabel: 'Boominati Worldwide',
    regionTag: 'Mỹ',
    minFameTier: 3,
    platforms: ['social', 'spotify', 'youtube'],
    avatarSeedColor: '#4f46e5',
    keywords: ['metro boomin', 'producer', 'beat', 'studio', 'trap', 'hiphop'],
    reasonTemplates: {
      story: 'Theo dõi sau khi nghe thử demo & đánh giá cao tư duy làm nhạc của bạn',
      chart: 'Chú ý tới track đang tăng tốc cực mạnh trên các bảng xếp hạng',
      release: 'Gật gù với phần drum & mix-master cực sắc trong bản phát hành mới',
      fame: 'Theo dõi để săn kèo làm beat / hợp tác dự án lớn',
    },
  },
  {
    id: 'celeb_prod_pharrell',
    name: 'Pharrell Williams',
    handle: '@pharrell',
    category: 'producer_mogul',
    groupOrLabel: 'Louis Vuitton Men / Neptunes',
    regionTag: 'Mỹ / Pháp',
    minFameTier: 4,
    platforms: ['social', 'spotify'],
    avatarSeedColor: '#d97706',
    keywords: ['pharrell', 'louis vuitton', 'streetwear', 'bst', 'fashion'],
    reasonTemplates: {
      story: 'Theo dõi sau khi ấn tượng với giao điểm giữa âm nhạc và thời trang của bạn',
      chart: 'Chú ý khi sản phẩm của bạn tạo hiệu ứng mạnh trên toàn cầu',
      release: 'Đánh giá cao tầm nhìn sáng tạo trong BST & bản thu mới ra mắt',
      fame: 'Bấm theo dõi vì nhìn thấy tiềm năng biểu tượng văn hóa toàn cầu',
    },
  },
  {
    id: 'celeb_prod_teddy',
    name: 'TEDDY',
    handle: '@theblacklabel',
    category: 'producer_mogul',
    groupOrLabel: 'THEBLACKLABEL',
    regionTag: 'Hàn Quốc',
    minFameTier: 2,
    platforms: ['social', 'spotify'],
    avatarSeedColor: '#334155',
    keywords: ['teddy', 'theblacklabel', 'yg', 'seoul', 'kpop'],
    reasonTemplates: {
      story: 'Theo dõi sau khi nghe nhắc tới khả năng tạo hit của bạn',
      chart: 'Chú ý tới phong độ leo hạng ổn định trên BXH châu Á & quốc tế',
      release: 'Đánh giá cao độ bắt tai & cấu trúc hiện đại của ca khúc mới',
      fame: 'Theo dõi tiến trình phát triển sự nghiệp đang tăng tốc của bạn',
    },
  },
];

function computeMcFameSignals(state: ArkState, phone: ShowbizPhoneState) {
  const insta = Number(phone.creatorStats?.instaFollowers || 0);
  const yt = Number(phone.creatorStats?.youtubeSubscribers || 0);
  const spotify = Number(phone.creatorStats?.spotifyMonthlyListeners || 0);
  const releases = phone.musicReleases || [];
  const viralReleaseCount = releases.filter(
    (r) =>
      (r.spotifyStreams || 0) >= 350_000 ||
      (r.viewsCount || 0) >= 350_000 ||
      (r.likesCount || 0) >= 25_000,
  ).length;
  const topChartEntries = [
    ...(phone.economy?.billboard || []),
    ...(phone.economy?.billboardDaily || []),
    ...(phone.economy?.melon || []),
    ...(phone.economy?.albums || []),
  ].filter((e) => e.isStoryArtist && e.rank <= 60);
  const bestChartRank = topChartEntries.reduce((b, e) => Math.min(b, e.rank), 999);
  const fashionVenturesCount = (phone.economy?.ventures || []).filter(
    (v) => v.category === 'fashion_brand' && v.status === 'active',
  ).length;

  const recentStoryText = (state.turns || [])
    .slice(-4)
    .map((t) => `${t.user || ''} ${t.assistant || ''}`)
    .join('\n')
    .toLowerCase();

  // Xác định cấp độ danh tiếng thực tế (0 = vô danh, không bao giờ tự sinh sao theo dõi ngẫu nhiên!)
  let fameTier: 0 | 1 | 2 | 3 | 4 = 0;
  if (
    insta >= 12_000_000 ||
    spotify >= 15_000_000 ||
    yt >= 8_000_000 ||
    bestChartRank <= 10
  ) {
    fameTier = 4;
  } else if (
    insta >= 2_500_000 ||
    spotify >= 3_500_000 ||
    yt >= 1_800_000 ||
    bestChartRank <= 30 ||
    viralReleaseCount >= 3
  ) {
    fameTier = 3;
  } else if (
    insta >= 400_000 ||
    spotify >= 600_000 ||
    yt >= 300_000 ||
    bestChartRank <= 60 ||
    viralReleaseCount >= 1 ||
    fashionVenturesCount >= 1
  ) {
    fameTier = 2;
  } else if (
    insta >= 50_000 ||
    spotify >= 80_000 ||
    yt >= 40_000 ||
    releases.length >= 1
  ) {
    fameTier = 1;
  }

  return {
    fameTier,
    insta,
    yt,
    spotify,
    releasesCount: releases.length,
    viralReleaseCount,
    bestChartRank,
    fashionVenturesCount,
    recentStoryText,
  };
}

function stableHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Đồng bộ danh sách Idol K-Pop & Người nổi tiếng theo dõi Main trên MXH / YouTube / Spotify.
 * RÀNG BUỘC THỰC TẾ:
 * - Nếu Main chưa có danh tiếng (fameTier === 0) và chưa tương tác trực tiếp với ngôi sao đó trong truyện -> TUYỆT ĐỐI KHÔNG tự thêm sao theo dõi ngẫu nhiên.
 * - Khi Main có bản hit viral, leo BXH, mở BST gây sốt hoặc tương tác trực tiếp trong chính văn -> chỉ bổ sung từ tốn 1–3 ngôi sao phù hợp mỗi chu kỳ.
 */
export function syncCelebrityFollowersWithWorld(
  state: ArkState,
  phone: ShowbizPhoneState,
): ShowbizPhoneState {
  const existing = Array.isArray(phone.celebrityFollowers)
    ? phone.celebrityFollowers
    : [];
  const signals = computeMcFameSignals(state, phone);
  const existingIds = new Set(existing.map((f) => f.id));
  const clockStamp = getStoryClockStamp(state.memory?.storyClock);
  const now = Date.now();

  // Tính giới hạn số lượng sao theo dõi thực tế theo cấp danh tiếng (tránh tràn lan thiếu thực tế)
  const targetCapByTier: Record<0 | 1 | 2 | 3 | 4, number> = {
    0: 0,
    1: 3,
    2: 8,
    3: 16,
    4: CELEBRITY_FOLLOWER_SEEDS.length,
  };

  // Kiểm tra các sao được nhắc/tương tác trực tiếp trong 4 lượt truyện gần nhất
  const storyMatchedSeeds = CELEBRITY_FOLLOWER_SEEDS.filter(
    (seed) =>
      !existingIds.has(seed.id) &&
      seed.keywords.some((kw) => kw.length >= 3 && signals.recentStoryText.includes(kw)),
  );

  const candidates: Array<{
    seed: CelebrityFollowerSeed;
    trigger: 'story' | 'chart' | 'release' | 'fame';
    priority: number;
  }> = [];

  for (const seed of storyMatchedSeeds) {
    candidates.push({ seed, trigger: 'story', priority: 100 });
  }

  if (signals.fameTier > 0 && existing.length < targetCapByTier[signals.fameTier]) {
    const eligible = CELEBRITY_FOLLOWER_SEEDS.filter(
      (seed) =>
        !existingIds.has(seed.id) &&
        !storyMatchedSeeds.some((sm) => sm.id === seed.id) &&
        seed.minFameTier <= signals.fameTier,
    );

    const turnCount = (state.turns || []).length;
    const sorted = [...eligible].sort((a, b) => {
      const ha = stableHash(`${a.id}_${clockStamp.dayKey}_${turnCount}`);
      const hb = stableHash(`${b.id}_${clockStamp.dayKey}_${turnCount}`);
      return (a.minFameTier - b.minFameTier) * 1000 + ((ha % 97) - (hb % 97));
    });

    const trigger: 'chart' | 'release' | 'fame' =
      signals.bestChartRank <= 60
        ? 'chart'
        : signals.viralReleaseCount > 0 || signals.releasesCount > 0
          ? 'release'
          : 'fame';

    const roomLeft = Math.max(0, targetCapByTier[signals.fameTier] - existing.length);
    const maxBatch = Math.min(roomLeft, signals.fameTier >= 3 ? 2 : 1);
    for (const seed of sorted.slice(0, maxBatch)) {
      candidates.push({ seed, trigger, priority: 50 });
    }
  }

  if (candidates.length === 0) {
    return phone;
  }

  // Giới hạn tối đa 3 sao mới mỗi lần đồng bộ để tăng trưởng tự nhiên
  const toAdd = candidates
    .sort((a, b) => b.priority - a.priority)
    .slice(0, 3)
    .map(({ seed, trigger }, idx): ShowbizCelebrityFollower => {
      const latestRelease = (phone.musicReleases || [])[0];
      let reason = seed.reasonTemplates[trigger];
      if (trigger === 'release' && latestRelease?.title) {
        reason = `${seed.reasonTemplates.release} ("${latestRelease.title}")`;
      } else if (trigger === 'chart' && signals.bestChartRank <= 100) {
        reason = `${seed.reasonTemplates.chart} (hạng #${signals.bestChartRank})`;
      }
      return {
        id: seed.id,
        name: seed.name,
        handle: seed.handle,
        category: seed.category,
        groupOrLabel: seed.groupOrLabel,
        regionTag: seed.regionTag,
        platforms: [...seed.platforms],
        followedAt: now - idx * 1000,
        storyDateLabel: clockStamp.dateLabel,
        reason,
        followedBackByMc: false,
        unread: true,
        avatarSeedColor: seed.avatarSeedColor,
      };
    });

  return {
    ...phone,
    celebrityFollowers: [...toAdd, ...existing].slice(0, 40),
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
    content: `Cảm ơn ${follower.name} (${follower.handle}) đã bấm theo dõi và ủng hộ hành trình âm nhạc của mình! Hy vọng sẽ sớm có dịp gặp gỡ hoặc hợp tác trên một dự án thật bùng nổ nhé 🔥✨`,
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
        text: `Keep killing it! Rất thích năng lượng & chất riêng của bạn gần đây 🔥🙌`,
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
        text: `Trời ơi ${follower.name} rep thẳng dưới bài của ${mc.name} luôn kìa!! Chuẩn bị có màn collab chấn động hả mọi người?!`,
        likes: 920,
        createdAt: now + 2000,
        isMc: false,
      },
    ],
  };

  const storyPrompt = `[TƯƠNG TÁC NGƯỜI NỔI TIẾNG] ${mc.name} vừa đăng bài cảm ơn và tương tác trực tiếp với ${follower.name} (${follower.handle} · ${follower.groupOrLabel || CELEBRITY_FOLLOWER_CATEGORY_LABELS[follower.category]}) sau khi họ theo dõi ${mc.name} (${follower.reason}). Bài đăng lập tức nhận được phản hồi từ ${follower.name} và gây bão cộng đồng mạng!`;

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
