// ============================================
// AI ENGINE
// ============================================

class AIEngine {
    constructor() {
        this._minimax = null;
        this._alphaBeta = null;
        this.lastResult = null;
        this.initEngines();
    }

    initEngines() {
        if (typeof MinimaxEngine !== 'undefined') {
            this._minimax = new MinimaxEngine();
        }
        if (typeof AlphaBetaEngine !== 'undefined') {
            this._alphaBeta = new AlphaBetaEngine();
        }
    }

    get minimax() {
        if (!this._minimax && typeof MinimaxEngine !== 'undefined') {
            this._minimax = new MinimaxEngine();
        }
        return this._minimax;
    }

    get alphaBeta() {
        if (!this._alphaBeta && typeof AlphaBetaEngine !== 'undefined') {
            this._alphaBeta = new AlphaBetaEngine();
        }
        return this._alphaBeta;
    }

    getBestMove(state, algorithm = 'alphabeta', depth = 3) {
        const possibleMoves = getPossibleMoves(state.board);

        if (possibleMoves.length === 0) {
            return { move: -1, value: 0, nodesEvaluated: 0, prunedNodes: 0, tree: null };
        }

        try {
            let result;

            if (algorithm === 'minimax' && this.minimax) {
                result = this.minimax.getBestMove(state, depth);
            } else if (this.alphaBeta) {
                result = this.alphaBeta.getBestMove(state, depth);
            } else if (this.minimax) {
                result = this.minimax.getBestMove(state, depth);
            }

            if (!result || result.move === undefined || result.move === -1) {
                return this.getFallbackMove(state, possibleMoves, algorithm);
            }

            if (!possibleMoves.includes(result.move)) {
                return this.getFallbackMove(state, possibleMoves, algorithm);
            }

            this.lastResult = result;
            return result;
        } catch (error) {
            console.error('Error in getBestMove:', error);
            return this.getFallbackMove(state, possibleMoves, algorithm);
        }
    }

    getFallbackMove(state, possibleMoves, algorithm = 'alphabeta') {
        const moves = getSmartMoves(state.board, 1);
        const move = moves[0] ?? possibleMoves[0] ?? -1;
        return {
            move,
            value: 0,
            nodesEvaluated: 0,
            prunedNodes: 0,
            tree: null,
            algorithm
        };
    }

    /**
     * Jalankan pencarian di frame berikutnya agar UI "AI berpikir" sempat tampil
     */
    async makeAIMove(state, algorithm = 'alphabeta', depth = 3) {
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

        const result = this.getBestMove(state, algorithm, depth);

        if (result.move === -1) {
            return {
                move: -1,
                moveResult: { success: false, completedBoxes: [], gameOver: false },
                algorithm,
                depth,
                stats: { nodesEvaluated: 0, prunedNodes: 0, evaluationValue: 0 },
                tree: null
            };
        }

        const moveResult = state.makeMove(result.move, 'ai');

        return {
            move: result.move,
            moveResult,
            algorithm,
            depth,
            stats: {
                nodesEvaluated: result.nodesEvaluated || 0,
                prunedNodes: result.prunedNodes || 0,
                evaluationValue: result.value || 0
            },
            tree: result.tree || null
        };
    }

    getLastResult() {
        return this.lastResult;
    }
}

window.aiEngine = new AIEngine();
