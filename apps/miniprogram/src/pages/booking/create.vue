<template>
  <view class="page">
    <view class="topbar">
      <text class="back" @tap="goBack">返回</text>
      <text class="title">发起预约</text>
      <text class="back" />
    </view>

    <!-- 团队预约 -->
    <view class="section" v-if="studio">
      <text class="ph-name">{{ studio.name }}</text>
      <text class="ph-meta">{{ studioLevelLabel(studio.level) }} · {{ studio.headcount ?? '—' }} 人团队 · {{ studioCity }}</text>
    </view>

    <view class="section" v-if="studio && studio.members.length">
      <text class="section-title">指定摄影师（可选）</text>
      <view
        :class="['pkg', selectedPhotographerId === '' ? 'pkg--on' : '']"
        @tap="selectedPhotographerId = ''"
      >
        <view class="pkg-left">
          <text class="pkg-title">由团队安排</text>
          <text class="pkg-sub">负责人会根据档期和风格分配</text>
        </view>
      </view>
      <view
        v-for="m in studio.members"
        :key="m.photographerId"
        :class="['pkg', selectedPhotographerId === m.photographerId ? 'pkg--on' : '']"
        @tap="selectedPhotographerId = m.photographerId"
      >
        <view class="pkg-left">
          <text class="pkg-title">{{ m.displayName }}</text>
          <text class="pkg-sub">{{ levelTitle(m.level) }} · {{ m.styles.map(styleName).join(' · ') }}</text>
        </view>
        <text class="pkg-price num" v-if="m.rates.length">{{ money(m.rates[0].priceCent ?? 0) }} 起</text>
      </view>
    </view>

    <!-- 个人预约 -->
    <view class="section" v-else-if="photographer">
      <text class="ph-name">{{ photographer.displayName }}</text>
      <text class="ph-meta">{{ levelTitle(photographer.level) }} · 已核验</text>
    </view>

    <view class="section" v-if="!studio">
      <text class="section-title">选择服务</text>
      <view
        v-for="pkg in packages"
        :key="pkg.id"
        :class="['pkg', selectedId === pkg.id ? 'pkg--on' : '']"
        @tap="selectedId = pkg.id"
      >
        <view class="pkg-left">
          <text class="pkg-title">{{ pkg.title }}</text>
          <text class="pkg-sub" v-if="pkg.durationHours">{{ pkg.durationHours }} 小时</text>
        </view>
        <text class="pkg-price num">¥{{ money(pkg.priceCent) }}</text>
      </view>
      <view v-if="!packages.length" class="pkg-empty">
        <text class="pkg-sub">该摄影师未设置固定报价，提交后由对方报价</text>
      </view>
    </view>

    <view class="section">
      <text class="section-title">拍摄日期</text>
      <picker mode="date" :value="date" :start="minDate" @change="onDateChange">
        <text class="date-value num">{{ date }}</text>
      </picker>
    </view>

    <view class="section">
      <text class="section-title">需求说明</text>
      <textarea
        v-model="description"
        class="textarea"
        placeholder="拍摄内容、场地、交付要求、时间安排"
        maxlength="500"
      />
    </view>

    <view class="bottom-space" />
    <view class="bottom-bar">
      <view class="btn-primary" @tap="submit">{{ submitting ? '提交中…' : '提交预约' }}</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { ensureDevLogin, request } from '@/api/request';
import {
  getCities,
  getPhotographer,
  getStudioDetail,
  levelTitle,
  type City,
  type PhotographerDetail,
  type StudioDetail,
} from '@/api/index';

const photographer = ref<PhotographerDetail | null>(null);
const photographerId = ref('');
const selectedId = ref('');

const studio = ref<StudioDetail | null>(null);
const studioId = ref('');
const selectedPhotographerId = ref('');
const cities = ref<City[]>([]);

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

function styleName(code: string) {
  return STYLE_NAMES[code] ?? code;
}

function studioLevelLabel(l: string) {
  return STUDIO_LEVELS[l] ?? l;
}

const studioCity = computed(() => {
  const code = studio.value?.cityCode ?? '';
  return cities.value.find((c) => c.code === code)?.name ?? code;
});

const pad = (n: number) => String(n).padStart(2, '0');
const d = new Date(Date.now() + 86400000);
const date = ref(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
const minDate = (() => {
  const n = new Date();
  return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`;
})();

const description = ref('');
const submitting = ref(false);

const packages = computed(() => photographer.value?.packages ?? []);
const selectedPkg = computed(() => packages.value.find((p) => p.id === selectedId.value) ?? null);

function money(cent: number) {
  return (cent / 100).toLocaleString('zh-CN');
}

function onDateChange(e: { detail: { value: string } }) {
  date.value = e.detail.value;
}

function goBack() {
  uni.navigateBack({ delta: 1 });
}

async function submit() {
  if (submitting.value) return;
  if (!description.value.trim()) {
    uni.showToast({ title: '请填写需求说明', icon: 'none' });
    return;
  }

  submitting.value = true;
  try {
    if (studio.value) {
      // 团队预约：咨询进团队后台，由负责人接单后派给成员
      await request('/inquiries', {
        method: 'POST',
        data: {
          studioId: studio.value.id,
          ...(selectedPhotographerId.value
            ? { preferredPhotographerId: selectedPhotographerId.value }
            : {}),
          categoryCode: 'drama_still',
          cityCode: studio.value.cityCode,
          preferredDateFrom: date.value,
          preferredDateTo: date.value,
          description: description.value.trim(),
        },
      });
    } else {
      const pkg = selectedPkg.value;
      await request('/inquiries', {
        method: 'POST',
        data: {
          photographerId: photographerId.value,
          categoryCode: pkg?.categoryCode ?? 'artist_portrait',
          cityCode: photographer.value?.cityCode ?? '330100',
          preferredDateFrom: date.value,
          preferredDateTo: date.value,
          description: description.value.trim(),
          ...(pkg ? { budgetMinCent: pkg.priceCent, budgetMaxCent: pkg.priceCent } : {}),
        },
      });
    }
    uni.showToast({ title: studio.value ? '已提交给团队' : '已提交，等对方确认', icon: 'none' });
    setTimeout(() => uni.navigateBack({ delta: 1 }), 900);
  } finally {
    submitting.value = false;
  }
}

onLoad(async (options) => {
  studioId.value = (options?.studioId as string) ?? '';
  photographerId.value = (options?.id as string) ?? '';
  await ensureDevLogin();
  cities.value = await getCities().catch(() => [] as City[]);

  if (studioId.value) {
    studio.value = await getStudioDetail(studioId.value);
    return;
  }

  photographer.value = await getPhotographer(photographerId.value);
  const first = photographer.value.packages[0];
  if (first) selectedId.value = first.id;
});
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: $ground;
  padding: 0 $page-x 80rpx;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 104rpx;
}

.back {
  font-size: 26rpx;
  color: $ink-2;
  min-width: 80rpx;
}

.title {
  font-size: 30rpx;
  font-weight: 600;
}

.section {
  padding-top: 40rpx;
}

.ph-name {
  font-size: 40rpx;
  font-weight: 600;
}

.ph-meta {
  display: block;
  font-size: 24rpx;
  color: $ink-2;
  margin-top: 4rpx;
}

.section-title {
  display: block;
  font-size: 26rpx;
  color: $ink-2;
  padding-bottom: 16rpx;
  border-bottom: 1rpx solid $line;
}

.pkg {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 24rpx 16rpx;
  background: $surface;
  margin-top: 12rpx;
  border-left: 4rpx solid transparent;
}

.pkg--on {
  border-left-color: $accent;
}

.pkg-left {
  display: flex;
  flex-direction: column;
}

.pkg-title {
  font-size: 28rpx;
}

.pkg-sub {
  font-size: 22rpx;
  color: $ink-3;
  margin-top: 2rpx;
}

.pkg-price {
  font-size: 30rpx;
  font-weight: 600;
}

.pkg-empty {
  padding: 24rpx 0;
}

.date-value {
  display: block;
  margin-top: 16rpx;
  padding: 24rpx 16rpx;
  background: $surface;
  font-size: 30rpx;
}

.textarea {
  width: 100%;
  height: 220rpx;
  margin-top: 16rpx;
  padding: 20rpx 16rpx;
  background: $surface;
  font-size: 28rpx;
  line-height: 1.55;
}

.bottom-space {
  height: 160rpx;
}

.bottom-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 20rpx $page-x calc(20rpx + env(safe-area-inset-bottom));
  background: $surface;
  border-top: 1rpx solid $line;
}
</style>
