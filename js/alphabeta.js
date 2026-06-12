// ============================================
// ALPHA-BETA PRUNING (optimized for browser)
// ============================================

/**
 * Engine pencarian Minimax dengan optimasi Alpha-Beta Pruning.
 * Memangkas cabang-cabang game tree yang tidak mungkin mempengaruhi
 * keputusan akhir, sehingga jauh lebih efisien dari Minimax murni.
 *
 * Konsep Alpha-Beta:
 *  - α (alpha): nilai terbaik yang sudah bisa dijamin oleh pemain MAX (batas bawah).
 *  - β (beta):  nilai terbaik yang sudah bisa dijamin oleh pemain MIN (batas atas).
 *  - Pruning terjadi ketika α ≥ β:
 *    → Pada node MAX: jika nilai anak ≥ β, hentikan (β-cutoff).
 *    → Pada node MIN: jika nilai anak ≤ α, hentikan (α-cutoff).
 *  - Node yang dipangkas tidak perlu dievaluasi karena hasilnya tidak
 *    akan pernah dipilih oleh pemain yang bermain optimal.
 */
class AlphaBetaEngine {
    constructor() {
        /** Jumlah node yang benar-benar dievaluasi */
        this.nodesEvaluated = 0;
        /** Jumlah node yang dipangkas (tidak perlu dievaluasi) */
        this.prunedNodes = 0;
        /** Apakah tree harus direkam untuk visualisasi */
        this.recordTree = true;
        /** Maksimum kedalaman dari root yang direkam */
        this.maxTreeRecordDepth = 3;
    }

    /**
     * Cek apakah node perlu direkam ke tree visualizer.
     * @param {number} depthFromRoot - Kedalaman dari root.
     * @returns {boolean}
     */
    shouldRecordTree(depthFromRoot) {
        return this.recordTree && depthFromRoot < this.maxTreeRecordDepth;
    }

    /**
     * Buat TreeNode dengan nilai alpha-beta awal dan tambahkan ke parentNode.
     * @param {number} depth - Sisa kedalaman.
     * @param {boolean} isMaximizing - true untuk node MAX.
     * @param {TreeNode|null} parentNode - Node induk.
     * @param {number} depthFromRoot - Kedalaman dari root.
     * @param {number} alpha - Nilai alpha saat ini.
     * @param {number} beta - Nilai beta saat ini.
     * @returns {TreeNode|null}
     */
    createTreeNode(depth, isMaximizing, parentNode, depthFromRoot, alpha, beta) {
        if (!this.shouldRecordTree(depthFromRoot)) return null;
        const node = new TreeNode(null, depth, isMaximizing);
        node.id = `a_${this.nodesEvaluated}`;
        node.alpha = alpha;
        node.beta = beta;
        if (parentNode) parentNode.children.push(node);
        return node;
    }

    /**
     * Fungsi rekursif Alpha-Beta Pruning.
     * Sama dengan Minimax tetapi memangkas cabang yang tidak relevan.
     *
     * Pseudocode:
     *   alphaBeta(state, depth, α, β, isMaximizing):
     *     if depth == 0 or terminal: return evaluate(state)
     *     if isMaximizing:
     *       value = -∞
     *       for each move:
     *         value = max(value, alphaBeta(next, depth-1, α, β, false))
     *         α = max(α, value)
     *         if α ≥ β: break  ← β-cutoff (MAX tidak perlu lanjut)
     *       return value
     *     else:
     *       value = +∞
     *       for each move:
     *         value = min(value, alphaBeta(next, depth-1, α, β, true))
     *         β = min(β, value)
     *         if α ≥ β: break  ← α-cutoff (MIN tidak perlu lanjut)
     *       return value
     *
     * @param {GameState} state - State papan.
     * @param {number} depth - Sisa kedalaman.
     * @param {number} alpha - Nilai alpha (−∞ di awal, meningkat untuk MAX).
     * @param {number} beta - Nilai beta (+∞ di awal, menurun untuk MIN).
     * @param {boolean} isMaximizing - true untuk node MAX (AI).
     * @param {TreeNode|null} parentNode - Node induk untuk visualisasi.
     * @param {number} depthFromRoot - Kedalaman dari root.
     * @returns {number} Nilai evaluasi terbaik yang tidak dipangkas.
     */
    alphaBeta(state, depth, alpha, beta, isMaximizing, parentNode, depthFromRoot) {
        this.nodesEvaluated++; // Hitung node yang benar-benar dievaluasi

        const treeNode = this.createTreeNode(depth, isMaximizing, parentNode, depthFromRoot, alpha, beta);

        // Kondisi terminal: kedalaman habis atau permainan selesai
        if (depth === 0 || isGameOver(state.board)) {
            const value = this.evaluateBoard(state);
            if (treeNode) treeNode.value = value;
            return value;
        }

        const possibleMoves = getSmartMoves(state.board);
        const playerKey = isMaximizing ? 'ai' : 'human';

        if (isMaximizing) {
            // Node MAX: AI mencari nilai tertinggi, perbarui alpha
            let maxEval = -Infinity;
            let childrenEvaluated = 0;

            for (const move of possibleMoves) {
                const newState = state.clone();
                const result = newState.makeMove(move, playerKey);
                const step = getSearchStepAfterMove(isMaximizing, playerKey, result.completedBoxes);
                const nextDepth = step.consumeDepth ? depth - 1 : depth;

                const childScore = this.alphaBeta(
                    newState,
                    nextDepth,
                    alpha,
                    beta,
                    step.nextMaximizing,
                    treeNode,
                    depthFromRoot + 1
                );

                childrenEvaluated++;
                maxEval = Math.max(maxEval, childScore);
                alpha = Math.max(alpha, childScore); // Perbarui alpha

                if (treeNode && childScore === maxEval) {
                    treeNode.bestMove = move;
                    treeNode.bestValue = childScore;
                }

                // β-cutoff: node MIN di atas tidak akan memilih cabang ini
                // karena sudah ada nilai yang lebih rendah (beta) untuk MIN
                if (alpha >= beta) {
                    if (treeNode) treeNode.isPruned = true;
                    // Sisa langkah yang belum dievaluasi = dipangkas
                    this.prunedNodes += possibleMoves.length - childrenEvaluated;
                    break;
                }
            }

            if (treeNode) {
                treeNode.value = maxEval;
                treeNode.alpha = alpha;
                treeNode.beta = beta;
            }
            return maxEval;
        }

        // Node MIN: Human mencari nilai terendah (perspektif AI), perbarui beta
        let minEval = Infinity;
        let childrenEvaluated = 0;

        for (const move of possibleMoves) {
            const newState = state.clone();
            const result = newState.makeMove(move, playerKey);
            const step = getSearchStepAfterMove(isMaximizing, playerKey, result.completedBoxes);
            const nextDepth = step.consumeDepth ? depth - 1 : depth;

            const childScore = this.alphaBeta(
                newState,
                nextDepth,
                alpha,
                beta,
                step.nextMaximizing,
                treeNode,
                depthFromRoot + 1
            );

            childrenEvaluated++;
            minEval = Math.min(minEval, childScore);
            beta = Math.min(beta, childScore); // Perbarui beta

            if (treeNode && childScore === minEval) {
                treeNode.bestMove = move;
                treeNode.bestValue = childScore;
            }

            // α-cutoff: node MAX di atas tidak akan memilih cabang ini
            // karena sudah ada nilai yang lebih tinggi (alpha) untuk MAX
            if (alpha >= beta) {
                if (treeNode) treeNode.isPruned = true;
                // Sisa langkah yang belum dievaluasi = dipangkas
                this.prunedNodes += possibleMoves.length - childrenEvaluated;
                break;
            }
        }

        if (treeNode) {
            treeNode.value = minEval;
            treeNode.alpha = alpha;
            treeNode.beta = beta;
        }
        return minEval;
    }

    /**
     * Temukan langkah terbaik menggunakan Alpha-Beta Pruning.
     * @param {GameState} state - State permainan saat ini.
     * @param {number} depth - Kedalaman pencarian.
     * @returns {{ move: number, value: number, nodesEvaluated: number, prunedNodes: number, tree: TreeNode }}
     */
    getBestMove(state, depth) {
        this.nodesEvaluated = 0;
        this.prunedNodes = 0;

        const rootNode = new TreeNode(null, depth, true);
        rootNode.id = 'root';
        // Inisialisasi alpha = -∞, beta = +∞ di root
        rootNode.alpha = -Infinity;
        rootNode.beta = Infinity;

        const possibleMoves = getSmartMoves(state.board);
        if (possibleMoves.length === 0) {
            return { move: -1, value: 0, nodesEvaluated: 0, prunedNodes: 0, tree: null };
        }

        let bestMove = possibleMoves[0];
        let bestValue = -Infinity;
        let alpha = -Infinity;
        const beta = Infinity;

        for (const move of possibleMoves) {
            const newState = state.clone();
            const result = newState.makeMove(move, 'ai');
            const step = getSearchStepAfterMove(true, 'ai', result.completedBoxes);
            const nextDepth = step.consumeDepth ? depth - 1 : depth;

            const value = this.alphaBeta(
                newState,
                nextDepth,
                alpha,
                beta,
                step.nextMaximizing,
                rootNode,
                1
            );

            if (value > bestValue) {
                bestValue = value;
                bestMove = move;
            }
            // Alpha root diperbarui setelah setiap anak root
            alpha = Math.max(alpha, value);
        }

        rootNode.value = bestValue;
        rootNode.bestMove = bestMove;
        rootNode.alpha = alpha;

        return {
            move: bestMove,
            value: bestValue,
            nodesEvaluated: this.nodesEvaluated,
            prunedNodes: this.prunedNodes,
            tree: rootNode
        };
    }

    /**
     * Fungsi evaluasi heuristik (sama dengan Minimax untuk konsistensi perbandingan).
     * @param {GameState} state - State yang akan dievaluasi.
     * @returns {number} Nilai heuristik.
     */
    evaluateBoard(state) {
        const aiScore = state.players.ai.score;
        const humanScore = state.players.human.score;
        let evaluation = (aiScore - humanScore) * 10;

        // Bonus/penalti untuk kontrol kotak-kotak strategis berdasarkan kedekatan dengan titik tengah
        const numBoxes = state.board.numBoxes || 9;
        const rows = state.board.rows || 3;
        const cols = state.board.cols || 3;
        
        for (let i = 0; i < numBoxes; i++) {
            const owner = state.board.boxOwner[i];
            if (owner === 0) continue;
            
            const weight = getBoxCenterWeight(i, rows, cols);
            const scoreVal = 3 * weight;
            
            if (owner === 2) evaluation += scoreVal;
            else if (owner === 1) evaluation -= scoreVal;
        }

        evaluation += (countVulnerableBoxes(state.board, 1) - countVulnerableBoxes(state.board, 2)) * 2;
        return evaluation;
    }
}
