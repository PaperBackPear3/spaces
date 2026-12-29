// Documents made here, good ones and bad ones, so that none is kept in the repository.
import { strToU8, zipSync } from 'fflate'
import * as XLSX from '@e965/xlsx'

/** A PDF written by hand: each page is a colour with its number on it. `extra` are more objects from number 5 on, `page` goes in every page, `root` in the document. */
export function pdf(pages = 5, { extra = [], page = '', root = '', size = [300, 400], draw = '' } = {}) {
  const COLORS = ['1 .5 0', '0 .5 1', '.2 .7 .3', '.8 .2 .4', '.5 .3 .8'], first = 5 + extra.length, objects = [`<</Type/Catalog/Pages 2 0 R${root}>>`, `<</Type/Pages/Count ${pages}/Kids[${Array.from({ length: pages }, (_, i) => `${first + i * 2} 0 R`).join(' ')}]>>`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>', '<<>>', ...extra]
  for (let i = 0; i < pages; i++) {
    const s = `${COLORS[i % 5]} rg 0 0 ${size[0]} ${size[1]} re f 1 1 1 rg BT /F 60 Tf 40 ${size[1] / 2 - 60} Td (${i + 1}) Tj ET ${draw}`
    objects.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${size.join(' ')}]/Resources<</Font<</F 3 0 R>>/XObject<</X 5 0 R>>>>/Contents ${first + i * 2 + 1} 0 R${page}>>`, `<</Length ${s.length}>>stream\n${s}\nendstream`)
  }
  let out = '%PDF-1.7\n'; const at = objects.map((o, i) => { const n = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return n }), x = out.length
  return Buffer.from(`${out}xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer<</Size ${objects.length + 1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`, 'latin1')
}

/** 96 by 64, orange with a blue rectangle in the middle, from the encoder of libheif. */
export const HEIC = Buffer.from('AAAAHGZ0eXBoZWljAAAAAG1pZjFoZWljbWlhZgAAAVZtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAACJpbG9jAAAAAERAAAEAAQAAAAABegABAAAAAAAAAGkAAAAjaWluZgAAAAAAAQAAABVpbmZlAgAAAAABAABodmMxAAAAAA5waXRtAAAAAAABAAAA1mlwcnAAAAC3aXBjbwAAAHhodmNDAQNwAAAAkAAAAAAAHvAA/P34+AAADwNgAAEAGEABDAH//wNwAAADAJAAAAMAAAMAHroCQGEAAQArQgEBA3AAAAMAkAAAAwAAAwAeoDCBBZbqSSmubgIaDAgAAAMAyAAAAwAIQGIAAQAHRAHBcrAiQAAAABNjb2xybmNseAABAA0ABoAAAAAUaXNwZQAAAAAAAABgAAAAQAAAABBwaXhpAAAAAAMICAgAAAAXaXBtYQAAAAAAAAABAAEEgQIDBAAAAHFtZGF0AAAAZSgBrxOAeR7A1ks+4RT/6MdT/aMmylH9Qz/yfB98Bx3+3kF0n4D1JK686AN9Tqs78VMWP0MtS9pD5focKc+Ncg0Xz2gqH7SNC9GPuvGjNv6owULpy5Q2wvod9zK8UD/3lUchkBbQ', 'base64')
/** The same, but it says it is this big. */
export const heicSaying = (w, h) => { const b = Buffer.from(HEIC), i = b.indexOf('ispe') + 8; b.writeUInt32BE(w, i); b.writeUInt32BE(h, i + 4); return b }

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"'
const links = (s) => `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${s}</Relationships>`, link = (id, type, to, more = '') => `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${to}"${more}/>`
export const words = (t) => `<w:p><w:r><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`
export const picture = (id) => `<w:p><w:r><w:drawing><wp:inline><wp:extent cx="2400000" cy="1200000"/><wp:docPr id="1" name="x"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="1" name="x"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip ${id}/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="2400000" cy="1200000"/></a:xfrm><a:prstGeom prst="rect"/></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`
/** Word. `rels` and `files` are what is around the words. */
export const docx = (body, { rels = '', files = {}, head = '' } = {}) => Buffer.from(zipSync({
  '[Content_Types].xml': strToU8(`${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="html" ContentType="text/html"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`),
  '_rels/.rels': strToU8(links(link('rId1', 'officeDocument', 'word/document.xml'))), 'word/_rels/document.xml.rels': strToU8(links(rels)),
  'word/document.xml': strToU8(`${XML}${head}<w:document ${W}><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>`), ...Object.fromEntries(Object.entries(files).map(([n, v]) => [n, typeof v === 'string' ? strToU8(v) : v])),
}))
docx.link = link
export const table = (...rows) => `<w:tbl><w:tblPr/><w:tblGrid/>${rows.map((r) => `<w:tr>${r.map((c) => `<w:tc>${words(c)}</w:tc>`).join('')}</w:tr>`).join('')}</w:tbl>`

/** Excel: `{ sheet name: rows }`. A cell can be a whole one of SheetJS. */
export function xlsx(sheets, type = 'xlsx') {
  const book = XLSX.utils.book_new()
  for (const [name, rows] of Object.entries(sheets)) XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), name)
  return XLSX.write(book, { type: 'buffer', bookType: type, compression: true })
}
export const zip = (files) => Buffer.from(zipSync(Object.fromEntries(Object.entries(files).map(([n, v]) => [n, typeof v === 'string' ? strToU8(v) : v]))))
/** The same zip, but that file says another size. */
export function lying(z, name, size) {
  const b = Buffer.from(z)
  for (let i = 0; (i = b.indexOf(name, i)) >= 0; i++) for (const [mark, back, at] of [[0x04034b50, 30, 22], [0x02014b50, 46, 24]]) if (i >= back && b.readUInt32LE(i - back) === mark) b.writeUInt32LE(size, i - back + at)
  return b
}

/** A sheet as LibreOffice writes it: two thousand and more, a quarter, a day and an hour. */
export function ods() {
  const style = (n) => `<style:style style:name="c${n}" style:family="table-cell" style:data-style-name="N${n}"/>`, value = (n, type, v, text) => `<table:table-cell table:style-name="c${n}" office:value-type="${type}" office:${type === 'date' ? 'date-value' : 'value'}="${v}"><text:p>${text}</text:p></table:table-cell>`
  return zip({
    mimetype: 'application/vnd.oasis.opendocument.spreadsheet',
    'META-INF/manifest.xml': `<?xml version="1.0"?><manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0"><manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.spreadsheet"/><manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/></manifest:manifest>`,
    'styles.xml': '<?xml version="1.0" encoding="UTF-8"?><office:document-styles xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" office:version="1.3"/>',
    'content.xml': `<?xml version="1.0" encoding="UTF-8"?><office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:number="urn:oasis:names:tc:opendocument:xmlns:datastyle:1.0" office:version="1.3"><office:automatic-styles>
<number:number-style style:name="N1"><number:number number:decimal-places="2" number:min-integer-digits="1" number:grouping="true"/></number:number-style><number:percentage-style style:name="N2"><number:number number:decimal-places="1" number:min-integer-digits="1"/><number:text>%</number:text></number:percentage-style>
<number:date-style style:name="N3"><number:day number:style="long"/><number:text>/</number:text><number:month number:style="long"/><number:text>/</number:text><number:year number:style="long"/></number:date-style><number:date-style style:name="N4"><number:day number:style="long"/><number:text>/</number:text><number:month number:style="long"/><number:text>/</number:text><number:year number:style="long"/><number:text> </number:text><number:hours number:style="long"/><number:text>:</number:text><number:minutes number:style="long"/></number:date-style>
${[1, 2, 3, 4].map(style).join('')}</office:automatic-styles><office:body><office:spreadsheet><table:table table:name="Uno"><table:table-row>${value(1, 'float', 2345.5, '2.345,50')}${value(2, 'percentage', 0.25, '25,0%')}${value(3, 'date', '2026-05-06', '06/05/2026')}${value(4, 'date', '2026-05-06T18:30:00', '06/05/2026 18:30')}</table:table-row></table:table></office:spreadsheet></office:body></office:document-content>`,
  })
}
