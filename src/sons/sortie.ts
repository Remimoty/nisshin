/* La sortie audio de l'app, partagée par l'ambiance et les sons au toucher. Elle s'éteint dès que plus rien ne joue :
   sinon Android croirait qu'une musique est en cours, et la batterie en pâtirait. */

let son: AudioContext | undefined, extinction: ReturnType<typeof setTimeout>;

/** Allume la sortie. À appeler pendant un toucher : le téléphone refuse le son autrement. */
export function allumer() {
  clearTimeout(extinction);
  son ??= new AudioContext({ latencyHint: "interactive" });
  if (son.state != "running") void son.resume();
  return son;
}

export function eteindreDans(secondes: number) {
  clearTimeout(extinction);
  extinction = setTimeout(() => void son?.suspend(), secondes * 1000);
}
