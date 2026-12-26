// Finding a Help topic by typing, on this device with no network. The approach is the furniture search's (furnitureSearch.js): the
// words typed are matched against the start of the words in a topic, the title counting most, then its other words, then its answer,
// and case, spare spaces, punctuation and simple word endings (plurals, -ing, -ed) do not matter. Questions work as they are typed:
// "how do I add a door?" is searched as "add door" (and "plan", which is in nearly every topic, is left out too). Only the
// topics that match the most of the words typed are listed, the best match first.
import { searchWords } from './furnitureSearch'

// words that say nothing about what is being looked for
const FILLER = new Set(['how', 'do', 'does', 'did', 'i', 'me', 'my', 'we', 'to', 'the', 'a', 'an', 'can', 'could', 'should', 'would', 'you', 'it', 'is', 'are', 'was', 'what', 'where', 'when', 'why', 'which', 'of', 'in', 'on', 'at', 'for', 'with', 'and', 'or', 'please', 'want', 'need', 'help', 'there', 'this', 'that', 'be', 'am', 'if', 'so', 'get', 'plan'])

// a word without its ending, so "moving", "moved" and "moves" all meet "move"
export function stem(word) {
  let w = word
  if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3)
  else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2)
  else if (w.length > 4 && w.endsWith('es')) w = w.slice(0, -2)
  else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1)
  if (w.length > 3 && w.endsWith('e')) w = w.slice(0, -1)
  return w
}

// the words of some text, ready for matching
const stems = (text) => searchWords(text).map(stem)

// what a topic is searched on, worked out once
const indexed = new WeakMap()
function indexOf(topic) {
  if (!indexed.has(topic)) {
    indexed.set(topic, { title: stems(topic.title), words: (topic.words ?? []).flatMap(stems), answer: stems(topic.answer) })
  }
  return indexed.get(topic)
}

// how well one typed word matches a topic, 0 for not at all
function wordScore(word, { title, words, answer }) {
  if (title.includes(word)) return 100
  if (title.some((w) => w.startsWith(word))) return 80
  if (words.includes(word)) return 60
  if (words.some((w) => w.startsWith(word))) return 50
  if (answer.includes(word)) return 20
  if (answer.some((w) => w.startsWith(word))) return 10
  return 0
}

// the words someone typed that are worth looking for (a one-letter word or a filler is not): none for "how do I", which then shows every topic
export function helpWords(query) {
  return searchWords(query)
    .filter((w) => !FILLER.has(w) && w.length > 1)
    .map(stem)
}

// the topics that match `query`, best first; every topic, in the order written, for an empty query (or one with nothing to look for)
export function searchHelp(topics, query) {
  const words = helpWords(query)
  if (words.length === 0) return topics
  const hits = topics.map((topic, index) => {
    const scores = words.map((word) => wordScore(word, indexOf(topic)))
    return { topic, index, matched: scores.filter((s) => s > 0).length, score: scores.reduce((a, b) => a + b, 0) }
  })
  // only the topics that match the most of what was typed (so "add a door" does not list every topic that says "add"); when
  // no topic has all the words, the ones with the most of them still come up, rather than nothing
  const most = Math.max(0, ...hits.map((hit) => hit.matched))
  return hits
    .filter((hit) => hit.matched === most && most > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((hit) => hit.topic)
}
