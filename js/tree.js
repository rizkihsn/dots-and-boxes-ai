// ============================================
// GAME TREE NODE & VISUALIZATION
// ============================================

/**
 * Representasi sebuah node dalam game tree.
 * Digunakan oleh MinimaxEngine dan AlphaBetaEngine untuk merekam
 * jalur pencarian yang kemudian divisualisasikan.
 */
class TreeNode {
    /**
     * @param {object|null} state - State papan (tidak dipakai secara langsung di visualisasi).
     * @param {number} depth - Sisa kedalaman pencarian pada node ini.
     * @param {boolean} isMaximizing - true = node MAX (AI), false = node MIN (Human).
     * @param {number|null} parentMove - Edge index yang mengarah ke node ini.
     */
    constructor(state, depth, isMaximizing, parentMove = null) {
        this.state = state;
        this.depth = depth;
        this.isMaximizing = isMaximizing;
        this.value = null;       // Nilai backpropagation akhir
        this.alpha = -Infinity;  // Nilai α saat node ini dievaluasi (Alpha-Beta)
        this.beta = Infinity;    // Nilai β saat node ini dievaluasi (Alpha-Beta)
        this.parentMove = parentMove;
        this.children = [];      // Node-node anak
        this.isPruned = false;   // true jika node ini dipangkas oleh Alpha-Beta
        this.bestMove = null;    // Langkah terbaik dari node ini
        this.bestValue = null;   // Nilai terbaik yang ditemukan
        this.id = '';            // Identifier unik untuk debugging
        this.isOnBestPath = false; // true jika node ini pada jalur keputusan terbaik
    }
}

/**
 * Visualizer game tree menggunakan SVG.
 * Menampilkan node MAX/MIN, pruned node (dengan animasi), dan
 * jalur keputusan terbaik (selected path).
 */
class TreeVisualizer {
    /**
     * @param {string} svgId - ID elemen SVG dalam DOM.
     */
    constructor(svgId) {
        this.svg = document.getElementById(svgId);
        this.emptyEl = document.getElementById('treeEmpty');
        this.container = document.getElementById('treeContainer');
        this.nodeRadius = 22;
        this.levelHeight = 90;
        this.maxChildrenPerNode = 4;
        this.maxDisplayDepth = 3;
    }

    /**
     * Tandai node-node yang termasuk dalam jalur keputusan terbaik (dari root ke bestMove).
     * @param {TreeNode} node - Node yang akan diperiksa.
     */
    markBestPath(node) {
        if (!node) return;
        node.isOnBestPath = true;
        if (node.bestMove !== null && node.children.length > 0) {
            // Tandai anak yang nilai-nya sesuai dengan bestValue
            for (const child of node.children) {
                if (child.value === node.bestValue) {
                    this.markBestPath(child);
                    break;
                }
            }
        }
    }

    /**
     * Render game tree sebagai SVG.
     * @param {TreeNode} treeRoot - Root node dari game tree.
     * @param {number} maxDepth - Kedalaman maksimum yang ditampilkan.
     */
    visualize(treeRoot, maxDepth = 3) {
        if (!this.svg) return;

        this.svg.innerHTML = '';
        const displayDepth = Math.min(maxDepth, this.maxDisplayDepth);

        if (!treeRoot || !treeRoot.children || treeRoot.children.length === 0) {
            this.showEmpty(true);
            return;
        }

        this.showEmpty(false);

        // Tandai jalur terbaik sebelum render
        this.markBestPath(treeRoot);

        const layout = this.buildLayout(treeRoot, displayDepth);
        if (layout.nodes.length === 0) {
            this.showEmpty(true);
            return;
        }

        const padding = 40;
        const minX = Math.min(...layout.nodes.map(n => n.x)) - this.nodeRadius - padding;
        const maxX = Math.max(...layout.nodes.map(n => n.x)) + this.nodeRadius + padding;
        const minY = 30;
        const maxY = Math.max(...layout.nodes.map(n => n.y)) + this.nodeRadius + 36;
        const width = Math.max(280, maxX - minX);
        const height = Math.max(200, maxY - minY);

        this.svg.setAttribute('viewBox', `${minX} ${minY} ${width} ${height}`);
        this.svg.removeAttribute('width');
        this.svg.removeAttribute('height');
        this.svg.style.minHeight = `${Math.min(420, height + 20)}px`;

        const isLight = document.body.classList.contains('light-mode');
        const textFill = isLight ? '#1a1a2e' : '#ffffff';
        const lineStroke = isLight ? 'rgba(0, 255, 170, 0.45)' : 'rgba(0, 255, 170, 0.35)';

        // Tambahkan definisi filter glow & animasi ke SVG
        this._addDefs();

        // Render edge/link antar node
        for (const link of layout.links) {
            const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            line.setAttribute('x1', link.x1);
            line.setAttribute('y1', link.y1);
            line.setAttribute('x2', link.x2);
            line.setAttribute('y2', link.y2);

            if (link.onBestPath) {
                // Jalur terbaik: hijau terang
                line.setAttribute('stroke', '#00e676');
                line.setAttribute('stroke-width', '3');
                line.setAttribute('class', 'tree-link-best');
            } else if (link.pruned) {
                // Edge menuju pruned node: merah putus-putus
                line.setAttribute('stroke', 'rgba(255, 82, 82, 0.75)');
                line.setAttribute('stroke-width', '2');
                line.setAttribute('stroke-dasharray', '4 3');
                line.setAttribute('class', 'tree-link-pruned');
            } else {
                line.setAttribute('stroke', lineStroke);
                line.setAttribute('stroke-width', '2');
            }

            this.svg.appendChild(line);
        }

        // Render node
        for (let idx = 0; idx < layout.nodes.length; idx++) {
            const { node, x, y, depth: nodeDepth } = layout.nodes[idx];
            this._renderNode(node, x, y, nodeDepth, textFill, isLight, idx);
        }
    }

    /**
     * Tambahkan <defs> dengan filter glow dan animasi ke SVG.
     * @private
     */
    _addDefs() {
        const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');

        // Filter glow untuk selected path
        defs.innerHTML = `
            <filter id="glow-best" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
                <feMerge>
                    <feMergeNode in="coloredBlur"/>
                    <feMergeNode in="SourceGraphic"/>
                </feMerge>
            </filter>
            <filter id="glow-pruned" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
                <feMerge>
                    <feMergeNode in="coloredBlur"/>
                    <feMergeNode in="SourceGraphic"/>
                </feMerge>
            </filter>
        `;
        this.svg.appendChild(defs);
    }

    /**
     * Render satu node SVG (lingkaran + label + info alpha/beta).
     * @private
     */
    _renderNode(node, x, y, nodeDepth, textFill, isLight, animIdx) {
        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        const animDelay = `${animIdx * 30}ms`;

        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('cx', x);
        circle.setAttribute('cy', y);
        circle.setAttribute('r', this.nodeRadius);
        circle.style.animationDelay = animDelay;

        if (node.isOnBestPath && !node.isPruned) {
            // Node pada jalur terbaik: hijau dengan glow
            circle.setAttribute('fill', 'rgba(0, 230, 118, 0.75)');
            circle.setAttribute('stroke', '#00e676');
            circle.setAttribute('stroke-width', '3');
            circle.setAttribute('filter', 'url(#glow-best)');
            circle.setAttribute('class', 'tree-node-selected');
        } else if (node.isPruned) {
            // Node dipangkas: merah dengan animasi pulse dan stroke putus-putus
            circle.setAttribute('fill', 'rgba(255, 82, 82, 0.55)');
            circle.setAttribute('stroke', '#ff5252');
            circle.setAttribute('stroke-width', '2.5');
            circle.setAttribute('stroke-dasharray', '5 3');
            circle.setAttribute('filter', 'url(#glow-pruned)');
            circle.setAttribute('class', 'tree-node-pruned');
        } else if (node.isMaximizing) {
            // Node MAX (AI): emerald
            circle.setAttribute('fill', 'rgba(0, 255, 170, 0.65)');
            circle.setAttribute('stroke', '#00ffaa');
            circle.setAttribute('stroke-width', '2');
            circle.setAttribute('class', 'tree-node-max');
        } else {
            // Node MIN (Human): amber
            circle.setAttribute('fill', 'rgba(255, 183, 0, 0.65)');
            circle.setAttribute('stroke', '#ffb700');
            circle.setAttribute('stroke-width', '2');
            circle.setAttribute('class', 'tree-node-min');
        }

        g.appendChild(circle);

        // Label nilai node
        const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        label.setAttribute('x', x);
        label.setAttribute('y', y + 5);
        label.setAttribute('text-anchor', 'middle');
        label.setAttribute('fill', textFill);
        label.setAttribute('font-size', '12');
        label.setAttribute('font-weight', 'bold');
        label.setAttribute('pointer-events', 'none');
        label.textContent = node.value !== null && node.value !== undefined
            ? String(Math.round(node.value))
            : (node.isMaximizing ? 'MAX' : 'MIN');
        g.appendChild(label);

        // Label tipe node (MAX/MIN) dan simbol pangkas di atas circle
        const typeLabel = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        typeLabel.setAttribute('x', x);
        typeLabel.setAttribute('y', y - this.nodeRadius - 6);
        typeLabel.setAttribute('text-anchor', 'middle');
        typeLabel.setAttribute('fill', node.isPruned ? '#ff5252' : (node.isMaximizing ? '#00ffaa' : '#ffb700'));
        typeLabel.setAttribute('font-size', '9');
        typeLabel.setAttribute('font-weight', '600');
        typeLabel.setAttribute('pointer-events', 'none');
        typeLabel.textContent = node.isPruned ? '✂ PRUNED' : (node.isMaximizing ? '▲ MAX' : '▼ MIN');
        g.appendChild(typeLabel);

        // Info alpha/beta di bawah node (hanya kedalaman 0 dan 1)
        if (nodeDepth <= 1) {
            const info = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            info.setAttribute('x', x);
            info.setAttribute('y', y + this.nodeRadius + 16);
            info.setAttribute('text-anchor', 'middle');
            info.setAttribute('fill', isLight ? '#5a5a7a' : '#b0b9ff');
            info.setAttribute('font-size', '9');
            info.setAttribute('pointer-events', 'none');
            const a = isFinite(node.alpha) ? Math.round(node.alpha) : (node.alpha === -Infinity ? '-∞' : '+∞');
            const b = isFinite(node.beta) ? Math.round(node.beta) : (node.beta === Infinity ? '+∞' : '-∞');
            info.textContent = `α=${a} β=${b}`;
            g.appendChild(info);
        }

        // Animasi fade-in masuk SVG
        g.setAttribute('class', (g.getAttribute('class') || '') + ' tree-node-group');
        g.style.animationDelay = animDelay;

        this.svg.appendChild(g);
    }

    /** Tampilkan atau sembunyikan pesan kosong */
    showEmpty(show) {
        if (this.emptyEl) {
            this.emptyEl.hidden = !show;
        }
        if (this.svg) {
            this.svg.style.display = show ? 'none' : 'block';
        }
    }

    /** Bersihkan tree visualization */
    clear() {
        if (this.svg) this.svg.innerHTML = '';
        this.showEmpty(true);
    }

    /**
     * Pilih anak-anak yang akan ditampilkan (terbaik + beberapa alternatif).
     * @param {TreeNode} node
     * @returns {TreeNode[]}
     */
    pickDisplayChildren(node) {
        if (!node.children || node.children.length === 0) return [];
        const sorted = [...node.children].sort((a, b) => {
            const av = a.value ?? (a.isMaximizing ? -Infinity : Infinity);
            const bv = b.value ?? (b.isMaximizing ? -Infinity : Infinity);
            return node.isMaximizing ? bv - av : av - bv;
        });
        return sorted.slice(0, this.maxChildrenPerNode);
    }

    /**
     * Bangun layout posisi (x, y) untuk semua node yang ditampilkan.
     * @param {TreeNode} root - Root node.
     * @param {number} maxDepth - Kedalaman tampilan maksimum.
     * @returns {{ nodes: Array, links: Array }}
     */
    buildLayout(root, maxDepth) {
        const nodes = [];
        const links = [];
        const hSpacing = 70;

        const assign = (node, depth, xStart, xEnd) => {
            if (!node || depth > maxDepth) return null;

            const x = (xStart + xEnd) / 2;
            const y = 50 + depth * this.levelHeight;
            const entry = { node, x, y, depth };
            nodes.push(entry);

            const children = this.pickDisplayChildren(node);
            if (children.length === 0 || depth >= maxDepth) return entry;

            const sliceWidth = (xEnd - xStart) / children.length;
            children.forEach((child, i) => {
                const childStart = xStart + i * sliceWidth;
                const childEnd = childStart + sliceWidth;
                const childEntry = assign(child, depth + 1, childStart, childEnd);
                if (childEntry) {
                    links.push({
                        x1: x,
                        y1: y + this.nodeRadius,
                        x2: childEntry.x,
                        y2: childEntry.y - this.nodeRadius,
                        pruned: child.isPruned,
                        onBestPath: node.isOnBestPath && child.isOnBestPath
                    });
                }
            });
            return entry;
        };

        const totalWidth = Math.max(320, Math.pow(2, Math.min(maxDepth, 2)) * hSpacing * 2);
        assign(root, 0, 0, totalWidth);
        return { nodes, links };
    }

    /**
     * Hitung statistik tree (total node, pruned, kedalaman).
     * @param {TreeNode} treeRoot
     * @returns {{ totalNodes: number, prunedNodes: number, depth: number }}
     */
    getTreeStats(treeRoot) {
        const stats = { totalNodes: 0, prunedNodes: 0, depth: 0 };

        const traverse = (node, depth) => {
            if (!node) return;
            stats.totalNodes++;
            if (node.isPruned) stats.prunedNodes++;
            stats.depth = Math.max(stats.depth, depth);
            node.children.forEach(child => traverse(child, depth + 1));
        };

        traverse(treeRoot, 0);
        return stats;
    }
}
