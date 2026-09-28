# ProGuard rules for CropAI
-keepattributes *Annotation*
-keepattributes SourceFile,LineNumberTable
-keep class com.cropai.app.** { *; }
-dontwarn android.webkit.**
