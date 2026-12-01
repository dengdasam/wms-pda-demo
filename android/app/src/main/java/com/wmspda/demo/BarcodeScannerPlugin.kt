package com.wmspda.demo

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * 扫码插件 —— 对应象棋项目里的 NativeEnginePlugin，位置相同、契约不同。
 *
 * PDA 扫码常见两种接入方式：
 *  1) 键盘楔入（keyboard wedge）：扫码枪把条码当键盘输入，WebView 里的 input 直接收，
 *     Web 端的扫码框就能用，无需原生代码（本示例默认走这条，最省事）。
 *  2) 广播（broadcast）：扫码枪 App 发 Intent 广播，这里注册 receiver 接收并回传 JS。
 *
 * 本插件实现第 2 种的骨架。真机接入时把 SCAN_ACTION 改成设备厂商的广播 action 即可。
 */
@CapacitorPlugin(name = "BarcodeScanner")
class BarcodeScannerPlugin : Plugin() {

    companion object {
        // 常见 PDA 扫码广播 action（示例值，按设备厂商文档修改）
        private const val SCAN_ACTION = "com.wmspda.demo.SCAN"
        private const val EXTRA_BARCODE = "barcode"
    }

    private var pendingCall: PluginCall? = null
    private var receiver: BroadcastReceiver? = null

    /** 启动一次扫码：等待扫码枪广播，拿到条码后 resolve */
    @PluginMethod
    fun scan(call: PluginCall) {
        pendingCall?.let { notifyListeners("scan", JSObject().put("cancelled", true)) }
        pendingCall = call
        if (receiver == null) {
            receiver = object : BroadcastReceiver() {
                override fun onReceive(context: Context, intent: Intent) {
                    val code = intent.getStringExtra(EXTRA_BARCODE) ?: return
                    val ret = JSObject().put("code", code).put("format", "auto")
                    notifyListeners("scan", ret)
                    pendingCall?.resolve(ret)
                    pendingCall = null
                }
            }
            val filter = IntentFilter(SCAN_ACTION)
            context.registerReceiver(receiver, filter)
        }
        call.setKeepAlive(true)
    }

    /** 取消等待扫码 */
    @PluginMethod
    fun cancel(call: PluginCall) {
        pendingCall = null
        call.resolve()
    }

    /** 是否支持原生扫码（Web 端会走 Web 实现，这里返回设备信息） */
    @PluginMethod
    fun info(call: PluginCall) {
        val ret = JSObject()
        ret.put("available", true)
        ret.put("mode", "broadcast")
        ret.put("action", SCAN_ACTION)
        call.resolve(ret)
    }

    override fun handleOnDestroy() {
        receiver?.let { context.unregisterReceiver(it) }
        receiver = null
        pendingCall = null
        super.handleOnDestroy()
    }
}
