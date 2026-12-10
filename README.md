
 update public.profiles set role = 'admin'
 where id = (select id from auth.users where email = 'greencodebr@gmail.com');

Gerar apk local, dentro da pasta android
.\gradlew assembleRelease
.\gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a #Arquitetura do celular
.\gradlew clean
.\gradlew cleanBuildCache
npx expo prebuild --clean
npx expo prebuild --platform android

npx expo start --tunnel

executa debug por cabo no apk do android
C:\Users\willi\AppData\Local\Android\Sdk\platform-tools\adb.exe logcat *:E

set PATH=%PATH%;C:\Users\willi\AppData\Local\Android\Sdk\platform-tools
adb logcat -c
adb logcat -v time ReactNativeJS:V AndroidRuntime:E DEBUG:E "*:S"

npx expo run:android
npx expo run:android --variant release

local.properties
sdk.dir=C\:\\Users\\willi\\AppData\\Local\\Android\\Sdk



app.json
"""
"plugins": [
  [
    "expo-build-properties",
    {
      "android": {
        "extraProguardRules": "-keep class net.sf.sevenzipjbinding.** { *; }\n-dontwarn net.sf.sevenzipjbinding.**\n-keepclasseswithmembernames class * { native <methods>; }"
      }
    }
  ]
]
"""



#hq-comic-ads-1

