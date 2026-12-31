/** La partie éclairée de la lune : un bord rond, et l'ombre qui se creuse ou se gonfle. age va de 0 (nouvelle) à 180 (pleine). */
export function cheminDeLune(cx: number, cy: number, r: number, age: number) {
  const croit = age < 180,
    large = Math.cos((age * Math.PI) / 180);
  return `M${cx} ${cy - r}A${r} ${r} 0 0 ${croit ? 1 : 0} ${cx} ${cy + r}A${Math.abs(large) * r} ${r} 0 0 ${croit == large > 0 ? 0 : 1} ${cx} ${cy - r}Z`;
}
