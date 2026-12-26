# Capacitor bridge y plugins descubiertos mediante anotaciones/reflexión.
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * { @com.getcapacitor.PluginMethod <methods>; }
-dontwarn org.slf4j.**
-keep class com.lizardo.ruta5ns.RouteAlertsPlugin { *; }
-keep class com.lizardo.ruta5ns.RouteAlertService { *; }
-keep class com.lizardo.ruta5ns.DocumentFilesPlugin { *; }
