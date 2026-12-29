import type { Site } from '../ports/preview.ts'

/** A repository, or one of its issues or pull requests. A file inside it is something else: its picture would say the wrong thing. */
const PAGE = /^\/([a-z\d][a-z\d-]{0,38})\/([\w.-]{1,100}?)(?:\.git)?(?:\/(issues|pull)\/(\d{1,9}))?\/?$/i
/** Pages of the site itself, which look like somebody's repository. */
const NOT_PEOPLE = /^(about|apps|collections|contact|customer-stories|enterprise|events|explore|features|login|marketplace|new|notifications|organizations|orgs|pricing|readme|resources|search|security|settings|site|solutions|sponsors|stars|topics|trending|users)$/i

/** Its address already says the name, so only the picture is asked, and the limits of its API do not matter. */
const github: Site = {
  answers: [],
  pictures: ['opengraph.githubassets.com'],
  async preview(url) {
    const [, who, what, kind, number] = (/^(www\.)?github\.com$/.test(url.hostname) && PAGE.exec(url.pathname)) || []
    if (!who || !what || NOT_PEOPLE.test(who)) return null
    // the first piece only tells them when to draw it again: any will do
    return { title: `${who}/${what}${number ? ` #${number}` : ''}`, pictures: [`https://opengraph.githubassets.com/1/${who}/${what}${number ? `/${kind}/${number}` : ''}`] }
  },
}
export default github
