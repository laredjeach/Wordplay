import { fetchWordData } from './dictionaryClient.js';
import { EventEmitter } from './events.js';

class WordStore extends EventEmitter {
  constructor() {
    super();
    this.words = new Map();
  }

  has(word) {
    return this.words.has(word.toLowerCase());
  }

  get(word) {
    return this.words.get(word.toLowerCase());
  }

  getAll() {
    return [...this.words.values()];
  }

  async add(word) {
    const key = word.toLowerCase();
    if (this.words.has(key)) return this.words.get(key);

    const data = await fetchWordData(key);
    if (!data) return null;

    this.words.set(key, data);
    this.emit('word-added', data);
    return data;
  }

  remove(word) {
    const key = word.toLowerCase();
    if (this.words.delete(key)) {
      this.emit('word-removed', key);
    }
  }

  computeRelationship(wordA, wordB) {
    const a = this.get(wordA);
    const b = this.get(wordB);
    if (!a || !b) return null;

    let score = 0;
    const reasons = [];

    const synOverlap = a.synonyms.filter(s => b.synonyms.includes(s));
    if (synOverlap.length > 0) {
      score += synOverlap.length * 2;
      reasons.push(`shared synonyms: ${synOverlap.join(', ')}`);
    }

    if (a.synonyms.includes(b.word)) {
      score += 3;
      reasons.push(`"${b.word}" is a synonym of "${a.word}"`);
    }
    if (b.synonyms.includes(a.word)) {
      score += 3;
      reasons.push(`"${a.word}" is a synonym of "${b.word}"`);
    }

    if (a.antonyms.includes(b.word) || b.antonyms.includes(a.word)) {
      score -= 2;
      reasons.push('antonym relationship');
    }

    const antOverlap = a.antonyms.filter(s => b.antonyms.includes(s));
    if (antOverlap.length > 0) {
      score += antOverlap.length;
      reasons.push(`shared antonyms: ${antOverlap.join(', ')}`);
    }

    const aDefWords = extractDefWords(a);
    const bDefWords = extractDefWords(b);
    const defOverlap = [...aDefWords].filter(w => bDefWords.has(w));
    if (defOverlap.length > 0) {
      score += Math.min(defOverlap.length * 0.5, 3);
      reasons.push(`shared definition terms (${defOverlap.length})`);
    }

    return { score, reasons, type: score > 0 ? 'related' : score < 0 ? 'opposed' : 'neutral' };
  }
}

const STOP_WORDS = new Set([
  'a','an','the','is','are','was','were','be','been','being','have','has','had',
  'do','does','did','will','would','shall','should','may','might','must','can',
  'could','of','in','to','for','with','on','at','by','from','as','into','through',
  'during','before','after','above','below','between','out','off','over','under',
  'again','further','then','once','or','and','but','if','not','no','nor','so','too',
  'very','just','about','up','that','this','it','its','which','what','who','whom'
]);

function extractDefWords(wordData) {
  const words = new Set();
  for (const def of wordData.definitions) {
    const tokens = def.definition.toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/);
    for (const t of tokens) {
      if (t.length > 3 && !STOP_WORDS.has(t)) words.add(t);
    }
  }
  return words;
}

export const wordStore = new WordStore();
