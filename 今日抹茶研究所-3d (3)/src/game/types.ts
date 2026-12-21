export type GamePhase = 'title' | 'playing' | 'result';
export type GameMode = 'zen' | 'master';
export type CraftStep = 1 | 2 | 3 | 4;

export type TeaPowderId = 'uji_ichibancha' | 'koyamaen_koicha' | 'kyoto_hojicha' | 'kagoshima_genmai';
export type BaseId = 'hokkaido_milk' | 'artisan_oat' | 'kyoto_soymilk' | 'yuzu_honey' | 'coconut_cream' | 'sparkling_water';
export type ToppingId =
  | 'crystal_ice'
  | 'boba_pearl'
  | 'strawberry_puree'
  | 'mango_puree'
  | 'sea_salt_foam'
  | 'vanilla_ice_cream'
  | 'hanami_dango'
  | 'warabi_mochi';

export type HotWaterEventId =
  | 'overflow'
  | 'steam_fog'
  | 'master_gaze'
  | 'cat_jump'
  | 'diluted'
  | 'low_score';

export type LightingMood = 'morning' | 'afternoon' | 'dusk';

export type Rarity = 'N' | 'R' | 'SR' | 'SSR' | 'SP';

export type StampGrade = 'SSS' | 'SS' | 'S' | 'A' | 'B' | 'C';

export interface TeaPowderSpec {
  id: TeaPowderId;
  name: string;
  subtitle: string;
  origin: string;
  powderColor: string;
  liquidColor: string;
  foamColor: string;
  note: string;
}

export interface BaseSpec {
  id: BaseId;
  name: string;
  subtitle: string;
  color: string;
  sparkling: boolean;
  opacity: number;
}

export interface ToppingSpec {
  id: ToppingId;
  name: string;
  shortLabel: string;
  color: string;
  accentColor: string;
}

export interface HotWaterEventSpec {
  id: HotWaterEventId;
  icon: string;
  title: string;
  subtitle: string;
  description: string;
}

export interface CustomerProfile {
  id: string;
  name: string;
  role: string;
  quote: string;
  accentColor: string;
  preferredTeas: TeaPowderId[];
  preferredBases: BaseId[];
  preferredToppings: ToppingId[];
  minFoamRange: [number, number];
}

export interface OrderRequirementCheck {
  teaMatched: boolean;
  baseMatched: boolean;
  toppingMatched: boolean;
  foamMatched: boolean;
  metCount: number;
}

export interface CustomerOrder {
  customer: CustomerProfile;
  teaId: TeaPowderId;
  baseId: BaseId;
  toppingId: ToppingId;
  minFoam: number;
}

export interface CraftState {
  teaId: TeaPowderId;
  siftProgress: number; // 0..100
  initialClumps: number; // 0..8
  remainingClumps: number; // 0..8
  waterLevel: number; // 0..100
  triggeredEvent: HotWaterEventId | null;
  eventResolved: boolean;
  eventOutcome: 'none' | 'clean_wipe' | 'broth_style' | 'fog_wiped' | 'blind_whisk' | 'master_scoop' | 'thin_tea' | 'cat_calmed' | 'diluted_tea';
  wipeProgress: number; // 0..100
  fogCleared: number; // 0..100
  catPets: number; // 0..3
  whiskStrokes: number;
  foamDensity: number; // 0..100
  uniformity: number; // 0..100
  whiskTimeLeft: number; // 0..WHISK_DURATION
  whiskFinished: boolean;
  whiskCombo: number;
  whiskIntensity: number; // 0..100 for rhythm gauge
  whiskZone: 'idle' | 'slow' | 'sweet' | 'splash';
  whiskPenalty: number;
  baseId: BaseId;
  toppings: ToppingId[]; // max 3
  pourProgress: number; // 0..100
  splashedDroplets: number;
}

export interface DrinkEntry {
  id: string;
  name: string;
  englishTitle: string;
  rarity: Rarity;
  teaId?: TeaPowderId;
  baseId?: BaseId;
  requiredTopping?: ToppingId;
  requiredEventOutcome?: CraftState['eventOutcome'];
  description: string;
  tastingNote: string;
  accentHex: string;
}

export interface AppraisalResult {
  powderFineness: number; // 0..100
  waterRatio: number; // 0..100
  foamDensity: number; // 0..100
  layerAesthetics: number; // 0..100
  totalScore: number; // 0..100
  grade: StampGrade;
  title: string;
  drink: DrinkEntry;
  waterZoneLabel: string;
  lowScoreEvent?: {
    icon: string;
    title: string;
    subtitle: string;
    description: string;
  };
}

export interface OrderSettlement {
  success: boolean;
  metCount: number;
  coinsEarned: number;
  newCombo: number;
  reason: string;
}

export interface SaveData {
  unlockedDrinks: string[];
  unlockedEvents: HotWaterEventId[];
  coins: number;
  currentCombo: number;
  bestCombo: number;
  totalServed: number;
}
