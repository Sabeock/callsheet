<template>
  <div>
    <div class="toolbar">
      <el-radio-group v-model="statusFilter" @change="load">
        <el-radio-button value="">全部</el-radio-button>
        <el-radio-button value="pending">待审核</el-radio-button>
        <el-radio-button value="approved">已入驻</el-radio-button>
        <el-radio-button value="suspended">已暂停</el-radio-button>
        <el-radio-button value="hidden">已下架</el-radio-button>
        <el-radio-button value="banned">已封禁</el-radio-button>
        <el-radio-button value="rejected">已驳回</el-radio-button>
      </el-radio-group>
      <el-input v-model="keyword" placeholder="搜索摄影师名称" clearable style="width: 220px" @keyup.enter="load" />
    </div>

    <el-table :data="rows" v-loading="loading" style="width: 100%" row-key="id">
      <el-table-column label="摄影师" min-width="180">
        <template #default="{ row }">
          <div class="cell-name">{{ row.displayName }}</div>
          <div class="cell-sub">{{ row.user?.nickname ?? '—' }}</div>
        </template>
      </el-table-column>

      <el-table-column label="身份" width="88">
        <template #default="{ row }">
          <span class="level-badge">{{ levelLabel(row.level) }}</span>
        </template>
      </el-table-column>

      <el-table-column label="状态" width="96">
        <template #default="{ row }">
          <el-tag :type="statusType(row.status)" size="small">{{ statusLabel(row.status) }}</el-tag>
        </template>
      </el-table-column>

      <el-table-column label="抖音" min-width="170">
        <template #default="{ row }">
          <a v-if="row.douyinHomepageUrl" :href="row.douyinHomepageUrl" target="_blank" class="link">
            {{ row.douyinUniqueId || '打开主页' }}
          </a>
          <span v-else class="cell-sub">未绑定</span>
          <span v-if="row.douyinVerifiedAt" class="verified">已核验</span>
        </template>
      </el-table-column>

      <el-table-column label="接单" width="86">
        <template #default="{ row }">
          <span :class="row.acceptingOrders ? 'ok' : 'off'">{{ row.acceptingOrders ? '接单中' : '已暂停' }}</span>
        </template>
      </el-table-column>

      <el-table-column label="评分" width="96">
        <template #default="{ row }">
          <span class="num">{{ Number(row.ratingAvg).toFixed(1) }}</span>
          <span class="cell-sub"> / {{ row.ratingCount }}</span>
        </template>
      </el-table-column>

      <el-table-column label="操作" width="330" fixed="right">
        <template #default="{ row }">
          <template v-if="row.status === 'pending'">
            <el-button size="small" type="primary" @click="openApprove(row)">通过并定级</el-button>
            <el-button size="small" @click="openAction(row, 'reject')">驳回</el-button>
          </template>

          <template v-else>
            <el-button size="small" @click="openLevel(row)">调级</el-button>
            <el-button size="small" @click="openLogs(row)">留痕</el-button>

            <template v-if="row.status === 'approved' || row.status === 'suspended'">
              <el-button
                size="small"
                :type="row.status === 'approved' ? 'warning' : 'success'"
                @click="openAction(row, row.status === 'approved' ? 'suspend' : 'resume')"
              >
                {{ row.status === 'approved' ? '暂停' : '恢复' }}
              </el-button>
            </template>

            <template v-if="row.status === 'hidden' || row.status === 'banned'">
              <el-button size="small" type="success" @click="openAction(row, row.status === 'banned' ? 'unban' : 'unhide')">
                {{ row.status === 'banned' ? '解封' : '上架' }}
              </el-button>
            </template>

            <template v-if="row.status !== 'banned' && row.status !== 'hidden'">
              <el-dropdown trigger="click" @command="(cmd: string) => openAction(row, cmd)">
                <el-button size="small">更多</el-button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item v-if="row.status !== 'hidden'" command="hide">下架主页</el-dropdown-item>
                    <el-dropdown-item command="ban">封禁账号</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </template>
          </template>
        </template>
      </el-table-column>
    </el-table>

    <!-- 审核通过 + 定级 -->
    <el-dialog v-model="approveVisible" title="审核通过并定级" width="440px">
      <div class="dialog-row">
        <div class="dialog-label">摄影师</div>
        <div>{{ current?.displayName }}</div>
      </div>
      <div class="dialog-row">
        <div class="dialog-label">抖音主页</div>
        <a v-if="current?.douyinHomepageUrl" :href="current.douyinHomepageUrl" target="_blank" class="link">
          打开核对作品
        </a>
        <span v-else>未填写</span>
      </div>
      <div class="dialog-row">
        <div class="dialog-label">认证身份</div>
        <el-radio-group v-model="approveLevel">
          <el-radio-button value="S">首席</el-radio-button>
          <el-radio-button value="A">认证</el-radio-button>
          <el-radio-button value="B">新锐</el-radio-button>
          <el-radio-button value="C">入驻</el-radio-button>
        </el-radio-group>
      </div>
      <div class="dialog-note">定级依据：作品质量、商业案例（艺人/品牌）、抖音主页、履约记录。</div>
      <template #footer>
        <el-button @click="approveVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="doApprove">通过</el-button>
      </template>
    </el-dialog>

    <!-- 通用操作 -->
    <el-dialog v-model="actionVisible" :title="actionTitle" width="460px">
      <div class="dialog-row">
        <div class="dialog-label">摄影师</div>
        <div>{{ current?.displayName }}（{{ levelLabel(current?.level) }}）</div>
      </div>
      <div class="dialog-row">
        <div class="dialog-label">原因</div>
        <el-input v-model="actionReason" type="textarea" :rows="3" placeholder="会记录在操作留痕里，并通知摄影师" />
      </div>
      <template #footer>
        <el-button @click="actionVisible = false">取消</el-button>
        <el-button :type="isDestructive ? 'danger' : 'primary'" :loading="submitting" @click="doAction">确认</el-button>
      </template>
    </el-dialog>

    <!-- 调级 -->
    <el-dialog v-model="levelVisible" title="调整认证等级" width="440px">
      <div class="dialog-row">
        <div class="dialog-label">当前</div>
        <div>{{ levelLabel(current?.level) }}</div>
      </div>
      <div class="dialog-row">
        <div class="dialog-label">调整为</div>
        <el-radio-group v-model="newLevel">
          <el-radio-button value="S">首席</el-radio-button>
          <el-radio-button value="A">认证</el-radio-button>
          <el-radio-button value="B">新锐</el-radio-button>
          <el-radio-button value="C">入驻</el-radio-button>
        </el-radio-group>
      </div>
      <div class="dialog-row">
        <div class="dialog-label">依据</div>
        <el-input v-model="levelReason" type="textarea" :rows="2" placeholder="例如：新增一线品牌年度合作" />
      </div>
      <template #footer>
        <el-button @click="levelVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="doSetLevel">确认调整</el-button>
      </template>
    </el-dialog>

    <!-- 留痕 -->
    <el-drawer v-model="logsVisible" title="操作留痕" size="480px">
      <div v-if="logs.actions.length === 0" class="logs-empty">暂无记录</div>
      <div v-for="(a, i) in logs.actions" :key="i" class="log-item">
        <div class="log-head">
          <span class="log-action">{{ actionLabel(a.action) }}</span>
          <span class="log-time num">{{ fmtTime(a.createdAt) }}</span>
        </div>
        <div class="log-reason">{{ a.reason ?? '—' }}</div>
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { ElMessage } from 'element-plus';
import {
  approvePhotographer,
  getLogs,
  listPhotographers,
  moderatePhotographer,
  rejectPhotographer,
  setPhotographerLevel,
  type AdminPhotographer,
} from '../api';

const emit = defineEmits<{ changed: [] }>();

const loading = ref(false);
const submitting = ref(false);
const rows = ref<AdminPhotographer[]>([]);
const statusFilter = ref('');
const keyword = ref('');
const current = ref<AdminPhotographer | null>(null);

const approveVisible = ref(false);
const approveLevel = ref('B');
const actionVisible = ref(false);
const actionName = ref('');
const actionReason = ref('');
const levelVisible = ref(false);
const newLevel = ref('B');
const levelReason = ref('');
const logsVisible = ref(false);
const logs = ref<{ audits: any[]; actions: any[] }>({ audits: [], actions: [] });

const ACTION_LABEL: Record<string, string> = {
  reject: '审核驳回',
  suspend: '暂停接单',
  resume: '恢复接单',
  hide: '下架主页',
  unhide: '恢复上架',
  ban: '封禁账号',
  unban: '解封账号',
  set_level: '调整等级',
  approve: '审核通过',
};

const actionTitle = computed(() => ACTION_LABEL[actionName.value] ?? '操作');
const isDestructive = computed(() => ['reject', 'suspend', 'hide', 'ban'].includes(actionName.value));

const STATUS_LABEL: Record<string, string> = {
  pending: '待审核',
  approved: '已入驻',
  rejected: '已驳回',
  suspended: '已暂停',
  hidden: '已下架',
  banned: '已封禁',
};

const LEVEL_LABEL: Record<string, string> = {
  S: '首席',
  A: '认证',
  B: '新锐',
  C: '入驻',
};

function levelLabel(l: string | null | undefined) {
  if (!l) return '';
  return LEVEL_LABEL[l] ?? l;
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

function actionLabel(a: string) {
  return ACTION_LABEL[a] ?? a;
}

function fmtTime(t: string) {
  return new Date(t).toLocaleString('zh-CN', { hour12: false });
}

async function load() {
  loading.value = true;
  try {
    const res = await listPhotographers({ status: statusFilter.value || undefined, keyword: keyword.value || undefined });
    rows.value = res.items;
  } catch (e: any) {
    ElMessage.error(e.message);
  } finally {
    loading.value = false;
  }
}

function openApprove(row: AdminPhotographer) {
  current.value = row;
  approveLevel.value = row.level || 'B';
  approveVisible.value = true;
}

async function doApprove() {
  if (!current.value) return;
  submitting.value = true;
  try {
    await approvePhotographer(current.value.id, approveLevel.value);
    ElMessage.success('已通过并定级');
    approveVisible.value = false;
    await load();
    emit('changed');
  } catch (e: any) {
    ElMessage.error(e.message);
  } finally {
    submitting.value = false;
  }
}

function openAction(row: AdminPhotographer, action: string) {
  current.value = row;
  actionName.value = action;
  actionReason.value = '';
  actionVisible.value = true;
}

async function doAction() {
  if (!current.value) return;
  if (!actionReason.value.trim()) return ElMessage.warning('请填写原因');
  submitting.value = true;
  try {
    if (actionName.value === 'reject') {
      await rejectPhotographer(current.value.id, actionReason.value.trim());
    } else {
      await moderatePhotographer(current.value.id, actionName.value as any, actionReason.value.trim());
    }
    ElMessage.success('已处理');
    actionVisible.value = false;
    await load();
    emit('changed');
  } catch (e: any) {
    ElMessage.error(e.message);
  } finally {
    submitting.value = false;
  }
}

function openLevel(row: AdminPhotographer) {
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
    await setPhotographerLevel(current.value.id, newLevel.value, levelReason.value.trim());
    ElMessage.success('等级已调整');
    levelVisible.value = false;
    await load();
    emit('changed');
  } catch (e: any) {
    ElMessage.error(e.message);
  } finally {
    submitting.value = false;
  }
}

async function openLogs(row: AdminPhotographer) {
  current.value = row;
  logsVisible.value = true;
  logs.value = await getLogs(row.id);
}

onMounted(load);
</script>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.cell-name {
  font-weight: 600;
}

.cell-sub {
  font-size: 12px;
  color: #8c8880;
}

.level-badge {
  display: inline-block;
  min-width: 22px;
  text-align: center;
  font-weight: 600;
  color: #d93a2b;
}

.link {
  color: #111;
  text-decoration: underline;
}

.verified {
  margin-left: 6px;
  font-size: 12px;
  color: #2e6b4a;
}

.ok {
  color: #2e6b4a;
}

.off {
  color: #8c8880;
}

.dialog-row {
  display: flex;
  gap: 16px;
  margin-bottom: 16px;
  align-items: flex-start;
}

.dialog-label {
  width: 72px;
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

.log-item {
  padding: 14px 0;
  border-bottom: 1px solid #eeece6;
}

.log-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
}

.log-action {
  font-weight: 600;
}

.log-time {
  font-size: 12px;
  color: #8c8880;
}

.log-reason {
  margin-top: 4px;
  font-size: 13px;
  color: #57544e;
}

.logs-empty {
  padding: 40px 0;
  text-align: center;
  color: #8c8880;
}
</style>
