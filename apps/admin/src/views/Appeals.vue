<template>
  <div>
    <div class="toolbar">
      <div>
        <h2 class="page-title">摄影师申诉</h2>
        <p class="page-desc">申诉通过后会自动恢复账号状态。</p>
      </div>
      <el-radio-group v-model="statusFilter" @change="load">
        <el-radio-button value="pending">待处理</el-radio-button>
        <el-radio-button value="">全部</el-radio-button>
      </el-radio-group>
    </div>

    <el-table :data="rows" v-loading="loading" style="width: 100%">
      <el-table-column label="摄影师" width="160">
        <template #default="{ row }">
          <div class="cell-name">{{ row.photographer?.displayName ?? '—' }}</div>
          <div class="cell-sub">{{ row.photographer?.level }} 级</div>
        </template>
      </el-table-column>

      <el-table-column label="当时状态" width="110">
        <template #default="{ row }">
          <el-tag size="small" type="info">{{ statusLabel(row.targetStatus) }}</el-tag>
        </template>
      </el-table-column>

      <el-table-column label="申诉理由" min-width="300">
        <template #default="{ row }">
          <div class="reason">{{ row.reason }}</div>
        </template>
      </el-table-column>

      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag size="small" :type="row.status === 'pending' ? 'warning' : row.status === 'approved' ? 'success' : 'danger'">
            {{ row.status === 'pending' ? '待处理' : row.status === 'approved' ? '已通过' : '已驳回' }}
          </el-tag>
        </template>
      </el-table-column>

      <el-table-column label="时间" width="160">
        <template #default="{ row }">
          <span class="cell-sub num">{{ fmtTime(row.createdAt) }}</span>
        </template>
      </el-table-column>

      <el-table-column label="操作" width="120" fixed="right">
        <template #default="{ row }">
          <el-button v-if="row.status === 'pending'" size="small" type="primary" @click="openHandle(row)">
            处理
          </el-button>
          <span v-else class="cell-sub">{{ row.handleReason ?? '' }}</span>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="visible" title="处理申诉" width="520px">
      <div class="dialog-row">
        <div class="dialog-label">摄影师</div>
        <div>{{ current?.photographer?.displayName }}（当前 {{ statusLabel(current?.photographer?.status ?? '') }}）</div>
      </div>
      <div class="dialog-row">
        <div class="dialog-label">申诉理由</div>
        <div class="dialog-text">{{ current?.reason }}</div>
      </div>
      <div class="dialog-row">
        <div class="dialog-label">结论</div>
        <el-radio-group v-model="approved">
          <el-radio-button :value="true">通过（恢复账号）</el-radio-button>
          <el-radio-button :value="false">驳回</el-radio-button>
        </el-radio-group>
      </div>
      <div class="dialog-row">
        <div class="dialog-label">回复</div>
        <el-input v-model="reason" type="textarea" :rows="3" placeholder="会发给摄影师" />
      </div>
      <template #footer>
        <el-button @click="visible = false">取消</el-button>
        <el-button :type="approved ? 'primary' : 'danger'" :loading="submitting" @click="submit">确认</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { handleAppeal, listAppeals, type AppealItem } from '../api';

const emit = defineEmits<{ changed: [] }>();

const rows = ref<AppealItem[]>([]);
const loading = ref(false);
const submitting = ref(false);
const statusFilter = ref('pending');
const visible = ref(false);
const current = ref<AppealItem | null>(null);
const approved = ref(true);
const reason = ref('');

const STATUS_LABEL: Record<string, string> = {
  pending: '待审核',
  approved: '已入驻',
  rejected: '已驳回',
  suspended: '已暂停',
  hidden: '已下架',
  banned: '已封禁',
};

function statusLabel(s: string) {
  return STATUS_LABEL[s] ?? s;
}

function fmtTime(t: string) {
  return new Date(t).toLocaleString('zh-CN', { hour12: false });
}

async function load() {
  loading.value = true;
  try {
    rows.value = await listAppeals(statusFilter.value || undefined);
  } finally {
    loading.value = false;
  }
}

function openHandle(row: AppealItem) {
  current.value = row;
  approved.value = true;
  reason.value = '';
  visible.value = true;
}

async function submit() {
  if (!current.value) return;
  if (!reason.value.trim()) return ElMessage.warning('请填写回复');
  submitting.value = true;
  try {
    await handleAppeal(current.value.id, approved.value, reason.value.trim());
    ElMessage.success('已处理');
    visible.value = false;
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

.reason {
  font-size: 13px;
  line-height: 1.5;
  color: #57544e;
}

.dialog-row {
  display: flex;
  gap: 16px;
  margin-bottom: 16px;
  align-items: flex-start;
}

.dialog-label {
  width: 80px;
  flex-shrink: 0;
  color: #8c8880;
  font-size: 13px;
  line-height: 32px;
}

.dialog-text {
  font-size: 13px;
  line-height: 1.6;
  color: #57544e;
  padding-top: 6px;
}
</style>
