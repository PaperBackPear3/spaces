/** What is used of fflate. */
interface Entry { readonly name: string; readonly size: number; readonly originalSize: number }
export interface Fflate {
  unzipSync(b: Uint8Array, o: { filter(e: Entry): boolean }): Record<string, Uint8Array>
  zipSync(files: Record<string, Uint8Array>, o: { level: 0 }): Uint8Array
}
/**
 * Word and Excel files are zips, and a small zip can hold more than any memory. This opens one within limits, throws away what is not
 * needed to look at it, and makes a new one that is not compressed: a library that opens that finds nothing left to inflate.
 * What an entry says it will be is also the most that is taken from it, so lying about it does not help.
 */
export function unpack(bytes: ArrayBuffer): Uint8Array {
  const { unzipSync, zipSync } = (globalThis as unknown as { fflate: Fflate }).fflate, ALL = 120e6, WORDS = 30e6
  let all = 0, text = 0, n = 0
  const files = unzipSync(new Uint8Array(bytes), { filter(e) {
    // macros, and files kept in the file: nobody here opens them
    if (/(^|\/)(embeddings|activeX|ctrlProps|printerSettings)\/|vbaProject\w*\.bin$/i.test(e.name)) return false
    all += e.originalSize; if (/\.(xml|rels|bin)$/i.test(e.name)) text += e.originalSize
    if (++n > 5000 || all > ALL || text > WORDS) throw new Error('too big')
    return true
  } })
  // these files never declare entities, except to make them multiply
  for (const [name, b] of Object.entries(files)) if (/\.(xml|rels)$/i.test(name) && new TextDecoder('latin1').decode(b.subarray(0, 4000)).replaceAll('\0', '').includes('<!DOCTYPE')) throw new Error('not one of these files')
  return zipSync(files, { level: 0 })
}
