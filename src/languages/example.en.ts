import type { Example } from '../ports/language.ts'

export default {
  you: 'You',
  withMarco: { name: 'Space with Marco', joke: 'The joke from the cinema. Never forget it.', music: 'Music', records: 'Records to listen to from start to end, no skipping', playlist: 'The road trip playlist', films: 'Films to watch', rule: 'One each, in turn. No saying "dunno, you pick"' },
  christmas: { name: 'Christmas ideas', handmade: 'This year: handmade presents, or nothing', paper: 'Wrapping paper with stamps' },
  holiday: { name: 'Holiday', beach: 'the right beach', cream: 'Sunscreen. Last year it was not enough.', sleep: 'Where to sleep', house: 'Little house with a terrace', vote: 'Vote by Sunday!', route: 'Itinerary', day1: 'Day 1: just get there', day2: 'Day 2: boat', deposit: 'Pay the deposit for the house', ferry: 'Ferry at 9', dinner: 'Dinner on the terrace' },
  recipes: { name: 'Recipes', pasta: 'Baked pasta: make double, always', bread: 'No-knead bread', sweets: 'Desserts', tiramisu: 'Tiramisu. The rest is a side dish.', shopping: 'Shopping', flour: 'Flour', cheese: 'Mascarpone' },
  city: { name: 'The foggy city', lamp: 'The street lamp came on only when nobody was looking.', book: 'The story', reread: 'Read the ending again', title: 'Find a title', reader: 'Let somebody read it' },
  mess: { name: 'Odds and ends', lol: 'lol', bulbs: 'buy light bulbs' },
  dump: { rain: 'idea: a room that changes with the rain', dentist: 'call the dentist' },
} satisfies Example
