<template>
  <!-- 登录 -->
  <div v-if="!token" class="login-wrap">
    <div class="login-card">
      <div class="wordmark">CALLSHEET</div>
      <div class="login-title">运营后台</div>
      <el-input v-model="form.username" placeholder="用户名" size="large" style="margin-top: 24px" />
      <el-input
        v-model="form.password"
        type="password"
        placeholder="密码"
        size="large"
        style="margin-top: 12px"
        @keyup.enter="doLogin"
      />
      <el-button type="primary" size="large" style="width: 100%; margin-top: 20px" :loading="loading" @click="doLogin">
        登录
      </el-button>
      <div class="login-hint">演示账号 admin / admin123</div>
    </div>
    <div class="beian">
      <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener">浙ICP备2026092695号</a>
    </div>
  </div>

  <!-- 后台 -->
  <div v-else class="layout">
    <header class="topbar">
      <div class="brand">
        <span class="wordmark">CALLSHEET</span>
        <span class="brand-sub">运营后台</span>
      </div>
      <div class="topbar-right">
        <span class="admin-name">{{ adminName }}</span>
        <el-button link @click="logout">退出</el-button>
      </div>
    </header>

    <div class="body">
      <aside class="sidebar">
        <div
          v-for="t in tabs"
          :key="t.key"
          :class="['nav', active === t.key ? 'nav--on' : '']"
          @click="active = t.key"
        >
          <span>{{ t.label }}</span>
          <span v-if="badge(t.key)" class="badge num">{{ badge(t.key) }}</span>
        </div>
      </aside>

      <main class="main">
        <Photographers v-if="active === 'photographers'" @changed="refreshSummary" />
        <Studios v-else-if="active === 'studios'" @changed="refreshSummary" />
        <Complaints v-else-if="active === 'complaints'" @changed="refreshSummary" />
        <Appeals v-else-if="active === 'appeals'" @changed="refreshSummary" />
        <Finance v-else-if="active === 'finance'" @changed="refreshSummary" />
      </main>
    </div>
    <footer class="beian-bar">
      <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener">浙ICP备2026092695号</a>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { clearToken, getSummary, getToken, login, setToken, type PendingSummary } from './api';
import Photographers from './views/Photographers.vue';
import Studios from './views/Studios.vue';
import Complaints from './views/Complaints.vue';
import Appeals from './views/Appeals.vue';
import Finance from './views/Finance.vue';

const token = ref(getToken());
const adminName = ref('运营');
const loading = ref(false);
const active = ref('photographers');
const summary = ref<PendingSummary | null>(null);
const form = ref({ username: 'admin', password: 'admin123' });

const tabs = [
  { key: 'photographers', label: '摄影师' },
  { key: 'studios', label: '团队' },
  { key: 'complaints', label: '投诉' },
  { key: 'appeals', label: '申诉' },
  { key: 'finance', label: '支付 / 发票' },
];

function badge(key: string): number {
  if (!summary.value) return 0;
  const map: Record<string, number> = {
    photographers: summary.value.pendingPhotographers,
    studios: summary.value.pendingStudios,
    complaints: summary.value.complaints,
    appeals: summary.value.appeals,
    finance: summary.value.payments + summary.value.invoices,
  };
  return map[key] ?? 0;
}

async function refreshSummary() {
  try {
    summary.value = await getSummary();
  } catch {
    /* 忽略 */
  }
}

async function doLogin() {
  loading.value = true;
  try {
    const res = await login(form.value.username, form.value.password);
    setToken(res.token);
    token.value = res.token;
    adminName.value = res.admin.name;
    await refreshSummary();
  } catch (e: any) {
    ElMessage.error(e.message);
  } finally {
    loading.value = false;
  }
}

function logout() {
  clearToken();
  token.value = '';
}

onMounted(async () => {
  if (token.value) await refreshSummary();
});
</script>

<style scoped>
.login-wrap {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f5f4f1;
}

.login-card {
  width: 360px;
  padding: 40px;
  background: #fff;
  border: 1px solid #e3e0d9;
}

.wordmark {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.28em;
}

.login-title {
  margin-top: 8px;
  font-size: 26px;
  font-weight: 600;
}

.login-hint {
  margin-top: 16px;
  font-size: 12px;
  color: #8c8880;
  text-align: center;
}

.beian {
  position: absolute;
  bottom: 24px;
  left: 0;
  right: 0;
  text-align: center;
}

.beian a {
  font-size: 12px;
  color: #8c8880;
  text-decoration: none;
}

.beian-bar {
  flex-shrink: 0;
  padding: 8px 0;
  text-align: center;
  border-top: 1px solid #e3e0d9;
  background: #fff;
}

.beian-bar a {
  font-size: 12px;
  color: #8c8880;
  text-decoration: none;
}

.layout {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 56px;
  padding: 0 24px;
  background: #fff;
  border-bottom: 1px solid #e3e0d9;
  flex-shrink: 0;
}

.brand {
  display: flex;
  align-items: baseline;
  gap: 12px;
}

.brand-sub {
  font-size: 13px;
  color: #8c8880;
}

.topbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.admin-name {
  font-size: 13px;
  color: #57544e;
}

.body {
  flex: 1;
  display: flex;
  min-height: 0;
}

.sidebar {
  width: 180px;
  flex-shrink: 0;
  background: #fff;
  border-right: 1px solid #e3e0d9;
  padding: 12px 0;
}

.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 20px;
  font-size: 14px;
  color: #57544e;
  cursor: pointer;
}

.nav:hover {
  background: #f7f6f3;
}

.nav--on {
  color: #111;
  font-weight: 600;
  background: #f2f0eb;
}

.badge {
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: #d93a2b;
  color: #fff;
  font-size: 11px;
  line-height: 18px;
  text-align: center;
}

.main {
  flex: 1;
  padding: 24px;
  overflow: auto;
  min-width: 0;
}
</style>
