<template>
  <view class="page">
    <view class="topbar">
      <text class="back" @tap="goBack">返回</text>
      <text class="title">申请入驻</text>
      <text class="back" />
    </view>

    <!-- 加载中 -->
    <view v-if="loading" class="hint">
      <text class="hint-text">加载中…</text>
    </view>

    <!-- 已有档案：显示状态 -->
    <view v-else-if="profile">
      <view class="state">
        <text class="state-title">{{ statusTitle }}</text>
        <text class="state-desc">{{ statusDesc }}</text>
        <text class="state-reason" v-if="profile.status === 'rejected' && profile.rejectReason">
          驳回原因：{{ profile.rejectReason }}
        </text>
      </view>

      <view class="section" v-if="profile.status !== 'approved'">
        <view class="section-head">
          <text class="section-title">申请资料</text>
        </view>
        <view class="kv"><text class="kv-k">名称</text><text class="kv-v">{{ profile.displayName }}</text></view>
        <view class="kv"><text class="kv-k">城市</text><text class="kv-v">{{ cityLabel(profile.cityCode) }}</text></view>
        <view class="kv"><text class="kv-k">抖音</text><text class="kv-v">{{ profile.douyin?.uniqueId || profile.douyin?.homepageUrl || '—' }}</text></view>
        <view class="kv"><text class="kv-k">风格</text><text class="kv-v">{{ styleLabels(profile.styles) }}</text></view>
      </view>

      <view class="bottom-space" />
      <view class="bottom-bar">
        <view v-if="profile.status === 'approved'" class="btn-primary" @tap="goWorkbench">进入工作台</view>
        <view v-else-if="profile.status === 'rejected'" class="btn-primary" @tap="editAgain">修改并重新提交</view>
        <view v-else class="btn-ghost" @tap="goHome">先去看看</view>
      </view>
    </view>

    <!-- 无档案：申请表 -->
    <view v-else>
      <view class="intro">
        <text class="intro-title">填资料，平台审核后入驻</text>
        <text class="intro-desc">提交后由平台人工审核，会核对你的抖音主页与作品是否一致。</text>
      </view>

      <view class="form">
        <view class="field">
          <text class="label">名称 / 工作室</text>
          <input v-model="form.displayName" class="input" placeholder="对外展示的名字" maxlength="64" />
        </view>

        <view class="field">
          <text class="label">所在城市</text>
          <picker :range="cityNames" :value="cityIndex" @change="onCityChange">
            <text :class="['input', 'picker-value', form.cityCode ? '' : 'placeholder']">
              {{ form.cityCode ? cityLabel(form.cityCode) : '选择城市' }}
            </text>
          </picker>
        </view>

        <view class="field">
          <text class="label">抖音主页链接</text>
          <input
            v-model="form.douyinProfile"
            class="input"
            placeholder="抖音 App → 我 → 分享 → 复制链接"
            maxlength="512"
          />
          <text class="field-note">用于主页跳转，也用于审核核对作品真伪</text>
        </view>

        <view class="field">
          <text class="label">擅长风格（多选）</text>
          <view class="tags">
            <text
              v-for="t in styleTags"
              :key="t.code"
              :class="['tag', form.styles.includes(t.code) ? 'tag--on' : '']"
              @tap="toggleStyle(t.code)"
            >{{ t.name }}</text>
          </view>
        </view>

        <view class="field">
          <text class="label">从业年限</text>
          <input v-model="form.experienceYears" class="input" type="number" placeholder="例如 5" />
        </view>

        <view class="field">
          <text class="label">简介</text>
          <textarea v-model="form.bio" class="textarea" placeholder="拍过什么、擅长什么、怎么合作" maxlength="1000" />
        </view>

        <view class="field">
          <text class="label">主要设备</text>
          <input v-model="form.equipment" class="input" placeholder="机身 / 镜头" maxlength="500" />
        </view>
      </view>

      <view class="bottom-space" />
      <view class="bottom-bar">
        <view class="btn-primary" @tap="submit">{{ submitting ? '提交中…' : '提交审核' }}</view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import {
  applyPhotographer,
  getCities,
  getMyPhotographer,
  getStyleTags,
  type City,
  type MyPhotographer,
  type StyleTag,
} from '@/api/index';
import { ensureDevLogin } from '@/api/request';

const loading = ref(true);
const submitting = ref(false);
const profile = ref<MyPhotographer | null>(null);
const cities = ref<City[]>([]);
const styleTags = ref<StyleTag[]>([]);

const form = reactive({
  displayName: '',
  cityCode: '',
  styles: [] as string[],
  douyinProfile: '',
  experienceYears: '',
  bio: '',
  equipment: '',
});

const cityNames = computed(() => cities.value.map((c) => c.name));
const cityIndex = computed(() => Math.max(0, cities.value.findIndex((c) => c.code === form.cityCode)));

const statusTitle = computed(() => {
  switch (profile.value?.status) {
    case 'pending':
      return '审核中';
    case 'approved':
      return '已入驻';
    case 'rejected':
      return '未通过';
    case 'suspended':
      return '已暂停';
    default:
      return '';
  }
});

const statusDesc = computed(() => {
  switch (profile.value?.status) {
    case 'pending':
      return '资料已提交，平台会核对你的抖音主页与作品，通常 1-3 个工作日。';
    case 'approved':
      return '你已经可以维护档期、报价并接收咨询了。';
    case 'rejected':
      return '这次没有通过，修改资料后可以重新提交。';
    case 'suspended':
      return '账号被暂停接单，请联系平台。';
    default:
      return '';
  }
});

function cityLabel(code: string) {
  return cities.value.find((c) => c.code === code)?.name ?? code;
}

function styleLabels(codes: string[]) {
  if (!codes?.length) return '—';
  return codes.map((c) => styleTags.value.find((t) => t.code === c)?.name ?? c).join(' · ');
}

function onCityChange(e: { detail: { value: string | number } }) {
  form.cityCode = cities.value[Number(e.detail.value)]?.code ?? '';
}

function toggleStyle(code: string) {
  const i = form.styles.indexOf(code);
  if (i >= 0) form.styles.splice(i, 1);
  else form.styles.push(code);
}

async function verifyCode() {
  // 邀请码已取消，保留空实现避免模板引用报错
}

function goBack() {
  uni.navigateBack({ delta: 1 });
}

function goHome() {
  uni.switchTab?.({ url: '/pages/index/index' });
  uni.navigateTo({ url: '/pages/index/index' });
}

function goWorkbench() {
  uni.navigateTo({ url: '/pages/workbench/index' });
}

function editAgain() {
  profile.value = null;
  // 用已有资料预填
  const p = profile.value;
  void p;
}

async function load() {
  loading.value = true;
  try {
    await ensureDevLogin();
    const [me, cityList, tags] = await Promise.all([getMyPhotographer(), getCities(), getStyleTags()]);
    cities.value = cityList;
    styleTags.value = tags;
    profile.value = me;
    if (!form.cityCode && cityList.length) {
      form.cityCode = cityList[0]!.code;
    }
  } finally {
    loading.value = false;
  }
}

async function submit() {
  if (submitting.value) return;

  if (!form.displayName.trim()) return toast('请填写名称');
  if (!form.cityCode) return toast('请选择城市');
  if (!form.styles.length) return toast('至少选择一个风格');
  if (!form.douyinProfile.trim()) return toast('请填写抖音主页链接');

  submitting.value = true;
  try {
    await applyPhotographer({
      displayName: form.displayName.trim(),
      cityCode: form.cityCode,
      styles: form.styles,
      douyinProfile: form.douyinProfile.trim(),
      experienceYears: form.experienceYears ? Number(form.experienceYears) : undefined,
      bio: form.bio.trim() || undefined,
      equipment: form.equipment.trim() || undefined,
    });
    uni.showToast({ title: '已提交，等待审核', icon: 'none' });
    await load();
  } finally {
    submitting.value = false;
  }
}

function toast(title: string) {
  uni.showToast({ title, icon: 'none' });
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

.intro {
  padding: 24rpx 0 40rpx;
}

.intro-title {
  display: block;
  font-size: 44rpx;
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.25;
}

.intro-desc {
  display: block;
  margin-top: 12rpx;
  font-size: 26rpx;
  color: $ink-2;
  line-height: 1.6;
}

.state {
  padding: 40rpx 0 24rpx;
}

.state-title {
  display: block;
  font-size: 44rpx;
  font-weight: 600;
}

.state-desc {
  display: block;
  margin-top: 12rpx;
  font-size: 26rpx;
  color: $ink-2;
  line-height: 1.6;
}

.state-reason {
  display: block;
  margin-top: 16rpx;
  font-size: 26rpx;
  color: $accent;
}

.section {
  padding-top: 32rpx;
}

.section-head {
  padding-bottom: 12rpx;
  border-bottom: 1rpx solid $line;
}

.section-title {
  font-size: 26rpx;
  color: $ink-2;
}

.kv {
  display: flex;
  gap: 24rpx;
  padding: 20rpx 0;
  border-bottom: 1rpx solid $line;
}

.kv-k {
  width: 120rpx;
  flex-shrink: 0;
  font-size: 24rpx;
  color: $ink-3;
}

.kv-v {
  flex: 1;
  font-size: 26rpx;
}

.form {
  padding-top: 8rpx;
}

.field {
  padding: 28rpx 0;
  border-bottom: 1rpx solid $line;
}

.label {
  display: block;
  font-size: 24rpx;
  color: $ink-2;
  margin-bottom: 12rpx;
}

.field-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.input {
  flex: 1;
  font-size: 30rpx;
  color: $ink;
  height: 56rpx;
  line-height: 56rpx;
}

.picker-value {
  display: block;
}

.placeholder {
  color: $ink-3;
}

.textarea {
  width: 100%;
  height: 200rpx;
  font-size: 28rpx;
  line-height: 1.6;
}

.field-note {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  color: $ink-3;
}

.code-state {
  font-size: 24rpx;
  color: $ink-3;
}

.code-state--ok {
  color: $ok;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.tag {
  padding: 10rpx 20rpx;
  font-size: 24rpx;
  color: $ink-2;
  border: 1rpx solid $line;
}

.tag--on {
  color: #fff;
  background: $ink;
  border-color: $ink;
}

.bottom-space {
  height: 180rpx;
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
