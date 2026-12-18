import qrcode from "qrcode-generator";

/** Converts the pairing payload into a QR code module matrix (error correction M). Loaded only in the online chunk. */
export async function qrModules(payload: string): Promise<{ size: number; modules: boolean[] }> {
  const qr = qrcode(0, "M");
  qr.addData(payload);
  qr.make();
  const size = qr.getModuleCount();
  const modules: boolean[] = [];
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) modules.push(qr.isDark(r, c));
  return { size, modules };
}
