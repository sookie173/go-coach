class AdvancedGoGame {
    constructor() {
        this.canvas = document.getElementById('go-board');
        this.ctx = this.canvas.getContext('2d');
        this.boardSize = 19;
        this.cellSize = 40;
        this.boardOffset = 20;
        this.board = Array(19).fill().map(() => Array(19).fill(0));
        this.currentPlayer = 1;
        this.history = [];
        this.captures = [0, 0];
        this.lastMove = null;
        this.hoverPos = null;
        this.koPoint = null;

        this.init();
    }

    init() {
        this.setupEventListeners();
        this.drawBoard();
        this.showMessage("Welcome! Click on the board to place stones. Black plays first.");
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

    getNeighbors(x, y) {
        const neighbors = [];
        if (x > 0) neighbors.push({x: x-1, y});
        if (x < 18) neighbors.push({x: x+1, y});
        if (y > 0) neighbors.push({x, y: y-1});
        if (y < 18) neighbors.push({x, y: y+1});
        return neighbors;
    }

    getGroup(x, y) {
        const color = this.board[y][x];
        if (color === 0) return { stones: [], liberties: 0 };

        const visited = new Set();
        const stones = [];
        const liberties = new Set();
        const queue = [{x, y}];

        while (queue.length > 0) {
            const pos = queue.shift();
            const key = `${pos.x},${pos.y}`;

            if (visited.has(key)) continue;
            visited.add(key);

            if (this.board[pos.y][pos.x] === color) {
                stones.push(pos);
                for (const n of this.getNeighbors(pos.x, pos.y)) {
                    const nKey = `${n.x},${n.y}`;
                    if (this.board[n.y][n.x] === 0) {
                        liberties.add(nKey);
                    } else if (this.board[n.y][n.x] === color && !visited.has(nKey)) {
                        queue.push(n);
                    }
                }
            }
        }

        return { stones, liberties: liberties.size };
    }

    wouldCapture(x, y, player) {
        const opponent = 3 - player;
        for (const n of this.getNeighbors(x, y)) {
            if (this.board[n.y][n.x] === opponent) {
                this.board[y][x] = player;
                const group = this.getGroup(n.x, n.y);
                this.board[y][x] = 0;
                if (group.liberties === 0) return true;
            }
        }
        return false;
    }

    isSuicide(x, y, player) {
        this.board[y][x] = player;
        const group = this.getGroup(x, y);
        this.board[y][x] = 0;

        if (group.liberties > 0) return false;
        if (this.wouldCapture(x, y, player)) return false;

        return true;
    }

    makeMove(x, y) {
        if (this.board[y][x] !== 0) {
            this.showMessage("Position already occupied!");
            return;
        }

        if (this.koPoint && this.koPoint.x === x && this.koPoint.y === y) {
            this.showMessage("Ko rule violation! Cannot immediately recapture.");
            return;
        }

        if (this.isSuicide(x, y, this.currentPlayer)) {
            this.showMessage("Suicide move is not allowed!");
            return;
        }

        this.history.push({
            board: this.board.map(row => [...row]),
            captures: [...this.captures],
            player: this.currentPlayer,
            koPoint: this.koPoint
        });

        this.board[y][x] = this.currentPlayer;
        this.lastMove = {x, y};

        let capturedCount = 0;
        let capturedPos = null;
        const opponent = 3 - this.currentPlayer;

        for (const n of this.getNeighbors(x, y)) {
            if (this.board[n.y][n.x] === opponent) {
                const group = this.getGroup(n.x, n.y);
                if (group.liberties === 0) {
                    capturedCount += group.stones.length;
                    if (group.stones.length === 1) {
                        capturedPos = group.stones[0];
                    }
                    for (const stone of group.stones) {
                        this.board[stone.y][stone.x] = 0;
                    }
                    this.captures[this.currentPlayer - 1] += group.stones.length;
                }
            }
        }

        if (capturedCount === 1 && capturedPos) {
            const placedGroup = this.getGroup(x, y);
            if (placedGroup.stones.length === 1 && placedGroup.liberties === 1) {
                this.koPoint = capturedPos;
            } else {
                this.koPoint = null;
            }
        } else {
            this.koPoint = null;
        }

        this.currentPlayer = 3 - this.currentPlayer;
        this.showAnalysis(x, y);
        this.updateUI();
        this.drawBoard();
    }

    showAnalysis(x, y) {
        const hintsContainer = document.getElementById('hints-container');
        hintsContainer.innerHTML = '';

        const coord = this.coordToString(x, y);
        const player = this.currentPlayer === 1 ? 'White' : 'Black';

        const moveDiv = document.createElement('div');
        moveDiv.style.background = '#ecfdf5';
        moveDiv.style.padding = '12px';
        moveDiv.style.marginBottom = '10px';
        moveDiv.style.borderLeft = '4px solid #10b981';
        moveDiv.style.borderRadius = '4px';
        moveDiv.innerHTML = `<strong>${player === 'White' ? 'Black' : 'White'} played at ${coord}</strong>`;
        hintsContainer.appendChild(moveDiv);

        const tips = this.analyzePosition();
        if (tips.length > 0) {
            const tipsDiv = document.createElement('div');
            tipsDiv.style.background = '#fef3c7';
            tipsDiv.style.padding = '12px';
            tipsDiv.style.marginBottom = '10px';
            tipsDiv.style.borderLeft = '4px solid #f59e0b';
            tipsDiv.style.borderRadius = '4px';
            tipsDiv.innerHTML = '<strong>Position Analysis:</strong>';
            tips.forEach(tip => {
                const p = document.createElement('p');
                p.style.margin = '8px 0';
                p.textContent = tip;
                tipsDiv.appendChild(p);
            });
            hintsContainer.appendChild(tipsDiv);
        }
    }

    analyzePosition() {
        const tips = [];
        const checkedGroups = new Set();

        for (let y = 0; y < 19; y++) {
            for (let x = 0; x < 19; x++) {
                if (this.board[y][x] !== 0) {
                    const key = `${x},${y}`;
                    if (!checkedGroups.has(key)) {
                        const group = this.getGroup(x, y);
                        group.stones.forEach(s => checkedGroups.add(`${s.x},${s.y}`));

                        if (group.liberties === 1) {
                            const color = this.board[y][x] === 1 ? 'Black' : 'White';
                            tips.push(`${color} group at ${this.coordToString(x, y)} is in ATARI (1 liberty)!`);
                        } else if (group.liberties === 2) {
                            const color = this.board[y][x] === 1 ? 'Black' : 'White';
                            tips.push(`${color} group at ${this.coordToString(x, y)} has only 2 liberties.`);
                        }
                    }
                }
            }
        }

        const moveCount = this.history.length;
        if (moveCount < 30) {
            tips.push("Opening: Focus on corners and sides, avoid the center.");
        } else if (moveCount < 100) {
            tips.push("Middle game: Develop groups and look for attacks.");
        } else {
            tips.push("Endgame: Secure boundaries and count territory.");
        }

        return tips;
    }

    updateUI() {
        document.getElementById('black-captures').textContent = this.captures[0];
        document.getElementById('white-captures').textContent = this.captures[1];
        document.getElementById('turn-indicator').textContent =
            this.currentPlayer === 1 ? "Black's turn" : "White's turn";
        document.getElementById('moves-count').textContent = this.history.length;

        const blackCount = this.board.flat().filter(c => c === 1).length;
        const whiteCount = this.board.flat().filter(c => c === 2).length;
        const diff = (blackCount + this.captures[0]) - (whiteCount + this.captures[1] + 6.5);
        document.getElementById('territory').textContent =
            diff > 0 ? `Black +${diff.toFixed(1)}` :
            diff < 0 ? `White +${Math.abs(diff).toFixed(1)}` : 'Even';
    }

    drawBoard() {
        this.ctx.fillStyle = '#daa520';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        this.ctx.strokeStyle = '#000';
        this.ctx.lineWidth = 1;

        for (let i = 0; i < 19; i++) {
            const pos = this.boardOffset + i * this.cellSize;
            this.ctx.beginPath();
            this.ctx.moveTo(pos, this.boardOffset);
            this.ctx.lineTo(pos, this.boardOffset + 18 * this.cellSize);
            this.ctx.stroke();

            this.ctx.beginPath();
            this.ctx.moveTo(this.boardOffset, pos);
            this.ctx.lineTo(this.boardOffset + 18 * this.cellSize, pos);
            this.ctx.stroke();
        }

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

        for (let y = 0; y < 19; y++) {
            for (let x = 0; x < 19; x++) {
                if (this.board[y][x] !== 0) {
                    this.drawStone(x, y, this.board[y][x]);
                }
            }
        }

        if (this.lastMove) {
            const centerX = this.boardOffset + this.lastMove.x * this.cellSize;
            const centerY = this.boardOffset + this.lastMove.y * this.cellSize;
            const color = this.board[this.lastMove.y][this.lastMove.x] === 1 ? '#fff' : '#000';
            this.ctx.strokeStyle = color;
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.arc(centerX, centerY, 8, 0, Math.PI * 2);
            this.ctx.stroke();
        }

        if (this.hoverPos && this.board[this.hoverPos.y][this.hoverPos.x] === 0) {
            this.ctx.globalAlpha = 0.5;
            this.drawStone(this.hoverPos.x, this.hoverPos.y, this.currentPlayer);
            this.ctx.globalAlpha = 1;
        }
    }

    drawStone(x, y, color) {
        const centerX = this.boardOffset + x * this.cellSize;
        const centerY = this.boardOffset + y * this.cellSize;

        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        this.ctx.beginPath();
        this.ctx.arc(centerX + 2, centerY + 2, 17, 0, Math.PI * 2);
        this.ctx.fill();

        if (color === 1) {
            const gradient = this.ctx.createRadialGradient(centerX - 5, centerY - 5, 0, centerX, centerY, 18);
            gradient.addColorStop(0, '#555');
            gradient.addColorStop(1, '#000');
            this.ctx.fillStyle = gradient;
        } else {
            const gradient = this.ctx.createRadialGradient(centerX - 5, centerY - 5, 0, centerX, centerY, 18);
            gradient.addColorStop(0, '#fff');
            gradient.addColorStop(1, '#ddd');
            this.ctx.fillStyle = gradient;
        }

        this.ctx.beginPath();
        this.ctx.arc(centerX, centerY, 18, 0, Math.PI * 2);
        this.ctx.fill();

        this.ctx.strokeStyle = color === 1 ? '#000' : '#999';
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        this.ctx.arc(centerX, centerY, 18, 0, Math.PI * 2);
        this.ctx.stroke();
    }

    resetGame() {
        this.board = Array(19).fill().map(() => Array(19).fill(0));
        this.currentPlayer = 1;
        this.captures = [0, 0];
        this.history = [];
        this.lastMove = null;
        this.koPoint = null;
        this.updateUI();
        this.drawBoard();
        this.showMessage("New game started! Black plays first.");
    }

    pass() {
        this.history.push({
            board: this.board.map(row => [...row]),
            captures: [...this.captures],
            player: this.currentPlayer,
            koPoint: this.koPoint,
            wasPass: true
        });

        const passer = this.currentPlayer === 1 ? 'Black' : 'White';
        this.currentPlayer = 3 - this.currentPlayer;
        this.koPoint = null;

        if (this.history.length >= 2 &&
            this.history[this.history.length - 1].wasPass &&
            this.history[this.history.length - 2].wasPass) {
            this.showMessage("Both players passed. Game over!");
        } else {
            this.showMessage(`${passer} passed.`);
        }
        this.updateUI();
    }

    undo() {
        if (this.history.length === 0) {
            this.showMessage("Nothing to undo!");
            return;
        }
        const state = this.history.pop();
        this.board = state.board;
        this.captures = state.captures;
        this.currentPlayer = state.player;
        this.koPoint = state.koPoint;
        this.lastMove = null;
        this.updateUI();
        this.drawBoard();
        this.showMessage("Move undone.");
    }

    getHint() {
        const hints = [];
        const player = this.currentPlayer === 1 ? 'Black' : 'White';

        for (let y = 0; y < 19; y++) {
            for (let x = 0; x < 19; x++) {
                if (this.board[y][x] === this.currentPlayer) {
                    const group = this.getGroup(x, y);
                    if (group.liberties === 1) {
                        hints.push(`Your group at ${this.coordToString(x, y)} is in ATARI!`);
                    }
                }
            }
        }

        const opponent = 3 - this.currentPlayer;
        for (let y = 0; y < 19; y++) {
            for (let x = 0; x < 19; x++) {
                if (this.board[y][x] === opponent) {
                    const group = this.getGroup(x, y);
                    if (group.liberties === 2) {
                        hints.push(`Opponent at ${this.coordToString(x, y)} has 2 liberties - attack!`);
                    }
                }
            }
        }

        const moveCount = this.history.length;
        if (moveCount < 10) {
            hints.push("Opening: Play corners first (3-3, 3-4, or 4-4 points).");
        } else if (moveCount < 50) {
            hints.push("Keep groups connected with room for two eyes.");
        } else {
            hints.push("Endgame: Secure boundaries, look for sente moves.");
        }

        const hintsContainer = document.getElementById('hints-container');
        hintsContainer.innerHTML = '';

        const hintDiv = document.createElement('div');
        hintDiv.style.background = '#f0f9ff';
        hintDiv.style.padding = '12px';
        hintDiv.style.borderLeft = '4px solid #3b82f6';
        hintDiv.style.borderRadius = '4px';
        hintDiv.innerHTML = `<h4 style="margin-top:0">Hints for ${player}:</h4>`;

        const ul = document.createElement('ul');
        hints.forEach(hint => {
            const li = document.createElement('li');
            li.textContent = hint;
            li.style.marginBottom = '8px';
            ul.appendChild(li);
        });
        hintDiv.appendChild(ul);
        hintsContainer.appendChild(hintDiv);
    }

    coordToString(x, y) {
        const letters = "ABCDEFGHJKLMNOPQRST";
        return `${letters[x]}${19 - y}`;
    }

    showMessage(msg) {
        const hintsContainer = document.getElementById('hints-container');
        const p = document.createElement('p');
        p.textContent = msg;
        p.style.background = '#fef3c7';
        p.style.padding = '10px';
        p.style.marginBottom = '5px';
        p.style.borderLeft = '4px solid #f59e0b';
        p.style.borderRadius = '4px';
        hintsContainer.insertBefore(p, hintsContainer.firstChild);

        if (hintsContainer.children.length > 10) {
            hintsContainer.removeChild(hintsContainer.lastChild);
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new AdvancedGoGame();
});
