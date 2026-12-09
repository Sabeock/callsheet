<template>
  <div>
    <div class="toolbar">
      <div>
        <h2 class="page-title">支付 / 发票</h2>
        <p class="page-desc">对公转账需核对凭证后确认到账；发票申请由平台开具。</p>
      </div>
    </div>

    <el-tabs v-model="tab">
      <el-tab-pane :label="`待核对支付（${payments.length}）`" name="payments">
        <el-table :data="payments" v-loading="loadingPayments" style="width: 100%">
          <el-table-column label="摄影师" width="160">
            <template #default="{ row }">{{ row.order?.photographer?.displayName ?? '—' }}</template>
          </el-table-column>
          <el-table-column label="客户" width="140">
            <template #default="{ row }">{{ row.order?.customer?.nickname ?? '—' }}</template>
          </el-table-column>
          <el-table-column label="金额" width="120">
            <template #default="{ row }">
              <span class="num amount">¥{{ (row.amountCent / 100).toLocaleString('zh-CN') }}</span>
            </template>
          </el-table-column>
          <el-table-column label="方式" width="130">
            <template #default="{ row }">
              {{ row.method === 'offline_transfer' ? '对公转账' : '在线托管' }}
            </template>
          </el-table-column>
          <el-table-column label="凭证" min-width="160">
            <template #default="{ row }">
              <a v-if="row.voucherUrl" :href="row.voucherUrl" target="_blank" class="link">查看凭证</a>
              <span v-else class="cell-sub">无</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }">
              <el-tag size="small" :type="row.status === 'pending' ? 'warning' : 'success'">
                {{ row.status === 'pending' ? '待核对' : row.status === 'paid' ? '已到账' : row.status }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="130" fixed="right">
            <template #default="{ row }">
              <el-button
                v-if="row.status === 'pending'"
                size="small"
                type="primary"
                @click="openConfirm(row)"
              >确认到账</el-button>
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>

      <el-tab-pane :label="`待开具发票（${invoices.length}）`" name="invoices">
        <el-table :data="invoices" v-loading="loadingInvoices" style="width: 100%">
          <el-table-column label="抬头" min-width="200">
            <template #default="{ row }">
              <div class="cell-name">{{ row.title }}</div>
              <div class="cell-sub num">{{ row.taxNo ?? '无税号' }}</div>
            </template>
          </el-table-column>
          <el-table-column label="类型" width="110">
            <template #default="{ row }">
              <el-tag size="small" :type="row.invoiceType === 'special' ? 'warning' : 'info'">
                {{ row.invoiceType === 'special' ? '专票' : '普票' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="金额" width="120">
            <template #default="{ row }">
              <span class="num amount">¥{{ (row.amountCent / 100).toLocaleString('zh-CN') }}</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }">
              <el-tag size="small" :type="row.status === 'requested' ? 'warning' : 'success'">
                {{ row.status === 'requested' ? '待开具' : row.status === 'issued' ? '已开具' : '已驳回' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="申请时间" width="160">
            <template #default="{ row }">
              <span class="cell-sub num">{{ fmtTime(row.createdAt) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="160" fixed="right">
            <template #default="{ row }">
              <template v-if="row.status === 'requested'">
                <el-button size="small" type="primary" @click="openIssue(row)">开具</el-button>
                <el-button size="small" @click="doReject(row)">驳回</el-button>
              </template>
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>
    </el-tabs>

    <!-- 确认到账 -->
    <el-dialog v-model="confirmVisible" title="确认到账" width="460px">
      <div class="dialog-row">
        <div class="dialog-label">金额</div>
        <div class="amount">¥{{ currentPayment ? (currentPayment.amountCent / 100).toLocaleString('zh-CN') : '' }}</div>
      </div>
      <div class="dialog-row">
        <div class="dialog-label">流水号</div>
        <el-input v-model="tradeNo" placeholder="银行流水号（可选）" />
      </div>
      <div class="dialog-row">
        <div class="dialog-label">备注</div>
        <el-input v-model="remark" type="textarea" :rows="2" placeholder="核对说明" />
      </div>
      <template #footer>
        <el-button @click="confirmVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="doConfirm">确认到账</el-button>
      </template>
    </el-dialog>

    <!-- 开具发票 -->
    <el-dialog v-model="issueVisible" title="开具发票" width="460px">
      <div class="dialog-row">
        <div class="dialog-label">抬头</div>
        <div>{{ currentInvoice?.title }}</div>
      </div>
      <div class="dialog-row">
        <div class="dialog-label">税号</div>
        <div class="num">{{ currentInvoice?.taxNo ?? '—' }}</div>
      </div>
      <div class="dialog-row">
        <div class="dialog-label">金额</div>
        <div class="amount">
          ¥{{ currentInvoice ? (currentInvoice.amountCent / 100).toLocaleString('zh-CN') : '' }}
        </div>
      </div>
      <div class="dialog-row">
        <div class="dialog-label">发票文件</div>
        <el-input v-model="fileUrl" placeholder="PDF 链接（可选）" />
      </div>
      <template #footer>
        <el-button @click="issueVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="doIssue">确认开具</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import {
  confirmPayment,
  issueInvoice,
  listInvoices,
  listPayments,
  rejectInvoice,
  type AdminInvoice,
  type AdminPayment,
} from '../api';

const emit = defineEmits<{ changed: [] }>();

const tab = ref('payments');
const payments = ref<AdminPayment[]>([]);
const invoices = ref<AdminInvoice[]>([]);
const loadingPayments = ref(false);
const loadingInvoices = ref(false);
const submitting = ref(false);

const confirmVisible = ref(false);
const currentPayment = ref<AdminPayment | null>(null);
const tradeNo = ref('');
const remark = ref('');

const issueVisible = ref(false);
const currentInvoice = ref<AdminInvoice | null>(null);
const fileUrl = ref('');

function fmtTime(t: string) {
  return new Date(t).toLocaleString('zh-CN', { hour12: false });
}

async function loadPayments() {
  loadingPayments.value = true;
  try {
    payments.value = await listPayments('pending');
  } finally {
    loadingPayments.value = false;
  }
}

async function loadInvoices() {
  loadingInvoices.value = true;
  try {
    invoices.value = await listInvoices('requested');
  } finally {
    loadingInvoices.value = false;
  }
}

function openConfirm(row: AdminPayment) {
  currentPayment.value = row;
  tradeNo.value = '';
  remark.value = '';
  confirmVisible.value = true;
}

async function doConfirm() {
  if (!currentPayment.value) return;
  submitting.value = true;
  try {
    await confirmPayment(currentPayment.value.id, tradeNo.value || undefined, remark.value || undefined);
    ElMessage.success('已确认到账');
    confirmVisible.value = false;
    await loadPayments();
    emit('changed');
  } catch (e: any) {
    ElMessage.error(e.message);
  } finally {
    submitting.value = false;
  }
}

function openIssue(row: AdminInvoice) {
  currentInvoice.value = row;
  fileUrl.value = '';
  issueVisible.value = true;
}

async function doIssue() {
  if (!currentInvoice.value) return;
  submitting.value = true;
  try {
    await issueInvoice(currentInvoice.value.id, fileUrl.value || undefined);
    ElMessage.success('已开具');
    issueVisible.value = false;
    await loadInvoices();
    emit('changed');
  } catch (e: any) {
    ElMessage.error(e.message);
  } finally {
    submitting.value = false;
  }
}

async function doReject(row: AdminInvoice) {
  try {
    const { value } = await ElMessageBox.prompt('驳回原因', '驳回开票申请', { inputPlaceholder: '例如：税号有误' });
    await rejectInvoice(row.id, value || '资料不全');
    ElMessage.success('已驳回');
    await loadInvoices();
    emit('changed');
  } catch {
    /* 取消 */
  }
}

onMounted(async () => {
  await Promise.all([loadPayments(), loadInvoices()]);
});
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

.amount {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.link {
  color: #111;
  text-decoration: underline;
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
</style>
