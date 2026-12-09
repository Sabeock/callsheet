<template>
  <view class="page">
    <view class="topbar">
      <text class="back" @tap="goBack">返回</text>
      <text class="title">团队工作台</text>
      <text class="back" />
    </view>

    <view v-if="loading" class="hint"><text class="hint-text">加载中…</text></view>

    <view v-else-if="!studio" class="state">
      <text class="state-title">你还没有团队</text>
      <text class="state-desc">先提交团队入驻申请，通过后可以在这里管理成员与报价。</text>
      <view class="btn-primary state-btn" @tap="goApply">去申请</view>
    </view>

    <template v-else>
      <!-- 身份 -->
      <view class="head">
        <view class="head-row">
          <image v-if="studio.logoUrl" :src="studio.logoUrl" mode="aspectFill" class="logo" />
          <view v-else class="logo logo--empty" />
          <view class="head-main">
            <view class="name-row">
              <text class="name">{{ studio.name }}</text>
              <text class="level">{{ studioLevelLabel(studio.level) }}</text>
            </view>
            <text class="meta">{{ statusLabel(studio.status) }} · {{ studio.headcount }} 人</text>
          </view>
        </view>
        <view class="link-row" @tap="goPublic">
          <text class="link-text">查看团队主页</text>
          <text class="link-arrow">›</text>
        </view>
      </view>

      <!-- 团队咨询 -->
      <view class="section">
        <view class="section-head">
          <text class="section-title">团队咨询</text>
          <text class="section-note num">{{ pendingInquiries.length }} 待处理</text>
        </view>

        <view v-for="inq in activeInquiries" :key="inq.id" class="inq">
          <view class="inq-top">
            <text class="inq-customer">{{ inq.customer.nickname ?? '客户' }}</text>
            <text class="inq-status">{{ inqStatusLabel(inq.status) }}</text>
          </view>
          <text class="inq-meta">
            指定 {{ inq.photographer.displayName }}
            <text v-if="inq.budgetMinCent"> · 预算 ¥{{ money(inq.budgetMinCent) }}<text v-if="inq.budgetMaxCent">-{{ money(inq.budgetMaxCent) }}</text></text>
            <text v-if="inq.preferredDateFrom"> · {{ inq.preferredDateFrom }}</text>
          </text>
          <text class="inq-desc">{{ inq.description }}</text>
          <view class="inq-actions" v-if="inq.status === 'submitted'">
            <view class="inq-btn inq-btn--primary" @tap="respond(inq.id, 'accept')">接单</view>
            <view class="inq-btn" @tap="respond(inq.id, 'decline')">婉拒</view>
          </view>
          <view class="inq-actions" v-else-if="inq.status === 'accepted'">
            <view class="inq-btn" @tap="assignTo(inq.id)">派给成员</view>
          </view>
        </view>

        <view v-if="activeInquiries.length === 0" class="empty">
          <text class="empty-text">暂无待处理咨询</text>
        </view>
      </view>

      <!-- 团队成员：档期和报价都在成员身上 -->
      <view class="section">
        <view class="section-head">
          <text class="section-title">团队成员</text>
          <text class="section-note num">{{ members.length }}</text>
        </view>

        <view v-for="m in members" :key="m.photographerId" class="member">
          <view class="member-main" @tap="goMember(m.photographerId)">
            <view class="member-left">
              <text class="member-name">{{ m.photographer?.displayName ?? '—' }}</text>
              <text class="member-sub">
                {{ levelTitle(m.photographer?.level) }} · 点进去管理档期和报价
              </text>
            </view>
            <text class="member-arrow">›</text>
          </view>
        </view>

        <view v-if="members.length === 0" class="empty">
          <text class="empty-text">还没有成员</text>
        </view>

        <text class="note">
          团队的档期和报价都挂在成员身上：客户看的是「这个摄影师哪天有空、多少钱」。
          新增成员请联系平台运营，一位摄影师只能属于一个团队。
        </text>
      </view>

      <!-- 团队规则：旗下摄影师共用，团队自己定 -->
      <view class="section">
        <view class="section-head">
          <text class="section-title">报价规则</text>
          <text class="section-note">旗下成员共用</text>
        </view>

        <view class="rule-edit">
          <view class="rule-row">
            <text class="rule-name">批量折扣</text>
            <view :class="['switch-mini', rules.showBulkDiscount ? 'switch-mini--on' : '']" @tap="rules.showBulkDiscount = !rules.showBulkDiscount">
              <text class="switch-mini-text">{{ rules.showBulkDiscount ? '展示' : '隐藏' }}</text>
            </view>
          </view>
          <view class="rule-line">
            <text class="rule-pre">满</text>
            <input v-model="rules.bulkMinPieces" class="rule-input num" type="number" placeholder="3" />
            <text class="rule-pre">条，</text>
            <input v-model="rules.bulkDiscount" class="rule-input num" type="digit" placeholder="9" />
            <text class="rule-pre">折</text>
          </view>
        </view>

        <view class="rule-edit">
          <view class="rule-row">
            <text class="rule-name">急单加价</text>
            <view :class="['switch-mini', rules.showRushSurcharge ? 'switch-mini--on' : '']" @tap="rules.showRushSurcharge = !rules.showRushSurcharge">
              <text class="switch-mini-text">{{ rules.showRushSurcharge ? '展示' : '隐藏' }}</text>
            </view>
          </view>
          <view class="rule-line">
            <text class="rule-pre">+</text>
            <input v-model="rules.rushSurcharge" class="rule-input num" type="digit" placeholder="10" />
            <text class="rule-pre">%（48 小时内出方案 / 出片）</text>
          </view>
        </view>

        <view class="rule-edit">
          <view class="rule-row">
            <text class="rule-name">群像加价</text>
            <view :class="['switch-mini', rules.showGroupSurcharge ? 'switch-mini--on' : '']" @tap="rules.showGroupSurcharge = !rules.showGroupSurcharge">
              <text class="switch-mini-text">{{ rules.showGroupSurcharge ? '展示' : '隐藏' }}</text>
            </view>
          </view>
          <view class="rule-line">
            <text class="rule-pre">满</text>
            <input v-model="rules.groupMinPersons" class="rule-input num" type="number" placeholder="3" />
            <text class="rule-pre">人，每多 1 人 +</text>
            <input v-model="rules.groupSurcharge" class="rule-input num" type="digit" placeholder="10" />
            <text class="rule-pre">%</text>
          </view>
        </view>

        <view class="btn-primary save-rules" @tap="saveRules">{{ savingRules ? '保存中…' : '保存规则' }}</view>
        <text class="note">
          留空表示不启用该规则。右侧开关控制客户是否看到这条规则——不需要展示的可以关掉。
        </text>
      </view>

      <view class="bottom-space" />
    </template>
  </view>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import {
  assignStudioInquiry,
  getMyStudio,
  levelTitle,
  listStudioInquiries,
  listStudioMembers,
  respondStudioInquiry,
  updateStudioRules,
  type MyStudio,
  type StudioInquiry,
  type StudioMemberRow,
} from '@/api/index';
import { ensureDevLogin } from '@/api/request';

const loading = ref(true);
const savingRules = ref(false);
const studio = ref<MyStudio | null>(null);
const members = ref<StudioMemberRow[]>([]);
const inquiries = ref<StudioInquiry[]>([]);

const pendingInquiries = computed(() =>
  inquiries.value.filter((i) => i.status === 'submitted'),
);

/** 进行中的单：待处理 + 已接单（已接单的可以派给成员） */
const activeInquiries = computed(() =>
  inquiries.value.filter((i) => ['submitted', 'accepted'].includes(i.status)),
);

const rules = reactive({
  bulkMinPieces: '',
  bulkDiscount: '',
  rushSurcharge: '',
  groupMinPersons: '',
  groupSurcharge: '',
  showBulkDiscount: true,
  showRushSurcharge: true,
  showGroupSurcharge: true,
});

const STUDIO_LEVELS: Record<string, string> = {
  brand: '品牌服务商',
  certified: '认证服务商',
  onboarding: '入驻团队',
};

const STATUS_LABELS: Record<string, string> = {
  pending: '审核中',
  approved: '已入驻',
  rejected: '未通过',
  suspended: '已暂停',
  hidden: '已下架',
  banned: '已封禁',
};

function studioLevelLabel(l: string) {
  return STUDIO_LEVELS[l] ?? l;
}

function statusLabel(s: string) {
  return STATUS_LABELS[s] ?? s;
}

const INQUIRY_STATUS: Record<string, string> = {
  submitted: '待处理',
  accepted: '已接单',
  declined: '已婉拒',
  expired: '已过期',
  converted: '已成单',
};

function inqStatusLabel(s: string) {
  return INQUIRY_STATUS[s] ?? s;
}

function money(cent: number) {
  return (cent / 100).toLocaleString('zh-CN');
}

async function respond(id: string, action: 'accept' | 'decline') {
  try {
    await respondStudioInquiry(id, action);
    uni.showToast({ title: action === 'accept' ? '已接单' : '已婉拒', icon: 'none' });
    await load();
  } catch {
    /* request 内部已提示 */
  }
}

function assignTo(inquiryId: string) {
  const list = members.value.filter((m) => m.photographer);
  if (list.length === 0) {
    uni.showToast({ title: '团队还没有成员', icon: 'none' });
    return;
  }
  uni.showActionSheet({
    itemList: list.map((m) => `${m.photographer?.displayName}（${levelTitle(m.photographer?.level)}）`),
    success: async (res) => {
      const member = list[res.tapIndex];
      if (!member) return;
      try {
        await assignStudioInquiry(inquiryId, member.photographerId);
        uni.showToast({ title: '已派给该成员', icon: 'none' });
        await load();
      } catch {
        /* request 内部已提示 */
      }
    },
  });
}

function fillRules(s: MyStudio) {
  rules.bulkMinPieces = s.bulkMinPieces ? String(s.bulkMinPieces) : '';
  rules.bulkDiscount = s.bulkDiscountRate
    ? String(Math.round(Number(s.bulkDiscountRate) * 100) / 10)
    : '';
  rules.rushSurcharge = s.rushSurchargeRate
    ? String(Math.round(Number(s.rushSurchargeRate) * 100))
    : '';
  rules.groupMinPersons = s.groupMinPersons ? String(s.groupMinPersons) : '';
  rules.groupSurcharge = s.groupSurchargeRate
    ? String(Math.round(Number(s.groupSurchargeRate) * 100))
    : '';
  rules.showBulkDiscount = s.showBulkDiscount ?? true;
  rules.showRushSurcharge = s.showRushSurcharge ?? true;
  rules.showGroupSurcharge = s.showGroupSurcharge ?? true;
}

async function saveRules() {
  if (savingRules.value) return;
  savingRules.value = true;
  try {
    const toNum = (v: string) => {
      const n = Number(v);
      return Number.isFinite(n) && n > 0 ? n : undefined;
    };
    await updateStudioRules({
      bulkMinPieces: toNum(rules.bulkMinPieces),
      bulkDiscountRate: rules.bulkDiscount ? Number(rules.bulkDiscount) / 10 : undefined,
      rushSurchargeRate: rules.rushSurcharge ? Number(rules.rushSurcharge) / 100 : undefined,
      groupMinPersons: toNum(rules.groupMinPersons),
      groupSurchargeRate: rules.groupSurcharge ? Number(rules.groupSurcharge) / 100 : undefined,
      showBulkDiscount: rules.showBulkDiscount,
      showRushSurcharge: rules.showRushSurcharge,
      showGroupSurcharge: rules.showGroupSurcharge,
    });
    uni.showToast({ title: '规则已保存', icon: 'none' });
    await load();
  } catch {
    /* request 内部已提示 */
  } finally {
    savingRules.value = false;
  }
}

function goBack() {
  uni.navigateBack({ delta: 1 });
}

function goApply() {
  uni.navigateTo({ url: '/pages/studio/apply' });
}

function goPublic() {
  uni.navigateTo({ url: `/pages/studio/detail?id=${studio.value?.slug ?? ''}` });
}

function goMember(photographerId: string) {
  uni.navigateTo({ url: `/pages/studio/member?id=${photographerId}` });
}

async function load() {
  loading.value = true;
  try {
    await ensureDevLogin();
    const me = await getMyStudio().catch(() => null);
    studio.value = me;
    if (!me) return;
    fillRules(me);
    const [memberRows, inquiryRows] = await Promise.all([
      listStudioMembers().catch(() => [] as StudioMemberRow[]),
      listStudioInquiries().catch(() => [] as StudioInquiry[]),
    ]);
    members.value = memberRows;
    inquiries.value = inquiryRows;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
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

.hint {
  padding: 120rpx 0;
  text-align: center;
}

.hint-text {
  font-size: 26rpx;
  color: $ink-3;
}

.state {
  padding: 60rpx 0;
}

.state-title {
  display: block;
  font-size: 40rpx;
  font-weight: 600;
}

.state-desc {
  display: block;
  margin-top: 12rpx;
  font-size: 26rpx;
  color: $ink-2;
  line-height: 1.6;
}

.state-btn {
  margin-top: 40rpx;
}

.head {
  padding: 24rpx 0 32rpx;
  border-bottom: 1rpx solid $line;
}

.head-row {
  display: flex;
  gap: 24rpx;
  align-items: center;
}

.logo {
  width: 96rpx;
  height: 96rpx;
  flex-shrink: 0;
}

.logo--empty {
  background: #e6e2da;
}

.head-main {
  flex: 1;
  min-width: 0;
}

.name-row {
  display: flex;
  align-items: baseline;
  gap: 12rpx;
}

.name {
  font-size: 40rpx;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.level {
  font-size: 22rpx;
  font-weight: 600;
  color: $accent;
}

.meta {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  color: $ink-2;
}

.link-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 24rpx;
  padding-top: 20rpx;
  border-top: 1rpx solid $line;
}

.link-text {
  font-size: 26rpx;
  color: $ink;
  text-decoration: underline;
}

.link-arrow {
  font-size: 30rpx;
  color: $ink-3;
}

.section {
  padding-top: 48rpx;
}

.section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding-bottom: 16rpx;
  border-bottom: 1rpx solid $line;
}

.section-title {
  font-size: 32rpx;
  font-weight: 600;
}

.section-note {
  font-size: 22rpx;
  color: $ink-3;
}

.member {
  border-bottom: 1rpx solid $line;
}

.inq {
  padding: 24rpx 0;
  border-bottom: 1rpx solid $line;
}

.inq-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}

.inq-customer {
  font-size: 28rpx;
  font-weight: 600;
}

.inq-status {
  font-size: 22rpx;
  color: $ink-3;
}

.inq-meta {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: $ink-3;
}

.inq-desc {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: $ink-2;
  line-height: 1.5;
}

.inq-actions {
  display: flex;
  gap: 12rpx;
  margin-top: 16rpx;
}

.inq-btn {
  padding: 12rpx 28rpx;
  font-size: 24rpx;
  color: $ink-2;
  border: 1rpx solid $line;
}

.inq-btn--primary {
  color: #fff;
  background: $ink;
  border-color: $ink;
}

.member-main {
  display: flex;
  align-items: center;
  padding: 24rpx 0;
}

.member-left {
  flex: 1;
  min-width: 0;
}

.member-name {
  display: block;
  font-size: 28rpx;
  font-weight: 600;
}

.member-sub {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: $ink-3;
}

.member-arrow {
  font-size: 32rpx;
  color: $ink-3;
}

.empty {
  padding: 40rpx 0;
  text-align: center;
}

.empty-text {
  font-size: 24rpx;
  color: $ink-3;
}

.note {
  display: block;
  margin-top: 20rpx;
  font-size: 22rpx;
  color: $ink-3;
  line-height: 1.6;
}

.rule-edit {
  padding: 24rpx 0;
  border-bottom: 1rpx solid $line;
}

.rule-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10rpx;
}

.rule-name {
  display: block;
  font-size: 26rpx;
  color: $ink-2;
}

.switch-mini {
  padding: 6rpx 16rpx;
  border: 1rpx solid $line;
}

.switch-mini--on {
  background: $ink;
  border-color: $ink;
}

.switch-mini-text {
  font-size: 20rpx;
  color: $ink-3;
}

.switch-mini--on .switch-mini-text {
  color: #fff;
}

.rule-line {
  display: flex;
  align-items: baseline;
  gap: 8rpx;
}

.rule-pre {
  font-size: 26rpx;
  color: $ink-2;
}

.rule-input {
  width: 100rpx;
  font-size: 32rpx;
  font-weight: 600;
  text-align: center;
  border-bottom: 1rpx solid $line;
  padding-bottom: 2rpx;
}

.save-rules {
  margin-top: 32rpx;
}

.bottom-space {
  height: 120rpx;
}
</style>
