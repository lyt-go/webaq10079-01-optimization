# 保护区巡护日志

记录自然保护区日常巡护的线路、观察数据和异常事件，按保护区追踪巡护覆盖与事件处理进度。

界面使用 Vue 3 + Vite + TypeScript。业务数据由
`frontend/src/data/` 下的本地数据层提供：首次打开用示例数据播种，之后的登记、筛选与状态流转
结果都持久化在浏览器 `localStorage` 里，刷新或重开浏览器都还在。dev server 已关掉自动打开页面，
启动后按终端打印的地址手工打开。

## 目录结构

```text
.
├── frontend/                 Vue 3 + Vite + TypeScript 前端（唯一运行单元）
│   ├── src/views/WorkbenchView.vue|tsx  全部模块共享工作台
│   ├── src/domain/           每个模块独立数据计算与状态逻辑
│   ├── src/api/local-service.ts   本地数据服务：列表、筛选、动作流转、导出
│   ├── src/data/             模块元数据 / 示例数据 / localStorage 持久化
│   └── vite.config.ts        dev server 配置（open: false，无 /api 代理）
├── .gitignore
└── docker-compose.yml
```

## 启动

```bash
cd frontend
npm ci
npm run dev
```

前端默认监听 `http://127.0.0.1:5173/`，dev server 不会自动打开浏览器，需要自己访问。

生产构建：

```bash
cd frontend
npm run build
```

## 业务模块

| 模块 | 目录 | 业务对象 | 主要字段 |
| --- | --- | --- | --- |
| 巡护线路 | `patrol_line` | 巡护线路 | 线路编号、起止地点、线路长度 |
| 观察记录 | `observation` | 观察记录 | 观察对象、观察时刻、观察地点 |
| 红外相机 | `camera_trap` | 红外相机 | 相机编号、安装位置、回收日期 |
| 违法活动 | `illegal_act` | 违法活动 | 活动类型、发现地点、发现时刻 |
| 防火巡查 | `fire_prevent` | 防火巡查 | 巡查区域、火险等级、巡查日期 |
| 种群调查 | `animal_survey` | 种群调查 | 目标物种、调查方法、估计数量 |
| 栖息地变化 | `habitat_log` | 栖息地变化 | 变化类型、变化面积、变化时刻 |
| 救护记录 | `rescue_log` | 救护记录 | 救护物种、救护原因、救护日期 |
| 社区共管 | `community_mgr` | 社区共管 | 社区名称、联系人员、协调事项 |
| 气象站数据 | `weather_station` | 气象站数据 | 观测时刻、气温、降水量 |
| 装备核验 | `equip_check` | 装备核验 | 装备名称、使用状态、核验日期 |
| 培训记录 | `training_log` | 培训记录 | 培训主题、培训日期、参加人员 |
| 物资补给 | `supply_log` | 物资补给 | 物资类型、数量、接收站点 |
| 违规进入 | `intruder_log` | 违规进入 | 进入时间、人数、活动描述 |
| 年度报告 | `annual_report` | 年度报告 | 报告年度、主要成果、巡护里程 |
| 巡护排班 | `patrol_shift` | 巡护排班 | 排班日期、线路分配、在岗人员 |
| 物种名录 | `species_checklist` | 物种名录 | 物种名称、保护等级、记录来源 |
| 车辆调度 | `vehicle_log` | 车辆调度 | 车牌号、使用日期、出勤任务 |

## 约定

- 所有模块共享 `frontend/src/views/WorkbenchView.vue|tsx`，读写统一走
  `frontend/src/api/local-service.ts`。
- 字段、状态、动作与流转目标集中在 `frontend/src/data/modules.ts`；示例数据在
  `frontend/src/data/seed.ts`。
- 状态流转由 `local-service.ts` 统一落盘，模块级字段校验和动作规则在
  `frontend/src/domain/<模块>.ts`，共享页面不写业务判断。
- 想回到初始数据：清掉浏览器里 `reserve-journal-webaq10079:entries` 这一项，或调用 `resetModule(模块)`。

### 外业交接

原记录进入可交接状态后，从外业交接准备接收单。在交接收件箱接收后，
凭交接编号在目标工作台继续办理。支持闭线路段复查、气象异常复查、
回收影像认种、放归后观察、装备故障补给和违规进入移交核实。

两台浏览器之间可以转交未接收单据。发起方在外业交接文件页面下载文件，
收件方打开同一页面选择文件并核对列表，再导入收件箱。导入时已存在的
交接编号保持原记录。到目标工作台办理时，仍使用该工作台的校验和状态规则。
