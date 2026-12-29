import { speak } from '../../src/core/words.ts'
import it from '../../src/languages/it.ts'

/** The app chooses a language when it starts; tests that read words import this instead. */
speak(it)
