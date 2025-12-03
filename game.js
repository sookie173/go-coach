class GoGame {
    constructor() {
        this.canvas = document.getElementById('go-board');
        this.ctx = this.canvas.getContext('2d');
        this.boardSize = 19;
        this.cellSize = 40;
        this.boardOffset = 20;
        this.board = Array(19).fill().map(() => Array(19).fill(0));
        this.currentPlayer = 1; // 1 = black, 2 = white
        this.history = [];
        this.captures = [0, 0];
        this.lastMove = null;
        this.hoverPos = null;
        
        this.init();
    }
    
    init() {
        this.setupEventListeners();
        this.drawBoard();
        this.loadGameState();
    }
    
    setupEventListeners() {
        this.canvas.addEventListener('click', (e) => this.handleClick(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        this.canvas.addEventListener('mouseleave', () => this.handleMouseLeave());
        
        document.getElementById('new-game').addEventListener('click', () => this.resetGame());
        document.getElementById('pass').addEventListener('click', () => this.pass());
        document.getElementById('undo').addEventListener('click', () => this.undo());
        document.getElementById('get-hint').addEventListener('click', () => this.getHint());
    }
    
    handleClick(e) {
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        const gridX = Math.round((x - this.boardOffset) / this.cellSize);
        const gridY = Math.round((y - this.boardOffset) / this.cellSize);
        
        if (gridX >= 0 && gridX < 19 && gridY >= 0 && gridY < 19) {
            this.makeMove(gridX, gridY);
        }
    }
    
    handleMouseMove(e) {
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        const gridX = Math.round((x - this.boardOffset) / this.cellSize);
        const gridY = Math.round((y - this.boardOffset) / this.cellSize);
        
        if (gridX >= 0 && gridX < 19 && gridY >= 0 && gridY < 19) {
            this.hoverPos = { x: gridX, y: gridY };
            this.drawBoard();
        }
    }
    
    handleMouseLeave() {
        this.hoverPos = null;
        this.drawBoard();
    }
    
    async makeMove(x, y) {
        if (this.board[y][x] !== 0) {
            this.showMessage("Position already occupied!");
            return;
        }
        
        try {
            const response = await fetch('/api/move', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ x, y, color: this.currentPlayer })
            });
            
            if (!response.ok) {
                const error = await response.text();
                this.showMessage(error);
                return;
            }
            
            const gameState = await response.json();
            this.updateGameState(gameState);
        } catch (error) {
            console.error('Move error:', error);
            this.showMessage("Error making move");
        }
    }
    
    updateGameState(state) {
        this.board = state.board;
        this.currentPlayer = state.currentTurn;
        this.captures = state.captures;
        this.history = state.history;
        
        if (this.history.length > 0) {
            const lastMove = this.history[this.history.length - 1];
            this.lastMove = { x: lastMove.x, y: lastMove.y };
        }
        
        this.updateUI();
        this.drawBoard();
    }
    
    updateUI() {
        document.getElementById('black-captures').textContent = this.captures[0];
        document.getElementById('white-captures').textContent = this.captures[1];
        document.getElementById('turn-indicator').textContent = 
            this.currentPlayer === 1 ? "Black's turn" : "White's turn";
        document.getElementById('moves-count').textContent = this.history.length;
        
        // Simple territory estimate
        const territory = this.estimateTerritory();
        const diff = territory.black - territory.white;
        let territoryText = "Even";
        if (diff > 5) territoryText = `Black +${diff}`;
        else if (diff < -5) territoryText = `White +${Math.abs(diff)}`;
        document.getElementById('territory').textContent = territoryText;
    }
    
    drawBoard() {
        // Clear canvas
        this.ctx.fillStyle = '#daa520';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Draw grid lines
        this.ctx.strokeStyle = '#000';
        this.ctx.lineWidth = 1;
        
        for (let i = 0; i < 19; i++) {
            const pos = this.boardOffset + i * this.cellSize;
            
            // Vertical lines
            this.ctx.beginPath();
            this.ctx.moveTo(pos, this.boardOffset);
            this.ctx.lineTo(pos, this.boardOffset + 18 * this.cellSize);
            this.ctx.stroke();
            
            // Horizontal lines
            this.ctx.beginPath();
            this.ctx.moveTo(this.boardOffset, pos);
            this.ctx.lineTo(this.boardOffset + 18 * this.cellSize, pos);
            this.ctx.stroke();
        }
        
        // Draw star points
        const starPoints = [
            [3, 3], [9, 3], [15, 3],
            [3, 9], [9, 9], [15, 9],
            [3, 15], [9, 15], [15, 15]
        ];
        
        this.ctx.fillStyle = '#000';
        starPoints.forEach(([x, y]) => {
            this.ctx.beginPath();
            this.ctx.arc(
                this.boardOffset + x * this.cellSize,
                this.boardOffset + y * this.cellSize,
                4, 0, Math.PI * 2
            );
            this.ctx.fill();
        });
        
        // Draw stones
        for (let y = 0; y < 19; y++) {
            for (let x = 0; x < 19; x++) {
                if (this.board[y][x] !== 0) {
                    this.drawStone(x, y, this.board[y][x]);
                }
            }
        }
        
        // Draw last move marker
        if (this.lastMove) {
            this.ctx.strokeStyle = '#ff0000';
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.arc(
                this.boardOffset + this.lastMove.x * this.cellSize,
                this.boardOffset + this.lastMove.y * this.cellSize,
                10, 0, Math.PI * 2
            );
            this.ctx.stroke();
        }
        
        // Draw hover stone
        if (this.hoverPos && this.board[this.hoverPos.y][this.hoverPos.x] === 0) {
            this.ctx.globalAlpha = 0.5;
            this.drawStone(this.hoverPos.x, this.hoverPos.y, this.currentPlayer);
            this.ctx.globalAlpha = 1;
        }
    }
    
    drawStone(x, y, color) {
        const centerX = this.boardOffset + x * this.cellSize;
        const centerY = this.boardOffset + y * this.cellSize;
        
        // Draw shadow
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        this.ctx.beginPath();
        this.ctx.arc(centerX + 2, centerY + 2, 17, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Draw stone
        if (color === 1) {
            // Black stone
            const gradient = this.ctx.createRadialGradient(
                centerX - 5, centerY - 5, 0,
                centerX, centerY, 18
            );
            gradient.addColorStop(0, '#555');
            gradient.addColorStop(1, '#000');
            this.ctx.fillStyle = gradient;
        } else {
            // White stone
            const gradient = this.ctx.createRadialGradient(
                centerX - 5, centerY - 5, 0,
                centerX, centerY, 18
            );
            gradient.addColorStop(0, '#fff');
            gradient.addColorStop(1, '#ddd');
            this.ctx.fillStyle = gradient;
        }
        
        this.ctx.beginPath();
        this.ctx.arc(centerX, centerY, 18, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Draw stone border
        this.ctx.strokeStyle = color === 1 ? '#000' : '#999';
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        this.ctx.arc(centerX, centerY, 18, 0, Math.PI * 2);
        this.ctx.stroke();
    }
    
    async resetGame() {
        try {
            const response = await fetch('/api/reset', { method: 'POST' });
            const gameState = await response.json();
            this.updateGameState(gameState);
            this.lastMove = null;
            this.showMessage("New game started!");
        } catch (error) {
            console.error('Reset error:', error);
        }
    }
    
    pass() {
        this.currentPlayer = 3 - this.currentPlayer;
        this.updateUI();
        this.showMessage(`${this.currentPlayer === 1 ? 'Black' : 'White'} passed`);
    }
    
    undo() {
        if (this.history.length > 0) {
            this.showMessage("Undo not yet implemented");
        }
    }
    
    async getHint() {
        try {
            const response = await fetch('/api/hint');
            const data = await response.json();
            
            const hintsContainer = document.getElementById('hints-container');
            hintsContainer.innerHTML = '';
            
            if (data.hints && data.hints.length > 0) {
                data.hints.forEach(hint => {
                    const p = document.createElement('p');
                    p.textContent = hint;
                    hintsContainer.appendChild(p);
                });
            } else {
                hintsContainer.innerHTML = '<p>Keep playing! You\'re doing great!</p>';
            }
        } catch (error) {
            console.error('Hint error:', error);
        }
    }
    
    async loadGameState() {
        try {
            const response = await fetch('/api/game');
            const gameState = await response.json();
            this.updateGameState(gameState);
        } catch (error) {
            console.error('Load error:', error);
        }
    }
    
    estimateTerritory() {
        let blackTerritory = 0;
        let whiteTerritory = 0;
        
        // Simple territory counting (not fully accurate)
        for (let y = 0; y < 19; y++) {
            for (let x = 0; x < 19; x++) {
                if (this.board[y][x] === 1) blackTerritory++;
                else if (this.board[y][x] === 2) whiteTerritory++;
            }
        }
        
        blackTerritory += this.captures[0];
        whiteTerritory += this.captures[1];
        
        return { black: blackTerritory, white: whiteTerritory };
    }
    
    showMessage(msg) {
        const hintsContainer = document.getElementById('hints-container');
        const p = document.createElement('p');
        p.textContent = msg;
        p.style.background = '#fef3c7';
        p.style.borderLeftColor = '#f59e0b';
        hintsContainer.insertBefore(p, hintsContainer.firstChild);
        
        setTimeout(() => {
            p.style.background = '';
            p.style.borderLeftColor = '';
        }, 3000);
    }
}

// Initialize game when page loads
document.addEventListener('DOMContentLoaded', () => {
    new GoGame();
});