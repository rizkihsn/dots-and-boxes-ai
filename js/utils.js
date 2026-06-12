// ============================================
// UTILITY FUNCTIONS
// Berisi semua fungsi bantu untuk:
//  - Koordinat papan (edge, box, klik)
//  - Logika permainan (completed boxes, game over, winner)
//  - Heuristik pencarian (move ordering, vulnerable boxes)
// ============================================

/** Maksimum cabang per node agar pencarian tidak membekukan browser */
const SEARCH_MAX_BRANCHING = 10;

/**
 * Resolve path aset relatif terhadap halaman (index.html)
 */
function assetUrl(relativePath) {
    try {
        return new URL(relativePath, window.location.href).href;
    } catch {
        return relativePath;
    }
}

/**
 * Kembalikan semua edge yang belum digambar sebagai daftar langkah yang mungkin.
 * Dots and Boxes 3×3 memiliki 24 edge total:
 *  - Edge 0–11: horizontal (4 baris × 3 kolom)
 *  - Edge 12–23: vertikal (3 baris × 4 kolom)
 * @param {object} board - State papan permainan.
 * @returns {number[]} Array indeks edge yang belum digambar.
 */
function getPossibleMoves(board) {
    const moves = [];
    const numEdges = board.numEdges || 24;
    for (let i = 0; i < numEdges; i++) {
        if (!board.edges[i]) {
            moves.push(i);
        }
    }
    return moves;
}

/**
 * Kotak yang akan selesai jika edge ini digambar
 */
function boxesCompletedByMove(board, edgeIndex) {
    const adjacent = getAdjacentBoxes(edgeIndex, board);
    const completed = [];
    for (const boxIdx of adjacent) {
        if (board.boxes[boxIdx]) continue;
        const edges = getBoxEdges(boxIdx, board);
        const filled = edges.filter(e => board.edges[e]).length;
        if (filled === 3) completed.push(boxIdx);
    }
    return completed;
}

/**
 * Skor heuristik untuk mengurutkan langkah (lebih sedikit cabang, lebih cepat)
 */
function scoreMoveForOrdering(board, edgeIndex) {
    let score = 0;
    const completes = boxesCompletedByMove(board, edgeIndex);
    score += completes.length * 100;

    const adjacent = getAdjacentBoxes(edgeIndex, board);
    for (const boxIdx of adjacent) {
        if (board.boxes[boxIdx]) continue;
        const edges = getBoxEdges(boxIdx, board);
        const filled = edges.filter(e => board.edges[e]).length;
        const after = edges.includes(edgeIndex) ? filled + 1 : filled;
        if (after === 3 && !completes.includes(boxIdx)) score -= 80;
        else if (after === 2) score -= 8;
        else if (after === 1) score += 2;
    }
    return score;
}

/**
 * Langkah terbaik untuk dieksplorasi (dibatasi agar real-time di browser)
 */
function getSmartMoves(board, maxMoves = SEARCH_MAX_BRANCHING) {
    const all = getPossibleMoves(board);
    if (all.length <= maxMoves) return all;

    return all
        .map(move => ({ move, score: scoreMoveForOrdering(board, move) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, maxMoves)
        .map(item => item.move);
}

/**
 * Tentukan parameter rekursi setelah sebuah langkah disimulasikan.
 * Aturan Dots and Boxes: pemain yang berhasil menutup kotak mendapat giliran ekstra.
 * Jika pemain menutup kotak → nextMaximizing sama (giliran tidak berubah).
 * Jika tidak menutup kotak → nextMaximizing berganti dan depth berkurang 1.
 * @param {boolean} isMaximizing - Apakah giliran MAX sekarang.
 * @param {string} playerKey - Kunci pemain ('ai' atau 'human').
 * @param {number[]} completedBoxes - Kotak-kotak yang baru selesai.
 * @returns {{ nextMaximizing: boolean, consumeDepth: boolean }}
 */
function getSearchStepAfterMove(isMaximizing, playerKey, completedBoxes) {
    if (completedBoxes.length > 0) {
        // Pemain mendapat giliran ekstra → tidak switch, tidak konsumsi depth
        return { nextMaximizing: isMaximizing, consumeDepth: false };
    }
    // Tidak ada kotak selesai → ganti giliran, konsumsi 1 level depth
    return { nextMaximizing: !isMaximizing, consumeDepth: true };
}

/**
 * Get adjacent boxes dari sebuah edge
 * Setiap edge menghubungkan maksimal 2 boxes
 */
function getAdjacentBoxes(edgeIndex, board = null) {
    const rows = board && board.rows ? board.rows : 3;
    const cols = board && board.cols ? board.cols : 3;
    const H = (rows + 1) * cols;
    const boxes = [];
    
    // Horizontal edges
    if (edgeIndex < H) {
        const row = Math.floor(edgeIndex / cols);
        const col = edgeIndex % cols;
        // Box di atas
        if (row > 0) boxes.push((row - 1) * cols + col);
        // Box di bawah
        if (row < rows) boxes.push(row * cols + col);
    }
    // Vertical edges
    else {
        const idx = edgeIndex - H;
        const row = Math.floor(idx / (cols + 1));
        const col = idx % (cols + 1);
        // Box di kiri
        if (col > 0) boxes.push(row * cols + (col - 1));
        // Box di kanan
        if (col < cols) boxes.push(row * cols + col);
    }
    return boxes;
}

/**
 * Get semua edges yang mengelilingi sebuah box
 */
function getBoxEdges(boxIndex, board = null) {
    const rows = board && board.rows ? board.rows : 3;
    const cols = board && board.cols ? board.cols : 3;
    const H = (rows + 1) * cols;
    const row = Math.floor(boxIndex / cols);
    const col = boxIndex % cols;
    
    const edges = [];
    
    // Top edge
    edges.push(row * cols + col);
    // Bottom edge
    edges.push((row + 1) * cols + col);
    // Left edge
    edges.push(H + row * (cols + 1) + col);
    // Right edge
    edges.push(H + row * (cols + 1) + col + 1);
    
    return edges;
}

/**
 * Check apakah sebuah box complete (semua 4 edges di-draw)
 */
function isBoxComplete(board, boxIndex) {
    const edges = getBoxEdges(boxIndex, board);
    return edges.every(edgeIdx => board.edges[edgeIdx]);
}

/**
 * Get semua boxes yang baru complete setelah move
 */
function getCompletedBoxes(board, edgeIndex) {
    const adjacent = getAdjacentBoxes(edgeIndex, board);
    const completed = [];
    
    for (let boxIdx of adjacent) {
        if (!board.boxes[boxIdx] && isBoxComplete(board, boxIdx)) {
            completed.push(boxIdx);
        }
    }
    
    return completed;
}

/**
 * Buat salinan mendalam (deep copy) dari state papan permainan.
 * Diperlukan agar simulasi AI tidak mengubah state asli.
 * @param {object} board - State papan (edges, boxes, boxOwner).
 * @returns {object} Salinan board yang independen.
 */
function copyBoard(board) {
    return {
        rows: board.rows,
        cols: board.cols,
        numEdges: board.numEdges,
        numBoxes: board.numBoxes,
        edges: [...board.edges],
        boxes: [...board.boxes],
        boxOwner: [...board.boxOwner]
    };
}

/**
 * Hitung kotak yang rentan: memiliki tepat 3 sisi penuh (mudah direbut lawan).
 * Digunakan dalam fungsi evaluasi heuristik Minimax/Alpha-Beta.
 * @param {object} board - State papan.
 * @param {number} playerOwner - Owner yang dikecualikan (0=none,1=player1,2=player2).
 * @returns {number} Jumlah kotak rentan yang belum dimiliki playerOwner.
 */
function countVulnerableBoxes(board, playerOwner) {
    let count = 0;
    const numBoxes = board.numBoxes || 9;
    
    for (let i = 0; i < numBoxes; i++) {
        if (board.boxOwner[i] === playerOwner) continue;
        
        const edges = getBoxEdges(i, board);
        let completedEdges = edges.filter(e => board.edges[e]).length;
        
        // Kotak dengan 3 sisi = 1 langkah lagi bisa direbut
        if (completedEdges === 3) {
            count++;
        }
    }
    
    return count;
}

/**
 * Heuristic AI: Get weight of a box based on its distance to center
 */
function getBoxCenterWeight(boxIdx, rows, cols) {
    const r = Math.floor(boxIdx / cols);
    const c = boxIdx % cols;
    const centerR = (rows - 1) / 2;
    const centerC = (cols - 1) / 2;
    const dist = Math.abs(r - centerR) + Math.abs(c - centerC);
    const maxDist = centerR + centerC;
    if (maxDist === 0) return 1;
    return (maxDist - dist) / maxDist;
}

/**
 * Check apakah game sudah selesai
 */
function isGameOver(board) {
    return board.boxes.every(completed => completed);
}

/**
 * Get winner
 */
function getWinner(gameState) {
    const human = gameState.players.human.score;
    const ai = gameState.players.ai.score;
    
    if (human > ai) return 'human';
    if (ai > human) return 'ai';
    return 'draw';
}

/**
 * Format untuk display
 */
function formatNumber(num) {
    return num.toString().padStart(2, '0');
}

/**
 * Delay untuk animation
 */
function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Random selection dari array
 */
function randomChoice(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Shuffle array
 */
function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

/**
 * Get canvas coordinates dari mouse event
 */
function getCanvasCoordinates(canvas, event) {
    const rect = canvas.getBoundingClientRect();
    return {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top
    };
}

/**
 * Detect klik pada edge
 * Returns edge index atau -1
 */
function getEdgeFromClick(x, y, canvasWidth, canvasHeight, rows = 3, cols = 3) {
    const maxDim = Math.max(rows, cols);
    const cellSize = canvasWidth / (maxDim + 1);
    const offsetX = (canvasWidth - cols * cellSize) / 2;
    const offsetY = (canvasHeight - rows * cellSize) / 2;
    const threshold = 20;
    
    // Cek horizontal edges
    for (let row = 0; row < rows + 1; row++) {
        for (let col = 0; col < cols; col++) {
            const x1 = offsetX + col * cellSize;
            const x2 = offsetX + (col + 1) * cellSize;
            const edgeY = offsetY + row * cellSize;
            
            if (Math.abs(y - edgeY) < threshold && x > x1 - threshold && x < x2 + threshold) {
                return row * cols + col;
            }
        }
    }
    
    // Cek vertical edges
    const H = (rows + 1) * cols;
    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols + 1; col++) {
            const y1 = offsetY + row * cellSize;
            const y2 = offsetY + (row + 1) * cellSize;
            const edgeX = offsetX + col * cellSize;
            
            if (Math.abs(x - edgeX) < threshold && y > y1 - threshold && y < y2 + threshold) {
                return H + row * (cols + 1) + col;
            }
        }
    }
    
    return -1;
}

/**
 * Get canvas coordinates dari edge index
 */
function getEdgeCoordinates(edgeIndex, canvasWidth, canvasHeight, rows = 3, cols = 3) {
    const maxDim = Math.max(rows, cols);
    const cellSize = canvasWidth / (maxDim + 1);
    const offsetX = (canvasWidth - cols * cellSize) / 2;
    const offsetY = (canvasHeight - rows * cellSize) / 2;
    const H = (rows + 1) * cols;
    
    if (edgeIndex < H) {
        // Horizontal
        const row = Math.floor(edgeIndex / cols);
        const col = edgeIndex % cols;
        return {
            x1: offsetX + col * cellSize,
            y1: offsetY + row * cellSize,
            x2: offsetX + (col + 1) * cellSize,
            y2: offsetY + row * cellSize,
            isHorizontal: true
        };
    } else {
        // Vertical
        const idx = edgeIndex - H;
        const row = Math.floor(idx / (cols + 1));
        const col = idx % (cols + 1);
        return {
            x1: offsetX + col * cellSize,
            y1: offsetY + row * cellSize,
            x2: offsetX + col * cellSize,
            y2: offsetY + (row + 1) * cellSize,
            isHorizontal: false
        };
    }
}

/**
 * Get box center coordinates untuk drawing
 */
function getBoxCoordinates(boxIndex, canvasWidth, canvasHeight, rows = 3, cols = 3) {
    const maxDim = Math.max(rows, cols);
    const cellSize = canvasWidth / (maxDim + 1);
    const offsetX = (canvasWidth - cols * cellSize) / 2;
    const offsetY = (canvasHeight - rows * cellSize) / 2;
    
    const row = Math.floor(boxIndex / cols);
    const col = boxIndex % cols;
    
    return {
        x: offsetX + (col + 0.5) * cellSize,
        y: offsetY + (row + 0.5) * cellSize,
        size: cellSize - 4
    };
}

/**
 * Clamp value between min dan max
 */
function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

/**
 * Calculate efficiency (pruned nodes / total nodes explored)
 */
function calculateEfficiency(nodesEvaluated, prunedNodes) {
    const total = nodesEvaluated + prunedNodes;
    if (total === 0) return 0;
    return Math.round((prunedNodes / total) * 100);
}