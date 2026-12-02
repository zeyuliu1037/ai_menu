# 冰箱菜谱（ai_menu）实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 一个跑在 Mac 上、手机通过局域网访问的网页 App。它记录冷藏、冷冻、常温食材及到期情况，每天用 DeepSeek 按库存、营养和热量预算推荐菜谱，做完饭一键扣库存。

**Architecture:** 用 Next.js App Router 单项目，数据访问分三条路：
- 读数据：Server Components 直接调用仓储层。
- 小数据量的写操作：用 Server Actions。
- 图片上传、AI 识别、推荐生成：用 Route Handlers，避开 Server Actions 的请求体大小限制，也方便客户端显示"加载中"。

业务逻辑分四层，都用 Vitest 测试，页面只负责展示：
- `src/lib`：纯函数
- `src/db`：SQLite 仓储，第一个参数统一是 `db`
- `src/ai`：DeepSeek 调用，通过可注入的 `JsonChat` 接口，测试时用假实现
- `src/services`：把上面几层串起来

**Tech Stack:** Node 25.6 / npm 11，Next.js 16.5（App Router、TypeScript），Tailwind CSS 4，better-sqlite3 13，openai SDK 7（指向 DeepSeek），zod 4，Vitest 5，browser-image-compression 2

**Spec:** `docs/superpowers/specs/2026-12-02-fridge-menu-design.md`

## Global Constraints

- 界面全中文，按手机竖屏设计，内容最大宽度 `max-w-md` 居中。底部导航依次为：**今日 / 冰箱 / ＋添加 / 记录 / 设置**，分别对应 `/`、`/fridge`、`/add`、`/history`、`/settings`。
- 存放位置只有三种：`fridge` 冷藏、`freezer` 冷冻、`pantry` 常温。
- 日期一律用 `YYYY-MM-DD` 字符串存储和比较。"今天"取 Mac 本地时区的日期，只能通过 `todayISO()` 获取。
- 全部数据放在 `DATA_DIR` 目录，默认 `data/`：数据库是 `data/app.db`，照片在 `data/photos/`。`data/` 和 `.env.local` 不进 git。
- `DEEPSEEK_API_KEY` 只在服务端从 `.env.local` 读取，不能出现在任何客户端组件或返回给浏览器的数据里。
- DeepSeek 的调用方式：
  - 用 OpenAI Node SDK，`baseURL` 设为 `https://api.deepseek.com`。
  - 默认模型是 `deepseek-flash`，识图和推荐都用它。可以用环境变量 `DEEPSEEK_MODEL`（识图）和 `DEEPSEEK_RECOMMEND_MODEL`（推荐）覆盖。
  - 用 JSON 模式，即 `response_format: {type: 'json_object'}`。提示词里必须出现 "json" 字样，并给出格式示例。
- AI 结果出现空白内容、JSON 解析失败或 schema 校验失败，都算失败：先重试一次，再失败就抛 `AiError`。界面显示中文错误信息，页面不能崩。
- 界面上的营养数字一律带"约"。
- 服务监听 `0.0.0.0:3000`，不设登录。
- Next 16 里，页面和路由的 `params`、`searchParams` 是 Promise，要先 `await`。用到 DB 的路由加 `export const runtime = 'nodejs'` 和 `export const dynamic = 'force-dynamic'`。
- 每个 commit message 末尾加一行：`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
- 第一版不做：推送通知、登录、外食记录、购物清单、条形码、AI 生图、米面油盐调料入库。

## Review Focus

1. **"就做这个"被点了两次**（双击，或网络慢时重复提交）：库存只能扣一次，第二次要提示"已经记录过了"。对应测试：Task 4 的 `cookPlan rejects an already-cooked plan`。
2. **深夜使用**：23:30 以后打开时，UTC 可能已经是第二天，或者在东八区跨过了零点。"今天"、剩余天数和推荐缓存都必须按本地日期算。对应测试：Task 1 的 `todayISO uses local date late at night`。
3. **没有可推荐的食材，或者一顿都没勾选**：不调用 AI，首页显示提示。对应测试：Task 6 的 `no home meals` 和 `no recommendable items`。
4. **没配置 `DEEPSEEK_API_KEY`**：拍照和推荐提示"还没配置 DeepSeek API key（.env.local 里的 DEEPSEEK_API_KEY）"，其他功能照常可用。对应测试：Task 5 的 `createDeepSeekChat without key`，以及 Task 6 的 `missing key becomes a notice`。
5. **两个标签页同时打开首页，或者快速刷新**：同一天同一顿只生成一份推荐。对应测试：Task 6 的 `concurrent getToday calls generate once`。

## File Structure

```
package.json  next.config.ts  vitest.config.ts  .gitignore  .env.example  README.md
scripts/lan-url.mjs        打印手机访问地址
scripts/ai-smoke.ts        用真实 key 手动冒烟测试 AI
src/lib/types.ts           全部共享类型
src/lib/constants.ts       中文标签、单位、分类 emoji、默认设置
src/lib/dates.ts           本地日期工具
src/lib/expiry.ts          剩余天数、到期状态、文案、能否推荐
src/lib/shelf-life.ts      内置常见食材保质期表
src/lib/units.ts           单位别名、扣减初始值
src/lib/calories.ts        每顿热量预算、套餐营养合计
src/lib/item-input.ts      录入校验 → NewItem
src/lib/photos.ts          照片保存和路径校验
src/db/index.ts            打开数据库、建表
src/db/items.ts            食材仓储
src/db/settings.ts         设置仓储
src/db/meals.ts            推荐缓存和做饭记录仓储
src/ai/chat.ts             JsonChat 接口、DeepSeek 适配器、AiError
src/ai/call-json.ts        JSON 调用、校验、重试
src/ai/schemas.ts          zod schema
src/ai/recognize.ts        拍照识别
src/ai/recommend.ts        菜谱推荐
src/ai/shelf-life.ts       AI 兜底的保质天数建议
src/services/suggest.ts    名称联想和三级保质天数建议
src/services/plans.ts      推荐编排：缓存、换一个、并发去重、解冻提醒
src/services/cook.ts       做饭扣库存
src/app/...                页面、actions/、api/、photos/[file]/
src/components/...         BottomNav、ItemForm、ItemCard、ExpiryBadge、TodayMeals、MealCard、CookForm
tests/...                  测试目录结构和 src 对应
```

---

### Task 1: 项目骨架、共享类型、日期与到期逻辑

**Files:**
- Create: 项目脚手架、`vitest.config.ts`、`.env.example`、`scripts/lan-url.mjs`、`src/lib/types.ts`、`src/lib/dates.ts`、`src/lib/expiry.ts`
- Test: `tests/lib/dates.test.ts`、`tests/lib/expiry.test.ts`

**Interfaces:**
- Produces（`src/lib/types.ts`，后续所有任务都用这些类型）：
```ts
export type Storage = 'fridge' | 'freezer' | 'pantry';
export type DateKind = 'use_by' | 'best_before';
export type ItemStatus = 'active' | 'used_up' | 'discarded';
export type Category = 'meat' | 'poultry_egg' | 'seafood' | 'vegetable' | 'fruit' | 'soy' | 'dairy' | 'staple' | 'cooked' | 'drink' | 'other';
export type MealSlot = 'breakfast' | 'lunch' | 'dinner';
export type ExpiryStatus = 'expired' | 'stale' | 'best_before_passed' | 'soon' | 'ok';
export interface Item { id: number; name: string; category: Category; storage: Storage; quantity: number | null; unit: string | null; purchaseDate: string; expiryDate: string; shelfLifeDays: number | null; dateKind: DateKind; photo: string | null; emoji: string; note: string | null; status: ItemStatus; thawedAt: string | null }
export type NewItem = Omit<Item, 'id' | 'status' | 'thawedAt'>;
export interface ItemInput extends Omit<NewItem, 'expiryDate'> { expiryDate: string | null }   // expiryDate 和 shelfLifeDays 至少填一个
export interface Settings { dailyKcal: number | null; homeMeals: MealSlot[]; ratios: Record<MealSlot, number>; avoid: string; tastes: string; maxCookMinutes: number }
export interface RecognizedItem { name: string; category: Category; storage: Storage; quantity: number | null; unit: string | null; shelfLifeDays: number | null; printedExpiryDate: string | null; dateKind: DateKind; emoji: string }
export interface PlanIngredient { itemId: number | null; name: string; amount: number | null; unit: string | null; toBuy: boolean }  // itemId=null 且 toBuy=false 表示家里常备的东西
export interface Dish { name: string; ingredients: PlanIngredient[]; steps: string[]; minutes: number; kcal: number; protein: number; carbs: number; fat: number }
export interface ThawTip { itemId: number; name: string; note: string }
export interface MealPlan { dishes: Dish[]; reason: string; thaw: ThawTip[] }
export type PlanStatus = 'suggested' | 'cooked' | 'replaced';
export interface StoredPlan { id: number; date: string; slot: MealSlot; plan: MealPlan; status: PlanStatus }
export interface CookedMeal { id: number; date: string; slot: MealSlot; planId: number; dishNames: string[]; kcal: number; protein: number; carbs: number; fat: number }
export interface Deduction { itemId: number; amount: number | null; usedUp: boolean }
```
- Produces（`src/lib/dates.ts`）：`todayISO(): string`、`addDays(iso: string, n: number): string`、`diffDays(from: string, to: string): number`（返回 to − from 的天数）、`formatMonthDay(iso: string): string`（例如 `'12月2日'`）
- Produces（`src/lib/expiry.ts`，参数类型都是 `type ExpiryInput = Pick<Item, 'expiryDate' | 'dateKind' | 'storage'>`）：`daysLeft(i, today): number`、`expiryStatus(i, today): ExpiryStatus`、`expiryLabel(i, today): string`、`isRecommendable(i, today): boolean`

- [ ] **Step 1: 搭项目骨架**

运行：`npx create-next-app@16.5.0 . --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --yes`
如果它因为已有 `docs/` 目录而拒绝执行，就先建到临时子目录，再把文件移上来。

然后运行：
- `npm i better-sqlite3@13 openai@7 zod@4 browser-image-compression@2`
- `npm i -D vitest@5 @types/better-sqlite3 tsx`

接着配置：
- `vitest.config.ts`：环境设为 `node`；别名 `@` 指向 `./src`；测试文件匹配 `tests/**/*.test.ts`。
- `package.json` 的 scripts：
  - `"dev": "next dev -H 0.0.0.0"`
  - `"start": "next start -H 0.0.0.0 -p 3000"`
  - `"predev"` 和 `"prestart"` 都设为 `"node scripts/lan-url.mjs"`
  - `"serve": "npm run build && npm start"`
  - `"test": "vitest run"`
  - `"ai:smoke": "tsx scripts/ai-smoke.ts"`
- `next.config.ts`：`serverExternalPackages: ['better-sqlite3']`。再设置 `allowedDevOrigins`，让同一局域网里的手机能打开 dev 服务。
- `scripts/lan-url.mjs`：从 `os.networkInterfaces()` 取第一个非内部 IPv4 地址，打印 `手机访问：http://<ip>:3000`；找不到时打印 `没找到局域网地址，确认 Mac 已连上 Wi-Fi`。
- `.gitignore` 增加 `data/`、`.env.local`。
- `.env.example` 内容为 `DEEPSEEK_API_KEY=`。

最后执行 `git init`，并检查 better-sqlite3 能加载：`node -e "require('better-sqlite3')(':memory:')"` 应该没有输出、也不报错。如果编译失败，停下来报告，不要换库。

- [ ] **Step 2: 写失败的测试**

```ts
// tests/lib/dates.test.ts
afterEach(() => vi.useRealTimers());
it('todayISO uses local date late at night', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 2, 23, 30)); expect(todayISO()).toBe('2026-12-02');
  vi.setSystemTime(new Date(2026, 11, 3, 0, 30));  expect(todayISO()).toBe('2026-12-03');
});
it('addDays crosses year end', () => expect(addDays('2026-12-30', 3)).toBe('2027-01-02'));
it('diffDays ignores DST', () => expect(diffDays('2026-03-07', '2026-03-09')).toBe(2));
it('formatMonthDay', () => expect(formatMonthDay('2026-12-02')).toBe('12月2日'));

// tests/lib/expiry.test.ts
const T = '2026-12-02';
const mk = (expiryDate: string, dateKind: DateKind = 'use_by', storage: Storage = 'fridge') => ({ expiryDate, dateKind, storage });
it('use_by past → expired', () => {
  expect(expiryStatus(mk('2026-12-01'), T)).toBe('expired');
  expect(expiryLabel(mk('2026-12-01'), T)).toBe('已过期，建议丢弃');
  expect(isRecommendable(mk('2026-12-01'), T)).toBe(false);
});
it('best_before past ≤ 7 days → best_before_passed', () => {
  const i = mk('2026-11-25', 'best_before');
  expect(expiryStatus(i, T)).toBe('best_before_passed');
  expect(expiryLabel(i, T)).toBe('过了赏味期，尽快吃');
  expect(isRecommendable(i, T)).toBe(true);
});
it('best_before past > 7 days → stale', () => {
  const i = mk('2026-11-24', 'best_before');
  expect(expiryStatus(i, T)).toBe('stale');
  expect(expiryLabel(i, T)).toBe('过了赏味期很久，先检查再决定吃不吃');
  expect(isRecommendable(i, T)).toBe(false);
});
it('soon thresholds per storage', () => {
  expect(expiryStatus(mk('2026-12-04'), T)).toBe('soon');
  expect(expiryStatus(mk('2026-12-05'), T)).toBe('ok');
  expect(expiryStatus(mk('2026-12-04', 'use_by', 'pantry'), T)).toBe('soon');
  expect(expiryStatus(mk('2026-12-09', 'use_by', 'freezer'), T)).toBe('soon');
  expect(expiryStatus(mk('2026-12-10', 'use_by', 'freezer'), T)).toBe('ok');
});
it('day labels', () => {
  expect(expiryStatus(mk(T), T)).toBe('soon');
  expect(expiryLabel(mk(T), T)).toBe('今天到期');
  expect(expiryLabel(mk('2026-12-05'), T)).toBe('还剩 3 天');
});
```

- [ ] **Step 3: 运行 `npm test`**，预期失败，原因是模块不存在。

- [ ] **Step 4: 在 `src/lib/types.ts`、`src/lib/dates.ts`、`src/lib/expiry.ts` 中实现上面的接口**

`todayISO` 用 `getFullYear`、`getMonth`、`getDate` 拼出日期，不要用 `toISOString`。`diffDays` 把两个日期都按 UTC 零点解析后相减，这样不受夏令时影响。

- [ ] **Step 5: 运行 `npm test`**，预期全部通过。再运行 `npm run build`，预期构建成功。

- [ ] **Step 6: Commit**：`git add -A && git commit -m "chore: scaffold Next.js app with expiry and date helpers"`

---

### Task 2: 常量、保质期表、单位、热量

**Files:**
- Create: `src/lib/constants.ts`、`src/lib/shelf-life.ts`、`src/lib/units.ts`、`src/lib/calories.ts`
- Test: `tests/lib/shelf-life.test.ts`、`tests/lib/units.test.ts`、`tests/lib/calories.test.ts`

**Interfaces:**
- Consumes：Task 1 的类型。
- Produces（`constants.ts`）：
  - 标签：
    - `CATEGORY_LABELS: Record<Category, string>`：`meat` 肉类、`poultry_egg` 禽蛋、`seafood` 海鲜水产、`vegetable` 蔬菜、`fruit` 水果、`soy` 豆制品、`dairy` 乳制品、`staple` 主食面点、`cooked` 熟食剩菜、`drink` 饮品、`other` 其他
    - `STORAGE_LABELS`：冷藏 / 冷冻 / 常温
    - `SLOT_LABELS`：早饭 / 午饭 / 晚饭
    - `DATE_KIND_LABELS`：保质期 / 赏味期
  - `SLOT_ORDER: MealSlot[] = ['breakfast','lunch','dinner']`
  - `CATEGORY_EMOJI: Record<Category, string>`：🥩 🍗 🦐 🥬 🍎 🫘 🥛 🍞 🍱 🧃 📦
  - `UNITS = ['g','kg','ml','个','只','根','把','盒','袋','瓶','包','块','片','颗','条']`
  - `DEFAULT_SETTINGS: Settings = { dailyKcal: null, homeMeals: ['dinner'], ratios: { breakfast: 25, lunch: 40, dinner: 35 }, avoid: '', tastes: '', maxCookMinutes: 30 }`
- Produces（`shelf-life.ts`）：
  - `interface ShelfLifeEntry { names: string[]; category: Category; emoji: string; days: Partial<Record<Storage, number>> }`
  - `SHELF_LIFE_TABLE`：约 40 种常见食材，内容由实现者决定，但必须包含 `鸡胸肉 {fridge: 2, freezer: 90}`
  - `lookupShelfLife(name: string): ShelfLifeEntry | null`：先按别名精确匹配；没有的话，找名称里包含的别名，取最长的那个
  - `thawedDays(c: Category): number`：`meat`、`poultry_egg`、`seafood` 返回 1，其余返回 2
- Produces（`units.ts`）：
  - `normalizeUnit(u: string | null): string | null`：去掉首尾空白并转小写；克→g，千克、公斤→kg，毫升→ml
  - `initialDeduction(ing: { amount: number | null; unit: string | null }, item: { unit: string | null }): number | null`
- Produces（`calories.ts`）：
  - `mealBudgets(s: Settings): Partial<Record<MealSlot, number | null>>`：只返回在家做的餐次，每顿是 `Math.round(daily * ratio / 100)`；`dailyKcal` 为空时值为 `null`
  - `planTotals(dishes: Dish[]): { kcal: number; protein: number; carbs: number; fat: number }`

- [ ] **Step 1: 写失败的测试**

```ts
it('shelf life lookup', () => {
  expect(lookupShelfLife('鸡胸肉')?.days).toEqual({ fridge: 2, freezer: 90 });
  expect(lookupShelfLife('冷冻鸡胸肉')?.names).toContain('鸡胸肉');
  expect(lookupShelfLife('外星水果')).toBeNull();
  expect([thawedDays('meat'), thawedDays('seafood'), thawedDays('vegetable')]).toEqual([1, 1, 2]);
});
it('units', () => {
  expect(normalizeUnit(' 克 ')).toBe('g'); expect(normalizeUnit('公斤')).toBe('kg');
  expect(initialDeduction({ amount: 150, unit: '克' }, { unit: 'g' })).toBe(150);
  expect(initialDeduction({ amount: 150, unit: 'g' }, { unit: '把' })).toBeNull();
  expect(initialDeduction({ amount: null, unit: 'g' }, { unit: 'g' })).toBeNull();
});
it('meal budgets', () => {
  const s = { ...DEFAULT_SETTINGS, dailyKcal: 1800 };
  expect(mealBudgets(s)).toEqual({ dinner: 630 });
  expect(mealBudgets({ ...s, dailyKcal: null })).toEqual({ dinner: null });
  expect(mealBudgets({ ...s, homeMeals: [] })).toEqual({});
  expect(mealBudgets({ ...s, homeMeals: ['breakfast', 'lunch', 'dinner'] })).toEqual({ breakfast: 450, lunch: 720, dinner: 630 });
});
it('plan totals', () => {
  const d = (kcal: number, protein: number, carbs: number, fat: number): Dish => ({ name: 'x', ingredients: [], steps: ['a'], minutes: 10, kcal, protein, carbs, fat });
  expect(planTotals([d(300, 20, 10, 5), d(350, 25, 50, 15)])).toEqual({ kcal: 650, protein: 45, carbs: 60, fat: 20 });
});
```

- [ ] **Step 2: 运行 `npm test`**，预期失败。
- [ ] **Step 3: 在上面四个文件中实现所列接口。**
- [ ] **Step 4: 运行 `npm test`**，预期全部通过。
- [ ] **Step 5: Commit**：`git add -A && git commit -m "feat: constants, shelf-life table, units, calorie budgets"`。后面各任务的 Commit 步骤都用同样的 `git add -A && git commit -m "<message>"`。

---

### Task 3: 数据库和食材仓储

**Files:**
- Create: `src/db/index.ts`、`src/db/items.ts`、`src/lib/item-input.ts`
- Test: `tests/db/items.test.ts`

**Interfaces:**
- Consumes：Task 1 的类型；Task 2 的 `CATEGORY_EMOJI`、`thawedDays`；Task 1 的 `addDays`。
- Produces（`db/index.ts`）：
  - `type Db = Database.Database`
  - `openDb(file?: string): Db`：默认路径是 `${DATA_DIR ?? 'data'}/app.db`，目录不存在时自动创建；测试时传 `':memory:'`。打开后执行全部建表语句，用 `CREATE TABLE IF NOT EXISTS`，并开启 WAL。
  - `getDb(): Db`：进程级单例，缓存在 `globalThis` 上，防止开发模式热更新时重复打开。
- 建表（4 张表，列名用 snake_case，仓储层负责和 camelCase 互转）：
  - `items`：包含 `Item` 的全部字段，外加 `created_at`、`updated_at`。用 CHECK 约束 `storage`、`date_kind`、`status` 的取值。
  - `settings`：`id = 1`，`json TEXT`。
  - `meal_plans`：`id`、`date`、`slot`、`plan_json`、`status`（CHECK 取值）、`created_at`。
  - `cooked_meals`：`id`、`date`、`slot`、`plan_id`、`dish_names`（JSON 数组）、`kcal`、`protein`、`carbs`、`fat`、`created_at`。
- Produces（`lib/item-input.ts`）：
  - `itemInputSchema`（zod）：名称去掉首尾空格后不能为空，错误提示"名称不能为空"；`category`、`storage` 必须是合法枚举值；`quantity` 为 null 或 ≥ 0。
  - `toNewItem(input: ItemInput): NewItem`：
    - 有 `expiryDate` 就直接用；
    - 没有的话用 `addDays(purchaseDate, shelfLifeDays)` 算出来；
    - 两个都没有，抛出 `'请填写到期日或保质天数'`；
    - `emoji` 为空时，填 `CATEGORY_EMOJI[category]`。
- Produces（`db/items.ts`）：
  - `createItem(db, n: NewItem): Item`
  - `getItem(db, id): Item | null`
  - `updateItem(db, id, patch: Partial<NewItem>): Item`
  - `listItems(db, f?: { storage?: Storage; category?: Category; q?: string; status?: ItemStatus | 'all' }): Item[]`：`status` 默认为 `active`；按 `expiry_date` 升序排，相同时按 `name` 排；`q` 做包含匹配，并转义 `%` 和 `_`。
  - `setStatus(db, id, s: ItemStatus): void`
  - `setQuantity(db, id, q: number | null): void`
  - `thawItem(db, id, today): Item`：只对 `freezer` 中的物品有效，否则抛错。执行后 `storage` 变为 `fridge`，`expiryDate = addDays(today, thawedDays(category))`，`dateKind` 变为 `use_by`，`thawedAt` 设为 today。
  - `findLatestByName(db, name, storage?): Item | null`：任何状态都算，取最新录入的一条。
  - `searchNames(db, q: string, limit = 8): NameHint[]`：按名称去重，最近录入的排在前面。`NameHint = Pick<Item, 'name' | 'category' | 'storage' | 'unit' | 'emoji' | 'shelfLifeDays' | 'dateKind'>`

- [ ] **Step 1: 写失败的测试**。`base()` 放在 `tests/helpers.ts` 里导出，后面的测试都会复用它。

```ts
let db: Db; beforeEach(() => { db = openDb(':memory:'); });
const base = (o: Partial<ItemInput> = {}): ItemInput => ({ name: '鸡腿', category: 'poultry_egg', storage: 'fridge', quantity: 2, unit: '个', purchaseDate: '2026-12-02', expiryDate: null, shelfLifeDays: 2, dateKind: 'use_by', photo: null, emoji: '', note: null, ...o });
it('toNewItem', () => {
  expect(toNewItem(base()).expiryDate).toBe('2026-12-04');
  expect(toNewItem(base({ expiryDate: '2026-12-10', shelfLifeDays: null })).expiryDate).toBe('2026-12-10');
  expect(() => toNewItem(base({ shelfLifeDays: null }))).toThrow('请填写到期日或保质天数');
  expect(() => toNewItem(base({ name: '  ' }))).toThrow('名称不能为空');
  expect(toNewItem(base()).emoji).toBe(CATEGORY_EMOJI.poultry_egg);
});
it('create/get roundtrip', () => {
  const a = createItem(db, toNewItem(base()));
  expect(getItem(db, a.id)).toMatchObject({ name: '鸡腿', status: 'active', quantity: 2, expiryDate: '2026-12-04' });
});
it('listItems filters, sorts, escapes', () => {
  createItem(db, toNewItem(base({ name: '鸡腿' })));
  createItem(db, toNewItem(base({ name: '鸡胸肉', storage: 'freezer', shelfLifeDays: 90 })));
  const c = createItem(db, toNewItem(base({ name: '菠菜', category: 'vegetable', shelfLifeDays: 1 })));
  expect(listItems(db, { storage: 'fridge' }).map(i => i.name)).toEqual(['菠菜', '鸡腿']);
  expect(listItems(db, { q: '鸡' }).map(i => i.name).sort()).toEqual(['鸡胸肉', '鸡腿'].sort());
  expect(listItems(db, { category: 'vegetable' })).toHaveLength(1);
  expect(listItems(db, { q: '%' })).toHaveLength(0);
  setStatus(db, c.id, 'used_up');
  expect(listItems(db, { storage: 'fridge' }).map(i => i.name)).toEqual(['鸡腿']);
});
it('thawItem', () => {
  const m = createItem(db, toNewItem(base({ name: '猪肉', category: 'meat', storage: 'freezer', shelfLifeDays: 90 })));
  expect(thawItem(db, m.id, '2026-12-02')).toMatchObject({ storage: 'fridge', expiryDate: '2026-12-03', dateKind: 'use_by', thawedAt: '2026-12-02' });
  expect(() => thawItem(db, m.id, '2026-12-02')).toThrow();
});
it('searchNames distinct', () => {
  createItem(db, toNewItem(base())); createItem(db, toNewItem(base())); createItem(db, toNewItem(base({ name: '鸡胸肉' })));
  expect(searchNames(db, '鸡').map(h => h.name).sort()).toEqual(['鸡胸肉', '鸡腿'].sort());
});
```

- [ ] **Step 2: 运行 `npm test`**，预期失败。
- [ ] **Step 3: 实现 `src/db/index.ts`、`src/lib/item-input.ts`、`src/db/items.ts`。**
- [ ] **Step 4: 运行 `npm test`**，预期全部通过。
- [ ] **Step 5: Commit**：`feat: sqlite schema and item repository`

---

### Task 4: 设置、推荐缓存、做饭记录、扣库存

**Files:**
- Create: `src/db/settings.ts`、`src/db/meals.ts`、`src/services/cook.ts`
- Test: `tests/db/settings-meals.test.ts`、`tests/services/cook.test.ts`

**Interfaces:**
- Consumes：Task 3 的 `Db`、`createItem`、`getItem`、`setStatus`、`setQuantity`；Task 2 的 `DEFAULT_SETTINGS`、`SLOT_ORDER`、`planTotals`。
- Produces（`db/settings.ts`）：
  - `settingsSchema`（zod）：
    - `dailyKcal`：null，或 800 到 5000 之间的整数
    - `homeMeals`：去重后按 `SLOT_ORDER` 排序
    - `ratios`：每项为 0 到 100 的整数
    - `maxCookMinutes`：5 到 180
  - `getSettings(db): Settings`：没有保存过时返回 `DEFAULT_SETTINGS`
  - `saveSettings(db, s: Settings): Settings`
- Produces（`db/meals.ts`）：
  - `insertPlan(db, date, slot, plan: MealPlan): StoredPlan`：新记录的状态为 `suggested`
  - `getPlan(db, id): StoredPlan | null`
  - `getActivePlan(db, date, slot): StoredPlan | null`：取状态为 `suggested` 或 `cooked` 的最新一条
  - `listPlansFor(db, date, slot): StoredPlan[]`：包含所有状态
  - `setPlanStatus(db, id, s: PlanStatus): void`
  - `insertCooked(db, c: Omit<CookedMeal, 'id'>): CookedMeal`
  - `listRecentDishNames(db, sinceDate: string): string[]`
  - `listCooked(db, limit = 60): CookedMeal[]`：先按日期倒序，同一天按 id 倒序
- Produces（`services/cook.ts`）：
  - `class CookError extends Error`
  - `cookPlan(db, planId: number, ds: Deduction[]): CookedMeal`：整个过程在一个事务里完成：
    - 计划状态为 `cooked` 时，抛 `CookError('已经记录过了')`；为 `replaced` 时，抛 `CookError('这个推荐已经被换掉了')`。
    - 跳过已经不是 `active` 状态的食材。
    - `usedUp` 为 true 时，数量设为 0，状态改为 `used_up`。
    - 否则如果 `amount` 和库存数量都不为空，就扣减；扣完小于等于 0 时，数量设为 0，状态改为 `used_up`。
    - 计划状态改为 `cooked`，并写入一条 `cooked_meals`：日期取计划的日期，营养值用 `planTotals`。

- [ ] **Step 1: 写失败的测试**

```ts
const T = '2026-12-02';
const plan: MealPlan = { dishes: [{ name: '番茄炒蛋', ingredients: [{ itemId: 1, name: '鸡蛋', amount: 2, unit: '个', toBuy: false }], steps: ['炒'], minutes: 15, kcal: 300, protein: 20, carbs: 10, fat: 18 }], reason: '鸡蛋快过期', thaw: [] };
it('settings default and validation', () => {
  expect(getSettings(db)).toEqual(DEFAULT_SETTINGS);
  saveSettings(db, { ...DEFAULT_SETTINGS, dailyKcal: 1800, homeMeals: ['dinner', 'lunch'] });
  expect(getSettings(db)).toMatchObject({ dailyKcal: 1800, homeMeals: ['lunch', 'dinner'] });
  expect(() => saveSettings(db, { ...DEFAULT_SETTINGS, dailyKcal: 100 })).toThrow();
});
it('getActivePlan ignores replaced', () => {
  const p = insertPlan(db, T, 'dinner', plan); setPlanStatus(db, p.id, 'replaced');
  expect(getActivePlan(db, T, 'dinner')).toBeNull();
  expect(listPlansFor(db, T, 'dinner')).toHaveLength(1);
});
it('cookPlan deducts and logs', () => {
  const egg = createItem(db, toNewItem({ ...eggInput, quantity: 6, unit: '个' }));
  const spinach = createItem(db, toNewItem({ ...spinachInput, quantity: 300, unit: 'g' }));
  const p = insertPlan(db, T, 'dinner', plan);
  const meal = cookPlan(db, p.id, [{ itemId: egg.id, amount: 2, usedUp: false }, { itemId: spinach.id, amount: 300, usedUp: false }]);
  expect(getItem(db, egg.id)!.quantity).toBe(4);
  expect(getItem(db, spinach.id)!.status).toBe('used_up');
  expect(meal).toMatchObject({ date: T, slot: 'dinner', dishNames: ['番茄炒蛋'], kcal: 300 });
  expect(getPlan(db, p.id)!.status).toBe('cooked');
  expect(listRecentDishNames(db, '2026-11-25')).toContain('番茄炒蛋');
});
it('cookPlan usedUp with unknown quantity', () => {
  const x = createItem(db, toNewItem({ ...spinachInput, quantity: null, unit: null }));
  cookPlan(db, insertPlan(db, T, 'dinner', plan).id, [{ itemId: x.id, amount: null, usedUp: true }]);
  expect(getItem(db, x.id)!.status).toBe('used_up');
});
it('cookPlan rejects an already-cooked plan', () => {
  const egg = createItem(db, toNewItem({ ...eggInput, quantity: 6 }));
  const p = insertPlan(db, T, 'dinner', plan);
  cookPlan(db, p.id, [{ itemId: egg.id, amount: 2, usedUp: false }]);
  expect(() => cookPlan(db, p.id, [{ itemId: egg.id, amount: 2, usedUp: false }])).toThrow('已经记录过了');
  expect(getItem(db, egg.id)!.quantity).toBe(4);
});
it('cookPlan rejects a replaced plan', () => {
  const p = insertPlan(db, T, 'dinner', plan); setPlanStatus(db, p.id, 'replaced');
  expect(() => cookPlan(db, p.id, [])).toThrow('这个推荐已经被换掉了');
});
```

测试里的 `eggInput` 和 `spinachInput` 是 `ItemInput` 示例对象，写法参照 Task 3 的 `base()`。

- [ ] **Step 2: 运行 `npm test`**，预期失败。
- [ ] **Step 3: 实现上面三个文件。**
- [ ] **Step 4: 运行 `npm test`**，预期全部通过。
- [ ] **Step 5: Commit**：`feat: settings, plan cache, cooked log, cook deduction`

---

### Task 5: AI 层（DeepSeek）

**Files:**
- Create: `src/ai/chat.ts`、`src/ai/call-json.ts`、`src/ai/schemas.ts`、`src/ai/recognize.ts`、`src/ai/recommend.ts`、`src/ai/shelf-life.ts`、`scripts/ai-smoke.ts`
- Test: `tests/ai/ai.test.ts`

**Interfaces:**
- Consumes：Task 1 的类型；Task 2 的 `CATEGORY_EMOJI`。
- Produces（`chat.ts`）：
  - `type ChatMessage = OpenAI.Chat.ChatCompletionMessageParam`
  - `interface JsonChatRequest { model: string; messages: ChatMessage[]; maxTokens: number }`
  - `type JsonChat = (req: JsonChatRequest) => Promise<string | null>`：返回 `choices[0].message.content`
  - `class AiError extends Error`
  - `createDeepSeekChat(apiKey = process.env.DEEPSEEK_API_KEY): JsonChat`：key 为空时立刻抛 `AiError('还没配置 DeepSeek API key（.env.local 里的 DEEPSEEK_API_KEY）')`
  - `modelFor(kind: 'vision' | 'recommend'): string`
- Produces（`call-json.ts`）：`callJson<T>(chat: JsonChat, req: JsonChatRequest, parse: (raw: unknown) => T): Promise<T>`
  - 最多尝试 2 次。
  - 以下情况都算失败，会重试：返回内容为 null 或只有空白、`JSON.parse` 抛错、`parse` 抛错、`chat` 抛出非 `AiError` 的错误。
  - `chat` 抛出 `AiError`（比如没配置 key）时直接抛出，不重试。
  - 两次都失败时抛 `AiError('AI 返回的内容无法识别，请再试一次')`。
- Produces（`schemas.ts`）：
  - `recognitionSchema`：格式为 `{ items: RecognizedItem[] }`，允许空数组。字段不合法时的处理：`category` 改为 `'other'`；`storage` 改为 `'fridge'`；`dateKind` 改为 `'use_by'`；`printedExpiryDate` 不是 `YYYY-MM-DD` 格式时改为 `null`。
  - `mealPlanSchema`：1 到 3 道菜，每道菜的 `steps` 不能为空。
  - `shelfLifeAiSchema`：`{ category, shelfLifeDays, dateKind, emoji }`
- Produces（`recognize.ts`）：`recognizeFoodPhoto(chat, imageDataUrl: string): Promise<RecognizedItem[]>`
  - 使用 `modelFor('vision')`。
  - user 消息里同时放文字和图片，图片用 `{type: 'image_url', image_url: {url: imageDataUrl}}`。
  - 识别结果里 `emoji` 为空的，用对应分类的 emoji 补上。
- Produces（`recommend.ts`）：
  - `interface InventoryForAi { id: number; name: string; category: Category; storage: Storage; quantity: number | null; unit: string | null; daysLeft: number; dateKind: DateKind; status: ExpiryStatus }`
  - `interface RecommendContext { date: string; slot: MealSlot; kcalBudget: number | null; inventory: InventoryForAi[]; avoid: string; tastes: string; maxCookMinutes: number; recentDishes: string[]; excludeDishes: string[] }`
  - `recommendMeal(chat, ctx): Promise<MealPlan>`：使用 `modelFor('recommend')`，解析流程是先过 `mealPlanSchema`，再过 `normalizePlan`。
  - `normalizePlan(p: MealPlan, inventoryIds: Set<number>): MealPlan`：`itemId` 不在库存里的改为 `null`，`toBuy` 保持不变；需要补买的食材按名称去重后超过 2 样时抛错，交给 `callJson` 重试。
- Produces（`ai/shelf-life.ts`）：`suggestShelfLifeAI(chat, name: string, storage: Storage): Promise<{ category: Category; shelfLifeDays: number; dateKind: DateKind; emoji: string }>`
- 提示词内容（用中文写，具体措辞由实现者决定，但规则一条都不能少）：
  - **识别**：
    - 列出照片或小票里所有食材，名称统一输出中文。
    - 米面油盐、调料不要列出来。
    - 存放位置从冷藏、冷冻、常温里选。
    - 日期标签的对应关系：Use by、消費期限、保质期 → `use_by`；Best by、Best before、賞味期限 → `best_before`。
    - 没有印刷日期的，`dateKind` 用 `use_by`，并按存放位置估一个 `shelfLifeDays`。
  - **推荐**（照抄 spec 5.4 的规则）：
    - 1 人份，1 到 3 道菜，要有优质蛋白、蔬菜和主食。
    - 优先用 `best_before_passed` 状态的和 `daysLeft` 小的食材。
    - 只用库存里的 id；补买的东西最多 2 样，标记 `toBuy: true`；家里常备的东西写成 `itemId: null, toBuy: false`。
    - 冷冻食材除非能直接下锅，否则不当餐使用，而是写进 `thaw` 提醒提前解冻。
    - 遵守忌口、口味偏好和最长烹饪时间。
    - 不要和 `recentDishes`、`excludeDishes` 里的菜重名。
    - 总热量尽量接近 `kcalBudget`；预算为 null 时，按均衡的一人份来。
    - 用量单位尽量和库存里的单位一致。

- [ ] **Step 1: 写代码前先核对模型名**：打开 https://api-docs.deepseek.com/quick_start/pricing ，确认 `deepseek-flash` 仍然支持看图和 JSON Output。如果名称变了，改 `modelFor` 的默认值，并在 commit message 里注明。

- [ ] **Step 2: 写失败的测试**。`fake()` 也放进 `tests/helpers.ts` 导出，Task 6 和 Task 8 会复用。

```ts
const fake = (...outs: (string | null | Error)[]) => {
  const calls: JsonChatRequest[] = [];
  const chat: JsonChat = async req => { calls.push(req); const o = outs[Math.min(calls.length - 1, outs.length - 1)]; if (o instanceof Error) throw o; return o; };
  return { chat, calls };
};
const req = { model: 'm', messages: [], maxTokens: 100 };
it('callJson retries once on blank content', async () => {
  const { chat, calls } = fake('   ', '{"a":1}');
  await expect(callJson(chat, req, r => r)).resolves.toEqual({ a: 1 }); expect(calls).toHaveLength(2);
});
it('callJson gives up after two failures', async () => {
  const { chat, calls } = fake('not json');
  await expect(callJson(chat, req, r => r)).rejects.toThrow('AI 返回的内容无法识别，请再试一次'); expect(calls).toHaveLength(2);
});
it('callJson does not retry AiError', async () => {
  const { chat, calls } = fake(new AiError('x'));
  await expect(callJson(chat, req, r => r)).rejects.toThrow('x'); expect(calls).toHaveLength(1);
});
it('createDeepSeekChat without key', () => expect(() => createDeepSeekChat('')).toThrow('还没配置 DeepSeek API key'));
it('recognizeFoodPhoto sends image and coerces fields', async () => {
  const { chat, calls } = fake(JSON.stringify({ items: [{ name: '牛奶', category: 'weird', storage: 'fridge', quantity: 1, unit: '盒', shelfLifeDays: null, printedExpiryDate: '2026-12-10', dateKind: 'best_before', emoji: '' }] }));
  const items = await recognizeFoodPhoto(chat, 'data:image/jpeg;base64,AAAA');
  expect(items[0]).toMatchObject({ name: '牛奶', category: 'other', emoji: CATEGORY_EMOJI.other, printedExpiryDate: '2026-12-10', dateKind: 'best_before' });
  expect(calls[0].model).toBe('deepseek-flash');
  const sent = JSON.stringify(calls[0].messages);
  expect(sent).toContain('data:image/jpeg;base64,AAAA'); expect(sent.toLowerCase()).toContain('json');
});
it('recognize allows empty result', async () => {
  expect(await recognizeFoodPhoto(fake('{"items":[]}').chat, 'data:image/jpeg;base64,AAAA')).toEqual([]);
});
it('normalizePlan', () => {
  const ing = (o: Partial<PlanIngredient>): PlanIngredient => ({ itemId: null, name: 'x', amount: null, unit: null, toBuy: false, ...o });
  const p = (ings: PlanIngredient[]): MealPlan => ({ dishes: [{ name: 'd', ingredients: ings, steps: ['s'], minutes: 10, kcal: 1, protein: 1, carbs: 1, fat: 1 }], reason: '', thaw: [] });
  expect(normalizePlan(p([ing({ itemId: 999, name: '豆腐' })]), new Set([1])).dishes[0].ingredients[0].itemId).toBeNull();
  expect(() => normalizePlan(p([ing({ name: '葱', toBuy: true }), ing({ name: '姜', toBuy: true }), ing({ name: '蒜', toBuy: true })]), new Set())).toThrow();
});
it('recommendMeal sends context', async () => {
  const { chat, calls } = fake(JSON.stringify(validPlanJson));
  await recommendMeal(chat, { date: '2026-12-02', slot: 'dinner', kcalBudget: 630, inventory: [{ id: 1, name: '菠菜', category: 'vegetable', storage: 'fridge', quantity: 300, unit: 'g', daysLeft: 1, dateKind: 'use_by', status: 'soon' }], avoid: '香菜', tastes: '', maxCookMinutes: 30, recentDishes: ['番茄炒蛋'], excludeDishes: [] });
  const sent = JSON.stringify(calls[0].messages);
  for (const s of ['菠菜', '630', '香菜', '番茄炒蛋']) expect(sent).toContain(s);
});
```

测试里的 `validPlanJson` 是一个符合 `MealPlan` 的示例对象，其中引用 `itemId: 1`。

- [ ] **Step 3: 运行 `npm test`**，预期失败。
- [ ] **Step 4: 实现上面六个 `src/ai/*.ts` 文件。**

`createDeepSeekChat` 的实现：`new OpenAI({ apiKey, baseURL: 'https://api.deepseek.com' })`，然后调用 `chat.completions.create({ model, messages, response_format: { type: 'json_object' }, max_tokens })`。

- [ ] **Step 5: 运行 `npm test`**，预期全部通过。
- [ ] **Step 6: 写 `scripts/ai-smoke.ts`**

用 `@next/env` 的 `loadEnvConfig(process.cwd())` 读取 `.env.local`，然后：
- 如果命令行参数给了 JPEG 路径，就调用 `recognizeFoodPhoto` 识别这张图。
- 再用一份 3 样食材的假库存调用 `recommendMeal`，`kcalBudget` 设为 630。
- 把两次结果都打印成 JSON。

需要用户先在 `.env.local` 里填好 key 才能跑。没有 key 时，预期看到"还没配置 DeepSeek API key"的提示。

- [ ] **Step 7: Commit**：`feat: DeepSeek client, recognition and recommendation`

---

### Task 6: 推荐编排和接口

**Files:**
- Create: `src/services/plans.ts`、`src/app/api/plans/route.ts`、`src/app/api/plans/regenerate/route.ts`
- Test: `tests/services/plans.test.ts`

**Interfaces:**
- Consumes：
  - Task 3 的 `listItems`、`getItem`
  - Task 4 的 `getSettings`、`insertPlan`、`getActivePlan`、`listPlansFor`、`setPlanStatus`、`listRecentDishNames`
  - Task 5 的 `recommendMeal`、`JsonChat`、`AiError`
  - Task 1 和 Task 2 的 `expiryStatus`、`daysLeft`、`isRecommendable`、`mealBudgets`、`addDays`、`SLOT_ORDER`
- Produces：
  - `interface PlanDeps { db: Db; chat: () => JsonChat }`：`chat` 用工厂函数，只在真正需要调用 AI 时才创建，这样没配置 key 时其他功能不受影响
  - `interface PlanView { slot: MealSlot; kcalBudget: number | null; plan: StoredPlan | null; notice: string | null }`
  - `interface TodayResponse { views: PlanView[]; thawTips: ThawTip[] }`
  - `getToday(deps, today): Promise<TodayResponse>`：按 `SLOT_ORDER` 顺序处理每个在家做的餐次：
    - 已有 active 计划就直接用；
    - 没有可推荐的食材时，返回 `notice: '冰箱里还没有能用的食材，先录点东西吧'`，不调用 AI；
    - 否则调用 `recommendMeal`，`recentDishes` 取 `listRecentDishNames(addDays(today, -7))`，`excludeDishes` 取当天当顿所有历史计划里的菜名；
    - `AiError`（包括 `chat()` 本身抛出的）都转成 `notice: err.message`，不保存任何计划；
    - 用一个模块级的 `Map<string, Promise<PlanView>>`，以 `${date}:${slot}` 为键，合并同时发起的生成请求；
    - `thawTips` 汇总当天所有 active 计划里的 `plan.thaw`，按 `itemId` 去重，只保留仍在 `freezer` 且状态为 `active` 的食材。
  - `regeneratePlan(deps, today, slot): Promise<PlanView>`：
    - 当前计划已经是 `cooked` 时，抛 `AiError('这一顿已经做过了')`；
    - 新计划生成成功后，才把旧计划标为 `replaced`；生成失败时旧计划保持不变，并返回 notice。
  - 接口：
    - `GET /api/plans`：返回 `TodayResponse`，`today` 取 `todayISO()`，依赖是 `{ db: getDb(), chat: () => createDeepSeekChat() }`。
    - `POST /api/plans/regenerate`：请求体为 `{ slot: MealSlot }`，返回 `PlanView`；`slot` 不合法时返回 400。

- [ ] **Step 1: 写失败的测试**

测试里用到的辅助对象：
- `fake`：从 `tests/helpers.ts` 导入，默认返回一份合法的计划 JSON，计划里引用菠菜的 id。
- `d`：`{ db, chat: () => f.chat }`。
- `made()`：统计 chat 工厂函数被调用了几次。
- `depsWith(f)`：用指定的 `fake` 构造依赖。
- `expired`、`spinach`、`frozenShrimp`：`ItemInput` 示例对象。

还有一个实现要求：`getToday` 必须在第一个 `await` 之前就把正在生成的 Promise 放进 Map，否则两个同时发起的调用会各自生成一份。

```ts
it('no home meals → [] without AI', async () => { saveSettings(db, { ...DEFAULT_SETTINGS, homeMeals: [] }); const r = await getToday(d, T); expect(r.views).toEqual([]); expect(made()).toBe(0); });
it('no recommendable items → notice, no AI', async () => {
  createItem(db, toNewItem(expired));  // use_by，到期日是 2026-12-01
  const r = await getToday(d, T);
  expect(r.views[0]).toMatchObject({ slot: 'dinner', plan: null, notice: '冰箱里还没有能用的食材，先录点东西吧' }); expect(calls).toHaveLength(0);
});
it('generates once then reuses; budget from settings', async () => {
  saveSettings(db, { ...DEFAULT_SETTINGS, dailyKcal: 1800 }); createItem(db, toNewItem(spinach));
  const a = await getToday(d, T); const b = await getToday(d, T);
  expect(a.views[0].kcalBudget).toBe(630); expect(b.views[0].plan!.id).toBe(a.views[0].plan!.id); expect(calls).toHaveLength(1);
});
it('concurrent getToday calls generate once', async () => {
  createItem(db, toNewItem(spinach)); await Promise.all([getToday(d, T), getToday(d, T)]); expect(calls).toHaveLength(1);
});
it('regenerate excludes previous dishes and replaces old', async () => {
  createItem(db, toNewItem(spinach)); const first = (await getToday(d, T)).views[0].plan!;
  const v = await regeneratePlan(d, T, 'dinner');
  expect(JSON.stringify(calls[1].messages)).toContain(first.plan.dishes[0].name);
  expect(getPlan(db, first.id)!.status).toBe('replaced'); expect(v.plan!.id).not.toBe(first.id);
});
it('AI failure → notice, nothing stored', async () => {
  createItem(db, toNewItem(spinach)); const r = await getToday(depsWith(fake('bad')), T);
  expect(r.views[0].notice).toBe('AI 返回的内容无法识别，请再试一次'); expect(listPlansFor(db, T, 'dinner')).toHaveLength(0);
});
it('missing key becomes a notice', async () => {
  createItem(db, toNewItem(spinach));
  const r = await getToday({ db, chat: () => { throw new AiError('还没配置 DeepSeek API key（.env.local 里的 DEEPSEEK_API_KEY）'); } }, T);
  expect(r.views[0].notice).toContain('还没配置 DeepSeek API key');
});
it('thaw tips skip items no longer frozen', async () => {
  const shrimp = createItem(db, toNewItem(frozenShrimp)); createItem(db, toNewItem(spinach));
  // fake 返回的计划里带 thaw: [{ itemId: shrimp.id, name: '虾仁', note: '明天用' }]
  expect((await getToday(d, T)).thawTips).toHaveLength(1);
  thawItem(db, shrimp.id, T); expect((await getToday(d, T)).thawTips).toHaveLength(0);
});
```

- [ ] **Step 2: 运行 `npm test`**，预期失败。
- [ ] **Step 3: 实现 `src/services/plans.ts` 和两个接口路由。**
- [ ] **Step 4: 运行 `npm test`**，预期全部通过。
- [ ] **Step 5: 检查接口**：运行 `npm run dev`，再 `curl -s localhost:3000/api/plans`，预期返回 JSON。没录入食材时，`views[0].notice` 是"冰箱里还没有能用的食材…"。
- [ ] **Step 6: Commit**：`feat: plan orchestration with caching and regenerate`

---

### Task 7: 界面骨架和设置页

**Files:**
- Create/Modify: `src/app/layout.tsx`、`src/app/globals.css`、`src/components/BottomNav.tsx`、`src/app/settings/page.tsx`、`src/app/actions/settings.ts`
- 占位页面：`src/app/fridge/page.tsx`、`src/app/add/page.tsx`、`src/app/history/page.tsx`。今日页 `src/app/page.tsx` 暂时也只放一个标题。

**Interfaces:**
- Consumes：Task 4 的 `getSettings`、`saveSettings`；Task 2 的 `SLOT_LABELS`。
- Produces：
  - `saveSettingsAction(formData: FormData): Promise<{ ok: true } | { error: string }>`
  - `BottomNav`：客户端组件，用 `usePathname` 高亮当前页。

- [ ] **Step 1: 写 `layout.tsx`**
  - `<html lang="zh-CN">`
  - `metadata.title` 设为 `'冰箱菜谱'`
  - `viewport` 设为 `{ width: 'device-width', initialScale: 1 }`
  - 内容区底部留出导航栏的高度
- [ ] **Step 2: 写 `BottomNav`**，五个入口按 Global Constraints 里的顺序排列。
- [ ] **Step 3: 写设置页和 action**，字段如下：
  - **每日热量目标**：单位 kcal，留空表示不设
  - **在家做的餐次**：早、午、晚三个勾选框
  - **三顿比例**：三个数字输入框；加起来不等于 100 时，显示提示"三顿比例加起来不是 100%"，但仍然允许保存
  - **忌口 / 不爱吃**：多行文本
  - **口味偏好**：多行文本
  - **最长烹饪时间**：单位分钟

  保存成功显示"已保存"；校验失败时显示中文错误。
- [ ] **Step 4: 构建并检查**
  - 运行 `npm run build`，预期构建成功。
  - 运行 `npm run dev`，确认终端打印了"手机访问：http://…"。
  - 在浏览器里把宽度调到 375，确认底部导航五项都可以点，设置保存后刷新页面值还在。
  - 运行 `curl -s -o /dev/null -w '%{http_code}' http://<局域网IP>:3000/settings`，预期返回 `200`。
- [ ] **Step 5: Commit**：`feat: app shell, bottom nav, settings page`

---

### Task 8: 手动添加、名称联想、保质期建议

**Files:**
- Create: `src/services/suggest.ts`、`src/app/actions/items.ts`、`src/components/ItemForm.tsx`、`src/app/add/page.tsx`
- Test: `tests/services/suggest.test.ts`

**Interfaces:**
- Consumes：
  - Task 3 的 `findLatestByName`、`searchNames`、`createItem`、`updateItem`、`toNewItem`、`itemInputSchema`
  - Task 2 的 `lookupShelfLife`、`UNITS`、`CATEGORY_LABELS`、`STORAGE_LABELS`、`DATE_KIND_LABELS`、`CATEGORY_EMOJI`
  - Task 5 的 `suggestShelfLifeAI`、`createDeepSeekChat`
- Produces：
  - `interface Suggestion { category?: Category; emoji?: string; unit?: string | null; shelfLifeDays?: number; dateKind?: DateKind; source: 'history' | 'table' | 'ai' | 'none' }`
  - `suggestForName(deps: { db: Db; chat?: () => JsonChat }, name: string, storage: Storage): Promise<Suggestion>`，按以下顺序找：
    1. 同名、同存放位置、并且有 `shelfLifeDays` 的历史记录 → `'history'`
    2. `lookupShelfLife(name).days[storage]` → `'table'`
    3. 调用 AI → `'ai'`；AI 出错或没有配置 `chat` → `'none'`
  - Actions：
    - `searchNamesAction(q): Promise<NameHint[]>`
    - `suggestAction(name, storage): Promise<Suggestion>`
    - `createItemAction(input: ItemInput): Promise<{ error: string } | never>`：成功后 `redirect('/fridge?storage=' + storage)`
    - `updateItemAction(id, input: ItemInput)`：同上
  - `ItemForm` 组件：props 为 `{ initial?: Item; onSubmit: (i: ItemInput) => Promise<{ error: string } | void> }`

- [ ] **Step 1: 写失败的测试**

```ts
it('history wins', async () => { createItem(db, toNewItem(base({ name: '鸡胸肉', shelfLifeDays: 3 }))); expect(await suggestForName({ db }, '鸡胸肉', 'fridge')).toMatchObject({ shelfLifeDays: 3, source: 'history' }); });
it('table next', async () => expect(await suggestForName({ db }, '鸡胸肉', 'fridge')).toMatchObject({ shelfLifeDays: 2, source: 'table' }));
it('ai last', async () => {
  const { chat } = fake('{"category":"fruit","shelfLifeDays":5,"dateKind":"use_by","emoji":"🍈"}');
  expect(await suggestForName({ db, chat: () => chat }, '外星水果', 'fridge')).toMatchObject({ shelfLifeDays: 5, source: 'ai', category: 'fruit' });
});
it('ai failure → none', async () => expect(await suggestForName({ db, chat: () => { throw new AiError('x'); } }, '外星水果', 'fridge')).toEqual({ source: 'none' }));
```

- [ ] **Step 2: 运行 `npm test`**，预期失败。
- [ ] **Step 3: 实现 `suggest.ts` 和 actions**，然后运行 `npm test`，预期全部通过。
- [ ] **Step 4: 写 `ItemForm`**，字段和行为按 spec 5.2 的字段表：
  - **名称**：输入时停顿 300ms 后调用 `searchNamesAction`，在下拉里显示联想。选中一项后，自动带出分类、存放位置、单位、保质天数、emoji 和日期类型。
  - **分类**：下拉选择。
  - **存放位置**：冷藏 / 冷冻 / 常温三段切换。
  - **数量和单位**：单位从 `UNITS` 里选，也可以自定义。
  - **购买日期**：默认今天。
  - **到期方式**：在"填到期日"和"保质 N 天"之间切换。名称输入框失去焦点时，如果天数为空，就调用 `suggestAction` 填上，并在旁边小字注明来源："按以往记录" / "常见食材参考" / "AI 估计"。
  - **日期类型**：默认保质期。
  - **emoji**：文本框，默认填分类对应的 emoji。
  - **备注**。

  按钮文字是"保存"。出错时在表单顶部显示错误文案。
- [ ] **Step 5: 写 `/add` 页面**：顶部放一个大按钮"📷 拍照录入"，链接到 `/add/photo`；下面是 `ItemForm`。
- [ ] **Step 6: 构建并检查**
  - 运行 `npm run build`，预期构建成功。
  - 在浏览器里添加"鸡胸肉"，存放位置选冷藏，保质天数应该自动填 2，来源显示"常见食材参考"。
  - 保存后运行 `sqlite3 data/app.db "select name, expiry_date from items"`，应该能看到这一行。
- [ ] **Step 7: Commit**：`feat: manual add with name hints and shelf-life suggestions`

---

### Task 9: 冰箱页、食材卡片、快捷操作、编辑页

**Files:**
- Create: `src/components/ExpiryBadge.tsx`、`src/components/ItemCard.tsx`、`src/components/FridgeSearch.tsx`、`src/app/fridge/page.tsx`、`src/app/items/[id]/page.tsx`
- Modify: `src/app/actions/items.ts`

**Interfaces:**
- Consumes：Task 3 的 `listItems`、`getItem`、`setStatus`、`setQuantity`、`thawItem`；Task 1 的 `expiryStatus`、`expiryLabel`；Task 8 的 `ItemForm`、`updateItemAction`。
- Produces（actions，执行完都 `revalidatePath('/fridge')` 和 `revalidatePath('/')`）：
  - `consumeSomeAction(id, newQuantity: number)`：新数量小于等于 0 时，状态改为 `used_up`。函数名不要以 `use` 开头，否则 ESLint 会把它当成 React Hook 报错。
  - `finishItemAction(id)`
  - `discardItemAction(id)`
  - `thawItemAction(id)`
- Produces：`ExpiryBadge` 组件，props 为 `{ item: Item; today: string }`。

- [ ] **Step 1: 写 `ExpiryBadge`**：`expired` 和 `stale` 用红色，`best_before_passed` 用橙色，`soon` 用黄色，`ok` 用灰色；文字用 `expiryLabel`。
- [ ] **Step 2: 写 `ItemCard`**
  - 有照片时显示 `/photos/<photo>`，否则显示大号 emoji；旁边是名称、"数量 单位"和 `ExpiryBadge`。
  - 点卡片进入 `/items/[id]`。
  - 快捷按钮：**用掉一些**（点开后输入剩余数量）、**吃完**、**丢弃**；冷冻的食材多一个**解冻**按钮。
- [ ] **Step 3: 写 `/fridge` 页面**
  - 用 `searchParams` 控制 `storage`（默认 `fridge`）、`category`、`q`。
  - 顶部是冷藏 / 冷冻 / 常温的切换标签，每个标签后面带数量。
  - 下面一排分类筛选（全部 + 11 个分类）。
  - `FridgeSearch` 是客户端组件，输入停顿 300ms 后更新 URL 里的 `q`。
  - 列表为空时显示"这里还空着，点 ＋添加 录一点吧"。
- [ ] **Step 4: 写 `/items/[id]` 编辑页**：用 `ItemForm` 预填现有数据，保存时调用 `updateItemAction`。食材不存在时调用 `notFound()`。
- [ ] **Step 5: 构建并检查**
  - 运行 `npm run build`，预期构建成功。
  - 在浏览器里检查以下几点：
    - 三个标签能切换；
    - 搜"鸡"能筛出结果；
    - 点"吃完"后卡片消失；
    - 冷冻的猪肉点"解冻"后，出现在冷藏标签下，显示"还剩 1 天"；
    - 编辑后保存，改动生效。
- [ ] **Step 6: Commit**：`feat: fridge inventory page with quick actions and edit`

---

### Task 10: 拍照录入

**Files:**
- Create: `src/lib/photos.ts`、`src/app/api/recognize/route.ts`、`src/app/photos/[file]/route.ts`、`src/app/api/items/[id]/photo/route.ts`、`src/app/add/photo/page.tsx`、`src/components/PhotoAdd.tsx`
- Modify: `src/db/items.ts`（增加 `createItems`）、`src/app/actions/items.ts`、`src/app/items/[id]/page.tsx`（增加"重拍照片"）
- Test: `tests/lib/photos.test.ts`，并在 `tests/db/items.test.ts` 里追加用例

**Interfaces:**
- Consumes：Task 5 的 `recognizeFoodPhoto`、`createDeepSeekChat`、`AiError`；Task 3 的 `toNewItem`、`updateItem`；Task 8 的 `ItemForm` 字段规则。
- Produces：
  - `savePhoto(buf: Buffer): string`：保存为 `data/photos/<uuid>.jpg`，返回文件名。
  - `photoPath(file: string): string | null`：只接受 `^[0-9a-f-]{36}\.jpg$` 格式的文件名，不符合时返回 null。
  - `createItems(db, ns: NewItem[]): Item[]`：在一个事务里完成，要么全部成功，要么全部不写入。
  - `createItemsAction(inputs: ItemInput[]): Promise<{ error: string } | never>`：成功后跳转到 `/fridge`。
  - `POST /api/recognize`：multipart 表单，字段名 `image`。
    - 超过 15MB 时返回 413，内容为 `{ error: '图片太大了' }`。
    - 成功时返回 `{ photo: string; items: RecognizedItem[] }`。
    - 出现 `AiError` 时返回 502，内容为 `{ error: message }`。
  - `GET /photos/[file]`：返回 `image/jpeg`，带长期缓存头；文件名不合法或文件不存在时返回 404。
  - `POST /api/items/[id]/photo`：保存新照片，并更新该食材的 `photo`。

- [ ] **Step 1: 写失败的测试**

```ts
it('photoPath rejects traversal', () => {
  expect(photoPath('../app.db')).toBeNull();
  expect(photoPath('3f2b8c1e-1d2a-4b5c-9e8f-0a1b2c3d4e5f.jpg')).toMatch(/photos[\\/].+\.jpg$/);
});
it('createItems is all-or-nothing', () => {
  const ok = toNewItem(base());
  expect(() => createItems(db, [ok, { ...ok, storage: 'garage' as Storage }])).toThrow();
  expect(listItems(db)).toHaveLength(0);
});
```

- [ ] **Step 2: 运行 `npm test`**，预期失败。实现 `photos.ts` 和 `createItems` 后再运行，预期通过。
- [ ] **Step 3: 写三个路由**，以及 `createItemsAction`。
- [ ] **Step 4: 写 `PhotoAdd` 组件**，它有四种状态：
  - **选择照片**：大按钮"拍一张"。用一个隐藏的 `<input type="file" accept="image/*" capture="environment">`，不能用 `getUserMedia`。
  - **识别中**：用 `browser-image-compression` 压缩照片（`maxWidthOrHeight: 1280`、`fileType: 'image/jpeg'`、`initialQuality: 0.8`），然后上传。期间显示"识别中…"。
  - **确认列表**：
    - 每一行默认勾选，字段和 `ItemForm` 一致，都可以编辑。有印刷日期时预填到期日，否则预填保质天数。
    - 底部有"＋手动补一项"。
    - 按钮"全部入库"：只提交勾选的行，购买日期统一为今天。
    - 只识别出 1 样东西时，这一项的图片用刚才的照片；识别出多样时都用 emoji。
  - **没识别出东西或出错**：显示"没认出食材，可以换个角度再拍，或者改成手动录入"（出错时显示错误信息），并附上 `/add` 的链接。
- [ ] **Step 5: 在编辑页加"重拍照片"按钮**，调用 `/api/items/[id]/photo`。
- [ ] **Step 6: 构建并检查**
  - 运行 `npm test` 和 `npm run build`，预期都通过。
  - 有 key 的情况下：运行 `curl -s -F image=@<任意食物照片>.jpg localhost:3000/api/recognize`，预期返回 `items`。
  - 没有 key 的情况下：同样的命令预期返回 502，提示"还没配置 DeepSeek API key"。
  - 手机上的拍照流程由用户实际试一次。
- [ ] **Step 7: Commit**：`feat: photo capture with AI recognition and confirm list`

---

### Task 11: 今日首页、菜谱详情、做饭扣减

**Files:**
- Create: `src/components/TodayMeals.tsx`、`src/components/MealCard.tsx`、`src/components/CookForm.tsx`、`src/app/meal/[id]/page.tsx`、`src/app/actions/meals.ts`
- Modify: `src/app/page.tsx`

**Interfaces:**
- Consumes：
  - Task 6 的 `GET /api/plans`（返回 `TodayResponse`）和 `POST /api/plans/regenerate`
  - Task 4 的 `getPlan`、`cookPlan`、`CookError`
  - Task 2 的 `planTotals`、`initialDeduction`
  - Task 9 的 `ExpiryBadge`、`thawItemAction`
  - Task 1 的 `formatMonthDay`
- Produces：`cookAction(planId: number, ds: Deduction[]): Promise<{ error: string } | never>`，成功后 `redirect('/')`。

- [ ] **Step 1: 写 `/` 首页**（Server Component）
  - **页头**：`formatMonthDay(today)`；设了热量目标时，显示"今日目标 N kcal"。
  - **没设热量目标时**：显示横幅"还没设置每日热量目标，去设置 →"。
  - **"⚠️ 快过期"区块**：列出状态为 `expired`、`stale`、`best_before_passed`、`soon` 的在库食材，按剩余天数升序，每条带 `ExpiryBadge`，点击进入对应食材。没有时显示"没有快过期的东西 👍"。
  - 最后放 `<TodayMeals />`。
- [ ] **Step 2: 写 `TodayMeals`**（客户端组件）
  - 加载时请求 `/api/plans`，期间显示"正在想今天吃什么…"。
  - **解冻提醒**：`thawTips` 不为空时，显示"🧊 今晚拿出来解冻：虾仁（明天用）"，后面带一个"解冻"按钮。
  - **一顿都没勾选时**（`views` 为空）：显示"设置里还没勾选在家做的餐次"，并链接到设置页。
  - 每一顿用一个 `MealCard` 展示：
    - 标题："🍽 晚饭 · 预算约 630 kcal"，没有预算时去掉预算部分。
    - 菜名用" + "连接。
    - 营养一行："约 650 kcal · 蛋白质 45g · 碳水 60g · 脂肪 20g"，数值来自 `planTotals`，取整。
    - "用到库存：…"列出用到的库存食材；有补买的东西时，另起一行"需补买：…"。
    - 小字显示 `plan.reason`。
    - 三个按钮：**换一个**、**看做法**、**就做这个**。点"换一个"时调用 regenerate 接口，并替换当前卡片；后两个按钮都跳到 `/meal/[id]`，"就做这个"会带上 `?cook=1`。
    - 状态为 `cooked` 时，显示"✅ 已记录"，并隐藏"换一个"和"就做这个"。
    - 有 `notice` 时显示提示文字；提示和食材有关时，附上 `/add` 链接。
- [ ] **Step 3: 写 `/meal/[id]` 页面**
  - 每道菜显示：菜名、所需时间、营养（带"约"）、用料、编号步骤。用料要分别标出"库存""常备""需补买"三种标签。
  - 底部是 `CookForm`；URL 带 `?cook=1` 时自动展开。
- [ ] **Step 4: 写 `CookForm`**
  - 每样用到的库存食材占一行；同一个 `itemId` 合并成一行，单位都对得上时把用量相加，否则用量留空。
  - 每行显示：名称、当前数量、用量输入框（初始值来自 `initialDeduction`）、"用完"勾选框。
  - 已经不在库存里的食材：这一行禁用，并显示"已不在库存"。
  - 按钮"确认扣减"调用 `cookAction`；出现 `CookError` 时显示它的文案。
- [ ] **Step 5: 构建并检查**
  - 运行 `npm run build`，预期构建成功。
  - 有 key 的情况下在浏览器里检查：
    - 首页能生成晚饭推荐；
    - "换一个"换出来的菜名不同；
    - "就做这个"后库存数量减少，首页这一顿显示"✅ 已记录"；
    - 浏览器后退后再提交一次，提示"已经记录过了"。
- [ ] **Step 6: Commit**：`feat: today page, recipe detail, cook deduction`

---

### Task 12: 记录页、README、整体验收

**Files:**
- Create: `src/app/history/page.tsx`、`README.md`

**Interfaces:**
- Consumes：Task 4 的 `listCooked`；Task 2 的 `SLOT_LABELS`；Task 1 的 `formatMonthDay`。

- [ ] **Step 1: 写 `/history` 页面**：按日期分组、倒序显示，每条格式为"12月2日 · 晚饭：蒜蓉菠菜、香煎鸡腿 · 约 650 kcal · 蛋白质 45g"。没有记录时显示"还没有做饭记录"。
- [ ] **Step 2: 写 `README.md`**（中文），内容包括：
  - 第一次使用：
    1. `npm install`
    2. 复制 `.env.example` 为 `.env.local`，填入 `DEEPSEEK_API_KEY`
    3. `npm run serve`
    4. 用手机打开终端里打印的地址，可以"添加到主屏幕"
  - 防止 Mac 休眠：用 `caffeinate -i npm start` 启动；但合上盖子仍然会休眠。
  - 备份：直接复制 `data/` 目录。
  - 冒烟测试：`npm run ai:smoke -- <照片.jpg>`。
- [ ] **Step 3: 整体验收**
  - 运行 `npm test`，预期全部通过。
  - 运行 `npm run build`，预期构建成功。
  - 运行 `npm run serve`，在 375 宽度下完整走一遍：
    1. 在设置里填 1800 kcal
    2. 手动添加 3 样食材，包括一样冷冻、一样常温
    3. 用一张照片走拍照录入
    4. 首页出现推荐，点"换一个"
    5. 点"就做这个"并完成扣减
    6. 记录页出现这一条
    7. 冷冻食材"解冻"后，在冷藏标签下出现
  - 把没有验证到的部分（比如真机拍照）列给用户。
- [ ] **Step 4: Commit**：`feat: history page and README`
