<template>
  <view class="page">
    <view class="topbar">
      <text class="back" @tap="goBack">返回</text>
      <text class="title">团队入驻</text>
      <text class="back" />
    </view>

    <view v-if="loading" class="hint"><text class="hint-text">加载中…</text></view>

    <!-- 已提交：显示状态 -->
    <view v-else-if="existing" class="state-page">
      <text class="state-title">{{ statusTitle }}</text>
      <text class="state-desc">{{ statusDesc }}</text>
      <view class="state-card">
        <view class="kv"><text class="kv-k">团队</text><text class="kv-v">{{ existing.name }}</text></view>
        <view class="kv"><text class="kv-k">规模</text><text class="kv-v">{{ existing.headcount }} 人</text></view>
        <view class="kv">
          <text class="kv-k">成员</text>
          <text class="kv-v">{{ existing.members.length }} 人</text>
        </view>
      </view>
      <view class="btn-ghost state-btn" @tap="goHome">返回首页</view>
    </view>

    <!-- 表单 -->
    <template v-else>
      <!-- 进度：一条线 + 当前步骤名，不用大编号 -->
      <view class="progress">
        <view v-for="(s, i) in steps" :key="s.key" :class="['progress-seg', i <= step ? 'progress-seg--on' : '']" />
      </view>
      <view class="step-head">
        <text class="step-name">{{ steps[step].name }}</text>
        <text class="step-hint">{{ steps[step].hint }}</text>
      </view>

      <!-- 第一步：基础信息 -->
      <view v-if="step === 0" class="form">
        <view class="field">
          <text class="label">团队名称 <text class="required">必填</text></text>
          <input v-model="form.name" class="input" placeholder="对外展示的名字，如「清醒摇滚」" maxlength="64" />
        </view>

        <view class="field">
          <text class="label">英文名 / 简称</text>
          <input v-model="form.nameEn" class="input" placeholder="用于主页链接，可留空" maxlength="64" />
          <text class="field-note">主页地址会变成 /studios/你的英文名</text>
        </view>

        <view class="field">
          <text class="label">主运营城市 <text class="required">必填</text></text>
          <picker :range="cityNames" :value="cityIndex" @change="onCityChange">
            <text :class="['input', 'picker-value', form.cityCode ? '' : 'placeholder']">
              {{ form.cityCode ? cityLabel(form.cityCode) : '选择城市' }}
            </text>
          </picker>
        </view>

        <view class="field">
          <text class="label">成立年份</text>
          <input v-model="form.foundedYear" class="input" type="number" placeholder="例如 2019" />
        </view>

        <view class="field">
          <text class="label">一句话介绍 <text class="required">必填</text></text>
          <input v-model="form.tagline" class="input" placeholder="一句话说清你们是谁、服务谁" maxlength="60" />
          <text class="field-note">示例：抖音生态头部商拍团队，服务字节跳动、优酷</text>
        </view>

        <view class="field">
          <text class="label">团队简介</text>
          <textarea
            v-model="form.intro"
            class="textarea"
            placeholder="团队定位、擅长的项目类型、服务过哪些客户"
            maxlength="2000"
          />
        </view>

        <view class="field">
          <text class="label">团队 LOGO</text>
          <view class="upload-row">
            <image v-if="form.logoUrl" :src="form.logoUrl" mode="aspectFill" class="upload-img" @tap="pickImage('logoUrl')" />
            <view v-else class="upload-box" @tap="pickImage('logoUrl')">
              <text class="upload-plus">+</text>
              <text class="upload-tip">上传 LOGO</text>
            </view>
          </view>
        </view>

        <view class="field">
          <text class="label">封面图</text>
          <view class="upload-row">
            <image
              v-if="form.coverUrl"
              :src="form.coverUrl"
              mode="aspectFill"
              class="upload-cover"
              @tap="pickImage('coverUrl')"
            />
            <view v-else class="upload-box upload-box--wide" @tap="pickImage('coverUrl')">
              <text class="upload-plus">+</text>
              <text class="upload-tip">上传封面（建议 16:9）</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 第二步：团队配置 -->
      <view v-if="step === 1" class="form">
        <view class="field">
          <text class="label">团队总人数 <text class="required">必填</text></text>
          <input v-model="form.headcount" class="input" type="number" placeholder="例如 12" />
        </view>

        <view class="field">
          <text class="label">人员构成</text>
          <view class="count-grid">
            <view class="count-item">
              <text class="count-label">商务</text>
              <input v-model="form.businessCount" class="count-input" type="number" placeholder="0" />
            </view>
            <view class="count-item">
              <text class="count-label">执行</text>
              <input v-model="form.executionCount" class="count-input" type="number" placeholder="0" />
            </view>
            <view class="count-item">
              <text class="count-label">摄影</text>
              <input v-model="form.photographerCount" class="count-input" type="number" placeholder="0" />
            </view>
            <view class="count-item">
              <text class="count-label">后期</text>
              <input v-model="form.postCount" class="count-input" type="number" placeholder="0" />
            </view>
          </view>
          <text class="field-note">这是客户判断团队是否正规的第一眼，尽量填准</text>
        </view>

        <view class="field">
          <text class="label">服务类型 <text class="required">必填</text></text>
          <view class="tags">
            <text
              v-for="c in categories"
              :key="c.code"
              :class="['tag', form.categories.includes(c.code) ? 'tag--on' : '']"
              @tap="toggleItem('categories', c.code)"
            >{{ c.name }}</text>
          </view>
        </view>

        <view class="field">
          <text class="label">擅长风格 <text class="required">必填</text></text>
          <view class="tags">
            <text
              v-for="s in styles"
              :key="s.code"
              :class="['tag', form.styles.includes(s.code) ? 'tag--on' : '']"
              @tap="toggleItem('styles', s.code)"
            >{{ s.name }}</text>
          </view>
        </view>

        <view class="field">
          <text class="label">服务城市 <text class="required">必填</text></text>
          <view class="tags">
            <text
              v-for="c in cities"
              :key="c.code"
              :class="['tag', form.serviceCities.includes(c.code) ? 'tag--on' : '']"
              @tap="toggleItem('serviceCities', c.code)"
            >{{ c.name }}</text>
          </view>
        </view>

        <view class="field">
          <view class="switch-row" @tap="form.acceptsTravel = !form.acceptsTravel">
            <view>
              <text class="switch-label">接受外地项目</text>
              <text class="field-note">开启后主页显示「可出差，差旅另计」</text>
            </view>
            <text :class="['switch-text', form.acceptsTravel ? 'switch-text--on' : '']">
              {{ form.acceptsTravel ? '已开启' : '已关闭' }}
            </text>
          </view>
        </view>
      </view>

      <!-- 第三步：资质与对公 -->
      <view v-if="step === 2" class="form">
        <view class="field">
          <text class="label">公司主体名称 <text class="required">必填</text></text>
          <input v-model="form.legalName" class="input" placeholder="营业执照上的全称" maxlength="120" />
        </view>

        <view class="field">
          <text class="label">统一社会信用代码 <text class="required">必填</text></text>
          <input v-model="form.licenseNo" class="input" placeholder="18 位" maxlength="64" />
        </view>

        <view class="field">
          <text class="label">营业执照照片 <text class="required">必填</text></text>
          <view class="upload-row">
            <image
              v-if="form.licenseImageUrl"
              :src="form.licenseImageUrl"
              mode="aspectFill"
              class="upload-cover"
              @tap="pickImage('licenseImageUrl')"
            />
            <view v-else class="upload-box upload-box--wide" @tap="pickImage('licenseImageUrl')">
              <text class="upload-plus">+</text>
              <text class="upload-tip">上传营业执照（仅审核使用，不对外展示）</text>
            </view>
          </view>
        </view>

        <view class="field">
          <text class="label">可开票类型 <text class="required">必填</text></text>
          <view class="tags">
            <text
              :class="['tag', form.invoiceTypes.includes('normal') ? 'tag--on' : '']"
              @tap="toggleItem('invoiceTypes', 'normal')"
            >增值税普通发票</text>
            <text
              :class="['tag', form.invoiceTypes.includes('special') ? 'tag--on' : '']"
              @tap="toggleItem('invoiceTypes', 'special')"
            >增值税专用发票</text>
          </view>
        </view>

        <view class="field">
          <text class="label">开户行 <text class="required">必填</text></text>
          <input v-model="form.bankName" class="input" placeholder="例如 招商银行杭州分行" maxlength="120" />
        </view>

        <view class="field">
          <text class="label">对公账号 <text class="required">必填</text></text>
          <input v-model="form.bankAccount" class="input" placeholder="银行账号" maxlength="64" />
          <text class="field-note">账号加密存储，仅用于结算</text>
        </view>

        <view class="field">
          <text class="label">户名 <text class="required">必填</text></text>
          <input v-model="form.bankAccountName" class="input" placeholder="与营业执照主体一致" maxlength="120" />
        </view>
      </view>

      <!-- 第四步：合作方与提交 -->
      <view v-if="step === 3" class="form">
        <view class="field">
          <text class="label">合作方 / 客户</text>
          <text class="field-note" style="margin-bottom: 12rpx">
            例如「字节跳动」「优酷」「某艺人工作室」。这是团队最硬的背书，建议填 3 个以上。
          </text>
          <view class="partner-list">
            <view v-for="(p, i) in form.partners" :key="i" class="partner-item">
              <text class="partner-name">{{ p }}</text>
              <text class="partner-remove" @tap="removePartner(i)">移除</text>
            </view>
          </view>
          <view class="partner-add">
            <input v-model="partnerInput" class="partner-input" placeholder="输入合作方名称" @confirm="addPartner" />
            <text class="partner-add-btn" @tap="addPartner">添加</text>
          </view>
        </view>

        <view class="confirm">
          <text class="confirm-title">提交前确认</text>
          <view class="kv"><text class="kv-k">团队</text><text class="kv-v">{{ form.name || '—' }}</text></view>
          <view class="kv"><text class="kv-k">城市</text><text class="kv-v">{{ form.cityCode ? cityLabel(form.cityCode) : '—' }}</text></view>
          <view class="kv"><text class="kv-k">规模</text><text class="kv-v">{{ form.headcount || '—' }} 人</text></view>
          <view class="kv"><text class="kv-k">主体</text><text class="kv-v">{{ form.legalName || '—' }}</text></view>
          <view class="kv"><text class="kv-k">合作方</text><text class="kv-v">{{ form.partners.join('、') || '—' }}</text></view>
        </view>

        <text class="agree-note">
          提交后由平台人工审核，通常 1-3 个工作日。审核通过后团队主页即可上线，成员可加入团队。
        </text>
      </view>

      <view class="bottom-space" />
      <view class="bottom-bar">
        <view v-if="step > 0" class="btn-ghost nav-btn" @tap="prev">上一步</view>
        <view v-if="step < 3" class="btn-primary nav-btn" @tap="next">下一步</view>
        <view v-else class="btn-primary nav-btn" @tap="submit">{{ submitting ? '提交中…' : '提交审核' }}</view>
      </view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import {
  applyStudio,
  getCities,
  getMyStudio,
  getStyleTags,
  uploadImage,
  type Category,
  type City,
  type MyStudio,
  type StyleTag,
} from '@/api/index';
import { ensureDevLogin } from '@/api/request';
import { request } from '@/api/request';

const DRAFT_KEY = 'studio_apply_draft';

const steps = [
  { key: 'base', name: '基础信息', hint: '团队叫什么、在哪、做什么' },
  { key: 'team', name: '团队配置', hint: '有多少人、擅长什么' },
  { key: 'legal', name: '资质与对公', hint: '审核和结算需要' },
  { key: 'partner', name: '合作方与提交', hint: '最硬的背书' },
];

const loading = ref(true);
const submitting = ref(false);
const step = ref(0);
const existing = ref<MyStudio | null>(null);
const cities = ref<City[]>([]);
const categories = ref<Category[]>([]);
const styles = ref<StyleTag[]>([]);
const partnerInput = ref('');

const form = reactive({
  name: '',
  nameEn: '',
  logoUrl: '',
  coverUrl: '',
  cityCode: '',
  foundedYear: '',
  tagline: '',
  intro: '',
  headcount: '',
  businessCount: '',
  executionCount: '',
  photographerCount: '',
  postCount: '',
  categories: [] as string[],
  styles: [] as string[],
  serviceCities: [] as string[],
  acceptsTravel: true,
  legalName: '',
  licenseNo: '',
  licenseImageUrl: '',
  invoiceTypes: [] as string[],
  bankName: '',
  bankAccount: '',
  bankAccountName: '',
  partners: [] as string[],
});

const cityNames = computed(() => cities.value.map((c) => c.name));
const cityIndex = computed(() => Math.max(0, cities.value.findIndex((c) => c.code === form.cityCode)));

const statusTitle = computed(() => {
  const map: Record<string, string> = {
    pending: '审核中',
    approved: '已入驻',
    rejected: '未通过',
    suspended: '已暂停',
  };
  return map[existing.value?.status ?? ''] ?? '';
});

const statusDesc = computed(() => {
  const map: Record<string, string> = {
    pending: '资料已提交，平台会核对资质与合作案例，通常 1-3 个工作日。',
    approved: '团队主页已上线，可以添加成员、维护档期和报价了。',
    rejected: '这次没有通过，请联系平台了解原因后重新提交。',
    suspended: '团队暂时被暂停，请联系平台。',
  };
  return map[existing.value?.status ?? ''] ?? '';
});

function cityLabel(code: string) {
  return cities.value.find((c) => c.code === code)?.name ?? code;
}

function onCityChange(e: { detail: { value: string | number } }) {
  form.cityCode = cities.value[Number(e.detail.value)]?.code ?? '';
}

function toggleItem(key: 'categories' | 'styles' | 'serviceCities' | 'invoiceTypes', code: string) {
  const arr = form[key];
  const i = arr.indexOf(code);
  if (i >= 0) arr.splice(i, 1);
  else arr.push(code);
}

function addPartner() {
  const v = partnerInput.value.trim();
  if (!v) return;
  if (!form.partners.includes(v)) form.partners.push(v);
  partnerInput.value = '';
}

function removePartner(i: number) {
  form.partners.splice(i, 1);
}

function toast(title: string) {
  uni.showToast({ title, icon: 'none' });
}

function saveDraft() {
  try {
    uni.setStorageSync(DRAFT_KEY, JSON.stringify(form));
  } catch {
    /* 忽略 */
  }
}

function loadDraft() {
  try {
    const raw = uni.getStorageSync(DRAFT_KEY);
    if (raw) Object.assign(form, JSON.parse(raw));
  } catch {
    /* 忽略 */
  }
}

async function pickImage(field: 'logoUrl' | 'coverUrl' | 'licenseImageUrl') {
  uni.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    success: async (res) => {
      const path = (res.tempFilePaths as string[])[0];
      if (!path) return;
      uni.showLoading({ title: '上传中' });
      try {
        const out = await uploadImage(path);
        form[field] = out.url;
        saveDraft();
      } catch {
        toast('上传失败');
      } finally {
        uni.hideLoading();
      }
    },
  });
}

function validateStep(): string | null {
  if (step.value === 0) {
    if (!form.name.trim()) return '请填写团队名称';
    if (!form.cityCode) return '请选择主运营城市';
    if (!form.tagline.trim()) return '请填写一句话介绍';
  }
  if (step.value === 1) {
    if (!form.headcount) return '请填写团队总人数';
    if (!form.categories.length) return '至少选择一个服务类型';
    if (!form.styles.length) return '至少选择一个擅长风格';
    if (!form.serviceCities.length) return '至少选择一个服务城市';
  }
  if (step.value === 2) {
    if (!form.legalName.trim()) return '请填写公司主体名称';
    if (!form.licenseNo.trim()) return '请填写统一社会信用代码';
    if (!form.licenseImageUrl) return '请上传营业执照照片';
    if (!form.invoiceTypes.length) return '请选择可开票类型';
    if (!form.bankName.trim()) return '请填写开户行';
    if (!form.bankAccount.trim()) return '请填写对公账号';
    if (!form.bankAccountName.trim()) return '请填写户名';
  }
  return null;
}

function next() {
  const err = validateStep();
  if (err) return toast(err);
  saveDraft();
  step.value = Math.min(3, step.value + 1);
}

function prev() {
  saveDraft();
  step.value = Math.max(0, step.value - 1);
}

async function submit() {
  if (submitting.value) return;
  submitting.value = true;
  try {
    await applyStudio({
      name: form.name.trim(),
      nameEn: form.nameEn.trim() || undefined,
      logoUrl: form.logoUrl || undefined,
      coverUrl: form.coverUrl || undefined,
      cityCode: form.cityCode,
      foundedYear: form.foundedYear ? Number(form.foundedYear) : undefined,
      tagline: form.tagline.trim(),
      intro: form.intro.trim() || undefined,
      headcount: Number(form.headcount),
      businessCount: form.businessCount ? Number(form.businessCount) : undefined,
      executionCount: form.executionCount ? Number(form.executionCount) : undefined,
      photographerCount: form.photographerCount ? Number(form.photographerCount) : undefined,
      postCount: form.postCount ? Number(form.postCount) : undefined,
      categories: form.categories,
      styles: form.styles,
      serviceCities: form.serviceCities,
      acceptsTravel: form.acceptsTravel,
      legalName: form.legalName.trim(),
      licenseNo: form.licenseNo.trim(),
      licenseImageUrl: form.licenseImageUrl,
      invoiceTypes: form.invoiceTypes,
      bankName: form.bankName.trim(),
      bankAccount: form.bankAccount.trim(),
      bankAccountName: form.bankAccountName.trim(),
      partners: form.partners,
    });
    try {
      uni.removeStorageSync(DRAFT_KEY);
    } catch {
      /* 忽略 */
    }
    uni.showToast({ title: '已提交，等待审核', icon: 'none' });
    await load();
  } finally {
    submitting.value = false;
  }
}

function goBack() {
  uni.navigateBack({ delta: 1 });
}

function goHome() {
  uni.reLaunch({ url: '/pages/index/index' });
}

async function load() {
  loading.value = true;
  try {
    await ensureDevLogin();
    const [cityList, catRes, styleList, myStudio] = await Promise.all([
      getCities(),
      request<Category[]>('/discovery/categories'),
      getStyleTags(),
      getMyStudio().catch(() => null),
    ]);
    cities.value = cityList;
    categories.value = catRes;
    styles.value = styleList;
    existing.value = myStudio;
    if (!myStudio) loadDraft();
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

/* 进度：四段线，当前及之前填充墨黑 */
.progress {
  display: flex;
  gap: 6rpx;
  margin-top: 8rpx;
}

.progress-seg {
  flex: 1;
  height: 6rpx;
  background: $line;
}

.progress-seg--on {
  background: $ink;
}

.step-head {
  padding: 24rpx 0 8rpx;
}

.step-name {
  display: block;
  font-size: 44rpx;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.step-hint {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  color: $ink-2;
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

.required {
  font-size: 20rpx;
  color: $accent;
}

.input {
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
  line-height: 1.5;
}

.upload-row {
  margin-top: 4rpx;
}

.upload-box {
  width: 200rpx;
  height: 200rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: $surface;
  border: 1rpx dashed $line;
}

.upload-box--wide {
  width: 100%;
  height: 200rpx;
}

.upload-plus {
  font-size: 48rpx;
  color: $ink-3;
  line-height: 1;
}

.upload-tip {
  margin-top: 8rpx;
  font-size: 22rpx;
  color: $ink-3;
}

.upload-img {
  width: 200rpx;
  height: 200rpx;
}

.upload-cover {
  width: 100%;
  height: 260rpx;
}

.count-grid {
  display: flex;
  gap: 12rpx;
}

.count-item {
  flex: 1;
  background: $surface;
  padding: 16rpx;
}

.count-label {
  display: block;
  font-size: 22rpx;
  color: $ink-3;
}

.count-input {
  margin-top: 6rpx;
  font-size: 30rpx;
  height: 48rpx;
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

.switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.switch-label {
  display: block;
  font-size: 28rpx;
}

.switch-text {
  font-size: 24rpx;
  color: $ink-3;
}

.switch-text--on {
  color: $ink;
  font-weight: 600;
}

.partner-list {
  margin-top: 8rpx;
}

.partner-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16rpx 0;
  border-bottom: 1rpx solid $line;
}

.partner-name {
  font-size: 28rpx;
}

.partner-remove {
  font-size: 22rpx;
  color: $ink-3;
}

.partner-add {
  display: flex;
  gap: 16rpx;
  margin-top: 16rpx;
}

.partner-input {
  flex: 1;
  height: 72rpx;
  padding: 0 16rpx;
  background: $surface;
  font-size: 26rpx;
}

.partner-add-btn {
  padding: 0 28rpx;
  height: 72rpx;
  line-height: 72rpx;
  font-size: 26rpx;
  color: #fff;
  background: $ink;
}

.confirm {
  margin-top: 40rpx;
  padding: 24rpx;
  background: $surface;
}

.confirm-title {
  display: block;
  font-size: 26rpx;
  color: $ink-2;
  padding-bottom: 12rpx;
  border-bottom: 1rpx solid $line;
  margin-bottom: 8rpx;
}

.kv {
  display: flex;
  gap: 24rpx;
  padding: 12rpx 0;
}

.kv-k {
  width: 100rpx;
  flex-shrink: 0;
  font-size: 24rpx;
  color: $ink-3;
}

.kv-v {
  flex: 1;
  font-size: 26rpx;
}

.agree-note {
  display: block;
  margin-top: 24rpx;
  font-size: 22rpx;
  color: $ink-3;
  line-height: 1.6;
}

.state-page {
  padding: 60rpx 0;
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

.state-card {
  margin-top: 40rpx;
  padding: 8rpx 24rpx;
  background: $surface;
}

.state-btn {
  margin-top: 40rpx;
}

.bottom-space {
  height: 180rpx;
}

.bottom-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  gap: 16rpx;
  padding: 20rpx $page-x calc(20rpx + env(safe-area-inset-bottom));
  background: $surface;
  border-top: 1rpx solid $line;
}

.nav-btn {
  flex: 1;
}
</style>
