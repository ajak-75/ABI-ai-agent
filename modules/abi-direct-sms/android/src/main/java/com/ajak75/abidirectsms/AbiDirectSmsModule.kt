package com.ajak75.abidirectsms

import android.Manifest
import android.app.Activity
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.telephony.SmsManager
import androidx.core.content.ContextCompat
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.UUID
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger

/**
 * 문자 바로 보내기.
 *
 * expo-sms는 문자 화면을 열어 사장님이 보내기를 한 번 더 눌러야 한다.
 * 이 모듈은 SEND_SMS 권한이 허용된 뒤 SmsManager로 글자 문자를 바로 보낸다.
 * 사진 붙은 문자(MMS)는 여기서 보내지 않는다 — 그건 기존 문자 화면 방식이 맡는다.
 *
 * 발송 결과는 sent PendingIntent 브로드캐스트로 받아 JS에 돌려준다.
 * 실패 코드는 JS가 쉬운 말로 바꿔 사장님께 알리고 문자 화면으로 폴백한다.
 */
class AbiDirectSmsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("AbiDirectSms")

    AsyncFunction("sendTextAsync") { phone: String, body: String, promise: Promise ->
      sendText(phone, body, promise)
    }
  }

  private fun sendText(phone: String, body: String, promise: Promise) {
    val ctx = context
    if (!ctx.packageManager.hasSystemFeature(PackageManager.FEATURE_TELEPHONY)) {
      promise.reject(CodedException("sms_unavailable", "이 폰에서는 문자를 바로 보낼 수 없습니다.", null))
      return
    }
    if (
      ContextCompat.checkSelfPermission(ctx, Manifest.permission.SEND_SMS) !=
        PackageManager.PERMISSION_GRANTED
    ) {
      promise.reject(CodedException("sms_permission_denied", "문자 보내기 허용이 필요합니다.", null))
      return
    }
    if (phone.isBlank() || body.isBlank()) {
      promise.reject(CodedException("sms_invalid", "번호나 내용이 비어 있습니다.", null))
      return
    }

    val smsManager: SmsManager = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      ctx.getSystemService(SmsManager::class.java)
    } else {
      @Suppress("DEPRECATION")
      SmsManager.getDefault()
    }
    val parts = smsManager.divideMessage(body)
    if (parts.isNullOrEmpty()) {
      promise.reject(CodedException("sms_invalid", "보낼 내용이 비어 있습니다.", null))
      return
    }

    val action = "com.ajak75.abidirectsms.SMS_SENT.${UUID.randomUUID()}"
    val remaining = AtomicInteger(parts.size)
    val finished = AtomicBoolean(false)
    val handler = Handler(Looper.getMainLooper())

    lateinit var receiver: BroadcastReceiver
    fun finish(code: String?, message: String?) {
      if (!finished.compareAndSet(false, true)) return
      handler.removeCallbacksAndMessages(null)
      try {
        ctx.unregisterReceiver(receiver)
      } catch (_: IllegalArgumentException) {
        // 이미 해제됐으면 그대로 둔다.
      }
      if (code == null) {
        promise.resolve(null)
      } else {
        promise.reject(CodedException(code, message ?: "문자를 보내지 못했습니다.", null))
      }
    }

    receiver = object : BroadcastReceiver() {
      override fun onReceive(receiverContext: Context, intent: Intent) {
        when (resultCode) {
          Activity.RESULT_OK -> {
            if (remaining.decrementAndGet() <= 0) finish(null, null)
          }
          SmsManager.RESULT_ERROR_NO_SERVICE ->
            finish("sms_no_service", "전파가 안 잡혀 문자를 보내지 못했습니다.")
          SmsManager.RESULT_ERROR_RADIO_OFF ->
            finish("sms_radio_off", "비행기 모드라 문자를 보내지 못했습니다.")
          SmsManager.RESULT_ERROR_LIMIT_EXCEEDED ->
            finish("sms_limit_exceeded", "문자를 너무 많이 보내 잠시 막혔습니다.")
          else ->
            finish("sms_generic_failure", "문자를 보내지 못했습니다.")
        }
      }
    }

    val filter = IntentFilter(action)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      ctx.registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED)
    } else {
      @Suppress("UnspecifiedRegisterReceiverFlag")
      ctx.registerReceiver(receiver, filter)
    }

    // 발송 결과가 영영 안 오면 사장님이 기다리지 않게 끊는다.
    handler.postDelayed({ finish("sms_timeout", "문자 발송 확인이 늦어지고 있습니다.") }, 60_000)

    try {
      val sentIntents = ArrayList<PendingIntent>(parts.size)
      for (index in parts.indices) {
        val intent = Intent(action).setPackage(ctx.packageName)
        sentIntents.add(
          PendingIntent.getBroadcast(
            ctx,
            index,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
          )
        )
      }
      smsManager.sendMultipartTextMessage(phone, null, parts, sentIntents, null)
    } catch (error: SecurityException) {
      finish("sms_permission_denied", "문자 보내기 허용이 필요합니다.")
    } catch (error: Exception) {
      finish("sms_generic_failure", error.message ?: "문자를 보내지 못했습니다.")
    }
  }
}
