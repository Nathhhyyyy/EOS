export type BoardSkinId =
  | 'classic'
  | 'emerald-ivory'
  | 'ruby-pearl'
  | 'sapphire-silver'
  | 'jade-coral'
  | 'obsidian-gold';

export interface PiecePalette {
  top: string;
  mid: string;
  bot: string;
  outline: string;
  strokeText: string;
  halo: string;
  crest: string;
  label: string;
  textColorOnSide: string;
}

export interface BoardSkin {
  id: BoardSkinId;
  name: string;
  subtitle: string;
  boardInner: string;
  boardOuter: string;
  gutterBg: string;
  gutterStroke: string;
  gridLine: string;
  discFillTop: string;
  discFillBot: string;
  discStroke: string;
  coordFill: string;
  evalRedBar: string;
  evalBlueBar: string;
  /** Darker color always plays first (internal side 'red') */
  firstSide: PiecePalette;
  /** Lighter/contrasting color always plays second (internal side 'blue') */
  secondSide: PiecePalette;
}

export const BOARD_SKINS: BoardSkin[] = [
  {
    id: 'classic',
    name: 'Heritage Felt',
    subtitle: 'Emerald felt · Deep Crimson vs Royal Cobalt',
    boardInner: '#14884e',
    boardOuter: '#094a28',
    gutterBg: '#072a18',
    gutterStroke: 'rgba(232,182,44,0.34)',
    gridLine: 'rgba(255,255,255,0.19)',
    discFillTop: '#ffffff',
    discFillBot: '#e4e3d8',
    discStroke: '#b9bcae',
    coordFill: 'rgba(238,242,247,0.72)',
    evalRedBar: '#b91c2c',
    evalBlueBar: '#2c4fa8',
    firstSide: {
      top: '#e63946',
      mid: '#b81d2a',
      bot: '#6e0d16',
      outline: '#3e070c',
      strokeText: '#4a0910',
      halo: 'rgba(255,255,255,0.92)',
      crest: 'rgba(255,220,222,0.4)',
      label: 'Crimson',
      textColorOnSide: '#ffffff',
    },
    secondSide: {
      top: '#60a5fa',
      mid: '#2c54c4',
      bot: '#172e73',
      outline: '#0d1a47',
      strokeText: '#0f1d4f',
      halo: 'rgba(255,255,255,0.92)',
      crest: 'rgba(219,234,254,0.4)',
      label: 'Cobalt',
      textColorOnSide: '#ffffff',
    },
  },
  {
    id: 'emerald-ivory',
    name: 'Emerald & Ivory',
    subtitle: 'Malachite baize · Forest Green vs Ivory White',
    boardInner: '#115e45',
    boardOuter: '#063325',
    gutterBg: '#042218',
    gutterStroke: 'rgba(110,231,183,0.35)',
    gridLine: 'rgba(209,250,229,0.2)',
    discFillTop: '#f8faf8',
    discFillBot: '#d9e6df',
    discStroke: '#8eb5a2',
    coordFill: 'rgba(209,250,229,0.75)',
    evalRedBar: '#0f5132',
    evalBlueBar: '#cbd5e1',
    firstSide: {
      top: '#198754',
      mid: '#0f5132',
      bot: '#062c1b',
      outline: '#031a10',
      strokeText: '#052919',
      halo: 'rgba(255,255,255,0.92)',
      crest: 'rgba(167,243,208,0.45)',
      label: 'Forest',
      textColorOnSide: '#ffffff',
    },
    secondSide: {
      top: '#ffffff',
      mid: '#e2e8f0',
      bot: '#94a3b8',
      outline: '#475569',
      strokeText: '#334155',
      halo: 'rgba(15,23,42,0.55)',
      crest: 'rgba(255,255,255,0.8)',
      label: 'Ivory',
      textColorOnSide: '#0f172a',
    },
  },
  {
    id: 'ruby-pearl',
    name: 'Ruby & Pearl',
    subtitle: 'Midnight slate · Deep Ruby vs Pearl White',
    boardInner: '#1e3354',
    boardOuter: '#0d182b',
    gutterBg: '#08101d',
    gutterStroke: 'rgba(248,113,113,0.35)',
    gridLine: 'rgba(191,219,254,0.19)',
    discFillTop: '#f1f5f9',
    discFillBot: '#cbd5e1',
    discStroke: '#94a3b8',
    coordFill: 'rgba(226,232,240,0.74)',
    evalRedBar: '#991b1b',
    evalBlueBar: '#e2e8f0',
    firstSide: {
      top: '#dc2626',
      mid: '#991b1b',
      bot: '#5c0c0c',
      outline: '#3b0606',
      strokeText: '#450a0a',
      halo: 'rgba(255,255,255,0.92)',
      crest: 'rgba(254,202,202,0.4)',
      label: 'Ruby',
      textColorOnSide: '#ffffff',
    },
    secondSide: {
      top: '#ffffff',
      mid: '#f1f5f9',
      bot: '#cbd5e1',
      outline: '#475569',
      strokeText: '#334155',
      halo: 'rgba(15,23,42,0.55)',
      crest: 'rgba(255,255,255,0.85)',
      label: 'Pearl',
      textColorOnSide: '#0f172a',
    },
  },
  {
    id: 'sapphire-silver',
    name: 'Arctic Sapphire',
    subtitle: 'Glacier fjord · Midnight Navy vs Ice Silver',
    boardInner: '#184b82',
    boardOuter: '#0b2545',
    gutterBg: '#06162b',
    gutterStroke: 'rgba(56,189,248,0.4)',
    gridLine: 'rgba(186,230,253,0.22)',
    discFillTop: '#f0f7ff',
    discFillBot: '#cfe0f5',
    discStroke: '#89add8',
    coordFill: 'rgba(186,230,253,0.78)',
    evalRedBar: '#172554',
    evalBlueBar: '#93c5fd',
    firstSide: {
      top: '#2563eb',
      mid: '#172554',
      bot: '#0b1433',
      outline: '#060b1f',
      strokeText: '#0a122e',
      halo: 'rgba(255,255,255,0.92)',
      crest: 'rgba(147,197,253,0.45)',
      label: 'Midnight',
      textColorOnSide: '#ffffff',
    },
    secondSide: {
      top: '#f8fafc',
      mid: '#bae6fd',
      bot: '#60a5fa',
      outline: '#1e40af',
      strokeText: '#1e3a8a',
      halo: 'rgba(15,23,42,0.5)',
      crest: 'rgba(255,255,255,0.8)',
      label: 'Frost',
      textColorOnSide: '#0b1736',
    },
  },
  {
    id: 'jade-coral',
    name: 'Abyssal Jade',
    subtitle: 'Oceanic teal · Deep Charcoal Teal vs Warm Coral',
    boardInner: '#0f5e6e',
    boardOuter: '#072e38',
    gutterBg: '#041d24',
    gutterStroke: 'rgba(45,212,191,0.36)',
    gridLine: 'rgba(153,246,228,0.2)',
    discFillTop: '#f5fbfa',
    discFillBot: '#d3e8e5',
    discStroke: '#85b3ad',
    coordFill: 'rgba(204,251,241,0.74)',
    evalRedBar: '#0f3d47',
    evalBlueBar: '#fdba74',
    firstSide: {
      top: '#147a8c',
      mid: '#0c4352',
      bot: '#05222a',
      outline: '#021217',
      strokeText: '#052029',
      halo: 'rgba(255,255,255,0.9)',
      crest: 'rgba(153,246,228,0.4)',
      label: 'Abyssal',
      textColorOnSide: '#ffffff',
    },
    secondSide: {
      top: '#ffedd5',
      mid: '#fdba74',
      bot: '#ea580c',
      outline: '#7c2d12',
      strokeText: '#6c2710',
      halo: 'rgba(15,23,42,0.45)',
      crest: 'rgba(255,247,237,0.7)',
      label: 'Coral',
      textColorOnSide: '#431407',
    },
  },
  {
    id: 'obsidian-gold',
    name: 'Imperial Obsidian',
    subtitle: 'Ebony velvet · Onyx Black vs Burnished Gold',
    boardInner: '#232838',
    boardOuter: '#10131c',
    gutterBg: '#080a10',
    gutterStroke: 'rgba(251,191,36,0.4)',
    gridLine: 'rgba(253,230,138,0.2)',
    discFillTop: '#f4efe4',
    discFillBot: '#d8cfbd',
    discStroke: '#a69a82',
    coordFill: 'rgba(253,230,138,0.74)',
    evalRedBar: '#1f2937',
    evalBlueBar: '#f59e0b',
    firstSide: {
      top: '#4b5563',
      mid: '#1f2937',
      bot: '#0b0f17',
      outline: '#030712',
      strokeText: '#030712',
      halo: 'rgba(255,255,255,0.88)',
      crest: 'rgba(209,213,219,0.4)',
      label: 'Onyx',
      textColorOnSide: '#ffffff',
    },
    secondSide: {
      top: '#fef3c7',
      mid: '#fbbf24',
      bot: '#b45309',
      outline: '#78350f',
      strokeText: '#5c280a',
      halo: 'rgba(15,23,42,0.45)',
      crest: 'rgba(255,251,235,0.75)',
      label: 'Gold',
      textColorOnSide: '#451a03',
    },
  },
];

export function getBoardSkin(id: string | undefined): BoardSkin {
  return BOARD_SKINS.find((s) => s.id === id) ?? BOARD_SKINS[0];
}
