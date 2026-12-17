# 组件最小可用示例（二开向）

> 面向二次开发：从 `@/sdk/plugin` 稳定门面取值，给出**最小可复制片段**——列表页、弹层、只读表格各一段，
> 末尾附选型指引。组件完整 props 与更多用例见 [页面容器与数据展示](./containers)、
> [表单、输入与弹层](./forms)；插件整条链路（脚手架 → 落库 → 前端页）见 [二开插件](/advanced/plugin)。

## 一、导入约定

`@/sdk/plugin` 是二开稳定导入面：**只做再导出、不复制实现**，与源组件是同一引用，名字不随内部重构移动。
插件页（`src/extensions/<插件>/`）与自建扩展页优先从这里导入；宿主页面按 [组件库总览](/components/)
的 barrel 入口导入（如 `@/components/RePlusPage`）。

```ts
import {
  BaseApi,
  DataTable,
  RePlusPage,
  addDialog,
  addDrawer,
  defineListPage
} from "@/sdk/plugin";
```

## 二、最小列表页（defineListPage + RePlusPage）

三段结构：`utils/api.ts`（接口）→ `utils/hook.ts`（装配）→ `index.vue`（壳）。
列表列、搜索项与表单字段全部来自后端元数据（`search-columns` / `search-fields`），页面不写列定义。

### 1. 接口：`utils/api.ts`

```ts
import { BaseApi } from "@/sdk/plugin";

export const noteApi = new BaseApi("/api/notes/note");
```

### 2. 装配：`utils/hook.ts`

```ts
import { defineListPage } from "@/sdk/plugin";

import { noteApi } from "./api";

// 最小形态：不传 columns / formOptions / buttons，列与表单字段全部来自后端元数据
export function useNoteList() {
  return defineListPage({ api: noteApi, localeName: "noteList" });
}
```

`defineListPage` 的常用可选项（按需再加，别一次写满）：

| 可选项 | 作用 |
| --- | --- |
| `api` / `localeName` | 接口实例与列表词条命名空间（与模板 `locale-name` 同值） |
| `columns` | 列格式化（返回新列数组；对应 `listColumnsFormat`） |
| `buttons` | 工具栏 / 行内按钮组（对应 `tableBarButtonsProps` / `operationButtonsProps`） |
| `formOptions` | 新增 / 编辑弹层配置（对应 `addOrEditOptions`，字段仍来自后端元数据） |
| `extraAuth` / `authSuffix` | 页面专属权限位 / 显式指定权限码后缀（组件名与权限后缀不一致时用） |

### 3. 页面壳：`index.vue`

```vue
<script lang="ts" setup>
import { RePlusPage } from "@/sdk/plugin";

import { useNoteList } from "./utils/hook";

// 组件名 = 菜单种子 name = 权限点后缀（改名即断路由）
defineOptions({ name: "NoteList" });

const { api, auth, tableRef } = useNoteList();
</script>

<template>
  <RePlusPage
    ref="tableRef"
    :api="api"
    :auth="auth"
    :selection="Boolean(auth.batchDestroy)"
    locale-name="noteList"
  />
</template>
```

要点：

- `defineOptions({ name })` 必须与后端菜单种子 `name`、权限点后缀（`动作:组件名`）三者一致，改名即断路由；
- `defineListPage` 要在页面 `setup` 内**同步**调用——它按当前组件名推导权限后缀，所以先 `defineOptions` 再调用 hook；
- `:auth` 决定工具栏与行操作按钮显隐（`list` / `create` / `update` / `destroy` / `batchDestroy`…）；
- 只读页或无批量入口的页面显式 `:selection="false"`，避免「能勾选但无动作」的死交互。

## 三、弹层（addDialog / addDrawer）

弹层统一用**命令式打开 + 内容组件承载**：新增 / 编辑表单单行 `addDialog`，复杂详情用 `addDrawer`；
一句确认用 `ElMessageBox`。直接写 `<el-dialog>` / `<el-drawer>` 会被 `pnpm check:overlays` 拦下。

内容组件约定：暴露 `getPayload()`，校验失败返回 `null`（弹层保持打开）；提交成功后**先 `done()` 关弹层、再刷新列表**。

```ts
// utils/actions.ts：页面里在按钮回调中调用
import { h, ref } from "vue";
import { addDialog, addDrawer } from "@/sdk/plugin";

import NoteDetail from "../components/NoteDetail.vue";
import NoteForm from "../components/NoteForm.vue";
import { noteApi } from "./api";

/** 打开新增弹窗；onSaved 传刷新回调（如 () => tableRef.value?.handleGetData()） */
export function openCreateNote(onSaved?: () => void) {
  const formRef = ref();

  addDialog({
    title: "新建便签",
    width: "560px",
    draggable: true,
    destroyOnClose: true,
    sureBtnLoading: true,
    contentRenderer: () => h(NoteForm, { ref: formRef }),
    beforeSure: async done => {
      const payload = formRef.value?.getPayload(); // 校验失败返回 null
      if (!payload) return;
      await noteApi.create(payload);
      done(); // 先关弹层
      onSaved?.(); // 再刷新列表
    }
  });
}

/** 打开详情抽屉：内容组件按 props 接收行数据 */
export function openNoteDetail(row: Record<string, unknown>) {
  addDrawer({
    title: "便签详情",
    size: "480px",
    destroyOnClose: true,
    contentRenderer: () => h(NoteDetail, { row })
  });
}
```

内容组件最小结构（`components/NoteForm.vue`）：

```vue
<script lang="ts" setup>
import { reactive } from "vue";

const props = defineProps<{ row?: Record<string, unknown> }>();

const form = reactive({
  title: (props.row?.title as string) ?? "",
  content: (props.row?.content as string) ?? ""
});

/** 表单校验通过返回提交载荷；失败返回 null，调用方据此保持弹层打开 */
function getPayload() {
  if (!form.title.trim()) return null;
  return { ...form };
}

defineExpose({ getPayload });
</script>

<template>
  <el-form :model="form" label-width="80px">
    <el-form-item label="标题" required>
      <el-input v-model="form.title" />
    </el-form-item>
    <el-form-item label="内容">
      <el-input v-model="form.content" type="textarea" :rows="4" />
    </el-form-item>
  </el-form>
</template>
```

要点：

- `beforeSure(done, { options, index, closeLoading })`：不调用 `done` 则弹层保持打开，适合「校验 → 提交 → 刷新」串行流程；
- 调用接口失败请自行归一提示并返回，避免 loading 悬挂（`@/utils/apiError` 的 `normalizeError`）；
- 抽屉的 `size` 是宽度（`"480px"` / `"40%"`），对话框是 `width`；
- **表单选型**：标准模型 CRUD 优先用 `RePlusPage` 的元数据表单（`addOrEditOptions`），
  只有无模型元数据 / 元数据表达不了的混合形态才手写表单组件（需登记豁免），判定表见仓库「组件手册」§六。

## 四、只读表格（DataTable）

`DataTable` 是页面级手写表格的统一封装：表头样式单一来源 + 表格可访问名（`label` / `desc`）。
只读页、弹层内表格、自定义表格都用它；裸 `<el-table>` 会被 `pnpm check:tables` 拦下。

```vue
<script lang="ts" setup>
import { computed } from "vue";
import { DataTable } from "@/sdk/plugin";

const props = defineProps<{ rows: Record<string, unknown>[] }>();

// DataTable 自有 prop 只有 label / desc；其余 el-table 属性（data / size / border 等）
// 经 $attrs 原样透传，这里用 v-bind 一次传对象。
const tableAttrs = computed(() => ({
  data: props.rows,
  size: "small",
  border: true
}));
</script>

<template>
  <DataTable v-bind="tableAttrs" :label="'便签明细'" :desc="'只读展示，不提供行操作'">
    <el-table-column prop="title" label="标题" min-width="180" />
    <el-table-column prop="content" label="内容" min-width="240" show-overflow-tooltip />
  </DataTable>
</template>
```

要点：

- 自有 props：`label`（表格可访问名，供读屏）与 `desc`（表格说明）；
- `data` / `size` / `border` / `row-key` / `max-height` 等经 `$attrs` 透传，子列直接写 `el-table-column`（槽位原样转发）；
- 列少 + 分页独立的只读展示用 `ReReadonlyTable`（见 [页面容器与数据展示](./containers)），页面级自定义表格用 `DataTable`。

## 五、选型指引

| 场景 | 用什么 | 去哪看 |
| --- | --- | --- |
| 标准模型的列表页（增删改查 + 搜索 + 批量删 + 导入导出） | `RePlusPage` + `defineListPage` + `BaseApi` | 本页 §二 · [页面容器与数据展示](./containers) |
| 新增 / 编辑表单 | 优先元数据表单（`addOrEditOptions`）；无模型元数据才手写 | [表单、输入与弹层](./forms) · [组件手册](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/component-handbook.md) §六 表单选型判定 |
| 弹窗 / 抽屉 | `addDialog` / `addDrawer` | 本页 §三 · [表单、输入与弹层](./forms) |
| 页面级自定义表格 / 弹层内表格 | `DataTable` | 本页 §四 |
| 列少 + 分页独立的只读表 | `ReReadonlyTable` | [页面容器与数据展示](./containers) |
| 远程下拉 / 实体搜索 | `ReApiSelect` / `ReApiTreeSelect` / `SearchPicker` | [表单、输入与弹层](./forms) |
| 四态收敛 / 结果页 | `ReStateContainer` / `ReResult` | [页面容器与数据展示](./containers) |
| 二开插件（不改宿主源码） | `@/sdk/plugin` 全套稳定面 | [二开插件](/advanced/plugin) · [二开任务处方索引](/advanced/recipes) |
| 组件完整清单与分组 | 组件库总览 + 仓库内组件手册 | [组件库总览](/components/) · [组件手册](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/component-handbook.md) |

通用红线（`xadmin-client` 门禁守护，见 [客户端开发](/devguidelines/client)）：

- 列表页一律走元数据协议，不手写 `el-table` + 权限逻辑；
- 弹层用 `addDialog` / `addDrawer`，不直接写 `<el-dialog>` / `<el-drawer>`；
- 文案走 i18n（zh / en 成对），样式走设计令牌（不写裸 hex / 裸 px 字号）。
