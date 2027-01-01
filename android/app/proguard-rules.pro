# 탑골 장기왕 : 진짜 장기의 시작 — 릴리스(R8) ProGuard 규칙
# Capacitor 라이브러리 기본 규칙(consumer)에 더해, 플러그인 @PluginMethod 가 R8 full mode 에서
# 제거되지 않도록 패키지 단위로 보수적으로 유지합니다.

-keep class com.getcapacitor.community.admob.** { *; }
-keep class ee.forgr.nativepurchases.** { *; }
-keep class com.android.billingclient.** { *; }
-keep class com.google.android.libraries.ads.mobile.sdk.** { *; }

# WebView JS 브리지에서 리플렉션으로 접근하는 Capacitor 플러그인/어노테이션
-keep @com.getcapacitor.annotation.CapacitorPlugin public class * { *; }
-keep @com.getcapacitor.PluginMethod public <methods>;
-keepclassmembers class * extends com.getcapacitor.Plugin { *; }

# 스택트레이스 가독성 (Play Console 비정상 종료 보고용)
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
