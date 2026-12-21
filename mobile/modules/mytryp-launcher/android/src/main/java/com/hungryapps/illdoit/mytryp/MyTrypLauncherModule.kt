package com.hungryapps.illdoit.mytryp

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class MyTrypLauncherModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("MyTrypLauncher")
    AsyncFunction("open") {
      val activity = appContext.currentActivity ?: throw Exceptions.MissingActivity()
      val passenger = "com.hungrydevelopers.tryp"
      fun launch(intent: Intent?): Boolean {
        if (intent == null) return false
        return try {
          activity.startActivity(intent)
          true
        } catch (_: ActivityNotFoundException) {
          false
        } catch (_: SecurityException) {
          false
        }
      }
      launch(activity.packageManager.getLaunchIntentForPackage(passenger)) ||
        launch(Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$passenger"))
          .setPackage("com.android.vending"))
    }
  }
}
