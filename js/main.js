// ============================================
// MAIN APPLICATION LOGIC
// ============================================

/**
 * Tangani gerakan yang dilakukan pemain manusia (Player 1 atau Human).
 * Pada mode Human vs AI: setelah giliran human, AI dipanggil otomatis.
 * Pada mode Human vs Human: setelah giliran selesai, ganti ke Player 2.
 *
 * @param {number} edgeIndex - Indeks edge yang diklik.
 */
async function handleHumanMove(edgeIndex) {
    if (gameState.game.isGameOver) return;
    if (gameState.board.edges[edgeIndex]) return;
    if (gameUI.isProcessing) return;

    gameUI.isProcessing = true;

    try {
        const currentPlayer = gameState.game.currentTurn; // 'human' atau 'player2'
        const result = gameState.makeMove(edgeIndex, currentPlayer);

        if (!result.success) return;

        gameUI.addLog(`Pemain melangkah di garis ${edgeIndex}.`, 'human');

        gameUI.update();
        await gameUI.animateMove(edgeIndex);

        // Efek suara berdasarkan apakah kotak baru selesai
        if (result.completedBoxes.length > 0) {
            window.audioManager?.play('box');
        } else {
            window.audioManager?.play('move');
        }

        // Jika tidak ada kotak selesai, giliran berpindah ke pemain lain
        if (result.completedBoxes.length === 0) {
            gameState.switchTurn();
        }

        gameUI.update();

        if (gameState.game.isGameOver) return;

        const mode = gameState.settings.gameMode;

        if (mode === 'hvai' && gameState.game.currentTurn === 'ai') {
            // Mode Human vs AI: panggil AI
            await delay(500);
            await playAIMove();
        }
        // Mode Human vs Human: tidak ada AI, tunggu klik berikutnya

    } finally {
        gameUI.isProcessing = false;
    }
}

/**
 * Jalankan giliran AI menggunakan algoritma yang dipilih.
 * AI akan terus bermain selama ia berhasil menutup kotak (extra turn).
 */
async function playAIMove() {
    if (gameState.game.isGameOver) return;
    if (!window.aiEngine) {
        console.error('AI Engine not initialized');
        gameState.switchTurn();
        gameUI.update();
        return;
    }

    gameUI.isProcessing = true;
    gameUI.setAIThinking(true);
    
    const algoName = gameState.settings.algorithm === 'minimax' ? 'Minimax' : 'Alpha-Beta';
    gameUI.addLog(`AI (${algoName}) sedang memikirkan langkah terbaik (depth: ${gameState.settings.searchDepth})...`, 'system');

    try {
        const aiResult = await window.aiEngine.makeAIMove(
            gameState,
            gameState.settings.algorithm,
            gameState.settings.searchDepth
        );

        if (!aiResult || aiResult.move === undefined || !aiResult.moveResult?.success) {
            console.error('Invalid AI result, switching turn', aiResult);
            gameState.switchTurn();
            gameUI.update();
            return;
        }

        const edgeIndex = aiResult.move;
        const completedBoxes = aiResult.moveResult?.completedBoxes || [];

        gameUI.addLog(`AI menaruh rintangan di garis ${edgeIndex}.`, 'ai-move');

        // Animasikan langkah AI
        await gameUI.animateMove(edgeIndex);

        if (completedBoxes.length > 0) {
            window.audioManager?.play('box');
        } else {
            window.audioManager?.play('aiMove');
        }

        // Update statistik pencarian dan tabel perbandingan
        gameUI.updateSearchStats(aiResult);

        // Tampilkan game tree jika diaktifkan
        if (aiResult.tree && gameState.settings.showTreeVisualization !== false) {
            gameUI.showTree(aiResult.tree);
        } else {
            gameUI.treeVisualizer.clear();
        }

        gameUI.update();

        // Jika tidak ada kotak selesai, giliran kembali ke human
        if (completedBoxes.length === 0) {
            gameState.switchTurn();
        }

        gameUI.update();

        if (gameState.game.isGameOver) return;

        // Jika masih giliran AI (karena berhasil menutup kotak), lanjutkan
        if (gameState.game.currentTurn === 'ai') {
            await delay(500);
            await playAIMove();
        }

    } catch (error) {
        console.error('Error in playAIMove:', error);
        gameState.switchTurn();
        gameUI.update();
    } finally {
        gameUI.setAIThinking(false);
        gameUI.isProcessing = false;
    }
}

/**
 * Helper untuk menunda eksekusi selama sejumlah milidetik.
 * Digunakan untuk animasi dan jeda sebelum giliran AI.
 * @param {number} ms - Durasi delay dalam milidetik.
 * @returns {Promise<void>}
 */
function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Inisialisasi permainan setelah semua modul dimuat.
 * Menunggu gameUI tersedia sebelum menginisialisasi.
 */
function initializeGame() {
    if (!gameUI) {
        setTimeout(initializeGame, 100);
        return;
    }

    if (!window.aiEngine) {
        window.aiEngine = new AIEngine();
    }

    gameUI.update();
    console.log('Dots and Boxes AI — Adversarial Search Simulator loaded successfully');
    console.log('Fitur: Human vs AI (Minimax/Alpha-Beta) | Human vs Human | Visualisasi Game Tree');
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeGame);
} else {
    initializeGame();
}
