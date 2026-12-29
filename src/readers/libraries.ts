// By path, and not by name: some packages do not offer these files to whoever builds an app
import xlsx from '../../node_modules/@e965/xlsx/dist/xlsx.core.min.js?url'
import docx from '../../node_modules/docx-preview/dist/docx-preview.min.js?url'
import purify from '../../node_modules/dompurify/dist/purify.min.js?url'
import fflate from '../../node_modules/fflate/umd/index.js?url'
import jszip from '../../node_modules/jszip/dist/jszip.min.js?url'
import heif from '../../node_modules/libheif-js/libheif-wasm/libheif.js?url'
import heifWasm from '../../node_modules/libheif-js/libheif-wasm/libheif.wasm?url'
import marked from '../../node_modules/marked/lib/marked.umd.js?url'
import pdf from '../../node_modules/pdfjs-dist/legacy/build/pdf.min.mjs?url'
import pdfWorker from '../../node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import dingbats from '../../node_modules/pdfjs-dist/standard_fonts/FoxitDingbats.pfb?url'
import symbols from '../../node_modules/pdfjs-dist/standard_fonts/FoxitSymbol.pfb?url'
import jbig2 from '../../node_modules/pdfjs-dist/wasm/jbig2.wasm?url'
import openjpeg from '../../node_modules/pdfjs-dist/wasm/openjpeg.wasm?url'
import { Away } from '../ports/viewer.ts'
import { plain } from './plain.ts'

/** Their addresses, all of our own site. Each one is its own file, as its author made it: the build does not touch them (README). */
const ADDRESS = { xlsx, docx, purify, fflate, jszip, heif, 'heif.wasm': heifWasm, marked, pdf, 'pdf.worker': pdfWorker, 'FoxitDingbats.pfb': dingbats, 'FoxitSymbol.pfb': symbols, 'jbig2.wasm': jbig2, 'openjpeg.wasm': openjpeg }

/** From the saved copy of the app, or from the network the first time. */
export async function take<N extends keyof typeof ADDRESS>(...names: N[]): Promise<Record<N, Blob>> {
  const get = async (n: N): Promise<Blob> => {
    const r = await fetch(ADDRESS[n]).catch(() => null)
    if (!r?.ok) throw new Away(n)
    return n === 'pdf' || n === 'pdf.worker' ? new Blob([plain(await r.text(), n === 'pdf' ? 'pdfjs' : 'pdfjsWorkerParts')]) : r.blob()
  }
  return Object.fromEntries(await Promise.all(names.map(async (n) => [n, await get(n)]))) as Record<N, Blob>
}
