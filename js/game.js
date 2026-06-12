// ============================================
// GAME LOGIC & STATE MANAGEMENT
// ============================================

/**
 * Representasi state permainan Dots and Boxes.
 * Mengelola papan, skor, giliran, dan pengaturan algoritma.
 */
class GameState {
    constructor() {
        /** Pengaturan pencarian dan mode permainan */
        this.settings = {
            searchDepth: 3,
            algorithm: 'alphabeta', // 'minimax' | 'alphabeta'
            showTreeVisualization: true,
            gameMode: 'hvai', // 'hvai' = Human vs AI | 'hvh' = Human vs Human
            boardRows: 3,
            boardCols: 3
        };

        const rows = this.settings.boardRows;
        const cols = this.settings.boardCols;
        const numEdges = (rows + 1) * cols + rows * (cols + 1);
        const numBoxes = rows * cols;

        /**
         * State papan permainan dinamis.
         */
        this.board = {
            rows: rows,
            cols: cols,
            numEdges: numEdges,
            numBoxes: numBoxes,
            edges: new Array(numEdges).fill(0), // 0=none, 1=p1/human, 2=p2/ai
            boxes: new Array(numBoxes).fill(false),
            boxOwner: new Array(numBoxes).fill(0) // 0=none, 1=human/player1, 2=ai/player2
        };

        /**
         * Data pemain.
         * Dalam mode HvAI: human vs ai.
         * Dalam mode HvH: player1 vs player2.
         */
        this.players = {
            human: { score: 0, isMaximizing: false },
            ai: { score: 0, isMaximizing: true }
        };

        /** State permainan utama */
        this.game = {
            currentTurn: 'human', // 'human' | 'ai' (HvAI) atau 'human' | 'player2' (HvH)
            isGameOver: false,
            winner: null,
            moveHistory: [],
            lastSearch: null,
            gameStats: {
                minimaxNodes: 0,
                alphaBetaNodes: 0,
                prunedNodes: 0
            },
            /** Riwayat perbandingan node per giliran AI (untuk tabel komparasi) */
            nodeHistory: []
        };


    }

    /**
     * Lakukan gerakan pada papan.
     * @param {number} edgeIndex - Indeks edge (0–23) yang akan digambar.
     * @param {string} player - 'human', 'ai', atau 'player2'.
     * @returns {{ success: boolean, completedBoxes: number[], gameOver: boolean }}
     */
    makeMove(edgeIndex, player) {
        if (this.board.edges[edgeIndex]) {
            return { success: false, message: 'Edge sudah ada' };
        }

        // Tandai edge dengan ID player (1 atau 2)
        const playerNum = (this.game.currentTurn === 'human') ? 1 : 2;
        this.board.edges[edgeIndex] = playerNum;
        this.game.lastMoveEdge = edgeIndex;

        // Cek kotak yang baru selesai akibat gerakan ini
        const completedBoxes = getCompletedBoxes(this.board, edgeIndex);

        // Update skor dan kepemilikan kotak
        for (let boxIdx of completedBoxes) {
            this.board.boxes[boxIdx] = true;
            // player1/human mendapat owner=1, player2/ai mendapat owner=2
            if (player === 'human') {
                this.board.boxOwner[boxIdx] = 1;
                this.players.human.score++;
            } else {
                this.board.boxOwner[boxIdx] = 2;
                this.players.ai.score++;
            }
        }

        // Catat histori gerakan
        this.game.moveHistory.push({
            player,
            edgeIndex,
            boxesCompleted: completedBoxes,
            timestamp: Date.now()
        });

        // Cek apakah permainan sudah berakhir
        if (isGameOver(this.board)) {
            this.game.isGameOver = true;
            this.game.winner = getWinner(this);
        }

        return {
            success: true,
            completedBoxes,
            gameOver: this.game.isGameOver
        };
    }

    /**
     * Ganti giliran ke pemain berikutnya.
     * Pada mode HvH: human ↔ player2.
     * Pada mode HvAI: human ↔ ai.
     */
    switchTurn() {
        if (!this.game.isGameOver) {
            if (this.settings.gameMode === 'hvh') {
                this.game.currentTurn = this.game.currentTurn === 'human' ? 'player2' : 'human';
            } else {
                this.game.currentTurn = this.game.currentTurn === 'human' ? 'ai' : 'human';
            }
        }
    }

    /**
     * Reset permainan ke kondisi awal (papan bersih, skor 0).
     * Pengaturan (algoritma, depth, gameMode) dipertahankan.
     */
    reset() {
        const rows = this.settings.boardRows || 3;
        const cols = this.settings.boardCols || 3;
        const numEdges = (rows + 1) * cols + rows * (cols + 1);
        const numBoxes = rows * cols;

        this.board = {
            rows: rows,
            cols: cols,
            numEdges: numEdges,
            numBoxes: numBoxes,
            edges: new Array(numEdges).fill(false),
            boxes: new Array(numBoxes).fill(false),
            boxOwner: new Array(numBoxes).fill(0)
        };

        this.players = {
            human: { score: 0, isMaximizing: false },
            ai: { score: 0, isMaximizing: true }
        };

        this.game = {
            currentTurn: 'human',
            isGameOver: false,
            winner: null,
            moveHistory: [],
            lastSearch: null,
            gameStats: {
                minimaxNodes: 0,
                alphaBetaNodes: 0,
                prunedNodes: 0
            },
            nodeHistory: []
        };
    }

    /**
     * Ambil snapshot state saat ini (deep copy).
     * @returns {object} State lengkap: board, players, game.
     */
    getState() {
        return JSON.parse(JSON.stringify({
            board: this.board,
            players: this.players,
            game: this.game
        }));
    }

    /**
     * Buat salinan (clone) state untuk kalkulasi AI tanpa mengubah state asli.
     * @returns {GameState} Instance GameState baru dengan data yang sama.
     */
    clone() {
        const cloned = new GameState();
        cloned.board = copyBoard(this.board);
        cloned.players = JSON.parse(JSON.stringify(this.players));
        cloned.game = JSON.parse(JSON.stringify(this.game));
        cloned.settings = JSON.parse(JSON.stringify(this.settings));
        return cloned;
    }
}

// State permainan global
let gameState = new GameState();