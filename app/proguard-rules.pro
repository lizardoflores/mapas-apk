-keepattributes *Annotation*, InnerClasses, Signature
-keepclassmembers class com.lizardo.ruta5pois.data.model.** { *; }
-keep class com.lizardo.ruta5pois.data.model.** { *; }

-dontwarn com.google.firebase.**
-keep class com.google.firebase.database.** { *; }

-dontwarn org.osmdroid.**
-keep class org.osmdroid.** { *; }
