<template>
  <section class="page">
    <header class="page-head">
      <div><h2>外业交接文件</h2><p class="page-desc">在不同的巡护浏览器之间交接未接收的单据。</p></div>
      <RouterLink class="btn" to="/field-inbox">返回交接收件箱</RouterLink>
    </header>

    <div class="field-archive">
      <section aria-label="导出待接收单">
        <h3>导出待接收单</h3>
        <p>本浏览器有 {{ pending.length }} 张未接收的交接单。</p>
        <button class="btn primary" :disabled="!pending.length" type="button" @click="download">
          下载交接文件
        </button>
      </section>

      <section aria-label="导入交接文件">
        <h3>导入交接文件</h3>
        <label>交接文件 <input type="file" accept="application/json,.json" @change="read" /></label>
        <p v-if="message" role="status">{{ message }}</p>
        <template v-if="preview && preview.length">
          <table class="data-table">
            <thead><tr><th>交接编号</th><th>交接事项</th><th>原记录</th></tr></thead>
            <tbody>
              <tr v-for="entry in preview" :key="entry.id">
                <td>{{ entry.id }}</td><td>{{ workflows[entry.kind].label }}</td><td>{{ entry.sourceNumber }}</td>
              </tr>
            </tbody>
          </table>
          <button class="btn primary" type="button" @click="apply">导入收件箱</button>
        </template>
      </section>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { decodeTransferFile, encodeTransferFile, importTransfers, listTransfers, workflows } from '@/field/transfer'
import type { Transfer } from '@/field/transfer'

const entries = ref(listTransfers())
const pending = computed(() => entries.value.filter(entry => !entry.acceptedAt))
const preview = ref<Transfer[] | null>(null)
const message = ref('')
let readNumber = 0

function download() {
  const file = new Blob([encodeTransferFile(pending.value)], { type: 'application/json' })
  const url = URL.createObjectURL(file)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = '巡护交接.json'
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function read(event: Event) {
  const current = ++readNumber
  const file = (event.target as HTMLInputElement).files?.[0]
  preview.value = null
  message.value = ''
  if (!file) return
  try {
    const content = await file.text()
    if (current !== readNumber) return
    preview.value = decodeTransferFile(content)
    message.value = `读到 ${preview.value.length} 张交接单`
  } catch (error) {
    if (current === readNumber) message.value = error instanceof Error ? error.message : String(error)
  }
}

function apply() {
  if (!preview.value) return
  try {
    const count = importTransfers(preview.value)
    preview.value = null
    entries.value = listTransfers()
    message.value = `已导入 ${count} 张新交接单`
  } catch (error) {
    message.value = error instanceof Error ? error.message : String(error)
  }
}
</script>

<style scoped>
.field-archive {
  display: grid;
  gap: 1.5rem;
}
.field-archive .data-table {
  margin-block: 1rem;
}
</style>
