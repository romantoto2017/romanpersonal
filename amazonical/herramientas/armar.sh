#!/usr/bin/env bash
# Arma la app: junta el juego con el motor de la selva en www/ y lo empaqueta en descarga/Amazonical.apk.
# Necesita: javac, aapt, dalvik-exchange, zipalign, apksigner y el android.jar de la plataforma 23 (paquetes de Debian/Ubuntu).
# La llave de firma no va al repo. Android solo deja actualizar encima si la firma la misma llave: guardala.
set -euo pipefail
raiz=$(cd "$(dirname "$0")/.." && pwd)
sal=${1:-$(mktemp -d)}
llave=${AMAZONICAL_LLAVE:-$raiz/android/llave.p12}
jar=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
rm -rf "$sal/www" "$sal/apk"; mkdir -p "$sal/www/selva" "$sal/apk/assets" "$sal/apk/clases" "$raiz/descarga"

cd "$raiz"
cp -r index.html estilo.css js lib img modelos fuentes sonidos "$sal/www/"
cp ../selva-amazonas/js/{core,bake,leaves,materials,terrain,plants,wood,water,sky,post}.js "$sal/www/selva/"
sed -i 's#"\.\./selva-amazonas/js/"#"./selva/"#' "$sal/www/index.html"
grep -q '"selva/": "./selva/"' "$sal/www/index.html"

cp -r "$sal/www" "$sal/apk/assets/www"
javac -nowarn --release 8 -cp "$jar" -d "$sal/apk/clases" android/src/ar/amazonical/Juego.java
dalvik-exchange --dex --min-sdk-version=24 --output="$sal/apk/classes.dex" "$sal/apk/clases"
aapt package -f -M android/AndroidManifest.xml -S android/res -A "$sal/apk/assets" -I "$jar" -F "$sal/apk/crudo.apk"
(cd "$sal/apk" && aapt add crudo.apk classes.dex)
zipalign -f 4 "$sal/apk/crudo.apk" "$sal/apk/alineado.apk"

if [ ! -f "$llave" ]; then
  keytool -genkeypair -keystore "$llave" -storetype PKCS12 -storepass amazonical -alias amazonical -keyalg RSA -keysize 3072 -validity 10950 -dname 'CN=Amazonical'
  echo "Llave nueva en $llave"
fi
apksigner sign --ks "$llave" --ks-pass pass:amazonical --ks-key-alias amazonical --out descarga/Amazonical.apk "$sal/apk/alineado.apk"
rm -f descarga/Amazonical.apk.idsig
apksigner verify --verbose --min-sdk-version 24 descarga/Amazonical.apk | head -4
echo "www: $sal/www"; ls -l descarga/Amazonical.apk
