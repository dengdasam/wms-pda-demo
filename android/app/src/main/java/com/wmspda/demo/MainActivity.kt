package com.wmspda.demo

import com.getcapacitor.BridgeActivity

/**
 * Capacitor 宿主 Activity。
 * UI 全部由 WebView 里的 Vue 前端渲染；本类只负责装载 Bridge 与原生插件。
 * 真实 PDA 上扫码由 BarcodeScannerPlugin 处理（摄像头 / 扫码枪广播）。
 */
class MainActivity : BridgeActivity()
