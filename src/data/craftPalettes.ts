import dmcFlossRaw from 'craft-color-codes/data/json/dmc-floss.json';
import redHeartRaw from 'craft-color-codes/data/json/red-heart-super-saver.json';
import perlerRaw from 'craft-color-codes/data/json/perler-midi.json';
import hamaRaw from 'craft-color-codes/data/json/hama-midi.json';
import artkalRaw from 'craft-color-codes/data/json/artkal-s.json';
import miyukiRaw from 'craft-color-codes/data/json/miyuki-delica.json';
import pixelArt256Raw from 'craft-color-codes/data/json/pixel-art-256.json';
import { CraftBrand, UniversalColor } from '../types/studio';

const SYMBOLS = [
  '●', '■', '▲', '◆', '★', '✚', '✖', '○', '□', '△', '◇', '☆',
  '♥', '♣', '♠', '▼', '◀', '▶', '◈', '◉', '◎', '⬟', '⬢', '✦',
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'K', 'M', 'N', 'P', 'R', 'S', 'T', 'W', 'X', 'Z',
];

export function pickSymbolForIndex(index: number): string {
  return SYMBOLS[index % SYMBOLS.length];
}

function makePalette(
  brand: CraftBrand,
  items: [string, string, string, string][]
): UniversalColor[] {
  return items.map(([code, name, nameAr, hex], idx) => ({
    id: `${brand.toLowerCase().replace(/\s+/g, '_')}_${code}`,
    brand,
    code,
    name,
    nameAr,
    hex: hex.toUpperCase(),
    symbol: pickSymbolForIndex(idx),
  }));
}

interface RawCraftColor {
  code: string;
  name: string;
  hex: string;
}

function adaptCraftDataset(
  brand: CraftBrand,
  raw: { colors: RawCraftColor[] }
): UniversalColor[] {
  return raw.colors.map((c, idx) => ({
    id: `${brand.toLowerCase().replace(/\s+/g, '_')}_${c.code}`,
    brand,
    code: String(c.code),
    name: c.name,
    hex: c.hex.toUpperCase(),
    symbol: pickSymbolForIndex(idx),
  }));
}

export const ALIZE_COTTON_GOLD = makePalette('Alize Cotton Gold', [
  ['55', 'Pure White', 'أبيض ناصع', '#FFFFFF'],
  ['62', 'Cream', 'كريمي', '#F5EFE0'],
  ['67', 'Milky Beige', 'بيج حليبي', '#E5D5BC'],
  ['262', 'Warm Taupe', 'بيج دافئ', '#B8A99A'],
  ['499', 'Caramel', 'كراميل', '#A67B5B'],
  ['493', 'Dark Chocolate', 'بني شوكولاتة', '#3B2820'],
  ['26', 'Espresso Brown', 'بني قهوة', '#261812'],
  ['60', 'Jet Black', 'أسود فحمي', '#1E1E22'],
  ['200', 'Light Silver Grey', 'رمادي فاتح', '#C4C8CC'],
  ['182', 'Slate Grey', 'رمادي داكن', '#6B727A'],
  ['161', 'Powder Pink', 'وردي بودرة', '#F5C6D6'],
  ['98', 'Pastel Pink', 'وردي باستيل', '#F2A2D8'],
  ['518', 'Bubblegum Pink', 'وردي فاقع', '#E86CA9'],
  ['149', 'Fuchsia', 'فوشيا', '#C72C72'],
  ['56', 'Crimson Red', 'أحمر قرمزي', '#C92434'],
  ['390', 'Burgundy', 'عنابي', '#7A1C2E'],
  ['36', 'Terracotta', 'طوبي دافئ', '#C85D42'],
  ['83', 'Pumpkin Orange', 'برتقالي يقطيني', '#E87B35'],
  ['187', 'Butter Yellow', 'أصفر زبدي', '#F7DC79'],
  ['216', 'Mustard Gold', 'خردلي ذهبي', '#D4A024'],
  ['485', 'Sage Green', 'أخضر مريمي', '#8EA88E'],
  ['385', 'Mint Green', 'نعناعي', '#9ED9C6'],
  ['126', 'Olive Green', 'زيتوني', '#5D6E3E'],
  ['612', 'Forest Green', 'أخضر غابة', '#26533D'],
  ['287', 'Aqua Blue', 'سماوي مائي', '#74C2D9'],
  ['40', 'Baby Blue', 'أزرق سماوي', '#9EC8EE'],
  ['374', 'Denim Blue', 'أزرق جينز', '#4F77A3'],
  ['279', 'Royal Blue', 'أزرق ملكي', '#244A9B'],
  ['58', 'Navy Blue', 'كحلي', '#1D2948'],
  ['146', 'Lavender', 'لافندر', '#C5B4E3'],
  ['111', 'Plum Purple', 'بنفسجي برقوقي', '#6D3D7A'],
]);

export const YARNART_JEANS = makePalette('YarnArt Jeans', [
  ['01', 'White', 'أبيض', '#FCFDFD'],
  ['03', 'Milk', 'حليبي', '#F4EDD8'],
  ['05', 'Light Beige', 'بيج فاتح', '#E4D2B7'],
  ['87', 'Sandstone', 'رملي', '#C3AE93'],
  ['71', 'Cocoa Brown', 'كاكاو', '#7C5841'],
  ['70', 'Dark Brown', 'بني داكن', '#432B21'],
  ['53', 'Black', 'أسود', '#1B1B1F'],
  ['46', 'Light Grey', 'رمادي ناعم', '#BFC4CA'],
  ['28', 'Graphite', 'جرافيت', '#4B5158'],
  ['74', 'Blush Pink', 'وردي خدود', '#F4B6CE'],
  ['20', 'Rose Pink', 'وردي زاهي', '#EA7DB2'],
  ['90', 'Red', 'أحمر', '#C62828'],
  ['66', 'Wine', 'نبيذي', '#7D2036'],
  ['85', 'Burnt Orange', 'برتقالي محروق', '#D76233'],
  ['88', 'Pastel Yellow', 'أصفر باستيل', '#F7E38B'],
  ['84', 'Mustard', 'خردلي', '#D69E2E'],
  ['69', 'Pistachio', 'فستقي', '#A5C682'],
  ['79', 'Mint', 'أخضر نعناعي', '#8FD3C1'],
  ['52', 'Emerald', 'زمردي', '#217A5A'],
  ['75', 'Sky Blue', 'سماوي', '#89C4E8'],
  ['47', 'Royal', 'أزرق ملكي', '#2E5EAA'],
  ['54', 'Deep Navy', 'كحلي غامق', '#1B2A4A'],
  ['72', 'Lilac', 'ليلكي', '#C8A8E9'],
  ['50', 'Deep Violet', 'بنفسجي عميق', '#5B3A7D'],
]);

export const HIMALAYA_DOLPHIN_BABY = makePalette('Himalaya Dolphin Baby', [
  ['80301', 'Pure White', 'أبيض قطيفة', '#FFFFFF'],
  ['80308', 'Cream Milk', 'كريمي حليبي', '#F5EEDC'],
  ['80342', 'Warm Sand', 'رملي دافئ', '#DECDB6'],
  ['80336', 'Teddy Brown', 'بني دبدوب', '#9C7456'],
  ['80337', 'Dark Cocoa', 'بني كاكاو غامق', '#4A3022'],
  ['80311', 'Velvet Black', 'أسود مخملي', '#1C1C20'],
  ['80325', 'Silver Grey', 'رمادي فضي', '#B8BDC2'],
  ['80320', 'Charcoal Grey', 'رمادي فحمي', '#585D64'],
  ['80303', 'Baby Pink', 'وردي أطفال', '#F6C1D4'],
  ['80319', 'Sweet Pink', 'وردي حلوى', '#EC86B5'],
  ['80314', 'Raspberry', 'توتي فاقع', '#C83B78'],
  ['80318', 'Cherry Red', 'أحمر كرزي', '#C82233'],
  ['80316', 'Peach Coral', 'خوخي ناعم', '#F4A688'],
  ['80312', 'Tangerine', 'برتقالي مشرق', '#EB7A34'],
  ['80302', 'Duckling Yellow', 'أصفر كتكوتي', '#F7DE6F'],
  ['80313', 'Mustard Honey', 'عسلي خردلي', '#D69E24'],
  ['80307', 'Mint Pastel', 'نعناعي فاتح', '#9CDAC8'],
  ['80334', 'Sage Leaf', 'أخضر مريمي', '#84A383'],
  ['80332', 'Emerald Green', 'أخضر زمردي', '#247B58'],
  ['80306', 'Baby Blue', 'أزرق بيبي', '#A0CCF0'],
  ['80315', 'Turquoise', 'تركواز زاهي', '#37B0CE'],
  ['80321', 'Royal Navy', 'كحلي ملكي', '#213B75'],
  ['80305', 'Soft Lilac', 'ليلكي ناعم', '#CCB2E6'],
  ['80328', 'Deep Plum', 'بنفسجي عميق', '#633478'],
]);

export const STYLECRAFT_DK = makePalette('Stylecraft Special DK', [
  ['1001', 'White', 'أبيض', '#FFFFFF'],
  ['1005', 'Cream', 'كريمي', '#F2EAD3'],
  ['1722', 'Storm Blue', 'أزرق عاصفي', '#5D7B93'],
  ['1061', 'Parchment', 'رقّي بيج', '#DDD1BA'],
  ['1064', 'Mocha', 'موكا', '#8C7564'],
  ['1065', 'Walnut', 'جوزي', '#543C2F'],
  ['1002', 'Black', 'أسود', '#1B1C1E'],
  ['1203', 'Silver', 'فضي', '#C5C7C9'],
  ['1099', 'Grey', 'رمادي', '#7D8287'],
  ['1080', 'Pale Rose', 'وردي ناعم', '#F0C7D0'],
  ['1820', 'Duck Egg', 'أزرق بيض البط', '#9CB8BC'],
  ['1725', 'Sage', 'مريمي', '#8E9E82'],
  ['1823', 'Mustard', 'خردلي', '#C89B2B'],
  ['1822', 'Pistachio', 'فستقي', '#A5B87B'],
  ['1422', 'Aspen', 'أسبن فيروزي', '#3A9A96'],
  ['1026', 'Fondant', 'فوندانت وردي', '#EC8EB8'],
  ['1828', 'Boysenberry', 'توتي غامق', '#862E5C'],
  ['1246', 'Lipstick', 'أحمر شفاه', '#C92A3D'],
]);

// Complete Official Datasets sourced from GitHub: makebead/craft-color-codes (2,500+ real craft shades!)
export const DMC_FLOSS = adaptCraftDataset('DMC Floss', dmcFlossRaw as { colors: RawCraftColor[] });
export const RED_HEART = adaptCraftDataset(
  'Red Heart Super Saver',
  redHeartRaw as { colors: RawCraftColor[] }
);
export const PERLER_BEADS = adaptCraftDataset(
  'Perler Beads',
  perlerRaw as { colors: RawCraftColor[] }
);
export const HAMA_BEADS = adaptCraftDataset('Hama Beads', hamaRaw as { colors: RawCraftColor[] });
export const ARTKAL_BEADS = adaptCraftDataset(
  'Artkal Beads',
  artkalRaw as { colors: RawCraftColor[] }
);
export const MIYUKI_DELICA = adaptCraftDataset(
  'Miyuki Delica',
  miyukiRaw as { colors: RawCraftColor[] }
);
export const PIXEL_ART_256 = adaptCraftDataset(
  'Pixel Art 256',
  pixelArt256Raw as { colors: RawCraftColor[] }
);

export const ALL_BRAND_PALETTES: Record<Exclude<CraftBrand, 'Custom'>, UniversalColor[]> = {
  'Alize Cotton Gold': ALIZE_COTTON_GOLD,
  'YarnArt Jeans': YARNART_JEANS,
  'Himalaya Dolphin Baby': HIMALAYA_DOLPHIN_BABY,
  'Stylecraft Special DK': STYLECRAFT_DK,
  'Red Heart Super Saver': RED_HEART,
  'DMC Floss': DMC_FLOSS,
  'Perler Beads': PERLER_BEADS,
  'Hama Beads': HAMA_BEADS,
  'Artkal Beads': ARTKAL_BEADS,
  'Miyuki Delica': MIYUKI_DELICA,
  'Pixel Art 256': PIXEL_ART_256,
};

export const ALL_CRAFT_COLORS: UniversalColor[] = Object.values(ALL_BRAND_PALETTES).flat();

export const TOTAL_CRAFT_COLOR_COUNT = ALL_CRAFT_COLORS.length;

export interface CuratedThemePalette {
  id: string;
  name: string;
  nameAr: string;
  colors: string[];
}

export const CURATED_THEME_PALETTES: CuratedThemePalette[] = [
  {
    id: 'granny_earth',
    name: 'Classic Granny Neutral (Photo 2)',
    nameAr: 'جراني كلاسيكي دافئ (الصورة 2)',
    colors: ['#FFFFFF', '#2E1F18', '#7B6955', '#B5ADA0', '#17171A'],
  },
  {
    id: 'kuromi_cute',
    name: 'Kuromi Grid & Blush (Photo 1)',
    nameAr: 'كورومي بكسل ووردي (الصورة 1)',
    colors: ['#FFFFFF', '#2C2C2E', '#F4A2E6', '#FF7EC8', '#141416'],
  },
  {
    id: 'botanical_sage',
    name: 'Botanical Sage & Cream',
    nameAr: 'مريمي وكريمي طبيعي',
    colors: ['#F7F3E9', '#8EA88E', '#5D6E3E', '#C88D67', '#3B342D'],
  },
  {
    id: 'sunset_retro',
    name: '70s Retro Granny',
    nameAr: 'جراني سبعينيات دافئ',
    colors: ['#FAF2E1', '#D4A024', '#D76233', '#7A1C2E', '#4A3123'],
  },
  {
    id: 'pastel_nursery',
    name: 'Soft Nursery Pastel',
    nameAr: 'باستيل أطفال ناعم',
    colors: ['#FFFFFF', '#F5C6D6', '#9EC8EE', '#F7E38B', '#C5B4E3', '#9ED9C6'],
  },
];
