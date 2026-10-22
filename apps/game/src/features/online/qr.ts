import qrcode from "qrcode-generator";

/** Eşleşme yükünü karekod modül matrisine çevirir (hata düzeltme M). Yalnızca çevrim içi parçada yüklenir. */
export async function qrModules(payload: string): Promise<{ size: number; modules: boolean[] }> {
  const qr = qrcode(0, "M");
  qr.addData(payload);
  qr.make();
  const size = qr.getModuleCount();
  const modules: boolean[] = [];
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) modules.push(qr.isDark(r, c));
  return { size, modules };
}
