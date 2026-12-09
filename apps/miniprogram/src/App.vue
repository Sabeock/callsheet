<script setup lang="ts">
import { onLaunch } from '@dcloudio/uni-app';

onLaunch(() => {
  // 开发期：H5 上自动用开发登录，省去每次手动登录
  // #ifdef H5
  const token = uni.getStorageSync('token');
  if (!token) {
    // 延迟到页面加载后由页面自行触发，这里只记录
  }
  // #endif
});
</script>

<style lang="scss">
@import './styles/global.scss';
</style>
