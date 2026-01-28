<template>
  <div class="sidebar-icons">
    <div class="icon-btn" title="搜索">🔍</div>
    <div class="icon-btn" title="书签">🔖</div>
    <div class="icon-btn" title="设置">Aa</div>
  </div>
</template>

<style scoped>
.sidebar-icons {
  width: 48px;
  background: #fff;
  border-right: 1px solid #eee;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 16px;
  z-index: 10;
}
.icon-btn {
  width: 32px;
  height: 32px;
  margin-bottom: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: #666;
  border-radius: 4px;
}
.icon-btn:hover { background: #f0f0f0; }
</style>