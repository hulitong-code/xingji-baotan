/** Reject non-GLB responses, including HTML returned by a 200 fallback. */
export function isValidGlb(data) {
  if (!(data instanceof ArrayBuffer) || data.byteLength < 20) return false;
  const header = new DataView(data, 0, 12);
  return header.getUint32(0, true) === 0x46546c67 &&
    header.getUint32(4, true) === 2 && header.getUint32(8, true) === data.byteLength;
}
