/**
 * 全局作业会话 —— 常驻信息卡与各作业页面之间的共享状态。
 *
 * 设计意图：各页面只负责自己的表单与领域逻辑，把当前单据/明细/反馈/扫码记录
 * 写进会话；App 的作业信息卡（单据、进度、状态、计时）与底部一行指导条从会话读取。
 * 模块级 ref 保证全应用单例，无需 Pinia。
 */
import { ref } from 'vue'
import type { ScanResult } from '../domain/model'

export interface WorkFeedback {
  ok: boolean
  text: string
}

const activeDocId = ref<string | null>(null)
const activeLineId = ref<string | null>(null)
const feedback = ref<WorkFeedback | null>(null)
const hint = ref('扫描单据或物料条码，开始本次作业。')
const recentScans = ref<ScanResult[]>([])
const startedAt = ref(Date.now())

export function useSession() {
  function setContext(docId: string | null, lineId: string | null, nextHint?: string) {
    activeDocId.value = docId
    activeLineId.value = lineId
    if (nextHint) hint.value = nextHint
  }

  function setFeedback(ok: boolean, text: string) {
    feedback.value = { ok, text }
  }

  function clearFeedback() {
    feedback.value = null
    hint.value = '扫描单据或物料条码，开始本次作业。'
  }

  function pushScan(scan: ScanResult) {
    recentScans.value = [scan, ...recentScans.value].slice(0, 8)
  }

  function reset() {
    activeDocId.value = null
    activeLineId.value = null
    feedback.value = null
    recentScans.value = []
    startedAt.value = Date.now()
    hint.value = '扫描单据或物料条码，开始本次作业。'
  }

  return {
    activeDocId, activeLineId, feedback, hint, recentScans, startedAt,
    setContext, setFeedback, clearFeedback, pushScan, reset
  }
}
