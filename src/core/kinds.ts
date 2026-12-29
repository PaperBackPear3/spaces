/** What the app can show of a file, from its name: the type said by the browser is often missing, and is not written in the space. */
export type Kind = 'audio' | 'video' | 'drawing' | 'text' | 'pdf' | 'photo' | 'document' | 'sheet' | 'markdown' | 'archive'

const ENDINGS: Readonly<Record<Kind, string>> = {
  audio: 'mp3 m4a aac wav flac ogg oga opus',
  video: 'mp4 m4v webm mov',
  drawing: 'svg',
  pdf: 'pdf',
  photo: 'heic heif',
  document: 'docx docm dotx',
  sheet: 'xlsx xlsm xlsb xls ods csv tsv',
  markdown: 'md markdown',
  archive: 'zip',
  text: 'txt text log srt vtt json jsonl geojson xml html htm xhtml css scss less js mjs cjs jsx ts mts cts tsx vue svelte py rb php java kt kts swift c h cc cpp hpp m cs go rs dart lua r pl sh bash zsh fish bat ps1 sql graphql yaml yml toml ini cfg conf properties env tex diff patch gitignore editorconfig',
}
const kinds = new Map(Object.entries(ENDINGS).flatMap(([k, list]) => list.split(' ').map((e) => [e, k as Kind])))
/** Files known by their whole name. */
const NAMES = /^(readme|license|licence|changelog|makefile|dockerfile)$/i

/** The end of the name, small: `''` when there is none. */
export const ending = (name: string): string => /\.([^.\s/\\]{1,12})$/.exec(name)?.[1]!.toLowerCase() ?? ''
/** `undefined` when it can only be downloaded. */
export const kindOf = (name: string): Kind | undefined => kinds.get(ending(name)) ?? (NAMES.test(name) ? 'text' : undefined)
