<template>
  <section class="page">
    <header class="page-head">
      <div><h2>交接收件箱</h2><p class="page-desc">核对原记录和接收内容，接收后进入实际工作台。</p></div>
      <div class="page-actions">
        <RouterLink class="btn" to="/field-dispatch">准备交接单</RouterLink>
        <RouterLink class="btn" to="/field-archive">外业交接文件</RouterLink>
      </div>
    </header>
    <p v-if="!entries.length">暂时没有交接单。</p>
    <article v-for="entry in entries" :key="entry.id" class="receipt">
      <h3>{{ workflows[entry.kind].label }} · {{ entry.id }}</h3>
      <p>原记录 {{ entry.sourceNumber }} · {{ entry.sourceStatus }}</p>
      <dl>
        <template v-for="(value, field) in entry.values" :key="field">
          <dt>{{ field }}</dt><dd>{{ value }}</dd>
        </template>
      </dl>
      <div v-if="entry.acceptedAt">
        <span>已接收</span> ·
        <RouterLink :to="'/' + workflows[entry.kind].destination">
          前往{{ moduleMeta(workflows[entry.kind].destination).name }}
        </RouterLink>
      </div>
      <button v-else class="btn primary" type="button" @click="accept(entry.id)">
        接收至{{ moduleMeta(workflows[entry.kind].destination).name }}
      </button>
      <p v-if="messages[entry.id]" role="status">{{ messages[entry.id] }}</p>
    </article>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { moduleMeta } from '@/api/local-service'
import { acceptTransfer, listTransfers, workflows } from '@/field/transfer'

const entries = ref(listTransfers().slice().reverse())
const messages = ref<Record<string, string>>({})

function accept(id: string) {
  try {
    acceptTransfer(id)
    entries.value = listTransfers().slice().reverse()
    delete messages.value[id]
  } catch (error) {
    messages.value[id] = error instanceof Error ? error.message : String(error)
  }
}
</script>

<style scoped>
.receipt {
  margin-block: 1rem;
  border: 1px solid #cbd5cf;
  border-radius: .5rem;
  padding: 1rem;
}
.receipt dl {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: .35rem 1rem;
}
.receipt dd {
  margin: 0;
  overflow-wrap: anywhere;
}
</style>
