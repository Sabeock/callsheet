<template>
  <view class="page safe-top">
    <view class="topbar">
      <text class="wordmark">CALLSHEET</text>
      <text class="topbar-link" @tap="goMe">我的</text>
    </view>

    <!-- 两条供给线 -->
    <view class="mode-switch">
      <view :class="['mode-item', mode === 'photographer' ? 'mode-item--on' : '']" @tap="switchMode('photographer')">
        <text class="mode-text">找摄影师</text>
      </view>
      <view :class="['mode-item', mode === 'studio' ? 'mode-item--on' : '']" @tap="switchMode('studio')">
        <text class="mode-text">找团队</text>
      </view>
    </view>

    <!-- 找团队：像逛店铺，不做类型/地点/时间筛选 -->
    <view v-if="mode === 'studio'" class="studio-head">
      <text class="studio-head-title">服务商</text>
      <text class="studio-head-desc">有完整团队配置与对公资质的摄影机构</text>
    </view>

    <!-- 找摄影师：首屏回答客户的第一个问题：拍什么、在哪、哪天 -->
    <view v-else class="hero">
      <view class="hero-line">
        <text class="hero-plain">我要拍</text>
        <picker :range="categoryNames" :value="categoryIndex" @change="onCategoryChange">
          <text class="hero-key">{{ categoryName }}</text>
        </picker>
      </view>
      <view class="hero-line">
        <picker :range="cityNames" :value="cityIndex" @change="onCityChange">
          <text class="hero-key">{{ cityName }}</text>
        </picker>
        <text class="hero-sep">·</text>
        <picker mode="date" :value="dateValue" :start="minDate" @change="onDateChange">
          <text class="hero-key num">{{ dateLabel }}</text>
        </picker>
      </view>
    </view>

    <view class="result-meta">
      <text class="result-count num">{{ mode === 'studio' ? studios.length : list.length }}</text>
      <text class="result-unit">{{ mode === 'studio' ? '个服务商' : '位摄影师这天有空' }}</text>
    </view>

    <!-- 团队列表 -->
    <view v-if="mode === 'studio'" class="feed">
      <view v-for="s in studios" :key="s.id" class="studio-card" @tap="goStudio(s.id)">
        <image v-if="s.coverUrl" :src="s.coverUrl" mode="aspectFill" class="studio-cover" />
        <view v-else class="studio-cover studio-cover--empty" />

        <view class="studio-body">
          <view class="studio-head">
            <image v-if="s.logoUrl" :src="s.logoUrl" mode="aspectFill" class="studio-logo" />
            <view v-else class="studio-logo studio-logo--empty" />
            <view class="studio-title">
              <view class="studio-name-row">
                <text class="studio-name">{{ s.name }}</text>
                <text class="studio-level">{{ studioLevelLabel(s.level) }}</text>
              </view>
              <text class="studio-meta">{{ cityLabel(s.cityCode) }} · {{ s.headcount ?? '—' }} 人</text>
            </view>
          </view>

          <view class="studio-config">
            <text class="config-chip">商务 {{ s.businessCount ?? 0 }}</text>
            <text class="config-chip">摄影 {{ s.photographerCount ?? 0 }}</text>
            <text class="config-chip">后期 {{ s.postCount ?? 0 }}</text>
          </view>

          <view class="studio-cases" v-if="s.partners.length">
            <text class="case-label">合作</text>
            <text class="case-tags">{{ s.partners.slice(0, 3).join(' · ') }}</text>
          </view>

          <view class="studio-price" v-if="s.pricePublic && s.minPriceCent">
            <text class="price-value num">¥{{ money(s.minPriceCent) }}</text>
            <text class="price-label">{{ s.priceTitle ?? '起' }}</text>
          </view>
          <view class="studio-price" v-else>
            <text class="price-label">报价面议</text>
          </view>
        </view>
      </view>

      <view v-if="!loading && studios.length === 0" class="empty">
        <text class="empty-text">这天没有团队有空，换一天试试</text>
      </view>
    </view>

    <!-- 摄影师列表 -->
    <view v-else class="feed">
      <view v-for="p in list" :key="p.id" class="card" @tap="goDetail(p.id)">
        <image v-if="p.coverUrl" :src="p.coverUrl" mode="aspectFill" class="card-cover" />
        <view v-else class="card-cover card-cover--empty">
          <text class="card-cover-empty">暂无作品</text>
        </view>

        <view class="card-body">
          <view class="card-row">
            <text class="card-name">{{ p.displayName }}</text>
            <text class="card-level">{{ levelTitle(p.level) }}</text>
          </view>

          <view class="card-styles">
            <text v-for="(s, i) in p.styles.slice(0, 3)" :key="s" class="style-item">
              {{ i > 0 ? ' · ' : '' }}{{ styleName(s) }}
            </text>
          </view>

          <view class="card-cases" v-if="p.caseTags && p.caseTags.length">
            <text class="case-label">合作</text>
            <text class="case-tags">{{ p.caseTags.join(' · ') }}</text>
          </view>

          <view class="slotbar">
            <view v-for="(s, i) in p.slots" :key="i" :class="['slot', `slot--${s}`]" />
          </view>
        </view>
      </view>

      <view v-if="!loading && list.length === 0" class="empty">
        <text class="empty-text">这天没有摄影师有空，换一天试试</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { ensureDevLogin } from '@/api/request';
import {
  getHome,
  levelTitle,
  listPhotographers,
  listStudios,
  type Category,
  type City,
  type PhotographerCard,
  type StudioCard,
} from '@/api/index';

const STYLE_NAMES: Record<string, string> = {
  film: '胶片感',
  japanese: '日系',
  korean: '韩系',
  fashion: '时尚大片',
  emotion: '情绪',
  documentary: '纪实',
  retro: '复古',
  y2k: 'Y2K',
  guofeng: '古风',
  studio: '棚拍',
  outdoor: '外景',
  street: '街拍',
  travel: '旅拍',
  on_location: '活动现场',
  bts: '探班花絮',
};

const STUDIO_LEVELS: Record<string, string> = {
  brand: '品牌服务商',
  certified: '认证服务商',
  onboarding: '入驻团队',
};

const CITY_NAMES: Record<string, string> = {
  '330100': '杭州',
  '310100': '上海',
  '110100': '北京',
  '440300': '深圳',
  '510100': '成都',
  '440100': '广州',
  '320500': '苏州',
};

const ALL_CATEGORY: Category = { code: '', name: '全部类型', sort: -1 };

const mode = ref<'photographer' | 'studio'>('photographer');
const categories = ref<Category[]>([ALL_CATEGORY]);
const cities = ref<City[]>([]);
const list = ref<PhotographerCard[]>([]);
const studios = ref<StudioCard[]>([]);
const loading = ref(false);

const categoryIndex = ref(0);
const cityIndex = ref(0);

function pad(n: number) {
  return String(n).padStart(2, '0');
}
function toDateValue(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const tomorrow = new Date(Date.now() + 86400000);
const dateValue = ref(toDateValue(tomorrow));
const minDate = toDateValue(new Date());

const categoryNames = computed(() => categories.value.map((c) => c.name));
const cityNames = computed(() => cities.value.map((c) => c.name));
const categoryName = computed(() => categories.value[categoryIndex.value]?.name ?? '选择类型');
const cityName = computed(() => cities.value[cityIndex.value]?.name ?? '选择城市');

const dateLabel = computed(() => {
  const d = new Date(`${dateValue.value}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((d.getTime() - today.getTime()) / 86400000);
  const md = `${d.getMonth() + 1}月${d.getDate()}日`;
  if (diff === 0) return `今天 ${md}`;
  if (diff === 1) return `明天 ${md}`;
  return md;
});

function styleName(code: string) {
  return STYLE_NAMES[code] ?? code;
}

function studioLevelLabel(level: string) {
  return STUDIO_LEVELS[level] ?? level;
}

function cityLabel(code: string) {
  return CITY_NAMES[code] ?? cities.value.find((c) => c.code === code)?.name ?? code;
}

function money(cent: number) {
  return (cent / 100).toLocaleString('zh-CN');
}

function switchMode(m: 'photographer' | 'studio') {
  if (mode.value === m) return;
  mode.value = m;
  void loadList();
}

function onCategoryChange(e: { detail: { value: string | number } }) {
  categoryIndex.value = Number(e.detail.value);
  void loadList();
}

function onCityChange(e: { detail: { value: string | number } }) {
  cityIndex.value = Number(e.detail.value);
  void loadList();
}

function onDateChange(e: { detail: { value: string } }) {
  dateValue.value = e.detail.value;
  void loadList();
}

async function loadList() {
  loading.value = true;
  try {
    if (mode.value === 'studio') {
      // 服务商列表不按档期/品类/城市筛选：像逛店铺一样浏览
      studios.value = await listStudios({});
      return;
    }
    const res = await listPhotographers({
      cityCode: cities.value[cityIndex.value]?.code,
      categoryCode: categories.value[categoryIndex.value]?.code || undefined,
      availableDate: dateValue.value,
    });
    list.value = res.items;
  } finally {
    loading.value = false;
  }
}

function goDetail(id: string) {
  uni.navigateTo({ url: `/pages/photographer/detail?id=${id}` });
}

function goStudio(id: string) {
  uni.navigateTo({ url: `/pages/studio/detail?id=${id}` });
}

function goMe() {
  uni.navigateTo({ url: '/pages/me/index' });
}

onMounted(async () => {
  await ensureDevLogin();
  const home = await getHome();
  categories.value = [ALL_CATEGORY, ...home.categories];
  cities.value = home.cities;
  const hz = cities.value.findIndex((c) => c.code === '330100');
  if (hz >= 0) cityIndex.value = hz;
  await loadList();
});
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  padding: 0 $page-x 80rpx;
  background: $ground;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 104rpx;
}

.wordmark {
  font-size: 26rpx;
  font-weight: 700;
  letter-spacing: 0.28em;
  color: $ink;
}

.topbar-link {
  font-size: 26rpx;
  color: $ink-2;
}

/* 两条供给线切换：文字 + 下划线，不做胶囊 */
.mode-switch {
  display: flex;
  gap: 40rpx;
  padding: 8rpx 0 4rpx;
}

.mode-item {
  padding: 8rpx 0;
  border-bottom: 3rpx solid transparent;
}

.mode-item--on {
  border-bottom-color: $ink;
}

.mode-text {
  font-size: 28rpx;
  color: $ink-3;
}

.mode-item--on .mode-text {
  color: $ink;
  font-weight: 600;
}

.hero {
  padding: 32rpx 0 0;
}

.studio-head {
  padding: 40rpx 0 8rpx;
}

.studio-head-title {
  display: block;
  font-size: 52rpx;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.studio-head-desc {
  display: block;
  margin-top: 8rpx;
  font-size: 26rpx;
  color: $ink-2;
}

.hero-line {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-bottom: 8rpx;
}

.hero-plain {
  font-size: 52rpx;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: $ink;
}

.hero-key {
  font-size: 52rpx;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: $ink;
  background: rgba(217, 58, 43, 0.08);
  padding: 0 8rpx;
}

.hero-sep {
  font-size: 52rpx;
  color: $ink-3;
}

.result-meta {
  display: flex;
  align-items: baseline;
  gap: 8rpx;
  margin-top: 40rpx;
  padding-bottom: 16rpx;
  border-bottom: 1rpx solid $line;
}

.result-count {
  font-size: 32rpx;
  font-weight: 600;
  color: $ink;
}

.result-unit {
  font-size: 24rpx;
  color: $ink-2;
}

.feed {
  padding-top: 32rpx;
}

/* ---------- 摄影师卡片 ---------- */
.card {
  background: $surface;
  margin-bottom: 40rpx;
  border-radius: 2rpx;
}

.card-cover {
  width: 100%;
  height: 480rpx;
  display: block;
}

.card-cover--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  background: #ebe8e2;
}

.card-cover-empty {
  font-size: 24rpx;
  color: $ink-3;
}

.card-body {
  padding: 24rpx 24rpx 28rpx;
}

.card-row {
  display: flex;
  align-items: baseline;
  gap: 12rpx;
}

.card-name {
  font-size: 36rpx;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.card-level {
  font-size: 24rpx;
  font-weight: 600;
  color: $accent;
}

.card-styles {
  margin-top: 6rpx;
}

.style-item {
  font-size: 24rpx;
  color: $ink-2;
}

.card-cases {
  display: flex;
  align-items: baseline;
  gap: 10rpx;
  margin-top: 20rpx;
}

.case-label {
  font-size: 22rpx;
  color: $ink-3;
  flex-shrink: 0;
}

.case-tags {
  font-size: 24rpx;
  color: $ink-2;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.slotbar {
  display: flex;
  gap: 6rpx;
  margin-top: 24rpx;
}

.slot {
  flex: 1;
  height: 10rpx;
  background: #e6e2da;
}

.slot--available {
  background: $ink;
}

.slot--booked {
  background: #d3cec4;
}

.slot--unavailable {
  background: #b9b3a8;
}

.slot--tentative {
  background: $accent;
  opacity: 0.5;
}

.slot--unknown {
  background: #ece9e3;
}

/* ---------- 团队卡片 ---------- */
.studio-card {
  background: $surface;
  margin-bottom: 40rpx;
}

.studio-cover {
  width: 100%;
  height: 360rpx;
  display: block;
}

.studio-cover--empty {
  background: #ebe8e2;
}

.studio-body {
  padding: 24rpx;
}

.studio-head {
  display: flex;
  gap: 20rpx;
  align-items: center;
}

.studio-logo {
  width: 88rpx;
  height: 88rpx;
  flex-shrink: 0;
}

.studio-logo--empty {
  background: #ebe8e2;
}

.studio-title {
  flex: 1;
  min-width: 0;
}

.studio-name-row {
  display: flex;
  align-items: baseline;
  gap: 12rpx;
}

.studio-name {
  font-size: 36rpx;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.studio-level {
  font-size: 22rpx;
  font-weight: 600;
  color: $accent;
}

.studio-meta {
  display: block;
  margin-top: 4rpx;
  font-size: 24rpx;
  color: $ink-2;
}

.studio-config {
  display: flex;
  gap: 12rpx;
  margin-top: 20rpx;
}

.config-chip {
  font-size: 22rpx;
  color: $ink-2;
  padding: 6rpx 14rpx;
  background: $ground;
}

.studio-cases {
  display: flex;
  align-items: baseline;
  gap: 10rpx;
  margin-top: 18rpx;
}

.studio-price {
  display: flex;
  align-items: baseline;
  gap: 12rpx;
  margin-top: 20rpx;
}

.price-value {
  font-size: 40rpx;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.price-label {
  font-size: 22rpx;
  color: $ink-3;
}

.empty {
  padding: 120rpx 0;
  text-align: center;
}

.empty-text {
  font-size: 26rpx;
  color: $ink-3;
}
</style>
