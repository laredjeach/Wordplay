import { wordStore } from './lib/wordStore.js';
import { bubbleManager } from './lib/graphBuilder.js';
import { GraphRenderer } from './lib/renderer.js';

const searchForm = document.getElementById('search-form');
const searchInput = document.getElementById('search-input');
const statusLine = document.getElementById('status-line');
const newBubbleBtn = document.getElementById('new-bubble-btn');
const bubbleTabsEl = document.getElementById('bubble-tabs');
const detailPanel = document.getElementById('word-detail');
const detailClose = document.getElementById('detail-close');
const detailWord = document.getElementById('detail-word');
const detailDefinition = document.getElementById('detail-definition');
const detailSynonyms = document.getElementById('detail-synonyms');
const detailAntonyms = document.getElementById('detail-antonyms');

let renderer = new GraphRenderer();

function init() {
  const defaultBubble = bubbleManager.create('Session 1');
  renderBubbleTabs();
  renderer.setGraph(defaultBubble.graph);

  searchForm.addEventListener('submit', onSearchSubmit);
  newBubbleBtn.addEventListener('click', onNewBubble);
  detailClose.addEventListener('click', () => detailPanel.classList.add('hidden'));

  renderer.on('node-click', onNodeClick);
  renderer.on('node-dblclick', onNodeDblClick);

  setStatus('Type a word and press Go to add it to the graph.');
}

async function onSearchSubmit(e) {
  e.preventDefault();
  const word = searchInput.value.trim();
  if (!word) return;

  searchInput.value = '';
  setStatus(`Looking up "${word}"...`);

  const data = await wordStore.add(word);
  if (!data) {
    setStatus(`Could not find "${word}" in the dictionary.`);
    return;
  }

  const bubble = bubbleManager.getActive();
  if (!bubble) {
    setStatus('Create a thought bubble first.');
    return;
  }

  bubble.addWord(data);
  renderer.setGraph(bubble.graph);
  renderer.centerOnNode(data.word);

  const linkCount = bubble.graph.getLinksCount();
  const nodeCount = bubble.graph.getNodesCount();
  setStatus(`"${data.word}" added. ${nodeCount} words, ${linkCount} connections.`);
}

function onNodeClick(nodeId) {
  showWordDetail(nodeId);
  renderer.highlightWord(nodeId);
}

function onNodeDblClick(nodeId) {
  searchInput.value = nodeId;
  searchInput.focus();
}

function showWordDetail(word) {
  const data = wordStore.get(word);
  if (!data) return;

  detailWord.textContent = data.word;

  if (data.definitions.length > 0) {
    const defsHtml = data.definitions.slice(0, 5).map(d =>
      `<p><em>${d.partOfSpeech}</em>: ${d.definition}</p>`
    ).join('');
    detailDefinition.innerHTML = `<h3>Definitions</h3>${defsHtml}`;
  } else {
    detailDefinition.innerHTML = '';
  }

  if (data.synonyms.length > 0) {
    const items = data.synonyms.map(s =>
      `<li data-word="${s}">${s}</li>`
    ).join('');
    detailSynonyms.innerHTML = `<h3>Synonyms</h3><ul>${items}</ul>`;
    detailSynonyms.querySelectorAll('li').forEach(li => {
      li.addEventListener('click', () => addWordFromDetail(li.dataset.word));
    });
  } else {
    detailSynonyms.innerHTML = '';
  }

  if (data.antonyms.length > 0) {
    const items = data.antonyms.map(a =>
      `<li data-word="${a}">${a}</li>`
    ).join('');
    detailAntonyms.innerHTML = `<h3>Antonyms</h3><ul>${items}</ul>`;
    detailAntonyms.querySelectorAll('li').forEach(li => {
      li.addEventListener('click', () => addWordFromDetail(li.dataset.word));
    });
  } else {
    detailAntonyms.innerHTML = '';
  }

  detailPanel.classList.remove('hidden');
}

async function addWordFromDetail(word) {
  setStatus(`Looking up "${word}"...`);
  const data = await wordStore.add(word);
  if (!data) {
    setStatus(`Could not find "${word}".`);
    return;
  }

  const bubble = bubbleManager.getActive();
  if (bubble) {
    bubble.addWord(data);
    renderer.setGraph(bubble.graph);
    renderer.centerOnNode(data.word);
    setStatus(`"${data.word}" added.`);
  }
}

function onNewBubble() {
  const count = bubbleManager.getAll().length + 1;
  const bubble = bubbleManager.create(`Session ${count}`);
  bubbleManager.setActive(bubble.id);
  renderBubbleTabs();
  renderer.setGraph(bubble.graph);
  setStatus(`New thought bubble "${bubble.name}" created.`);
}

function renderBubbleTabs() {
  bubbleTabsEl.innerHTML = '';
  for (const bubble of bubbleManager.getAll()) {
    const tab = document.createElement('div');
    tab.className = `bubble-tab${bubble.id === bubbleManager.activeBubbleId ? ' active' : ''}`;
    tab.innerHTML = `${bubble.name}<span class="tab-close">&times;</span>`;

    tab.addEventListener('click', (e) => {
      if (e.target.classList.contains('tab-close')) {
        bubbleManager.remove(bubble.id);
        renderBubbleTabs();
        const active = bubbleManager.getActive();
        if (active) renderer.setGraph(active.graph);
        return;
      }
      bubbleManager.setActive(bubble.id);
      renderBubbleTabs();
      renderer.setGraph(bubble.graph);
    });

    bubbleTabsEl.appendChild(tab);
  }
}

function setStatus(msg) {
  statusLine.textContent = msg;
}

init();
