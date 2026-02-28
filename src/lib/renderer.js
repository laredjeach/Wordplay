import createPanZoom from 'panzoom';
import createLayout from 'ngraph.forcelayout';
import { EventEmitter } from './events.js';

export class GraphRenderer extends EventEmitter {
  constructor() {
    super();
    this.scene = document.getElementById('scene');
    this.viewport = document.getElementById('viewport');
    this.nodeContainer = document.getElementById('nodes');
    this.edgeContainer = document.getElementById('edges');
    this.tooltip = document.getElementById('tooltip');

    this.nodes = new Map();
    this.edges = new Map();
    this.graph = null;
    this.layout = null;
    this._frameId = 0;
    this._settled = false;
    this._iterCount = 0;

    this.panzoom = createPanZoom(this.viewport, {
      smoothScroll: false,
      zoomSpeed: 0.065,
      minZoom: 0.1,
      maxZoom: 5
    });

    const w = window.innerWidth;
    const h = window.innerHeight;
    this.panzoom.moveTo(w / 2, h / 2);

    this._onClick = this._onClick.bind(this);
    this._onDblClick = this._onDblClick.bind(this);
    this._onMouseMove = this._onMouseMove.bind(this);

    document.addEventListener('click', this._onClick);
    document.addEventListener('dblclick', this._onDblClick, true);
    this.scene.addEventListener('mousemove', this._onMouseMove);
  }

  setGraph(graph) {
    if (this.graph === graph) {
      this._syncUI();
      this._settled = false;
      this._iterCount = 0;
      return;
    }

    this._clearScene();
    this.graph = graph;
    this._settled = false;
    this._iterCount = 0;

    this.layout = createLayout(graph, {
      springLength: 180,
      springCoefficient: 0.0004,
      dragCoefficient: 0.04,
      gravity: -12,
      theta: 0.8
    });

    graph.forEachNode(node => this._addNodeUI(node));
    graph.forEachLink(link => this._addLinkUI(link));

    this._onGraphChanged = changes => {
      for (const c of changes) {
        if (c.changeType === 'add') {
          if (c.node) this._addNodeUI(c.node);
          if (c.link) this._addLinkUI(c.link);
          this._settled = false;
          this._iterCount = 0;
        } else if (c.changeType === 'remove') {
          if (c.node) this._removeNodeUI(c.node);
          if (c.link) this._removeLinkUI(c.link);
        }
      }
    };
    graph.on('changed', this._onGraphChanged);

    cancelAnimationFrame(this._frameId);
    this._frameId = requestAnimationFrame(() => this._frame());
  }

  _syncUI() {
    this.graph.forEachNode(node => {
      if (!this.nodes.has(node.id)) this._addNodeUI(node);
    });
    this.graph.forEachLink(link => {
      if (!this.edges.has(link.id)) this._addLinkUI(link);
    });
  }

  highlightWord(wordId) {
    this._clearHighlights();
    const nodeUI = this.nodes.get(wordId);
    if (!nodeUI) return;

    nodeUI.el.classList.add('hovered');
    this._moveToFront(nodeUI.el);

    if (!this.graph) return;
    this.graph.forEachLinkedNode(wordId, (other, link) => {
      const otherUI = this.nodes.get(other.id);
      if (otherUI) {
        otherUI.el.classList.add('hovered');
        this._moveToFront(otherUI.el);
      }
      const edgeUI = this.edges.get(link.id);
      if (edgeUI) {
        edgeUI.classList.add('hovered');
        this._moveToFront(edgeUI);
      }
    });
  }

  centerOnNode(wordId) {
    this.fitAll();
  }

  fitAll() {
    if (!this.layout || this.nodes.size === 0) return;

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    this.nodes.forEach((ui, id) => {
      const pos = this.layout.getNodePosition(id);
      const hw = ui.width / 2 + 40;
      const hh = ui.height / 2 + 40;
      minX = Math.min(minX, pos.x - hw);
      maxX = Math.max(maxX, pos.x + hw);
      minY = Math.min(minY, pos.y - hh);
      maxY = Math.max(maxY, pos.y + hh);
    });

    const graphW = maxX - minX || 1;
    const graphH = maxY - minY || 1;
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const screenW = window.innerWidth;
    const screenH = window.innerHeight;
    const pad = 1.3;
    const scale = Math.min(screenW / (graphW * pad), screenH / (graphH * pad), 2);

    this.panzoom.zoomAbs(screenW / 2, screenH / 2, scale);
    this.panzoom.moveTo(screenW / 2 - cx * scale, screenH / 2 - cy * scale);
  }

  dispose() {
    cancelAnimationFrame(this._frameId);
    document.removeEventListener('click', this._onClick);
    document.removeEventListener('dblclick', this._onDblClick, true);
    this.scene.removeEventListener('mousemove', this._onMouseMove);
    this.panzoom.dispose();
    this._clearScene();
  }

  _frame() {
    if (!this._settled) {
      this.layout.step();
      this._iterCount++;
      if (this._iterCount === 30 || this._iterCount === 100) {
        this.fitAll();
      }
      if (this._iterCount > 300) this._settled = true;
    }
    this._updatePositions();
    this._frameId = requestAnimationFrame(() => this._frame());
  }

  _updatePositions() {
    this.nodes.forEach((ui, id) => {
      const pos = this.layout.getNodePosition(id);
      ui.el.setAttribute('transform', `translate(${pos.x}, ${pos.y})`);
    });

    this.edges.forEach((el, linkId) => {
      const link = this.graph.getLink(linkId);
      if (!link) return;
      const from = this.layout.getNodePosition(link.fromId);
      const to = this.layout.getNodePosition(link.toId);
      el.setAttribute('d', `M${from.x},${from.y}L${to.x},${to.y}`);
    });
  }

  _addNodeUI(node) {
    if (this.nodes.has(node.id)) return;

    const data = node.data || {};
    const size = data.size || 1;
    const fontSize = Math.max(12, 14 + size * 4);
    const textWidth = node.id.length * fontSize * 0.6;
    const padX = 20;
    const padY = 10;
    const w = textWidth + padX * 2;
    const h = fontSize + padY * 2;
    const rx = 12;

    const g = this._svgEl('g', {
      class: 'node',
      id: `node-${node.id}`
    });

    const rect = this._svgEl('rect', {
      x: -w / 2,
      y: -h / 2,
      width: w,
      height: h,
      rx, ry: rx,
      fill: 'var(--node-fill)',
      stroke: 'var(--node-stroke)',
      'stroke-width': 1.5
    });

    const text = this._svgEl('text', {
      'text-anchor': 'middle',
      'dominant-baseline': 'central',
      'font-size': fontSize,
      fill: 'var(--text)'
    });
    text.textContent = node.id;

    g.appendChild(rect);
    g.appendChild(text);
    this.nodeContainer.appendChild(g);

    this.nodes.set(node.id, { el: g, width: w, height: h });
  }

  _removeNodeUI(node) {
    const ui = this.nodes.get(node.id);
    if (ui) {
      ui.el.remove();
      this.nodes.delete(node.id);
    }
  }

  _addLinkUI(link) {
    if (this.edges.has(link.id)) return;

    const data = link.data || {};
    const opacity = Math.min(0.9, 0.3 + Math.abs(data.score || 0) * 0.15);
    const color = data.type === 'opposed' ? '#e94560' : 'var(--link-color)';
    const width = Math.min(4, 1.5 + Math.abs(data.score || 0) * 0.3);

    const path = this._svgEl('path', {
      stroke: color,
      'stroke-width': width,
      'stroke-opacity': opacity,
      fill: 'none',
      id: `link-${link.id}`
    });

    this.edgeContainer.appendChild(path);
    this.edges.set(link.id, path);
  }

  _removeLinkUI(link) {
    const el = this.edges.get(link.id);
    if (el) {
      el.remove();
      this.edges.delete(link.id);
    }
  }

  _clearScene() {
    if (this.graph && this._onGraphChanged) {
      this.graph.off('changed', this._onGraphChanged);
    }
    while (this.nodeContainer.lastChild) this.nodeContainer.lastChild.remove();
    while (this.edgeContainer.lastChild) this.edgeContainer.lastChild.remove();
    this.nodes.clear();
    this.edges.clear();
  }

  _clearHighlights() {
    this.viewport.querySelectorAll('.hovered').forEach(el => el.classList.remove('hovered'));
  }

  _moveToFront(el) {
    el.parentNode.appendChild(el);
  }

  _getNodeIdFromTarget(target) {
    let el = target;
    while (el && el !== this.scene) {
      if (el.classList?.contains('node')) return el.id.slice('node-'.length);
      el = el.parentNode;
    }
    return null;
  }

  _onClick(e) {
    const nodeId = this._getNodeIdFromTarget(e.target);
    if (nodeId) {
      this.highlightWord(nodeId);
      this.emit('node-click', nodeId);
    }
  }

  _onDblClick(e) {
    const nodeId = this._getNodeIdFromTarget(e.target);
    if (nodeId) {
      e.stopPropagation();
      this.emit('node-dblclick', nodeId);
    }
  }

  _onMouseMove(e) {
    const nodeId = this._getNodeIdFromTarget(e.target);
    if (nodeId) {
      this.tooltip.textContent = nodeId;
      this.tooltip.style.left = `${e.clientX + 12}px`;
      this.tooltip.style.top = `${e.clientY + 12}px`;
      this.tooltip.classList.add('visible');
    } else {
      this.tooltip.classList.remove('visible');
    }
  }

  _svgEl(tag, attrs) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, v);
    }
    return el;
  }
}
