/** File layout (docs/39 §3.1). */
export const SLOT = "slot0";
export const DAILY = `${SLOT}/daily`;
export const NAMED = `${SLOT}/named`;
export const SAFETY = `${SLOT}/safety`;
export const CORRUPT = `${SLOT}/corrupt`;
export const DEVICE = "device";
export const META_HINT = "meta.json";

export const SNAP_RE = /^snap-(\d{12})\.mks$/;
export const JOURNAL_RE = /^journal-(\d{12})\.mkj$/;

export const pad12 = (n: number) => String(n).padStart(12, "0");
export const snapName = (seq: number) => `snap-${pad12(seq)}.mks`;
export const journalName = (baseSeq: number) => `journal-${pad12(baseSeq)}.mkj`;

/** Unix ms -> YYYYMMDD (UTC). core does not use `Date`; civil calendar arithmetic (Howard Hinnant). */
export function ymd(ms: number): string {
  const days = Math.floor(ms / 86_400_000);
  const z = days + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const y = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp < 10 ? mp + 3 : mp - 9;
  const year = m <= 2 ? y + 1 : y;
  return `${year}${String(m).padStart(2, "0")}${String(d).padStart(2, "0")}`;
}
