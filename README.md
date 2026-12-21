# کاغذافزار (Paperbender) — نبرد اوریگامی‌ها | Origami Clash
<img width="2752" height="1536" alt="kaghazafzar-2" src="https://github.com/user-attachments/assets/4c4603d6-f543-43a9-bc51-f7932cd47c03" />


> **نسخه وب Offline-First (`v1.2.0`)** — این مخزن به‌عنوان نسخه وب مستقل **Paperbender Web Edition** تثبیت شده است. توسعه نسخه‌های بومی آینده (دسکتاپ و اندروید) به موتور **Godot** و زبان **C#** منتقل می‌شود.
>
> **دو زبانه (فارسی / English)** — برای نسخه انگلیسی به پایین صفحه مراجعه کنید.

---

## بخش فارسی

### معرفی «کاغذافزار»
**کاغذافزار** یک بازی استراتژیک هم‌زمانِ لاینی (Tactical Lane-Push RTS) است که ابتدا برای مسابقه بازی‌سازی ساخته شد و اکنون به‌عنوان **نسخه وب Offline-First** در این مخزن نهایی و پایدار شده است.
ایده اصلی، بازآفرینی روح استراتژیک بازی‌های کلاسیک **Command & Conquer: Generals / Zero Hour** (مثلث ضدواحد، کنترل منبع میانی، مدیریت ظرفیت انرژی/برق، انتخاب فرمانده با سبک بازی متفاوت و قدرت‌های سرنوشت‌ساز) در یک دنیای کاملاً **اوریجینال، بدون خشونت و چشم‌نواز** است: دو میز معماری رقیب که سازه‌های کاغذی تاشده (اوریگامی) را روی برگه شطرنجی به نبرد می‌فرستند!

### ویژگی‌ها و گیم‌پلی
1. **انتخاب فرمانده (پیش از شروع):**
   - **بادافزار:** موشک‌های کاغذی ۲۰٪ ارزان‌تر و ۲۰٪ سریع‌تر + ابرقدرت رایگان **«تندباد پنکه»** (عقب راندن دشمنان لاین و شتاب دادن به نیروهای خودی).
   - **سخت‌افزار:** کرگدن‌های مقوایی دولایه با ۳۰٪ جان بیشتر + ابرقدرت رایگان **«مُهر بایگانی شد»** (قفل ۴ ثانیه‌ای دشمنان محدوده و +۲۵٪ آسیب‌پذیری).
   - **جان‌افزار:** درآمد پایه بیشتر (+۴/ثانیه) و ترمیم تدریجی جان نیروها + ابرقدرت رایگان **«چشمهٔ جوهر»** (+۱۲۰ برگه فوری، ترمیم نیروها و اعزام ۲ ستاره تقویتی).
2. **مثلث ضدواحد (Counter-Triangle):**
   - **ستاره (ضدهوایی و سریع):** موشک‌ها را سریع می‌اندازد، اما جلوی زره کرگدن ضعیف است.
   - **کرگدن (سنگین و ضدزمین):** ستاره‌ها و قلعه حریف را خرد می‌کند، اما **اصلاً به موشک‌های هوایی شلیک نمی‌کند!**
   - **موشک (هوایی و ضدزره):** بهترین شکارچی کرگدن و قلعه است، اما مقابل ستاره آسیب‌پذیر است.
3. **دسته کاغذ طلایی (وسط لاین ۲):**
   - هر طرف به مدت ۳.۵ ثانیه تنها نیروهایش را کنار آن نگه دارد، تصرفش می‌کند و **`+۱۸` برگه/ثانیه** درآمد اضافی می‌گیرد.
4. **ظرفیت میز و ماژول‌های پایگاه (معادل سیستم برق):**
   - **تخته کار:** ظرفیت نظم میز را افزایش می‌دهد.
   - **کاتر کاغذ:** درآمد برگه را بالا می‌برد (مصرف ۲ ظرفیت).
   - **منگنه‌زن خودکار:** برجک دفاعی روی قلعه که تیر منگنه می‌زند (مصرف ۲ ظرفیت).
   - اگر مصرف از ظرفیت میز بیشتر شود، هشدار **«میز شلوغ شد!»** روشن می‌شود؛ منگنه‌زن خاموش می‌گردد و سرعت کولداون ساخت نیرو ۴۰٪ کند می‌شود.
5. **حالت‌های بازی و ذخیره محلی:**
   - **تک‌نفره (آسان / معمولی / سخت):** با هوش مصنوعی تاکتیکی (در درجه سخت از لاین‌های خالی ضدحمله جناحی می‌زند، موج ترکیبی می‌فرستد و ضریب امتیاز `×۱.۳` دارد) + **رکوردهای این دستگاه به تفکیک درجه سختی**.
   - **۲ نفره محلی:** بازی هم‌زمان دو بازیکن روی یک سیستم یا گوشی/تبلت افقی.
   - **ذخیره محلی نسخه‌دار (`localStorage`، نسخه طرح `schemaVersion: 1`):** رکوردها و تنظیمات روی همین مرورگر ذخیره و اعتبارسنجی می‌شوند. جدول رکوردها آنلاین دائمی نیست و ضدتقلب سمت سرور وجود ندارد.
   - **صدا و گرافیک:** ترسیم روی HTML5 Canvas، افکت‌های صوتی ترکیبی با Web Audio API و **۲ قطعه موزیک پس‌زمینه تطبیقی MP3** (`public/audio/bgm-calm.mp3` و `public/audio/bgm-battle.mp3`).
   - **دوزبانه (فارسی / English)**، **توقف خودکار هنگام رفتن تب به پس‌زمینه** و **چرخش خودکار به حالت افقی (Landscape)** روی گوشی‌های عمودی.
   - **تست‌های واحد:** آزمون‌های موتور بازی، ذخیره محلی نسخه‌دار، Logger، وضعیت رابط کاربری و قرارداد کدهای قدیمی Worker با `node:test` و `tsx`.

### کلیدهای میانبر
- **تک‌نفره / بازیکن ۱ (آبی):** انتخاب لاین `1 / 2 / 3` (یا کلیک روی مسیر) • اعزام نیرو `Q / W / E` • قدرت فرمانده `R` یا `Space` • توقف `Esc`
- **بازیکن ۲ (قرمز در حالت ۲ نفره):** انتخاب لاین `7 / 8 / 9` یا `J / K / L` • اعزام نیرو `U / I / O` • قدرت فرمانده `P`

---

## English Section

### Overview
**Paperbender (کاغذافزار) — Web Edition (`v1.2.0`)** is a finalized **Offline-First** 2D tactical lane-push RTS web game. Future native desktop and Android development is moving to **Godot + C#**, so this repository is intentionally scoped and stabilized as the standalone browser edition.
It translates the tactical depth of **Command & Conquer: Generals / Zero Hour**—unit counter-triangles, center resource capture, power/capacity balancing, asymmetric commanders, and game-turning superpowers—into a **zero-violence origami & architect's drafting-table world**.

### Features & Architecture
- **Frontend:** Angular 21 (Zoneless + Signals), Strict TypeScript, Tailwind CSS, and HTML5 Canvas (`src/app/game/`).
- **Audio:** Web Audio API procedural sound effects (foley) paired with **2 adaptive MP3 background music tracks** (`public/audio/bgm-calm.mp3` and `public/audio/bgm-battle.mp3`) that crossfade between calm and battle states.
- **3 Asymmetric Commanders:** **Windbender** (`Fan Gust`), **Stonebinder** (`Archive Stamp`), and **Inkbender** (`Ink Spring`), each with a permanent passive perk and a free active superpower.
- **Unit Counter-Triangle:** Folded Star (Anti-Air) → Paper Jet (Air Anti-Armor) → Cardboard Rhino (Heavy Ground, cannot attack air) → Folded Star.
- **Desk Capacity & Base Modules:** Upgrade **Workboard** (+capacity), **Paper Cutter** (+income), and **Auto-Stapler** (fortress defense turret). Exceeding Desk Capacity causes **Desk Clutter**, shutting down the turret and slowing unit cooldowns by 40%.
- **Modes:** 1P (Easy / Normal / Hard AI with flanking & combined-arms) and Local 2P (same device).
- **Versioned Local Records (`localStorage`, `schemaVersion: 1`):** Difficulty-filtered personal records, match history, and user preferences are validated, migrated from legacy keys, and stored locally on this device—with clear error feedback and Retry on save failure. There is no permanent online leaderboard or server-side anti-cheat.
- **Bilingual (FA / EN), Safe Auto-Pause & Mobile Auto-Landscape:** Automatically pauses active battles when the browser tab becomes hidden and rotates into landscape layout on portrait mobile screens.
- **Unit Tests:** Automated `node:test` + `tsx` suites covering the game engine, versioned local storage & migration, structured logger, UI race/retry state handling, and legacy `edge/` contract tests (`edge/` is kept untouched for regression safety and is out of active scope).

### Local Development, Tests & Build
```bash
npm ci
npm start                                    # Dev server at http://localhost:4200
npm run typecheck                            # TypeScript check
npm test                                     # Run all unit tests
npm run build -- --configuration production  # Output in dist/paperbender/browser
```
