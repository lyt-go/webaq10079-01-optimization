<template>
  <section class="page">
    <header class="page-head">
      <div><h2>外业交接</h2><p class="page-desc">从巡护记录准备接收单，交给对应工作台继续办理。</p></div>
      <RouterLink class="btn" to="/field-inbox">打开交接收件箱</RouterLink>
    </header>

    <form class="field-transfer-form" @submit.prevent="send">
      <label>交接事项
        <select v-model="kind" @change="changeKind">
          <option v-for="(workflow, id) in workflows" :key="id" :value="id">{{ workflow.label }}</option>
        </select>
      </label>
      <label>原记录
        <select v-model.number="id" @change="changeSource" required>
          <option :value="0" disabled>选择要交接的原记录</option>
          <option v-for="row in sources" :key="String(row.id)" :value="Number(row.id)">{{ sourceLabel(kind, row) }}</option>
        </select>
      </label>
      <p v-if="!sources.length">当前没有可交接的记录。从<RouterLink :to="'/' + flow.source">{{ moduleMeta(flow.source).name }}</RouterLink>办理后回来。</p>
      <label v-for="field in flow.fields" :key="field">{{ field }}
        <input v-model="values[field]" required />
      </label>
      <button class="btn primary" :disabled="!id" type="submit">送交{{ moduleMeta(flow.destination).name }}</button>
      <p v-if="message" role="status">{{ message }}</p>
    </form>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { moduleMeta } from '@/api/local-service'
import { createTransfer, sourceLabel, sourceRecords, workflows } from '@/field/transfer'
import type { TransferKind } from '@/field/transfer'

const kind = ref<TransferKind>('closure')
const id = ref(0)
const values = ref<Record<string, string>>({})
const message = ref('')
const flow = computed(() => workflows[kind.value])
const sources = computed(() => sourceRecords(kind.value))

function changeKind() {
  id.value = 0
  values.value = {}
  message.value = ''
}

function changeSource() {
  const row = sources.value.find(item => Number(item.id) === id.value)
  values.value = row ? flow.value.defaults(row) : {}
  message.value = ''
}

function send() {
  try {
    const entry = createTransfer(kind.value, id.value, values.value)
    message.value = `交接单 ${entry.id} 已送交`
  } catch (error) {
    message.value = error instanceof Error ? error.message : String(error)
  }
}
</script>

<style scoped>
.field-transfer-form {
  display: grid;
  align-items: start;
  gap: 1rem;
  max-width: 42rem;
}
.field-transfer-form label {
  display: grid;
  gap: .35rem;
}
.field-transfer-form select,
.field-transfer-form input {
  width: 100%;
  min-inline-size: 0;
  padding: .5rem;
}
.field-transfer-form button {
  justify-self: start;
}
</style>
