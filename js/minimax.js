// ============================================
// MINIMAX ALGORITHM (optimized for browser)
// ============================================

/**
 * Engine pencarian Minimax murni (tanpa pruning).
 * Menghasilkan langkah optimal bagi AI dengan menjelajahi
 * seluruh game tree hingga kedalaman yang ditentukan.
 *
 * Konsep dasar:
 *  - Node MAX (giliran AI): pilih nilai maksimum dari anak-anaknya.
 *  - Node MIN (giliran Human): pilih nilai minimum dari anak-anaknya.
 *  - Nilai backpropagate dari leaf node ke root.
 */
class MinimaxEngine {
    constructor() {
        /** Jumlah total node yang dievaluasi selama satu pencarian */
        this.nodesEvaluated = 0;
        /** Apakah tree harus direkam untuk visualisasi */
        this.recordTree = true;
        /** Maksimum kedalaman dari root yang direkam ke TreeNode */
        this.maxTreeRecordDepth = 3;
    }

    /**
     * Cek apakah node pada kedalaman ini perlu direkam ke tree visualizer.
     * @param {number} depthFromRoot - Kedalaman dari root (0 = root).
     * @returns {boolean}
     */
    shouldRecordTree(depthFromRoot) {
        return this.recordTree && depthFromRoot < this.maxTreeRecordDepth;
    }

    /**
     * Buat TreeNode baru dan tambahkan sebagai anak dari parentNode.
     * @param {number} depth - Sisa kedalaman pencarian.
     * @param {boolean} isMaximizing - true jika node MAX (giliran AI).
     * @param {TreeNode|null} parentNode - Node induk dalam tree.
     * @param {number} depthFromRoot - Kedalaman dari root.
     * @returns {TreeNode|null}
     */
    createTreeNode(depth, isMaximizing, parentNode, depthFromRoot) {
        if (!this.shouldRecordTree(depthFromRoot)) return null;
        const node = new TreeNode(null, depth, isMaximizing);
        node.id = `m_${this.nodesEvaluated}`;
        if (parentNode) parentNode.children.push(node);
        return node;
    }

    /**
     * Fungsi rekursif Minimax.
     * Menjelajahi game tree dan mengembalikan nilai evaluasi state.
     *
     * Pseudocode:
     *   minimax(state, depth, isMaximizing):
     *     if depth == 0 or terminal: return evaluate(state)
     *     if isMaximizing:
     *       maxVal = -∞
     *       for each move: maxVal = max(maxVal, minimax(next, depth-1, false))
     *       return maxVal
     *     else:
     *       minVal = +∞
     *       for each move: minVal = min(minVal, minimax(next, depth-1, true))
     *       return minVal
     *
     * @param {GameState} state - State papan saat ini.
     * @param {number} depth - Sisa kedalaman yang akan dijelajahi.
     * @param {boolean} isMaximizing - true untuk node MAX (AI), false untuk MIN (Human).
     * @param {TreeNode|null} parentNode - Node induk untuk visualisasi.
     * @param {number} depthFromRoot - Kedalaman dari root (digunakan untuk batasan rekaman tree).
     * @returns {number} Nilai evaluasi terbaik.
     */
    minimax(state, depth, isMaximizing, parentNode, depthFromRoot) {
        this.nodesEvaluated++; // Hitung setiap node yang dikunjungi

        const treeNode = this.createTreeNode(depth, isMaximizing, parentNode, depthFromRoot);

        // Kondisi terminal: kedalaman habis atau permainan berakhir
        if (depth === 0 || isGameOver(state.board)) {
            const value = this.evaluateBoard(state);
            if (treeNode) treeNode.value = value;
            return value;
        }

        const possibleMoves = getSmartMoves(state.board);
        const playerKey = isMaximizing ? 'ai' : 'human';

        if (isMaximizing) {
            // Node MAX: AI memilih langkah dengan nilai tertinggi
            let maxEval = -Infinity;
            for (const move of possibleMoves) {
                const newState = state.clone();
                const result = newState.makeMove(move, playerKey);
                // Jika AI berhasil menutup kotak, ia mendapat giliran lagi (tidak switch pemain)
                const step = getSearchStepAfterMove(isMaximizing, playerKey, result.completedBoxes);
                const nextDepth = step.consumeDepth ? depth - 1 : depth;

                const childScore = this.minimax(
                    newState,
                    nextDepth,
                    step.nextMaximizing,
                    treeNode,
                    depthFromRoot + 1
                );

                // Backpropagation: update nilai maksimum
                maxEval = Math.max(maxEval, childScore);
                if (treeNode && childScore === maxEval) {
                    treeNode.bestMove = move;
                    treeNode.bestValue = childScore;
                }
            }
            if (treeNode) treeNode.value = maxEval;
            return maxEval;
        }

        // Node MIN: Human memilih langkah dengan nilai terendah (perspektif AI)
        let minEval = Infinity;
        for (const move of possibleMoves) {
            const newState = state.clone();
            const result = newState.makeMove(move, playerKey);
            const step = getSearchStepAfterMove(isMaximizing, playerKey, result.completedBoxes);
            const nextDepth = step.consumeDepth ? depth - 1 : depth;

            const childScore = this.minimax(
                newState,
                nextDepth,
                step.nextMaximizing,
                treeNode,
                depthFromRoot + 1
            );

            // Backpropagation: update nilai minimum
            minEval = Math.min(minEval, childScore);
            if (treeNode && childScore === minEval) {
                treeNode.bestMove = move;
                treeNode.bestValue = childScore;
            }
        }
        if (treeNode) treeNode.value = minEval;
        return minEval;
    }

    /**
     * Temukan langkah terbaik menggunakan Minimax murni.
     * @param {GameState} state - State permainan saat ini.
     * @param {number} depth - Kedalaman pencarian.
     * @returns {{ move: number, value: number, nodesEvaluated: number, tree: TreeNode }}
     */
    getBestMove(state, depth) {
        this.nodesEvaluated = 0;

        const rootNode = new TreeNode(null, depth, true);
        rootNode.id = 'root';

        const possibleMoves = getSmartMoves(state.board);
        if (possibleMoves.length === 0) {
            return { move: -1, value: 0, nodesEvaluated: 0, tree: null };
        }

        let bestMove = possibleMoves[0];
        let bestValue = -Infinity;

        // Iterasi semua langkah dari root untuk menemukan yang terbaik
        for (const move of possibleMoves) {
            const newState = state.clone();
            const result = newState.makeMove(move, 'ai');
            const step = getSearchStepAfterMove(true, 'ai', result.completedBoxes);
            const nextDepth = step.consumeDepth ? depth - 1 : depth;

            const value = this.minimax(
                newState,
                nextDepth,
                step.nextMaximizing,
                rootNode,
                1
            );

            if (value > bestValue) {
                bestValue = value;
                bestMove = move;
            }
        }

        rootNode.value = bestValue;
        rootNode.bestMove = bestMove;

        return {
            move: bestMove,
            value: bestValue,
            nodesEvaluated: this.nodesEvaluated,
            tree: rootNode
        };
    }

    /**
     * Fungsi evaluasi heuristik untuk menilai state papan dari perspektif AI.
     * Semakin tinggi nilai, semakin menguntungkan bagi AI.
     * @param {GameState} state - State yang akan dievaluasi.
     * @returns {number} Nilai heuristik.
     */
    evaluateBoard(state) {
        const aiScore = state.players.ai.score;
        const humanScore = state.players.human.score;
        // Selisih skor × 10 sebagai komponen utama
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

        // Pertimbangkan kotak yang rentan (3 sisi sudah penuh — mudah direbut lawan)
        evaluation += (countVulnerableBoxes(state.board, 1) - countVulnerableBoxes(state.board, 2)) * 2;
        return evaluation;
    }
}
