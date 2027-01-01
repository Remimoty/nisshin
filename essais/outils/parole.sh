#!/bin/bash
# Le moteur qui fait parler les voix (sherpa-onnx, licence Apache 2.0) : trop lourd pour le dépôt, il se télécharge avant de fabriquer
# l'app, et son empreinte prouve que c'est bien lui.
cd "$(dirname "$0")/../../android/app" || exit 1
empreinte=6d1bf9a2ede218d9f33115f494058b83ae5c2af8a8275e64353c3de8c83a2603
verifier() { echo "$empreinte  libs/sherpa.aar" | sha256sum -c --status 2>/dev/null; }
verifier && exit 0
mkdir -p libs
adresse=https://huggingface.co/csukuangfj/sherpa-onnx-libs/resolve/da78432ea90a1fda33002e933825e3cbf3a5ac78/android/aar/1.12.21/sherpa-onnx-static-link-onnxruntime-1.12.21.aar
for essai in 1 2 3 4 5; do
  curl -fsSL --max-time 300 -o libs/sherpa.aar "$adresse" && verifier && exit 0
  sleep $((essai * 15))
done
echo "::error::Le moteur des voix ne se télécharge pas."
exit 1
