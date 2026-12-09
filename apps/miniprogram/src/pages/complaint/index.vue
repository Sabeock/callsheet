<template>
  <view class="page">
    <view class="topbar">
      <text class="back" @tap="goBack">返回</text>
      <text class="title">投诉</text>
      <text class="back" />
    </view>

    <view class="intro">
      <text class="intro-title">反馈问题</text>
      <text class="intro-desc">
        投诉不会直接展示给摄影师。平台核实后，会视情况处理并告知结果。
        请尽量描述清楚时间、经过和诉求。
      </text>
    </view>

    <view class="section">
      <text class="section-title">问题类型</text>
      <view class="reasons">
        <text
          v-for="r in reasons"
          :key="r.code"
          :class="['reason', form.reasonCode === r.code ? 'reason--on' : '']"
          @tap="form.reasonCode = r.code"
        >{{ r.label }}</text>
      </view>
    </view>

    <view class="section">
      <text class="section-title">具体情况</text>
      <textarea
        v-model="form.description"
        class="textarea"
        placeholder="例如：约定 10 月 12 日交片，实际 10 月 26 日才收到，中间多次询问未回复。"
        maxlength="500"
      />
      <text class="counter num">{{ form.description.length }} / 500</text>
    </view>

    <view class="bottom-space" />
    <view class="bottom-bar">
      <view class="btn-primary" @tap="submit">{{ submitting ? '提交中…' : '提交投诉' }}</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { createComplaint } from '@/api/index';
import { ensureDevLogin } from '@/api/request';

const reasons = [
  { code: 'quality', label: '成片质量' },
  { code: 'no_show', label: '未按约到场' },
  { code: 'delay', label: '交付延迟' },
  { code: 'attitude', label: '沟通态度' },
  { code: 'copyright', label: '版权/盗图' },
  { code: 'fraud', label: '虚假信息' },
  { code: 'other', label: '其他' },
];

const photographerId = ref('');
const submitting = ref(false);
const form = reactive({
  reasonCode: 'quality',
  description: '',
});

function goBack() {
  uni.navigateBack({ delta: 1 });
}

async function submit() {
  if (submitting.value) return;
  if (!form.description.trim()) {
    uni.showToast({ title: '请填写具体情况', icon: 'none' });
    return;
  }
  submitting.value = true;
  try {
    await createComplaint({
      targetId: photographerId.value,
      reasonCode: form.reasonCode,
      description: form.description.trim(),
    });
    uni.showToast({ title: '已提交，平台会尽快核实', icon: 'none' });
    setTimeout(() => uni.navigateBack({ delta: 1 }), 1000);
  } finally {
    submitting.value = false;
  }
}

onLoad(async (options) => {
  photographerId.value = (options?.id as string) ?? '';
  await ensureDevLogin();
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

.intro {
  padding: 24rpx 0 32rpx;
}

.intro-title {
  display: block;
  font-size: 44rpx;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.intro-desc {
  display: block;
  margin-top: 12rpx;
  font-size: 26rpx;
  color: $ink-2;
  line-height: 1.6;
}

.section {
  padding-top: 32rpx;
}

.section-title {
  display: block;
  font-size: 26rpx;
  color: $ink-2;
  padding-bottom: 16rpx;
  border-bottom: 1rpx solid $line;
}

.reasons {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 20rpx;
}

.reason {
  padding: 12rpx 24rpx;
  font-size: 26rpx;
  color: $ink-2;
  border: 1rpx solid $line;
}

.reason--on {
  color: #fff;
  background: $ink;
  border-color: $ink;
}

.textarea {
  width: 100%;
  height: 260rpx;
  margin-top: 16rpx;
  padding: 20rpx 16rpx;
  background: $surface;
  font-size: 28rpx;
  line-height: 1.6;
}

.counter {
  display: block;
  margin-top: 8rpx;
  text-align: right;
  font-size: 22rpx;
  color: $ink-3;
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
