<template>
  <div class="app-shell">
    <aside class="app-side">
      <h1 class="app-title">保护区巡护日志</h1>
      <nav class="nav-list">
        <RouterLink v-for="item in navItems" :key="item.path" :to="item.path" class="nav-item">
          {{ item.label }}
        </RouterLink>
        <RouterLink to="/field-dispatch" class="nav-item">外业交接</RouterLink>
      </nav>
    </aside>
    <main class="app-main">
      <header class="app-head">
        <span class="head-desc">记录自然保护区日常巡护的线路、观察数据和异常事件，按保护区追踪巡护覆盖与事件处理进度。</span>
      </header>
      <RouterView :key="$route.path" />
    </main>
  </div>
</template>

<script setup lang="ts">
const navItems = [{ label: "运营概览", path: "/" }, { label: "巡护线路", path: "/patrol_line" }, { label: "观察记录", path: "/observation" }, { label: "红外相机", path: "/camera_trap" }, { label: "违法活动", path: "/illegal_act" }, { label: "防火巡查", path: "/fire_prevent" }, { label: "种群调查", path: "/animal_survey" }, { label: "栖息地变化", path: "/habitat_log" }, { label: "救护记录", path: "/rescue_log" }, { label: "社区共管", path: "/community_mgr" }, { label: "气象站数据", path: "/weather_station" }, { label: "装备核验", path: "/equip_check" }, { label: "培训记录", path: "/training_log" }, { label: "物资补给", path: "/supply_log" }, { label: "违规进入", path: "/intruder_log" }, { label: "年度报告", path: "/annual_report" }, { label: "巡护排班", path: "/patrol_shift" }, { label: "物种名录", path: "/species_checklist" }, { label: "车辆调度", path: "/vehicle_log" }]
</script>
