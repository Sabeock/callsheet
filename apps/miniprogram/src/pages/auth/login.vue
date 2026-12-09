<template>
  <view class="page">
    <view class="brand">
      <text class="wordmark">CALLSHEET</text>
      <text class="brand-sub">通告</text>
    </view>

    <view class="head">
      <text class="title">登录 / 注册</text>
      <text class="desc">手机号登录，未注册会自动创建账号。</text>
    </view>

    <view class="form">
      <view class="field">
        <text class="label">手机号</text>
        <input
          v-model="phone"
          class="input num"
          type="number"
          maxlength="11"
          placeholder="请输入手机号"
        />
      </view>

      <view class="field">
        <text class="label">验证码</text>
        <view class="code-row">
          <input
            v-model="code"
            class="input num code-input"
            type="number"
            maxlength="6"
            placeholder="6 位验证码"
          />
          <text :class="['code-btn', countdown > 0 ? 'code-btn--disabled' : '']" @tap="sendCode">
            {{ countdown > 0 ? `${countdown}s` : '获取验证码' }}
          </text>
        </view>
      </view>
    </view>

    <view class="agreement" @tap="agreed = !agreed">
      <view :class="['checkbox', agreed ? 'checkbox--on' : '']">
        <text v-if="agreed" class="checkbox-tick">✓</text>
      </view>
      <text class="agreement-text">
        我已阅读并同意<text class="agreement-link" @tap.stop="openTerms('agreement')">《用户协议》</text>
        和<text class="agreement-link" @tap.stop="openTerms('privacy')">《隐私政策》</text>
      </text>
    </view>

    <view :class="['btn-primary', 'login-btn', submitting ? 'login-btn--loading' : '']" @tap="login">
      {{ submitting ? '登录中…' : '登录' }}
    </view>

    <!-- #ifdef H5 -->
    <view class="demo">
      <text class="demo-title">演示账号（仅 H5）</text>
      <view class="demo-list">
        <text
          v-for="d in demoAccounts"
          :key="d.deviceId"
          class="demo-btn"
          @tap="demoLogin(d.deviceId)"
        >{{ d.label }}</text>
      </view>
      <text class="demo-note">开发环境未接短信服务商，验证码固定为 123456。</text>
    </view>
    <!-- #endif -->

    <view class="beian" @tap="openBeian">
      <text class="beian-text">浙ICP备2026092695号</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { onUnmounted, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { request } from '@/api/request';

const phone = ref('');
const code = ref('');
const agreed = ref(false);
const submitting = ref(false);
const countdown = ref(0);
let timer: ReturnType<typeof setInterval> | null = null;

const demoAccounts = [
  { label: '客户', deviceId: 'demo-customer' },
  { label: '摄影师', deviceId: 'seed:22222222-2222-4222-8222-000000000001' },
  { label: '团队负责人', deviceId: 'studio-owner-1' },
];

function toast(title: string) {
  uni.showToast({ title, icon: 'none' });
}

function startCountdown() {
  countdown.value = 60;
  if (timer) clearInterval(timer);
  timer = setInterval(() => {
    countdown.value -= 1;
    if (countdown.value <= 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  }, 1000);
}

async function sendCode() {
  if (countdown.value > 0) return;
  if (!/^1[3-9]\d{9}$/.test(phone.value)) return toast('请输入正确的手机号');
  try {
    const res = await request<{ sent: boolean; devCode?: string }>('/auth/sms-code', {
      method: 'POST',
      data: { phone: phone.value },
    });
    startCountdown();
    if (res.devCode) {
      code.value = res.devCode;
      toast('验证码已填入（开发环境）');
    } else {
      toast('验证码已发送');
    }
  } catch {
    /* request 内部已提示 */
  }
}

async function login() {
  if (submitting.value) return;
  if (!/^1[3-9]\d{9}$/.test(phone.value)) return toast('请输入正确的手机号');
  if (!code.value) return toast('请输入验证码');
  if (!agreed.value) return toast('请先阅读并同意用户协议');

  submitting.value = true;
  try {
    const res = await request<{ token: string; isNew: boolean }>('/auth/sms-login', {
      method: 'POST',
      data: { phone: phone.value, code: code.value, agreed: true },
    });
    uni.setStorageSync('token', res.token);
    toast(res.isNew ? '欢迎加入' : '欢迎回来');
    setTimeout(() => uni.reLaunch({ url: '/pages/index/index' }), 600);
  } catch {
    /* request 内部已提示 */
  } finally {
    submitting.value = false;
  }
}

async function demoLogin(deviceId: string) {
  try {
    const res = await request<{ token: string }>('/auth/dev-login', {
      method: 'POST',
      data: { deviceId },
    });
    uni.setStorageSync('token', res.token);
    uni.reLaunch({ url: '/pages/index/index' });
  } catch {
    /* request 内部已提示 */
  }
}

function openTerms(kind: 'agreement' | 'privacy') {
  const titles = { agreement: '用户协议', privacy: '隐私政策' };
  uni.showModal({
    title: titles[kind],
    content:
      kind === 'agreement'
        ? 'CALLSHEET 通告为摄影服务提供信息展示与撮合服务。平台不直接提供拍摄服务，交易双方应遵守平台规则与合同约定。'
        : '我们仅收集提供服务所必需的信息（手机号、工作资料、作品）。手机号加密存储，不会向第三方出售。',
    showCancel: false,
    confirmText: '我知道了',
  });
}

function openBeian() {
  // #ifdef H5
  window.open('https://beian.miit.gov.cn/', '_blank');
  // #endif
  // #ifndef H5
  uni.setClipboardData({ data: '浙ICP备2026092695号' });
  // #endif
}

onUnmounted(() => {
  if (timer) clearInterval(timer);
});

// 已有登录态直接进首页
onLoad(() => {
  const token = uni.getStorageSync('token');
  if (token) uni.reLaunch({ url: '/pages/index/index' });
});
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: $ground;
  padding: 0 $page-x;
}

.brand {
  display: flex;
  align-items: baseline;
  gap: 12rpx;
  padding-top: 120rpx;
}

.wordmark {
  font-size: 26rpx;
  font-weight: 700;
  letter-spacing: 0.28em;
}

.brand-sub {
  font-size: 22rpx;
  color: $ink-3;
  letter-spacing: 0.1em;
}

.head {
  padding: 56rpx 0 24rpx;
}

.title {
  display: block;
  font-size: 52rpx;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.desc {
  display: block;
  margin-top: 12rpx;
  font-size: 26rpx;
  color: $ink-2;
}

.form {
  padding-top: 16rpx;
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

.input {
  height: 60rpx;
  font-size: 32rpx;
}

.code-row {
  display: flex;
  align-items: center;
  gap: 24rpx;
}

.code-input {
  flex: 1;
  min-width: 0;
}

.code-btn {
  font-size: 26rpx;
  color: $ink;
  text-decoration: underline;
  padding: 8rpx 0;
  flex-shrink: 0;
}

.code-btn--disabled {
  color: $ink-3;
  text-decoration: none;
}

.agreement {
  display: flex;
  align-items: flex-start;
  gap: 16rpx;
  margin-top: 40rpx;
}

.checkbox {
  width: 32rpx;
  height: 32rpx;
  border: 1rpx solid $line;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 2rpx;
}

.checkbox--on {
  background: $ink;
  border-color: $ink;
}

.checkbox-tick {
  font-size: 22rpx;
  color: #fff;
  line-height: 1;
}

.agreement-text {
  flex: 1;
  font-size: 22rpx;
  color: $ink-3;
  line-height: 1.6;
}

.agreement-link {
  color: $ink;
  text-decoration: underline;
}

.login-btn {
  margin-top: 48rpx;
  width: 100%;
}

.login-btn--loading {
  opacity: 0.6;
}

.demo {
  margin-top: 80rpx;
  padding: 24rpx;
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
  padding: 16rpx 0;
  font-size: 24rpx;
  color: $ink-2;
  border: 1rpx solid $line;
}

.demo-note {
  display: block;
  margin-top: 14rpx;
  font-size: 20rpx;
  color: $ink-3;
}

.beian {
  padding: 60rpx 0 40rpx;
  text-align: center;
}

.beian-text {
  font-size: 20rpx;
  color: $ink-3;
}
</style>
