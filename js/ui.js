// ============================================
// USER INTERFACE RENDERING
// ============================================

/**
 * Kelas utama yang mengelola seluruh antarmuka pengguna:
 * - Navigasi layar: Splash → Setup → Game
 * - Rendering papan permainan di canvas
 * - Event listener (klik, tombol, slider)
 * - Panel statistik node dan tabel perbandingan
 * - Visualisasi game tree
 * - Tema terang/gelap
 * - Modal game over
 */
class GameUI {
    /**
     * @param {string} canvasId - ID elemen canvas untuk papan permainan.
     */
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.gameWrapper = document.getElementById('gameWrapper');
        this.cellSize = this.canvas.width / 4;
        this.dotRadius = 4;
        this.edgeWidth = 2;
        this.isProcessing = false;
        this.treeVisualizer = new TreeVisualizer('treeSvg');

        /** Riwayat perbandingan node per giliran AI (untuk tabel komparasi) */
        this._nodeCompareHistory = [];

        /** Setup options state */
        this._setupOptions = {
            modeIdx: 0,   // 0=hvai, 1=hvh
            algoIdx: 1,   // 0=minimax, 1=alphabeta
            depthVal: 3,  // 1..5
            boardIdx: 1   // Default 3x3
        };

        this._modes  = ['hvai', 'hvh'];
        this._modeLabels = ['Human vs AI', 'Human vs Human'];
        this._algos  = ['minimax', 'alphabeta'];
        this._algoLabels = ['Minimax', 'Alpha-Beta'];
        this._depths = [1, 2, 3, 4, 5];
        this._boards = [
            { id: '2x2', r: 2, c: 2 },
            { id: '3x3', r: 3, c: 3 },
            { id: '4x4', r: 4, c: 4 },
            { id: '5x4', r: 5, c: 4 }
        ];

        this.setupEventListeners();
        this.applySavedTheme();
        this.setupTreeZoom();
        this._initParticles();
        this._renderBoardPreview();
    }

    // ══════════════════════════════════════════
    //  SCREEN NAVIGATION
    // ══════════════════════════════════════════

    /**
     * Tampilkan layar tertentu, sembunyikan yang lain.
     * @param {'splash'|'setup'|'game'} name
     */
    showScreen(name) {
        const ids = { splash: 'screen-splash', setup: 'screen-setup', game: 'screen-game' };
        Object.entries(ids).forEach(([key, id]) => {
            const el = document.getElementById(id);
            if (!el) return;
            const active = key === name;
            el.classList.remove('screen-active', 'entering');
            if (active) {
                el.classList.add('screen-active');
                // Trigger reflow for animation
                void el.offsetWidth;
                el.classList.add('entering');
            }
        });
    }

    /** Navigasi dari splash ke setup */
    goToSetup() {
        window.audioManager?.play('click');
        this._updateSetupUI();
        this.showScreen('setup');
    }

    /** Navigasi dari setup ke game */
    startGame() {
        // Set board size
        const boardOpt = this._boards[this._setupOptions.boardIdx];
        gameState.settings.boardRows = boardOpt.r;
        gameState.settings.boardCols = boardOpt.c;

        // Reset state & clear node comparisons
        gameState.reset();
        this._nodeCompareHistory = [];
        this.treeVisualizer.clear();
        this.updateSearchStats(null);
        this.renderCompareTable();

        const logContent = document.getElementById('logContent');
        if (logContent) logContent.innerHTML = '';
        this.addLog('Permainan dimulai. Selamat bermain!', 'system');

        this.showScreen('game');
        window.audioManager?.play('click');

        this.update();
    }

    /** Kembali ke layar setup dari game */
    backToSetup() {
        window.audioManager?.play('click');
        this.hideModal();
        this._updateSetupUI();
        this.showScreen('setup');
    }

    // ══════════════════════════════════════════
    //  SETUP UI
    // ══════════════════════════════════════════

    _updateSetupUI() {
        const opt = this._setupOptions;

        // Update labels (for visual feedback)
        const lblMode  = document.getElementById('selModeValue');
        const lblAlgo  = document.getElementById('selAlgoValue');
        const lblDepth = document.getElementById('selDepthValue');

        if (lblMode)  lblMode.textContent  = this._modeLabels[opt.modeIdx];
        if (lblAlgo)  lblAlgo.textContent  = this._algoLabels[opt.algoIdx];
        if (lblDepth) lblDepth.textContent = opt.depthVal;

        // Update preview text if exists
        const lblBoard = document.getElementById('selBoardValue');
        if (lblBoard) lblBoard.textContent = this._boards[opt.boardIdx].id;

        // Make sure buttons reflect selection
        document.querySelectorAll('#screen-setup .btn-algo[data-mode]').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.mode === this._modes[opt.modeIdx]);
        });
        document.querySelectorAll('#screen-setup .btn-algo[data-algo]').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.algo === this._algos[opt.algoIdx]);
        });
        document.querySelectorAll('#screen-setup .btn-algo[data-size]').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.size === this._boards[opt.boardIdx].id);
        });

        // Set backend variables so preview and game uses it
        gameState.settings.gameMode = this._modes[opt.modeIdx];
        gameState.settings.algorithm = this._algos[opt.algoIdx];
        gameState.settings.searchDepth = opt.depthVal;
        
        const boardOpt = this._boards[opt.boardIdx];
        gameState.settings.boardRows = boardOpt.r;
        gameState.settings.boardCols = boardOpt.c;

        this._renderBoardPreview();
    }

    _renderBoardPreview() {
        const container = document.getElementById('boardPreview');
        if (!container) return;

        const boardOpt = this._boards[this._setupOptions.boardIdx];
        const cols = boardOpt.c + 1;
        const rows = boardOpt.r + 1;

        container.innerHTML = '';
        const grid = document.createElement('div');
        grid.className = 'board-preview-grid';
        grid.style.gridTemplateColumns = `repeat(${cols}, 10px)`;
        grid.style.gridTemplateRows    = `repeat(${rows}, 10px)`;
        grid.style.gap = '18px';

        for (let i = 0; i < rows * cols; i++) {
            const dot = document.createElement('div');
            dot.className = 'preview-dot';
            grid.appendChild(dot);
        }

        container.appendChild(grid);
    }

    _syncGamePanelFromSettings() {
        const s = gameState.settings;

        // Depth slider
        const slider = document.getElementById('depthSlider');
        const depthVal = document.getElementById('depthValue');
        const treeDepth = document.getElementById('treeDepth');
        if (slider) slider.value = s.searchDepth;
        if (depthVal) depthVal.textContent = s.searchDepth;
        if (treeDepth) treeDepth.textContent = s.searchDepth;

        // Algo buttons
        const btnMM = document.getElementById('btnMinimax');
        const btnAB = document.getElementById('btnAlphaBeta');
        if (btnMM && btnAB) {
            btnMM.classList.toggle('active', s.algorithm === 'minimax');
            btnAB.classList.toggle('active', s.algorithm === 'alphabeta');
        }

        // Mode buttons
        const btnHvAI = document.getElementById('btnModeHvAI');
        const btnHvH  = document.getElementById('btnModeHvH');
        if (btnHvAI && btnHvH) {
            btnHvAI.classList.toggle('active', s.gameMode === 'hvai');
            btnHvH.classList.toggle('active',  s.gameMode === 'hvh');
        }

        // Show/hide algo panel
        const algoPanel = document.getElementById('algoPanel');
        if (algoPanel) algoPanel.style.display = s.gameMode === 'hvh' ? 'none' : '';

        // Mode hint
        const hint = document.getElementById('modeHint');
        if (hint) {
            hint.textContent = s.gameMode === 'hvh'
                ? 'Dua pemain manusia bermain bergantian.'
                : 'Human melawan AI menggunakan Minimax / Alpha-Beta';
        }
    }

    // ══════════════════════════════════════════
    //  PARTICLES (splash screen)
    // ══════════════════════════════════════════

    _initParticles() {
        const container = document.getElementById('splashParticles');
        if (!container) return;

        const count = 20;
        const colors = ['#00ffaa', '#ffb700', '#b000ff'];

        for (let i = 0; i < count; i++) {
            const el = document.createElement('div');
            el.className = 'splash-particle';
            el.style.left = Math.random() * 100 + '%';
            el.style.background = colors[Math.floor(Math.random() * colors.length)];
            el.style.width  = (Math.random() * 5 + 3) + 'px';
            el.style.height = el.style.width;
            el.style.animationDuration = (Math.random() * 8 + 6) + 's';
            el.style.animationDelay   = (Math.random() * 8) + 's';
            container.appendChild(el);
        }
    }

    // ══════════════════════════════════════════
    //  MODAL GAME OVER
    // ══════════════════════════════════════════

    showModal(winner) {
        const overlay = document.getElementById('modalOverlay');
        if (!overlay) return;

        const mode = gameState.settings.gameMode;
        const hScore = gameState.players.human.score;
        const aScore = gameState.players.ai.score;

        let icon, title;
        if (winner === 'draw') {
            icon = '🤝'; title = 'Seri!';
        } else if (mode === 'hvh') {
            if (winner === 'human') { icon = '🏆'; title = 'Player 1 Menang!'; }
            else { icon = '🏆'; title = 'Player 2 Menang!'; }
        } else {
            if (winner === 'human') { icon = '🎉'; title = 'Kamu Menang!'; }
            else { icon = '🤖'; title = 'AI Menang!'; }
        }

        document.getElementById('modalIcon').textContent = icon;
        document.getElementById('modalTitle').textContent = title;
        document.getElementById('modalHumanLabel').textContent = mode === 'hvh' ? 'Player 1' : 'You';
        document.getElementById('modalAILabel').textContent    = mode === 'hvh' ? 'Player 2' : 'AI';
        document.getElementById('modalHumanScore').textContent = hScore;
        document.getElementById('modalAIScore').textContent    = aScore;

        overlay.setAttribute('aria-hidden', 'false');
        overlay.classList.add('visible');
    }

    hideModal() {
        const overlay = document.getElementById('modalOverlay');
        if (!overlay) return;
        overlay.classList.remove('visible');
        overlay.setAttribute('aria-hidden', 'true');
    }

    // ══════════════════════════════════════════
    //  LOG
    // ══════════════════════════════════════════

    /**
     * Tambahkan entri log ke Log Monitor.
     * @param {string} message
     * @param {'ai'|'ai-move'|'human'|'system'} type
     */
    addLog(message, type = 'system') {
        const logContent = document.getElementById('logContent');
        if (!logContent) return;

        const now = new Date();
        const timeStr = now.toLocaleTimeString([], { hour12: true });

        const entry = document.createElement('div');
        entry.className = 'log-entry';

        const timeSpan = document.createElement('span');
        timeSpan.className = 'log-time';
        timeSpan.textContent = `[${timeStr}]`;

        const textSpan = document.createElement('span');
        textSpan.className = `log-text ${type}`;
        textSpan.textContent = message;

        entry.appendChild(timeSpan);
        entry.appendChild(textSpan);
        logContent.appendChild(entry);
        logContent.scrollTop = logContent.scrollHeight;
    }

    // ══════════════════════════════════════════
    //  TREE ZOOM
    // ══════════════════════════════════════════

    setupTreeZoom() {
        this.treeZoomLevel = 1;
        const svg     = document.getElementById('treeSvg');
        const wrapper = document.getElementById('treeSvgWrapper');
        if (!svg || !wrapper) return;

        const updateZoom = () => { svg.style.transform = `scale(${this.treeZoomLevel})`; };

        document.getElementById('btnZoomIn')?.addEventListener('click', () => {
            if (this.treeZoomLevel < 2) this.treeZoomLevel += 0.2;
            updateZoom();
        });

        document.getElementById('btnZoomOut')?.addEventListener('click', () => {
            if (this.treeZoomLevel > 0.4) this.treeZoomLevel -= 0.2;
            updateZoom();
        });

        document.getElementById('btnZoomReset')?.addEventListener('click', () => {
            this.treeZoomLevel = 1;
            wrapper.scrollLeft = 0;
            wrapper.scrollTop  = 0;
            updateZoom();
        });

        // Mouse pan
        let isDown = false, startX, startY, scrollLeft, scrollTop;
        wrapper.addEventListener('mousedown', (e) => {
            isDown = true;
            startX = e.pageX - wrapper.offsetLeft;
            startY = e.pageY - wrapper.offsetTop;
            scrollLeft = wrapper.scrollLeft;
            scrollTop  = wrapper.scrollTop;
        });
        wrapper.addEventListener('mouseleave', () => { isDown = false; });
        wrapper.addEventListener('mouseup',    () => { isDown = false; });
        wrapper.addEventListener('mousemove',  (e) => {
            if (!isDown) return;
            e.preventDefault();
            const x = e.pageX - wrapper.offsetLeft;
            const y = e.pageY - wrapper.offsetTop;
            wrapper.scrollLeft = scrollLeft - (x - startX) * 1.5;
            wrapper.scrollTop  = scrollTop  - (y - startY) * 1.5;
        });
    }

    // ══════════════════════════════════════════
    //  CANVAS COORDINATE HELPER
    // ══════════════════════════════════════════

    getScaledCoordinates(event) {
        const rect   = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width  / rect.width;
        const scaleY = this.canvas.height / rect.height;
        return {
            x: (event.clientX - rect.left) * scaleX,
            y: (event.clientY - rect.top)  * scaleY
        };
    }

    // ══════════════════════════════════════════
    //  THEME
    // ══════════════════════════════════════════

    applySavedTheme() {
        const savedTheme = localStorage.getItem('theme') || 'dark';
        this.setTheme(savedTheme);
    }

    updateThemeIcons(isLight) {
        const sunIcon  = 'assets/icons/sun.svg';
        const moonIcon = 'assets/icons/moon.svg';
        const icon  = isLight ? moonIcon : sunIcon;
        const label = isLight ? 'Mode gelap' : 'Mode terang';

        // Game screen
        const headerThemeBtn = document.getElementById('btnHeaderTheme');
        const themeIcon = document.getElementById('themeIcon');
        if (themeIcon) themeIcon.src = assetUrl(icon);
        if (headerThemeBtn) { headerThemeBtn.title = label; headerThemeBtn.setAttribute('aria-label', label); }

        // Setup screen
        const setupThemeIcon = document.getElementById('setupThemeIcon');
        if (setupThemeIcon) setupThemeIcon.src = assetUrl(icon);
    }

    setTheme(theme) {
        const isLight = theme === 'light';
        document.body.classList.toggle('light-mode', isLight);
        localStorage.setItem('theme', isLight ? 'light' : 'dark');
        this.updateThemeIcons(isLight);
        this.drawBoard();
    }

    toggleTheme() {
        const isLight = document.body.classList.contains('light-mode');
        this.setTheme(isLight ? 'dark' : 'light');
    }

    // ══════════════════════════════════════════
    //  AI THINKING
    // ══════════════════════════════════════════

    setAIThinking(thinking) {
        if (this.gameWrapper) {
            this.gameWrapper.classList.toggle('ai-thinking', thinking);
        }
        const bar = document.getElementById('aiThinkingBar');
        if (bar) bar.classList.toggle('visible', thinking);
    }

    // ══════════════════════════════════════════
    //  EVENT LISTENERS
    // ══════════════════════════════════════════

    setupEventListeners() {
        // ── SPLASH ────────────────────────────────────────────────────
        document.getElementById('screen-splash')?.addEventListener('click', (e) => {
            if (e.target.closest('#btnSplashPlay') || e.target.closest('.splash-content')) {
                this.goToSetup();
            }
        });
        
        document.getElementById('btnSplashPlay')?.addEventListener('click', (e) => {
            window.audioManager?.play('click');
            this.goToSetup();
            e.stopPropagation();
        });

        // Setup Exit
        document.getElementById('btnSetupExit')?.addEventListener('click', () => {
            window.audioManager?.play('click');
            this.showScreen('splash');
        }); // ── SETUP: Selectors ──────────────────────────────────────────
        // Mode
        document.getElementById('btnModeLeft')?.addEventListener('click', () => {
            window.audioManager?.play('click');
            this._setupOptions.modeIdx = (this._setupOptions.modeIdx - 1 + this._modes.length) % this._modes.length;
            this._updateSetupUI();
        });
        document.getElementById('btnModeRight')?.addEventListener('click', () => {
            window.audioManager?.play('click');
            this._setupOptions.modeIdx = (this._setupOptions.modeIdx + 1) % this._modes.length;
            this._updateSetupUI();
        });

        // Algo
        document.getElementById('btnAlgoLeft')?.addEventListener('click', () => {
            window.audioManager?.play('click');
            this._setupOptions.algoIdx = (this._setupOptions.algoIdx - 1 + this._algos.length) % this._algos.length;
            this._updateSetupUI();
        });
        document.getElementById('btnAlgoRight')?.addEventListener('click', () => {
            window.audioManager?.play('click');
            this._setupOptions.algoIdx = (this._setupOptions.algoIdx + 1) % this._algos.length;
            this._updateSetupUI();
        });

        // Depth
        document.getElementById('btnDepthLeft')?.addEventListener('click', () => {
            window.audioManager?.play('click');
            if (this._setupOptions.depthVal > 1) {
                this._setupOptions.depthVal--;
                this._updateSetupUI();
            }
        });
        document.getElementById('btnDepthRight')?.addEventListener('click', () => {
            window.audioManager?.play('click');
            if (this._setupOptions.depthVal < 5) {
                this._setupOptions.depthVal++;
                this._updateSetupUI();
            }
        });

        // Board size (left/right)
        document.getElementById('btnBoardLeft')?.addEventListener('click', () => {
            window.audioManager?.play('click');
            this._setupOptions.boardIdx = (this._setupOptions.boardIdx - 1 + this._boards.length) % this._boards.length;
            this._updateSetupUI();
        });
        document.getElementById('btnBoardRight')?.addEventListener('click', () => {
            window.audioManager?.play('click');
            this._setupOptions.boardIdx = (this._setupOptions.boardIdx + 1) % this._boards.length;
            this._updateSetupUI();
        });

        // Setup Start
        document.getElementById('btnSetupStart')?.addEventListener('click', () => this.startGame());
        document.getElementById('btnSetupQuit')?.addEventListener('click', () => {
            window.audioManager?.play('click');
            this.showScreen('splash');
        });

        // Setup Theme & Sound
        document.getElementById('btnSetupTheme')?.addEventListener('click', () => {
            window.audioManager?.play('click');
            this.toggleTheme();
        });
        document.getElementById('btnSetupSound')?.addEventListener('click', () => {
            window.audioManager?.toggle();
            this._updateSoundIcons();
        });

        // ── GAME: Canvas click ────────────────────────────────────────
        this.canvas.addEventListener('click', (e) => {
            if (this.isProcessing) return;
            const mode = gameState.settings.gameMode;
            if (mode === 'hvai') {
                if (gameState.game.currentTurn !== 'human' || gameState.game.isGameOver) return;
            } else {
                if (gameState.game.isGameOver) return;
            }
            const { x, y } = this.getScaledCoordinates(e);
            const edgeIndex = getEdgeFromClick(x, y, this.canvas.width, this.canvas.height, gameState.board.rows, gameState.board.cols);
            if (edgeIndex !== -1 && !gameState.board.edges[edgeIndex]) {
                handleHumanMove(edgeIndex);
            }
        });

        // ── GAME: Algoritma ───────────────────────────────────────────
        document.getElementById('btnMinimax')?.addEventListener('click', (e) => {
            window.audioManager?.play('click');
            e.currentTarget.classList.add('active');
            document.getElementById('btnAlphaBeta')?.classList.remove('active');
            gameState.settings.algorithm = 'minimax';
            this._setupOptions.algoIdx = 0;
        });

        document.getElementById('btnAlphaBeta')?.addEventListener('click', (e) => {
            window.audioManager?.play('click');
            e.currentTarget.classList.add('active');
            document.getElementById('btnMinimax')?.classList.remove('active');
            gameState.settings.algorithm = 'alphabeta';
            this._setupOptions.algoIdx = 1;
        });

        // ── GAME: Mode toggle ─────────────────────────────────────────
        document.getElementById('btnModeHvAI')?.addEventListener('click', () => {
            window.audioManager?.play('click');
            this._setupOptions.modeIdx = 0;
            this.setGameMode('hvai');
        });

        document.getElementById('btnModeHvH')?.addEventListener('click', () => {
            window.audioManager?.play('click');
            this._setupOptions.modeIdx = 1;
            this.setGameMode('hvh');
        });

        // ── GAME: Depth Slider ────────────────────────────────────────
        const depthSlider = document.getElementById('depthSlider');
        const updateDepth = (value) => {
            const depth = parseInt(value, 10);
            gameState.settings.searchDepth = depth;
            this._setupOptions.depthVal = depth;
            document.getElementById('depthValue').textContent  = depth;
            document.getElementById('treeDepth').textContent   = depth;
        };
        depthSlider?.addEventListener('input',  (e) => updateDepth(e.target.value));
        depthSlider?.addEventListener('change', (e) => updateDepth(e.target.value));

        // ── GAME: Reset ───────────────────────────────────────────────
        document.getElementById('btnReset')?.addEventListener('click', () => {
            window.audioManager?.play('reset');
            this.hideModal();
            gameState.reset();
            this._nodeCompareHistory = [];
            this.treeVisualizer.clear();
            this.updateSearchStats(null);
            this.renderCompareTable();
            const logContent = document.getElementById('logContent');
            if (logContent) logContent.innerHTML = '';
            this.addLog('Game di-reset. Mulai permainan baru.', 'system');
            this.update();
        });

        // ── GAME: Back / Setup buttons ────────────────────────────────
        document.getElementById('btnBack')?.addEventListener('click', () => this.backToSetup());
        document.getElementById('btnBackTop')?.addEventListener('click', () => this.backToSetup());
        document.getElementById('btnGoSetup')?.addEventListener('click', () => this.backToSetup());

        // Settings btn (goes to setup for re-config)
        document.getElementById('btnSettingsTop')?.addEventListener('click', () => this.backToSetup());

        // ── GAME: Theme & Sound ───────────────────────────────────────
        document.getElementById('btnHeaderTheme')?.addEventListener('click', () => {
            window.audioManager?.play('click');
            this.toggleTheme();
        });
        document.getElementById('btnToggleSound')?.addEventListener('click', () => {
            window.audioManager?.toggle();
            this._updateSoundIcons();
        });

        // ── MODAL ─────────────────────────────────────────────────────
        document.getElementById('btnModalClose')?.addEventListener('click', () => {
            window.audioManager?.play('click');
            this.hideModal();
        });

        document.getElementById('btnModalReplay')?.addEventListener('click', () => {
            window.audioManager?.play('reset');
            this.hideModal();
            gameState.reset();
            this._nodeCompareHistory = [];
            this.treeVisualizer.clear();
            this.updateSearchStats(null);
            this.renderCompareTable();
            const logContent = document.getElementById('logContent');
            if (logContent) logContent.innerHTML = '';
            this.addLog('Game di-reset. Mulai permainan baru.', 'system');
            this.update();
        });

        document.getElementById('btnModalSetup')?.addEventListener('click', () => this.backToSetup());
    }

    _updateSoundIcons() {
        // Sync semua ikon suara di semua layar
        const isEnabled = window.audioManager?.enabled !== false;
        const iconSrc = isEnabled ? 'assets/icons/sound-on.svg' : 'assets/icons/sound-off.svg';
        ['soundIcon', 'setupSoundIcon'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.src = assetUrl(iconSrc);
        });
        const btn = document.getElementById('btnToggleSound');
        if (btn) btn.classList.toggle('muted', !isEnabled);
        const setupBtn = document.getElementById('btnSetupSound');
        if (setupBtn) setupBtn.classList.toggle('muted', !isEnabled);
    }

    // ══════════════════════════════════════════
    //  GAME MODE
    // ══════════════════════════════════════════

    setGameMode(mode) {
        gameState.settings.gameMode = mode;

        document.getElementById('btnModeHvAI')?.classList.toggle('active', mode === 'hvai');
        document.getElementById('btnModeHvH')?.classList.toggle('active',  mode === 'hvh');

        const algoPanel = document.getElementById('algoPanel');
        if (algoPanel) algoPanel.style.display = mode === 'hvh' ? 'none' : '';

        const hint = document.getElementById('modeHint');
        if (hint) {
            hint.textContent = mode === 'hvh'
                ? 'Dua pemain manusia bermain bergantian.'
                : 'Human melawan AI menggunakan Minimax / Alpha-Beta';
        }

        gameState.reset();
        this._nodeCompareHistory = [];
        this.treeVisualizer.clear();
        this.updateSearchStats(null);
        this.renderCompareTable();
        this.update();
    }

    // ══════════════════════════════════════════
    //  CANVAS COLORS
    // ══════════════════════════════════════════

    getCanvasColors() {
        const isLight = document.body.classList.contains('light-mode');
        return {
            bg:           isLight ? 'rgba(240, 242, 248, 0.85)' : 'rgba(10, 14, 39, 0.25)',
            emptyBox:     isLight ? 'rgba(0, 255, 170, 0.05)'   : 'rgba(0, 255, 170, 0.04)',
            humanBox:     isLight ? 'rgba(0, 255, 170, 0.28)'   : 'rgba(0, 255, 170, 0.32)',
            aiBox:        isLight ? 'rgba(255, 183, 0, 0.28)'   : 'rgba(255, 183, 0, 0.32)',
            humanEdge:    '#00ffaa',
            aiEdge:       '#ffb700',
            edgeInactive: isLight ? 'rgba(0, 200, 130, 0.22)'   : 'rgba(0, 255, 170, 0.15)',
            dot:          '#00ffaa',
            text:         isLight ? '#1a1a2e' : '#ffffff'
        };
    }

    // ══════════════════════════════════════════
    //  BOARD DRAWING
    // ══════════════════════════════════════════

    drawBoard() {
        const colors = this.getCanvasColors();
        const mode   = gameState.settings.gameMode;
        const rows = gameState.settings.boardRows;
        const cols = gameState.settings.boardCols;

        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.ctx.fillStyle = colors.bg;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw boxes ownership
        const numBoxes = gameState.board.numBoxes || 9;

        for (let i = 0; i < numBoxes; i++) {
            if (gameState.board.boxes[i]) {
                const owner = gameState.board.boxOwner[i];
                this.ctx.fillStyle = owner === 1 ? colors.humanBox : colors.aiBox;
                const coords = getBoxCoordinates(i, this.canvas.width, this.canvas.height, rows, cols);
                this.ctx.fillRect(coords.x - coords.size / 2, coords.y - coords.size / 2, coords.size, coords.size);
            }
        }

        // Draw lines
        const numEdges = gameState.board.numEdges || 24;
        for (let i = 0; i < numEdges; i++) {
            if (gameState.board.edges[i]) {
                const coords = getEdgeCoordinates(i, this.canvas.width, this.canvas.height, rows, cols);
                
                this.ctx.beginPath();
                this.ctx.moveTo(coords.x1, coords.y1);
                this.ctx.lineTo(coords.x2, coords.y2);
                
                // Highlight last move
                if (i === gameState.game.lastMoveEdge) {
                    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)'; // White for last move
                    this.ctx.lineWidth = this.edgeWidth + 2;
                } else {
                    const owner = gameState.board.edges[i];
                    this.ctx.strokeStyle = (owner === 2) ? colors.aiEdge : colors.humanEdge;
                    this.ctx.lineWidth = this.edgeWidth;
                }
                
                this.ctx.stroke();
                
                // Draw dots at intersection to make it clean
                this.ctx.fillStyle = this.ctx.strokeStyle;
                this.ctx.beginPath();
                this.ctx.arc(coords.x1, coords.y1, this.dotRadius, 0, Math.PI * 2);
                this.ctx.fill();
                this.ctx.beginPath();
                this.ctx.arc(coords.x2, coords.y2, this.dotRadius, 0, Math.PI * 2);
                this.ctx.fill();
            } else {
                const coords = getEdgeCoordinates(i, this.canvas.width, this.canvas.height, rows, cols);
                this.ctx.strokeStyle = colors.edgeInactive;
                this.ctx.lineWidth = this.edgeWidth;
                this.ctx.beginPath();
                this.ctx.moveTo(coords.x1, coords.y1);
                this.ctx.lineTo(coords.x2, coords.y2);
                this.ctx.stroke();
            }
        }

        // Dots
        this.ctx.fillStyle = colors.dot;
        const maxDim = Math.max(rows, cols);
        const cellSize = this.canvas.width / (maxDim + 1);
        const offsetX = (this.canvas.width - cols * cellSize) / 2;
        const offsetY = (this.canvas.height - rows * cellSize) / 2;

        for (let row = 0; row <= rows; row++) {
            for (let col = 0; col <= cols; col++) {
                const x = offsetX + col * cellSize;
                const y = offsetY + row * cellSize;
                this.ctx.beginPath();
                this.ctx.arc(x, y, this.dotRadius, 0, Math.PI * 2);
                this.ctx.fill();
            }
        }

        // Label pemilik kotak
        this.ctx.fillStyle   = colors.text;
        this.ctx.font        = 'bold 14px Arial';
        this.ctx.textAlign   = 'center';
        this.ctx.textBaseline = 'middle';
        for (let i = 0; i < numBoxes; i++) {
            if (gameState.board.boxes[i]) {
                const coords = getBoxCoordinates(i, this.canvas.width, this.canvas.height, rows, cols);
                const owner  = gameState.board.boxOwner[i];
                if (mode === 'hvh') {
                    this.ctx.fillText(owner === 1 ? 'P1' : 'P2', coords.x, coords.y);
                } else {
                    this.ctx.fillText(owner === 1 ? '✓' : '★', coords.x, coords.y);
                }
            }
        }
    }

    // ══════════════════════════════════════════
    //  UPDATE UI
    // ══════════════════════════════════════════

    update() {
        this.drawBoard();

        const mode = gameState.settings.gameMode;

        // Skor
        document.getElementById('humanScore').textContent = gameState.players.human.score;
        document.getElementById('aiScore').textContent    = gameState.players.ai.score;

        // Label pemain
        const humanLabel = document.getElementById('humanScoreLabel');
        const aiLabel    = document.getElementById('aiScoreLabel');
        if (humanLabel) humanLabel.textContent = mode === 'hvh' ? 'Player 1' : 'You';
        if (aiLabel)    aiLabel.textContent    = mode === 'hvh' ? 'Player 2' : 'AI';

        // Turn indicator (glow on active score box)
        const turn = gameState.game.currentTurn;
        const humanBox = document.getElementById('scoreBoxHuman');
        const aiBox    = document.getElementById('scoreBoxAI');
        const indHuman = document.getElementById('turnIndicatorHuman');
        const indAI    = document.getElementById('turnIndicatorAI');

        const isHumanTurn = (turn === 'human');
        const isAITurn    = (turn === 'ai' || turn === 'player2');

        if (humanBox) humanBox.classList.toggle('turn-active', isHumanTurn && !gameState.game.isGameOver);
        if (aiBox)    aiBox.classList.toggle('turn-active',    isAITurn    && !gameState.game.isGameOver);
        if (indHuman) indHuman.textContent = mode === 'hvh' ? 'GILIRAN P1' : 'GILIRAN MU';
        if (indAI)    indAI.textContent    = mode === 'hvh' ? 'GILIRAN P2' : 'GILIRAN AI';

        // Chip giliran
        let turnText;
        if (mode === 'hvh') {
            turnText = turn === 'human' ? 'Player 1' : 'Player 2';
        } else {
            turnText = turn === 'human' ? 'You' : 'AI';
        }
        const chipTurnEl = document.getElementById('currentTurn');
        if (chipTurnEl) chipTurnEl.textContent = turnText;

        // Status
        if (gameState.game.isGameOver) {
            const winner = gameState.game.winner;
            let message;
            if (mode === 'hvh') {
                message = winner === 'human' ? 'Player 1 Menang!' : winner === 'ai' ? 'Player 2 Menang!' : 'Seri!';
            } else {
                message = winner === 'human' ? 'Kamu Menang! 🎉' : winner === 'ai' ? 'AI Menang! 🤖' : 'Seri! 🤝';
            }
            const statusEl = document.getElementById('gameStatus');
            if (statusEl) statusEl.textContent = message;

            if (!this._lastWinner) {
                this._lastWinner = winner;
                if (winner === 'human') window.audioManager?.play('win');
                else if (winner === 'ai') window.audioManager?.play('lose');
                this.addLog(`Game Over! ${message}`, 'system');

                // Tampilkan modal setelah 800ms
                setTimeout(() => this.showModal(winner === 'draw' ? 'draw' : winner), 800);
            }
        } else {
            const statusEl = document.getElementById('gameStatus');
            if (statusEl) statusEl.textContent = 'Bermain';
            this._lastWinner = null;
        }

        this.updateSearchStatsDisplay();
    }

    // ══════════════════════════════════════════
    //  SEARCH STATS
    // ══════════════════════════════════════════

    updateSearchStats(aiResult) {
        if (!aiResult) {
            gameState.game.lastSearch = null;
            return;
        }
        gameState.game.lastSearch = {
            algorithm:      aiResult.algorithm,
            nodesEvaluated: aiResult.stats?.nodesEvaluated ?? 0,
            prunedNodes:    aiResult.stats?.prunedNodes    ?? 0,
            depth:          aiResult.depth
        };

        if (aiResult.algorithm === 'minimax') {
            gameState.game.gameStats.minimaxNodes = aiResult.stats?.nodesEvaluated ?? 0;
        } else {
            gameState.game.gameStats.alphaBetaNodes = aiResult.stats?.nodesEvaluated ?? 0;
            gameState.game.gameStats.prunedNodes    = aiResult.stats?.prunedNodes    ?? 0;
        }

        this._nodeCompareHistory.push({
            turn:           this._nodeCompareHistory.length + 1,
            algorithm:      aiResult.algorithm,
            depth:          aiResult.depth,
            nodesEvaluated: aiResult.stats?.nodesEvaluated ?? 0,
            prunedNodes:    aiResult.stats?.prunedNodes    ?? 0,
            efficiency:     aiResult.algorithm === 'alphabeta'
                ? calculateEfficiency(aiResult.stats?.nodesEvaluated ?? 0, aiResult.stats?.prunedNodes ?? 0)
                : null
        });

        gameState.game.nodeHistory = [...this._nodeCompareHistory];
        this.renderCompareTable();
    }

    renderCompareTable() {
        const tbody = document.getElementById('compareTableBody');
        if (!tbody) return;

        if (this._nodeCompareHistory.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" class="table-empty">Belum ada data — tunggu AI bergerak.</td></tr>`;
            return;
        }

        tbody.innerHTML = this._nodeCompareHistory.map(row => {
            const algoLabel = row.algorithm === 'minimax'
                ? '<span class="algo-badge minimax">Minimax</span>'
                : '<span class="algo-badge alphabeta">Alpha-Beta</span>';
            const eff = row.efficiency !== null ? `${row.efficiency}%` : '—';
            return `
                <tr>
                    <td>${row.turn}</td>
                    <td>${algoLabel}</td>
                    <td>${row.depth}</td>
                    <td class="nodes-val">${row.nodesEvaluated.toLocaleString()}</td>
                    <td class="pruned-val">${row.prunedNodes > 0 ? row.prunedNodes.toLocaleString() : '—'}</td>
                </tr>
            `;
        }).join('');

        const tableWrapper = document.getElementById('compareTableWrapper');
        if (tableWrapper) tableWrapper.scrollTop = tableWrapper.scrollHeight;
    }

    updateSearchStatsDisplay() {
        const last     = gameState.game.lastSearch;
        const algoEl   = document.getElementById('lastAlgorithm');
        const nodesEl  = document.getElementById('nodesEvaluated');
        const prunedEl = document.getElementById('prunedNodes');
        const effEl    = document.getElementById('efficiency');

        if (!last) {
            if (algoEl)   algoEl.textContent   = '—';
            if (nodesEl)  nodesEl.textContent   = '0';
            if (prunedEl) prunedEl.textContent  = '0';
            if (effEl)    effEl.textContent     = '—';
            return;
        }

        const animUpdate = (el, val) => {
            if (!el) return;
            el.textContent = val;
            el.classList.remove('stat-updated');
            void el.offsetWidth;
            el.classList.add('stat-updated');
        };

        animUpdate(algoEl,   last.algorithm === 'minimax' ? 'Minimax' : 'Alpha-Beta');
        animUpdate(nodesEl,  last.nodesEvaluated.toLocaleString());
        animUpdate(prunedEl, last.prunedNodes.toLocaleString());

        if (effEl) {
            if (last.algorithm === 'alphabeta' && (last.nodesEvaluated + last.prunedNodes) > 0) {
                effEl.textContent = calculateEfficiency(last.nodesEvaluated, last.prunedNodes) + '%';
            } else {
                effEl.textContent = '—';
            }
        }
    }

    // ══════════════════════════════════════════
    //  TREE VISUALIZATION
    // ══════════════════════════════════════════

    showTree(treeRoot) {
        if (!treeRoot) { this.treeVisualizer.clear(); return; }
        this.treeVisualizer.visualize(treeRoot, gameState.settings.searchDepth);
        document.getElementById('treeContainer')?.scrollTo?.({ top: 0, behavior: 'smooth' });
    }

    // ══════════════════════════════════════════
    //  MOVE ANIMATION
    // ══════════════════════════════════════════

    async animateMove(edgeIndex) {
        const coords = getEdgeCoordinates(edgeIndex, this.canvas.width);
        for (let i = 0; i < 3; i++) {
            this.ctx.strokeStyle = 'rgba(0, 255, 170, 0.9)';
            this.ctx.lineWidth   = 5;
            this.ctx.shadowBlur  = 15;
            this.ctx.shadowColor = '#00ffaa';
            this.ctx.beginPath();
            this.ctx.moveTo(coords.x1, coords.y1);
            this.ctx.lineTo(coords.x2, coords.y2);
            this.ctx.stroke();
            this.ctx.shadowBlur = 0;
            await delay(100);
            this.drawBoard();
            await delay(100);
        }
        this.drawBoard();
    }
}

// ── Instance global ────────────────────────────────────────────────────────
let gameUI;

document.addEventListener('DOMContentLoaded', () => {
    gameUI = new GameUI('gameCanvas');
    gameUI.treeVisualizer.clear();
    gameUI.renderCompareTable();
    gameUI._updateSetupUI();

    // Mulai dari splash screen
    gameUI.showScreen('splash');
});
