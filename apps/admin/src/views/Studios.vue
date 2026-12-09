<template>
  <div>
    <div class="toolbar">
      <div>
        <h2 class="page-title">团队 / 服务商</h2>
        <p class="page-desc">审核资质、定身份，通过后团队主页上线。</p>
      </div>
      <el-radio-group v-model="statusFilter" @change="load">
        <el-radio-button value="pending">待审核</el-radio-button>
        <el-radio-button value="approved">已入驻</el-radio-button>
        <el-radio-button value="rejected">已驳回</el-radio-button>
        <el-radio-button value="">全部</el-radio-button>
      </el-radio-group>
    </div>

    <el-table :data="rows" v-loading="loading" style="width: 100%">
      <el-table-column label="团队" min-width="220">
        <template #default="{ row }">
          <div class="cell-name">{{ row.name }}</div>
          <div class="cell-sub">{{ row.tagline ?? '—' }}</div>
        </template>
      </el-table-column>

      <el-table-column label="身份" width="120">
        <template #default="{ row }">
          <el-tag size="small" :type="levelType(row.level)">{{ levelLabel(row.level) }}</el-tag>
        </template>
      </el-table-column>

      <el-table-column label="状态" width="96">
        <template #default="{ row }">
          <el-tag size="small" :type="statusType(row.status)">{{ statusLabel(row.status) }}</el-tag>
        </template>
      </el-table-column>

      <el-table-column label="规模" width="120">
        <template #default="{ row }">
          <span class="num">{{ row.headcount ?? '—' }} 人</span>
          <div class="cell-sub">
            商务 {{ row.businessCount ?? 0 }} · 摄影 {{ row.photographerCount ?? 0 }}
          </div>
        </template>
      </el-table-column>

      <el-table-column label="资质" min-width="180">
        <template #default="{ row }">
          <div class="cell-sub">{{ row.legalName ?? '未填' }}</div>
          <div class="cell-sub num">{{ row.licenseNo ?? '' }}</div>
        </template>
      </el-table-column>

      <el-table-column label="操作" width="260" fixed="right">
        <template #default="{ row }">
          <el-button size="small" @click="openDetail(row)">详情</el-button>
          <template v-if="row.status === 'pending'">
            <el-button size="small" type="primary" @click="openApprove(row)">通过并定身份</el-button>
            <el-button size="small" @click="openReject(row)">驳回</el-button>
          </template>
          <template v-else-if="row.status === 'approved'">
            <el-button size="small" @click="openLevel(row)">调身份</el-button>
          </template>
        </template>
      </el-table-column>
    </el-table>

    <!-- 详情 -->
    <el-drawer v-model="detailVisible" :title="current?.name" size="560px">
      <template v-if="current">
        <div class="detail-section">
          <div class="detail-title">基础信息</div>
          <div class="detail-row"><span class="dk">城市</span><span>{{ current.cityCode }}</span></div>
          <div class="detail-row"><span class="dk">成立</span><span>{{ current.foundedYear ?? '—' }}</span></div>
          <div class="detail-row"><span class="dk">规模</span><span>{{ current.headcount }} 人</span></div>
          <div class="detail-row">
            <span class="dk">分工</span>
            <span>
              商务 {{ current.businessCount ?? 0 }} · 执行 {{ current.executionCount ?? 0 }} ·
              摄影 {{ current.photographerCount ?? 0 }} · 后期 {{ current.postCount ?? 0 }}
            </span>
          </div>
          <div class="detail-row"><span class="dk">简介</span><span class="detail-text">{{ current.intro ?? '—' }}</span></div>
          <div class="detail-row"><span class="dk">合作方</span><span>{{ current.partners.join('、') || '—' }}</span></div>
        </div>

        <div class="detail-section">
          <div class="detail-title">资质与对公</div>
          <div class="detail-row"><span class="dk">主体</span><span>{{ current.legalName ?? '—' }}</span></div>
          <div class="detail-row"><span class="dk">信用代码</span><span class="num">{{ current.licenseNo ?? '—' }}</span></div>
          <div class="detail-row"><span class="dk">开户行</span><span>{{ current.bankName ?? '—' }}</span></div>
          <div class="detail-row"><span class="dk">户名</span><span>{{ current.bankAccountName ?? '—' }}</span></div>
          <div class="detail-row">
            <span class="dk">开票</span>
            <span>{{ current.invoiceTypes.join('、') || '—' }}</span>
          </div>
          <div v-if="current.licenseImageUrl" class="license">
            <div class="detail-title">营业执照</div>
            <img :src="current.licenseImageUrl" class="license-img" />
          </div>
        </div>
      </template>
    </el-drawer>

    <!-- 通过并定身份 -->
    <el-dialog v-model="approveVisible" title="通过并确定身份" width="440px">
      <div class="dialog-row">
        <div class="dialog-label">团队</div>
        <div>{{ current?.name }}</div>
      </div>
      <div class="dialog-row">
        <div class="dialog-label">身份</div>
        <el-radio-group v-model="approveLevel">
          <el-radio-button value="brand">品牌服务商</el-radio-button>
          <el-radio-button value="certified">认证服务商</el-radio-button>
          <el-radio-button value="onboarding">入驻团队</el-radio-button>
        </el-radio-group>
      </div>
      <div class="dialog-note">
        品牌服务商：平台主推，深度合作；认证服务商：通过资质审核；入驻团队：观察期。
        身份影响首页排序权重。
      </div>
      <template #footer>
        <el-button @click="approveVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="doApprove">通过</el-button>
      </template>
    </el-dialog>

    <!-- 驳回 -->
    <el-dialog v-model="rejectVisible" title="驳回入驻申请" width="440px">
      <div class="dialog-row">
        <div class="dialog-label">原因</div>
        <el-input v-model="rejectReason" type="textarea" :rows="3" placeholder="例如：营业执照经营范围不含摄影服务" />
      </div>
      <template #footer>
        <el-button @click="rejectVisible = false">取消</el-button>
        <el-button type="danger" :loading="submitting" @click="doReject">驳回</el-button>
      </template>
    </el-dialog>

    <!-- 调身份 -->
    <el-dialog v-model="levelVisible" title="调整团队身份" width="440px">
      <div class="dialog-row">
        <div class="dialog-label">当前</div>
        <div>{{ levelLabel(current?.level ?? '') }}</div>
      </div>
      <div class="dialog-row">
        <div class="dialog-label">调整为</div>
        <el-radio-group v-model="newLevel">
          <el-radio-button value="brand">品牌服务商</el-radio-button>
          <el-radio-button value="certified">认证服务商</el-radio-button>
          <el-radio-button value="onboarding">入驻团队</el-radio-button>
        </el-radio-group>
      </div>
      <div class="dialog-row">
        <div class="dialog-label">依据</div>
        <el-input v-model="levelReason" type="textarea" :rows="2" placeholder="例如：完成 20 单，客户评价稳定" />
      </div>
      <template #footer>
        <el-button @click="levelVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="doSetLevel">确认</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { ElMessage } from 'element-plus';
import {
  approveStudio,
  getStudio,
  listStudios,
  rejectStudio,
  setStudioLevel,
  type AdminStudio,
} from '../api';

const emit = defineEmits<{ changed: [] }>();

const rows = ref<AdminStudio[]>([]);
const loading = ref(false);
const submitting = ref(false);
const statusFilter = ref('pending');
const current = ref<AdminStudio | null>(null);

const detailVisible = ref(false);
const approveVisible = ref(false);
const approveLevel = ref('certified');
const rejectVisible = ref(false);
const rejectReason = ref('');
const levelVisible = ref(false);
const newLevel = ref('certified');
const levelReason = ref('');

const LEVEL_LABEL: Record<string, string> = {
  brand: '品牌服务商',
  certified: '认证服务商',
  onboarding: '入驻团队',
};

const STATUS_LABEL: Record<string, string> = {
  pending: '待审核',
  approved: '已入驻',
  rejected: '已驳回',
  suspended: '已暂停',
  hidden: '已下架',
  banned: '已封禁',
};

function levelLabel(l: string) {
  return LEVEL_LABEL[l] ?? l;
}

function levelType(l: string) {
  return (l === 'brand' ? 'danger' : l === 'certified' ? 'success' : 'info') as any;
}

function statusLabel(s: string) {
  return STATUS_LABEL[s] ?? s;
}

function statusType(s: string) {
  const map: Record<string, string> = {
    approved: 'success',
    pending: 'warning',
    rejected: 'danger',
    suspended: 'warning',
    hidden: 'info',
    banned: 'danger',
  };
  return (map[s] ?? 'info') as any;
}

async function load() {
  loading.value = true;
  try {
    rows.value = await listStudios(statusFilter.value || undefined);
  } catch (e: any) {
    ElMessage.error(e.message);
  } finally {
    loading.value = false;
  }
}

async function openDetail(row: AdminStudio) {
  current.value = row;
  detailVisible.value = true;
  try {
    current.value = await getStudio(row.id);
  } catch {
    /* 保留列表行数据 */
  }
}

function openApprove(row: AdminStudio) {
  current.value = row;
  approveLevel.value = 'certified';
  approveVisible.value = true;
}

async function doApprove() {
  if (!current.value) return;
  submitting.value = true;
  try {
    await approveStudio(current.value.id, approveLevel.value);
    ElMessage.success('已通过');
    approveVisible.value = false;
    await load();
    emit('changed');
  } catch (e: any) {
    ElMessage.error(e.message);
  } finally {
    submitting.value = false;
  }
}

function openReject(row: AdminStudio) {
  current.value = row;
  rejectReason.value = '';
  rejectVisible.value = true;
}

async function doReject() {
  if (!current.value) return;
  if (!rejectReason.value.trim()) return ElMessage.warning('请填写驳回原因');
  submitting.value = true;
  try {
    await rejectStudio(current.value.id, rejectReason.value.trim());
    ElMessage.success('已驳回');
    rejectVisible.value = false;
    await load();
    emit('changed');
  } catch (e: any) {
    ElMessage.error(e.message);
  } finally {
    submitting.value = false;
  }
}

function openLevel(row: AdminStudio) {
  current.value = row;
  newLevel.value = row.level;
  levelReason.value = '';
  levelVisible.value = true;
}

async function doSetLevel() {
  if (!current.value) return;
  if (!levelReason.value.trim()) return ElMessage.warning('请填写调整依据');
  submitting.value = true;
  try {
    await setStudioLevel(current.value.id, newLevel.value, levelReason.value.trim());
    ElMessage.success('身份已调整');
    levelVisible.value = false;
    await load();
    emit('changed');
  } catch (e: any) {
    ElMessage.error(e.message);
  } finally {
    submitting.value = false;
  }
}

onMounted(load);
</script>

<style scoped>
.toolbar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 16px;
}

.page-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}

.page-desc {
  margin: 6px 0 0;
  font-size: 13px;
  color: #8c8880;
}

.cell-name {
  font-weight: 600;
}

.cell-sub {
  font-size: 12px;
  color: #8c8880;
}

.detail-section {
  margin-bottom: 28px;
}

.detail-title {
  font-size: 13px;
  color: #8c8880;
  padding-bottom: 10px;
  border-bottom: 1px solid #e3e0d9;
  margin-bottom: 10px;
}

.detail-row {
  display: flex;
  gap: 16px;
  padding: 8px 0;
  font-size: 14px;
}

.dk {
  width: 76px;
  flex-shrink: 0;
  color: #8c8880;
}

.detail-text {
  line-height: 1.6;
}

.license-img {
  width: 100%;
  margin-top: 8px;
  border: 1px solid #e3e0d9;
}

.dialog-row {
  display: flex;
  gap: 16px;
  margin-bottom: 16px;
  align-items: flex-start;
}

.dialog-label {
  width: 64px;
  flex-shrink: 0;
  color: #8c8880;
  font-size: 13px;
  line-height: 32px;
}

.dialog-note {
  font-size: 12px;
  color: #8c8880;
  line-height: 1.6;
  background: #faf9f6;
  padding: 12px;
}
</style>
