# Ce que R8 ne doit ni retirer ni renommer.

# Notre code : la page l'appelle par son nom (@JavascriptInterface), Android par le manifeste, les essais aussi. Il ne pèse presque rien.
-keep class fr.nisshin.** { *; }
-keepattributes *Annotation*,InnerClasses,Signature,SourceFile,LineNumberTable

# Les voix : le moteur, en C++, lit ces objets champ par champ.
-keep class com.k2fsa.sherpa.onnx.** { *; }

# L'IA et le traducteur du téléphone. Aucun émulateur n'a la première : on ne prend pas de risque avec elle.
-keep class com.google.mlkit.genai.** { *; }
-keep class com.google.android.gms.internal.mlkit_genai_** { *; }
-keep class com.google.mlkit.nl.translate.** { *; }
