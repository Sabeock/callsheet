<template>
  <view class="page">
    <view class="topbar">
      <text class="back" @tap="goBack">返回</text>
      <text class="title">我的</text>
      <text class="back" />
    </view>

    <view class="section" v-if="me">
      <text class="me-name">{{ me.nickname }}</text>
      <text class="me-meta">{{ me.roles.includes('photographer') ? '摄影师' : '客户' }}</text>
    </view>

    <view class="section">
      <text class="section-title">我的收藏</text>
      <view v-for="f in favorites" :key="f.id" class="row" @tap="goDetail(f.id)">
        <view class="row-left">
          <text class="row-title">{{ f.displayName }} <text class="fav-level">{{ f.level }}</text></text>
          <text class="row-sub">{{ f.styles.join(' · ') }}</text>
        </view>
        <text class="row-status">{{ f.acceptingOrders ? '接单中' : '暂停接单' }}</text>
      </view>
      <view v-if="favorites.length === 0" class="row-empty">
        <text class="row-sub">还没有收藏，看到喜欢的摄影师可以收藏起来</text>
      </view>
    </view>

    <view class="section">
      <text class="section-title">我的咨询</text>
      <view v-for="inq in inquiries" :key="inq.id" class="row">
        <view class="row-left">
          <text class="row-title">{{ inq.photographer?.displayName ?? '摄影师' }}</text>
          <text class="row-sub">{{ inq.description }}</text>
        </view>
        <text class="row-status">{{ statusText(inq.status) }}</text>
      </view>
      <view v-if="inquiries.length === 0" class="row-empty">
        <text class="row-sub">还没有咨询，去首页看看</text>
      </view>
    </view>

    <view class="section">
      <text class="section-title">摄影师</text>
      <view class="row" v-if="me?.photographer?.id" @tap="goWorkbench">
        <view class="row-left">
          <text class="row-title">进入工作台</text>
          <text class="row-sub">档期、咨询、报价设置</text>
        </view>
        <text class="row-status">{{ photographerStatusText(me.photographer.status) }}</text>
      </view>
      <view class="row" v-else @tap="goApply">
        <view class="row-left">
          <text class="row-title">申请入驻</text>
          <text class="row-sub">需要邀请码，提交后由平台审核</text>
        </view>
        <text class="row-status">›</text>
      </view>
    </view>

    <view class="section">
      <text class="section-title">团队</text>
      <view class="row" @tap="goStudio">
        <view class="row-left">
          <text class="row-title">{{ isStudioOwner ? '团队工作台' : '团队入驻' }}</text>
          <text class="row-sub">{{ isStudioOwner ? '成员、档期、团队报价' : '摄影团队、MCN 服务机构入驻' }}</text>
        </view>
        <text class="row-status">›</text>
      </view>
    </view>

    <!-- #ifdef H5 -->
    <view class="demo-box">
      <text class="demo-title">演示身份切换（仅 H5 预览）</text>
      <view class="demo-list">
        <text
          v-for="d in demoAccounts"
          :key="d.deviceId"
          :class="['demo-btn', isCurrent(d) ? 'demo-btn--on' : '']"
          @tap="switchDemo(d.deviceId)"
        >{{ d.label }}</text>
      </view>
      <text class="demo-note">切换后当前页面数据会刷新，用于预览不同角色能看到什么。</text>
    </view>
    <!-- #endif -->
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { ensureDevLogin, request } from '@/api/request';

interface Me {
  id: string;
  nickname: string;
  roles: string[];
  photographer: { id: string; status: string; displayName: string } | null;
}

const me = ref<Me | null>(null);
const inquiries = ref<Array<{ id: string; status: string; description: string; photographer?: { displayName: string } }>>([]);
const favorites = ref<
  Array<{ id: string; displayName: string; level: string; styles: string[]; acceptingOrders: boolean }>
>([]);

const STATUS: Record<string, string> = {
  submitted: '待回复',
  accepted: '已报价',
  declined: '已婉拒',
  expired: '已过期',
  converted: '已转服务单',
};

function statusText(s: string) {
  return STATUS[s] ?? s;
}

const PHOTOGRAPHER_STATUS: Record<string, string> = {
  pending: '审核中',
  approved: '已入驻',
  rejected: '未通过',
  suspended: '已暂停',
};

function photographerStatusText(s: string) {
  return PHOTOGRAPHER_STATUS[s] ?? s;
}

function goBack() {
  uni.navigateBack({ delta: 1 });
}

function goWorkbench() {
  uni.navigateTo({ url: '/pages/workbench/index' });
}

function goApply() {
  uni.navigateTo({ url: '/pages/apply/index' });
}

function goStudio() {
  if (isStudioOwner.value) {
    uni.navigateTo({ url: '/pages/studio/workbench' });
  } else {
    uni.navigateTo({ url: '/pages/studio/apply' });
  }
}

const isStudioOwner = computed(() => Boolean(me.value?.roles?.includes('studio_owner')));

async function switchDemo(deviceId: string) {
  const data = await request<{ token: string }>('/auth/dev-login', {
    method: 'POST',
    data: { deviceId } as unknown as Record<string, unknown>,
  });
  uni.setStorageSync('token', data.token);
  await load();
}

const demoAccounts = [
  { label: '客户', deviceId: 'demo-customer' },
  { label: '摄影师', deviceId: 'seed:22222222-2222-4222-8222-000000000001' },
  { label: '团队负责人', deviceId: 'studio-owner-1' },
];

function isCurrent(d: { deviceId: string }) {
  if (d.deviceId === 'studio-owner-1') return Boolean(me.value?.roles?.includes('studio_owner'));
  if (d.deviceId === 'demo-customer') {
    return !me.value?.photographer && !me.value?.roles?.includes('studio_owner');
  }
  return Boolean(me.value?.photographer);
}

function goDetail(id: string) {
  uni.navigateTo({ url: `/pages/photographer/detail?id=${id}` });
}

onShow(async () => {
  await load();
});

async function load() {
  await ensureDevLogin();
  me.value = await request<Me>('/auth/me');
  inquiries.value = await request('/inquiries?role=customer');
  try {
    favorites.value = await request('/favorites');
  } catch {
    favorites.value = [];
  }
}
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

.me-name {
  font-size: 40rpx;
  font-weight: 600;
}

.me-meta {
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

.row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 24rpx 0;
  border-bottom: 1rpx solid $line;
}

.row-left {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  margin-right: 16rpx;
}

.row-title {
  font-size: 28rpx;
}

.row-sub {
  font-size: 22rpx;
  color: $ink-3;
  margin-top: 4rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-status {
  font-size: 24rpx;
  color: $ink-2;
  flex-shrink: 0;
  white-space: nowrap;
}

.fav-level {
  font-size: 22rpx;
  color: $accent;
}

.row-empty {
  padding: 32rpx 0;
}

.dev-switch {
  margin-top: 60rpx;
  padding: 24rpx 0;
  text-align: center;
}

.dev-text {
  font-size: 22rpx;
  color: $ink-3;
}

.demo-box {
  margin-top: 64rpx;
  padding: 24rpx;
  background: $surface;
  border: 1rpx dashed $line;
}

.demo-title {
  display: block;
  font-size: 22rpx;
  color: $ink-3;
}

.demo-list {
  display: flex;
  gap: 12rpx;
  margin-top: 16rpx;
}

.demo-btn {
  flex: 1;
  text-align: center;
  padding: 14rpx 0;
  font-size: 24rpx;
  color: $ink-2;
  border: 1rpx solid $line;
}

.demo-btn--on {
  color: #fff;
  background: $ink;
  border-color: $ink;
}

.demo-note {
  display: block;
  margin-top: 14rpx;
  font-size: 20rpx;
  color: $ink-3;
  line-height: 1.5;
}
</style>
