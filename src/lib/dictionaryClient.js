const API_BASE = 'https://api.dictionaryapi.dev/api/v2/entries/en';

export async function fetchWordData(word) {
  const res = await fetch(`${API_BASE}/${encodeURIComponent(word.toLowerCase())}`);
  if (!res.ok) return null;

  const entries = await res.json();
  return parseEntries(word, entries);
}

function parseEntries(word, entries) {
  const definitions = [];
  const synonyms = new Set();
  const antonyms = new Set();

  for (const entry of entries) {
    for (const meaning of entry.meanings || []) {
      for (const def of meaning.definitions || []) {
        definitions.push({
          partOfSpeech: meaning.partOfSpeech,
          definition: def.definition,
          example: def.example || null
        });
        (def.synonyms || []).forEach(s => synonyms.add(s.toLowerCase()));
        (def.antonyms || []).forEach(a => antonyms.add(a.toLowerCase()));
      }
      (meaning.synonyms || []).forEach(s => synonyms.add(s.toLowerCase()));
      (meaning.antonyms || []).forEach(a => antonyms.add(a.toLowerCase()));
    }
  }

  return {
    word: word.toLowerCase(),
    definitions,
    synonyms: [...synonyms],
    antonyms: [...antonyms]
  };
}
