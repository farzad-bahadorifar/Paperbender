import { Injectable, computed, signal } from '@angular/core';
import { CommanderId, Difficulty, ModuleId, UnitType } from '../game/types';
import { toPersianDigits } from '../game/utils';

export type Lang = 'fa' | 'en';

import { languageStore } from './local-data';

interface Translations {
  title: string;
  subtitle: string;
  mode1p: string;
  mode2p: string;
  difficultyLabel: string;
  commanderP1: string;
  commander1p: string;
  commanderP2: string;
  nicknamePlaceholder: string;
  leaderboardBtn: string;
  tutorialBtn: string;
  tutorialBadge: string;
  startBattle: string;
  keys2pHint: string;
  bestScore: string;
  youBase: string;
  youShort: string;
  enemyBase: string;
  enemyShort: string;
  p1Blue: string;
  p1Short: string;
  p2Red: string;
  p2Short: string;
  goldYou: string;
  goldEnemy: string;
  goldBlue: string;
  goldRed: string;
  goldNeutral: string;
  menuBtn: string;
  pauseTitle: string;
  resumeBtn: string;
  restartBtn: string;
  backToMenuBtn: string;
  sheetsLabel: string;
  perSecShort: string;
  readyText: string;
  powerShort: string;
  deskCapacity: string;
  deskClutteredShort: string;
  deskClutteredLong: string;
  deskCluttered2p: string;
  maxedText: string;
  muteTitle: string;
  unmuteTitle: string;
  helpTitle: string;
  leaderboardTitle: string;
  pauseTipTitle: string;
  restartTipTitle: string;
  menuTipTitle: string;
  lbSourceRemote: string;
  lbSourceLocal: string;
  lbLoading: string;
  lbEmpty: string;
  lbAll: string;
  closeBtn: string;
  end2pTitle: string;
  endSaving: string;
  endNewRecord: string;
  endSavedRemote: string;
  endSavedLocal: string;
  endSaveFailed: string;
  retrySaveBtn: string;
  endP1Win: string;
  endP2Win: string;
  endVictory: string;
  endDefeat: string;
  statDuration: string;
  statScore: string;
  statGoldControl: string;
  statBlueUnits: string;
  statRedUnits: string;
  statUnitsDeployed: string;
  statEnemyDefeated: string;
  playAgainBtn: string;
  blueLabel: string;
  redLabel: string;
  tutTitle: string;
  tutPrev: string;
  tutNext: string;
  tutStart: string;
  tutSlide1Title: string;
  tutSlide1Desc: string;
  tutSlide2Title: string;
  tutSlide2Desc: string;
  tutSlide3Title: string;
  tutSlide3Desc: string;
  tutKeysSummary: string;
}

const DICT: Record<Lang, Translations> = {
  fa: {
    title: 'کاغذافزار',
    subtitle: 'نبرد اوریگامی‌ها',
    mode1p: 'تک‌نفره (هوش مصنوعی)',
    mode2p: '۲ نفره محلی',
    difficultyLabel: 'سختی:',
    commanderP1: 'انتخاب فرمانده بازیکن ۱ (آبی - چپ):',
    commander1p: 'انتخاب فرمانده (مزیت دائمی + ابرقدرت):',
    commanderP2: 'انتخاب فرمانده بازیکن ۲ (قرمز - راست):',
    nicknamePlaceholder: 'نام بازیکن برای ثبت رکورد (اختیاری)',
    leaderboardBtn: 'رکوردها',
    tutorialBtn: 'آموزش سریع (۳ اسلاید)',
    tutorialBadge: 'تازه‌کارید؟',
    startBattle: 'شروع نبرد',
    keys2pHint: 'کلیدهای ۲ نفره: آبی (لاین 1/2/3، نیرو Q/W/E، قدرت R) — قرمز (لاین 7/8/9 یا J/K/L، نیرو U/I/O، قدرت P)',
    bestScore: 'بهترین امتیاز:',
    youBase: ' (قلعه)',
    youShort: 'شما',
    enemyBase: ' (قلعه)',
    enemyShort: 'حریف',
    p1Blue: ' (بازیکن ۱)',
    p1Short: 'آبی',
    p2Red: ' (بازیکن ۲)',
    p2Short: 'قرمز',
    goldYou: 'کاغذ طلایی: شما',
    goldEnemy: 'کاغذ طلایی: حریف',
    goldBlue: 'کاغذ طلایی: آبی',
    goldRed: 'کاغذ طلایی: قرمز',
    goldNeutral: 'کاغذ طلایی: بی‌طرف',
    menuBtn: 'منو',
    pauseTitle: 'نبرد متوقف شد',
    resumeBtn: 'ادامه نبرد',
    restartBtn: 'شروع مجدد',
    backToMenuBtn: 'بازگشت به منو',
    sheetsLabel: 'برگه',
    perSecShort: '/ث',
    readyText: 'آماده!',
    powerShort: 'قدرت',
    deskCapacity: 'ظرفیت میز',
    deskClutteredShort: 'شلوغ!',
    deskClutteredLong: '⚠️ میز شلوغ شد! منگنه‌زن خاموش و ساخت نیرو ۴۰٪ کند شد — «تخته کار» بسازید.',
    deskCluttered2p: 'میز شلوغ! منگنه‌زن خاموش + کندی ۴۰٪ — «تخته کار» بزنید',
    maxedText: 'کامل',
    muteTitle: 'قطع صدا',
    unmuteTitle: 'وصل صدا',
    helpTitle: 'آموزش بازی',
    leaderboardTitle: 'رکوردهای این دستگاه',
    pauseTipTitle: 'توقف',
    restartTipTitle: 'شروع مجدد',
    menuTipTitle: 'منوی اصلی',
    lbSourceRemote: 'همگام با سرور',
    lbSourceLocal: 'ذخیره‌شده در این مرورگر',
    lbLoading: 'در حال بارگذاری رکوردها...',
    lbEmpty: 'در این درجه سختی هنوز رکوردی ثبت نشده است!',
    lbAll: 'همه',
    closeBtn: 'بستن',
    end2pTitle: 'پایان نبرد ۲ نفره',
    endSaving: 'در حال ذخیره رکورد...',
    endNewRecord: 'رکورد شخصی جدید!',
    endSavedRemote: 'ذخیره شد (این دستگاه و سرور)',
    endSavedLocal: 'ذخیره شد روی این دستگاه',
    endSaveFailed: 'ذخیره رکورد ناموفق بود',
    retrySaveBtn: 'تلاش مجدد',
    endP1Win: 'پیروزی بازیکن ۱ (آبی)!',
    endP2Win: 'پیروزی بازیکن ۲ (قرمز)!',
    endVictory: 'پیروزی گردان!',
    endDefeat: 'قلعه سقوط کرد',
    statDuration: 'مدت نبرد',
    statScore: 'امتیاز تاکتیکی',
    statGoldControl: 'تسلط کاغذ طلایی',
    statBlueUnits: 'سازه‌های آبی',
    statRedUnits: 'سازه‌های قرمز',
    statUnitsDeployed: 'سازه‌های اعزام‌شده',
    statEnemyDefeated: 'دشمن مچاله‌شده',
    playAgainBtn: 'نبرد دوباره',
    blueLabel: 'آبی',
    redLabel: 'قرمز',
    tutTitle: 'آموزش سریع کاغذافزار',
    tutPrev: 'قبلی',
    tutNext: 'بعدی',
    tutStart: 'بزن بریم!',
    tutSlide1Title: 'مثلث ضدواحد سازه‌ها',
    tutSlide1Desc: 'هر سازه یک شکارچی دارد. کرگدن قوی است اما به هوایی شلیک نمی‌کند!',
    tutSlide2Title: '۳ مسیر و دسته کاغذ طلایی',
    tutSlide2Desc: 'روی هر مسیر کلیک کنید تا نیرو بفرستید. تصرف کاغذ طلایی وسط، درآمد برگه را دو برابر می‌کند!',
    tutSlide3Title: 'ظرفیت میز و ابرقدرت فرمانده',
    tutSlide3Desc: 'کاتر و منگنه‌زن ظرفیت مصرف می‌کنند؛ با تخته کار ظرفیت بسازید تا میز شلوغ نشود. قدرت فرمانده رایگان است!',
    tutKeysSummary: 'کلیدها: لاین ۱/۲/۳ — نیرو Q/W/E — قدرت Space یا R (بازیکن ۲: 7/8/9 و U/I/O و P)',
  },
  en: {
    title: 'Paperbender',
    subtitle: 'Origami Clash',
    mode1p: '1 Player (vs AI)',
    mode2p: '2P Local',
    difficultyLabel: 'Difficulty:',
    commanderP1: 'Player 1 Commander (Blue - Left):',
    commander1p: 'Choose Commander (Passive Perk + Superpower):',
    commanderP2: 'Player 2 Commander (Red - Right):',
    nicknamePlaceholder: 'Player name for local records (Optional)',
    leaderboardBtn: 'Records',
    tutorialBtn: 'Quick Guide (3 Slides)',
    tutorialBadge: 'New here?',
    startBattle: 'Start Battle',
    keys2pHint: '2P Keys: Blue (Lanes 1/2/3, Units Q/W/E, Power R) — Red (Lanes 7/8/9 or J/K/L, Units U/I/O, Power P)',
    bestScore: 'Best Score:',
    youBase: ' Base',
    youShort: 'You',
    enemyBase: ' Base',
    enemyShort: 'Enemy',
    p1Blue: ' (P1)',
    p1Short: 'Blue',
    p2Red: ' (P2)',
    p2Short: 'Red',
    goldYou: 'Golden Stack: You',
    goldEnemy: 'Golden Stack: Enemy',
    goldBlue: 'Golden Stack: Blue',
    goldRed: 'Golden Stack: Red',
    goldNeutral: 'Golden Stack: Neutral',
    menuBtn: 'Menu',
    pauseTitle: 'Battle Paused',
    resumeBtn: 'Resume',
    restartBtn: 'Restart',
    backToMenuBtn: 'Main Menu',
    sheetsLabel: 'Sheets',
    perSecShort: '/s',
    readyText: 'Ready!',
    powerShort: 'Power',
    deskCapacity: 'Desk Cap',
    deskClutteredShort: 'Clutter!',
    deskClutteredLong: '⚠️ Desk Cluttered! Auto-Stapler OFF & unit cooldowns 40% slower — upgrade Workboard!',
    deskCluttered2p: 'Cluttered! Stapler OFF + 40% slower — build Workboard',
    maxedText: 'MAX',
    muteTitle: 'Mute Audio',
    unmuteTitle: 'Unmute Audio',
    helpTitle: 'Quick Guide',
    leaderboardTitle: 'Local Records',
    pauseTipTitle: 'Pause',
    restartTipTitle: 'Restart',
    menuTipTitle: 'Main Menu',
    lbSourceRemote: 'Synced with server',
    lbSourceLocal: 'Stored in this browser',
    lbLoading: 'Loading records...',
    lbEmpty: 'No records saved for this difficulty yet!',
    lbAll: 'All',
    closeBtn: 'Close',
    end2pTitle: '2P Match Complete',
    endSaving: 'Saving score...',
    endNewRecord: 'New Personal Best!',
    endSavedRemote: 'Saved (device and server)',
    endSavedLocal: 'Saved on this device',
    endSaveFailed: 'Failed to save score',
    retrySaveBtn: 'Retry',
    endP1Win: 'Player 1 (Blue) Wins!',
    endP2Win: 'Player 2 (Red) Wins!',
    endVictory: 'Victory on the Desk!',
    endDefeat: 'Fortress Folded',
    statDuration: 'Duration',
    statScore: 'Tactical Score',
    statGoldControl: 'Golden Stack Time',
    statBlueUnits: 'Blue Units',
    statRedUnits: 'Red Units',
    statUnitsDeployed: 'Units Folded',
    statEnemyDefeated: 'Enemy Crumpled',
    playAgainBtn: 'Play Again',
    blueLabel: 'Blue',
    redLabel: 'Red',
    tutTitle: 'How to Play Paperbender',
    tutPrev: 'Back',
    tutNext: 'Next',
    tutStart: "Let's Play!",
    tutSlide1Title: 'Unit Counter-Triangle',
    tutSlide1Desc: 'Every origami unit counters another. Cardboard Rhino is tough, but CANNOT hit air Jets!',
    tutSlide2Title: '3 Lanes & Golden Paper Stack',
    tutSlide2Desc: 'Click/tap any lane to deploy there. Holding the center Golden Stack nearly doubles your Sheet income!',
    tutSlide3Title: 'Desk Capacity & Free Superpower',
    tutSlide3Desc: 'Cutter & Stapler use Desk Capacity. Build Workboard to prevent clutter. Trigger your Commander Power for free!',
    tutKeysSummary: 'Keys: Lanes 1/2/3 — Units Q/W/E — Power Space/R (P2: 7/8/9, U/I/O, P)',
  },
};

const UNIT_TEXT: Record<Lang, Record<UnitType, { name: string; role: string; tip: string }>> = {
  fa: {
    star: { name: 'ستاره', role: 'ضدهوایی و سریع', tip: 'موشک‌ها را می‌زند، جلوی کرگدن ضعیف است' },
    rhino: { name: 'کرگدن', role: 'سنگین و ضدزمین', tip: 'ستاره و قلعه را خرد می‌کند؛ به موشک شلیک نمی‌کند!' },
    jet: { name: 'موشک', role: 'هوایی و ضدزره', tip: 'کرگدن‌ها را ذوب می‌کند، مقابل ستاره شکننده است' },
  },
  en: {
    star: { name: 'Folded Star', role: 'Anti-Air & Fast', tip: 'Shreds Paper Jets, weak vs Rhino armor' },
    rhino: { name: 'Cardboard Rhino', role: 'Heavy Ground', tip: 'Crushes Stars & Bases; CANNOT hit Air!' },
    jet: { name: 'Paper Jet', role: 'Air Anti-Armor', tip: 'Melts Rhinos & Bases, vulnerable to Stars' },
  },
};

const COMMANDER_TEXT: Record<
  Lang,
  Record<CommanderId, { name: string; power: string; passive: string; powerDesc: string }>
> = {
  fa: {
    fan_gust: {
      name: 'بادافزار',
      power: 'تندباد پنکه',
      passive: 'موشک‌ها ۲۰٪ ارزان‌تر (۱۴۰ برگه) و ۲۰٪ سریع‌ترند.',
      powerDesc: 'دشمنان لاین را عقب می‌راند و نیروهای خودی را شتاب می‌دهد.',
    },
    archive_stamp: {
      name: 'سخت‌افزار',
      power: 'مُهر بایگانی شد',
      passive: 'کرگدن‌ها دولایه و مقاوم‌ترند (+۳۰٪ جان بیشتر).',
      powerDesc: 'دشمنان محدوده در همان لاین را ۴ ثانیه قفل و +۲۵٪ آسیب‌پذیر می‌کند.',
    },
    ink_spring: {
      name: 'جان‌افزار',
      power: 'چشمهٔ جوهر',
      passive: 'درآمد پایه +۴ برگه/ثانیه و ترمیم تدریجی جان همه نیروها.',
      powerDesc: '+۱۲۰ برگه فوری، ترمیم نیروها و اعزام ۲ ستاره تقویتی در لاین وسط.',
    },
  },
  en: {
    fan_gust: {
      name: 'Windbender',
      power: 'Fan Gust',
      passive: 'Paper Jets cost 20% less (140) and fly 20% faster.',
      powerDesc: 'Knocks back lane enemies and boosts friendly speed.',
    },
    archive_stamp: {
      name: 'Stonebinder',
      power: 'Archive Stamp',
      passive: 'Cardboard Rhinos are double-layered (+30% Max HP).',
      powerDesc: 'Locks lane enemies in radius for 4s and adds +25% damage taken.',
    },
    ink_spring: {
      name: 'Inkbender',
      power: 'Ink Spring',
      passive: '+4 Sheets/s base income & passive healing on all units.',
      powerDesc: '+120 Sheets, heals allies & deploys 2 bonus Stars mid-lane.',
    },
  },
};

const MODULE_TEXT: Record<Lang, Record<ModuleId, { name: string; short: string; desc: string }>> = {
  fa: {
    workboard: { name: 'تخته کار', short: 'تخته', desc: '+۳ ظرفیت میز' },
    cutter: { name: 'کاتر کاغذ', short: 'کاتر', desc: '+۷ برگه/ثانیه (۲ ظرفیت)' },
    stapler: { name: 'منگنه‌زن خودکار', short: 'منگنه', desc: 'برجک دفاعی قلعه (۲ ظرفیت)' },
  },
  en: {
    workboard: { name: 'Workboard', short: 'Board', desc: '+3 Desk Capacity' },
    cutter: { name: 'Paper Cutter', short: 'Cutter', desc: '+7 Sheets/s (2 Cap)' },
    stapler: { name: 'Auto-Stapler', short: 'Stapler', desc: 'Base Defense Turret (2 Cap)' },
  },
};

const DIFF_TEXT: Record<Lang, Record<Difficulty, string>> = {
  fa: { easy: 'آسان', normal: 'معمولی', hard: 'سخت' },
  en: { easy: 'Easy', normal: 'Normal', hard: 'Hard' },
};

const LANE_TEXT: Record<Lang, readonly { name: string; short: string }[]> = {
  fa: [
    { name: 'لاین بالا', short: 'بالا' },
    { name: 'لاین وسط', short: 'وسط' },
    { name: 'لاین پایین', short: 'پایین' },
  ],
  en: [
    { name: 'Top Lane', short: 'Top' },
    { name: 'Mid Lane', short: 'Mid' },
    { name: 'Bot Lane', short: 'Bot' },
  ],
};

@Injectable({ providedIn: 'root' })
export class I18nService {
  readonly lang = signal<Lang>(this.readInitialLang());
  readonly isRtl = computed(() => this.lang() === 'fa');
  readonly t = computed(() => DICT[this.lang()]);

  private readInitialLang(): Lang {
    return languageStore.get() === 'en' ? 'en' : 'fa';
  }

  setLang(lang: Lang): void {
    this.lang.set(lang);
    languageStore.set(lang);
    this.syncDocumentMeta();
  }

  toggleLang(): void {
    this.setLang(this.lang() === 'fa' ? 'en' : 'fa');
  }

  syncDocumentMeta(): void {
    const l = this.lang();
    document.documentElement.dir = l === 'fa' ? 'rtl' : 'ltr';
    document.documentElement.lang = l;
    document.title = l === 'fa' ? 'کاغذافزار — نبرد اوریگامی‌ها' : 'Paperbender — Origami Clash';
  }

  num(val: string | number): string {
    return this.lang() === 'fa' ? toPersianDigits(val) : String(val);
  }

  time(totalSeconds: number): string {
    const s = Math.max(0, Math.floor(totalSeconds));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    const mm = mins < 10 ? `0${mins}` : `${mins}`;
    const ss = secs < 10 ? `0${secs}` : `${secs}`;
    return this.num(`${mm}:${ss}`);
  }

  cd(seconds: number): string {
    const raw = seconds >= 10 ? String(Math.ceil(seconds)) : seconds.toFixed(1);
    return this.num(raw);
  }

  unit(ut: UnitType) {
    return UNIT_TEXT[this.lang()][ut];
  }

  commander(cid: CommanderId) {
    return COMMANDER_TEXT[this.lang()][cid];
  }

  module(mid: ModuleId) {
    return MODULE_TEXT[this.lang()][mid];
  }

  diff(did: Difficulty): string {
    return DIFF_TEXT[this.lang()][did];
  }

  lane(idx: number) {
    return LANE_TEXT[this.lang()][idx] ?? LANE_TEXT[this.lang()][1];
  }
}
