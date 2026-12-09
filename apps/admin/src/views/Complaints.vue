<template>
  <div>
    <div class="toolbar">
      <div>
        <h2 class="page-title">客户投诉</h2>
        <p class="page-desc">投诉内容对摄影师不可见；平台裁定后可选择是否告知。</p>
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

      <el-table-column label="投诉人" width="130">
        <template #default="{ row }">
          {{ row.reporter?.nickname ?? '匿名' }}
        </template>
      </el-table-column>

      <el-table-column label="类型" width="130">
        <template #default="{ row }">
          <el-tag size="small" type="info">{{ row.reasonLabel }}</el-tag>
        </template>
      </el-table-column>

      <el-table-column label="描述" min-width="260">
        <template #default="{ row }">
          <div class="desc">{{ row.description }}</div>
        </template>
      </el-table-column>

      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag size="small" :type="row.status === 'pending' ? 'warning' : 'success'">
            {{ row.status === 'pending' ? '待处理' : row.handledAction === 'dismiss' ? '已驳回' : '已处理' }}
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
          <span v-else class="cell-sub">{{ row.result ?? '' }}</span>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="visible" title="处理投诉" width="520px">
      <div class="dialog-row">
        <div class="dialog-label">被投诉</div>
        <div>{{ current?.photographer?.displayName }}（{{ current?.photographer?.level }} 级）</div>
      </div>
      <div class="dialog-row">
        <div class="dialog-label">投诉内容</div>
        <div class="dialog-text">{{ current?.reasonLabel }}：{{ current?.description }}</div>
      </div>
      <div class="dialog-row">
        <div class="dialog-label">处理方式</div>
        <el-radio-group v-model="action">
          <el-radio-button value="dismiss">驳回（不成立）</el-radio-button>
          <el-radio-button value="warn">警告</el-radio-button>
          <el-radio-button value="suspend">暂停接单</el-radio-button>
          <el-radio-button value="hide">下架主页</el-radio-button>
          <el-radio-button value="ban">封禁</el-radio-button>
        </el-radio-group>
      </div>
      <div class="dialog-row">
        <div class="dialog-label">裁定说明</div>
        <el-input v-model="reason" type="textarea" :rows="3" placeholder="会记录在留痕里" />
      </div>
      <div class="dialog-row">
        <div class="dialog-label">告知摄影师</div>
        <el-switch v-model="notify" active-text="发站内信" />
      </div>
      <div class="dialog-note">
        投诉原文不会展示给摄影师。选择处置动作时，系统会自动发送对应的状态变更通知。
      </div>
      <template #footer>
        <el-button @click="visible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submit">确认</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { handleComplaint, listComplaints, type ComplaintItem } from '../api';

const emit = defineEmits<{ changed: [] }>();

const rows = ref<ComplaintItem[]>([]);
const loading = ref(false);
const submitting = ref(false);
const statusFilter = ref('pending');
const visible = ref(false);
const current = ref<ComplaintItem | null>(null);
const action = ref<'dismiss' | 'warn' | 'suspend' | 'hide' | 'ban'>('warn');
const reason = ref('');
const notify = ref(false);

function fmtTime(t: string) {
  return new Date(t).toLocaleString('zh-CN', { hour12: false });
}

async function load() {
  loading.value = true;
  try {
    rows.value = await listComplaints(statusFilter.value || undefined);
  } finally {
    loading.value = false;
  }
}

function openHandle(row: ComplaintItem) {
  current.value = row;
  action.value = 'warn';
  reason.value = '';
  notify.value = false;
  visible.value = true;
}

async function submit() {
  if (!current.value) return;
  if (!reason.value.trim()) return ElMessage.warning('请填写裁定说明');
  submitting.value = true;
  try {
    await handleComplaint(current.value.id, action.value, reason.value.trim(), notify.value);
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

.desc {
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

.dialog-note {
  font-size: 12px;
  color: #8c8880;
  line-height: 1.6;
  background: #faf9f6;
  padding: 12px;
}
</style>
