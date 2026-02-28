import createGraph from 'ngraph.graph';
import { wordStore } from './wordStore.js';

export class ThoughtBubble {
  constructor(id, name) {
    this.id = id;
    this.name = name;
    this.graph = createGraph();
    this.wordSet = new Set();
  }

  addWord(wordData) {
    const id = wordData.word;
    if (this.wordSet.has(id)) return;

    this.wordSet.add(id);
    this.graph.addNode(id, {
      word: wordData.word,
      depth: 0,
      size: 1
    });

    this._connectToExisting(id);
  }

  removeWord(word) {
    const id = word.toLowerCase();
    if (!this.wordSet.has(id)) return;
    this.wordSet.delete(id);
    this.graph.removeNode(id);
  }

  _connectToExisting(newWordId) {
    for (const existingId of this.wordSet) {
      if (existingId === newWordId) continue;

      const rel = wordStore.computeRelationship(newWordId, existingId);
      if (!rel || rel.score === 0) continue;

      this.graph.addLink(newWordId, existingId, {
        score: rel.score,
        type: rel.type,
        reasons: rel.reasons
      });
    }
  }

  getWords() {
    return [...this.wordSet];
  }
}

export class BubbleManager {
  constructor() {
    this.bubbles = new Map();
    this.activeBubbleId = null;
    this._nextId = 1;
  }

  create(name) {
    const id = `bubble-${this._nextId++}`;
    const bubble = new ThoughtBubble(id, name || `Bubble ${this._nextId - 1}`);
    this.bubbles.set(id, bubble);
    if (!this.activeBubbleId) this.activeBubbleId = id;
    return bubble;
  }

  getActive() {
    return this.bubbles.get(this.activeBubbleId) || null;
  }

  setActive(id) {
    if (this.bubbles.has(id)) {
      this.activeBubbleId = id;
    }
  }

  remove(id) {
    this.bubbles.delete(id);
    if (this.activeBubbleId === id) {
      const first = this.bubbles.keys().next().value;
      this.activeBubbleId = first || null;
    }
  }

  getAll() {
    return [...this.bubbles.values()];
  }

  computeCrossBubbleLinks(bubbleIdA, bubbleIdB) {
    const a = this.bubbles.get(bubbleIdA);
    const b = this.bubbles.get(bubbleIdB);
    if (!a || !b) return [];

    const links = [];
    for (const wordA of a.wordSet) {
      for (const wordB of b.wordSet) {
        const rel = wordStore.computeRelationship(wordA, wordB);
        if (rel && rel.score !== 0) {
          links.push({ from: wordA, to: wordB, ...rel });
        }
      }
    }
    return links;
  }
}

export const bubbleManager = new BubbleManager();
