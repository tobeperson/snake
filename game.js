// 游戏配置
const GRID_SIZE = 20;
const CANVAS_SIZE = 400;
const GRID_COUNT = CANVAS_SIZE / GRID_SIZE;

// 游戏状态
let snake = [{ x: 10, y: 10 }];
let direction = { x: 0, y: 0 };
let food = { x: 15, y: 15 };
let score = 0;
let highScore = localStorage.getItem('snakeHighScore') || 0;
let gameRunning = false;
let gameLoop = null;
let autoMode = false;
let gameSpeed = 150; // 游戏速度（毫秒）

// 矩形绕圈法状态
let loopState = {
    mode: 'right', // 当前移动方向：'right', 'down', 'left', 'up'
    topBound: 0,    // 上边界
    rightBound: GRID_COUNT - 1, // 右边界
    bottomBound: GRID_COUNT - 1, // 下边界
    leftBound: 0    // 左边界
};

// DOM 元素
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('score');
const highScoreElement = document.getElementById('high-score');
const gameOverScreen = document.getElementById('gameOver');
const startScreen = document.getElementById('startScreen');
const finalScoreElement = document.getElementById('finalScore');
const startBtn = document.getElementById('startBtn');
const restartBtn = document.getElementById('restartBtn');
const autoModeBtn = document.getElementById('autoModeBtn');

// 初始化 - 确保元素存在后再设置
if (highScoreElement) {
    highScoreElement.textContent = highScore;
}

// 生成随机食物位置
function generateFood() {
    let attempts = 0;
    let validPosition = false;
    
    while (!validPosition && attempts < 100) {
        food = {
            x: Math.floor(Math.random() * GRID_COUNT),
            y: Math.floor(Math.random() * GRID_COUNT)
        };
        
        // 检查食物是否在蛇身上
        validPosition = !snake.some(segment => segment.x === food.x && segment.y === food.y);
        attempts++;
    }
}

// 绘制游戏
function draw() {
    if (!canvas || !ctx) return;
    
    // 清空画布
    ctx.fillStyle = '#f0f0f0';
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    
    // 绘制网格
    ctx.strokeStyle = '#e0e0e0';
    ctx.lineWidth = 1;
    for (let i = 0; i <= GRID_COUNT; i++) {
        ctx.beginPath();
        ctx.moveTo(i * GRID_SIZE, 0);
        ctx.lineTo(i * GRID_SIZE, CANVAS_SIZE);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * GRID_SIZE);
        ctx.lineTo(CANVAS_SIZE, i * GRID_SIZE);
        ctx.stroke();
    }
    
    // 绘制食物
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(food.x * GRID_SIZE + 2, food.y * GRID_SIZE + 2, GRID_SIZE - 4, GRID_SIZE - 4);
    ctx.fillStyle = '#ff5252';
    ctx.fillRect(food.x * GRID_SIZE + 4, food.y * GRID_SIZE + 4, GRID_SIZE - 8, GRID_SIZE - 8);
    
    // 绘制蛇
    snake.forEach((segment, index) => {
        if (index === 0) {
            // 蛇头
            ctx.fillStyle = '#4ecdc4';
            ctx.fillRect(segment.x * GRID_SIZE + 1, segment.y * GRID_SIZE + 1, GRID_SIZE - 2, GRID_SIZE - 2);
            // 眼睛
            ctx.fillStyle = '#fff';
            const eyeSize = 3;
            const eyeOffset = 5;
            ctx.fillRect(segment.x * GRID_SIZE + eyeOffset, segment.y * GRID_SIZE + eyeOffset, eyeSize, eyeSize);
            ctx.fillRect(segment.x * GRID_SIZE + GRID_SIZE - eyeOffset - eyeSize, segment.y * GRID_SIZE + eyeOffset, eyeSize, eyeSize);
        } else {
            // 蛇身
            ctx.fillStyle = '#45b7b8';
            ctx.fillRect(segment.x * GRID_SIZE + 2, segment.y * GRID_SIZE + 2, GRID_SIZE - 4, GRID_SIZE - 4);
        }
    });
}

// 统一安全检查函数：检查位置是否安全（边界+自撞）
function isPositionSafe(pos) {
    // 检查边界
    if (pos.x < 0 || pos.x >= GRID_COUNT || pos.y < 0 || pos.y >= GRID_COUNT) {
        return false;
    }
    
    // 检查是否撞到蛇身（排除尾部，因为移动后尾部会消失）
    for (let i = 0; i < snake.length - 1; i++) {
        if (pos.x === snake[i].x && pos.y === snake[i].y) {
            return false;
        }
    }
    
    return true;
}

// 模拟蛇移动一步，返回新的蛇身
function simulateSnakeMove(newHead, willEatFood) {
    const newSnake = [...snake];
    newSnake.unshift(newHead);
    if (!willEatFood) newSnake.pop();
    return newSnake;
}

// 计算可到达的空闲格子数量（BFS）
function countReachableCells(startPos) {
    const visited = new Set();
    const queue = [startPos];
    visited.add(`${startPos.x},${startPos.y}`);
    
    const directions = [{ x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 }];
    let count = 0;
    
    while (queue.length > 0 && count < 100) {
        const current = queue.shift();
        count++;
        
        for (let dir of directions) {
            const nextPos = { x: current.x + dir.x, y: current.y + dir.y };
            const key = `${nextPos.x},${nextPos.y}`;
            
            // 检查位置安全且未访问
            if (!visited.has(key) && nextPos.x >= 0 && nextPos.x < GRID_COUNT && nextPos.y >= 0 && nextPos.y < GRID_COUNT) {
                if (!snake.some(segment => segment.x === nextPos.x && segment.y === nextPos.y)) {
                    visited.add(key);
                    queue.push(nextPos);
                }
            }
        }
    }
    
    return count;
}

// 矩形绕圈法：初始化循环状态
function initLoopState() {
    loopState = {
        mode: 'right',
        topBound: 0,
        rightBound: GRID_COUNT - 1,
        bottomBound: GRID_COUNT - 1,
        leftBound: 0
    };
}

// 计算到苹果的安全路径方向
function calculateDirectionToFood() {
    const head = snake[0];
    const dx = food.x - head.x;
    const dy = food.y - head.y;
    
    // 可能的移动方向（排除反向）
    const possibleDirections = [
        { x: 0, y: -1 }, { x: 0, y: 1 },
        { x: -1, y: 0 }, { x: 1, y: 0 }
    ].filter(dir => !(dir.x === -direction.x && dir.y === -direction.y));
    
    // 评估每个方向
    const scoredDirections = possibleDirections.map(dir => {
        const newHead = { x: head.x + dir.x, y: head.y + dir.y };
        if (!isPositionSafe(newHead)) return { dir, score: -Infinity };
        
        const willEat = newHead.x === food.x && newHead.y === food.y;
        const newSnake = simulateSnakeMove(newHead, willEat);
        
        // 计算得分：距离越近得分越高
        const distance = Math.abs(food.x - newHead.x) + Math.abs(food.y - newHead.y);
        let score = -distance * 100;
        
        // 吃到食物加分（确保有足够逃生空间）
        if (willEat) {
            const reachable = countReachableCells(newHead);
            score += reachable >= newSnake.length + 5 ? 1000 : -500;
        }
        
        // 朝向食物加分
        if ((dx > 0 && dir.x === 1) || (dx < 0 && dir.x === -1)) score += 50;
        if ((dy > 0 && dir.y === 1) || (dy < 0 && dir.y === -1)) score += 50;
        
        return { dir, score };
    });
    
    // 选择得分最高的安全方向
    const bestDir = scoredDirections.sort((a, b) => b.score - a.score)[0];
    return bestDir.score > -Infinity ? bestDir.dir : null;
}

// 智能自动模式：计算下一步方向
function calculateAutoDirection() {
    if (!autoMode || snake.length === 0) return direction;
    
    const head = snake[0];
    const foodDir = calculateDirectionToFood();
    
    // 有安全的食物方向则优先选择
    if (foodDir) {
        const newHead = { x: head.x + foodDir.x, y: head.y + foodDir.y };
        if (isPositionSafe(newHead)) return foodDir;
    }
    
    // 否则按矩形绕圈移动
    let nextDir = null;
    switch (loopState.mode) {
        case 'right':
            nextDir = head.x >= loopState.rightBound ? { x: 0, y: 1 } : { x: 1, y: 0 };
            if (head.x >= loopState.rightBound) loopState.mode = 'down';
            break;
        case 'down':
            nextDir = head.y >= loopState.bottomBound ? { x: -1, y: 0 } : { x: 0, y: 1 };
            if (head.y >= loopState.bottomBound) loopState.mode = 'left';
            break;
        case 'left':
            nextDir = head.x <= loopState.leftBound ? { x: 0, y: -1 } : { x: -1, y: 0 };
            if (head.x <= loopState.leftBound) loopState.mode = 'up';
            break;
        case 'up':
            nextDir = head.y <= loopState.topBound ? { x: 1, y: 0 } : { x: 0, y: -1 };
            if (head.y <= loopState.topBound) loopState.mode = 'right';
            break;
    }
    
    // 验证绕圈方向是否安全
    const newHead = { x: head.x + nextDir.x, y: head.y + nextDir.y };
    return isPositionSafe(newHead) ? nextDir : direction;
}

// 更新游戏状态（核心优化：统一碰撞检测）
function update() {
    if (!gameRunning) return;
    
    // 自动模式方向决策
    if (autoMode) {
        const autoDir = calculateAutoDirection();
        if (autoDir.x !== 0 || autoDir.y !== 0) direction = autoDir;
    }
    
    // 无方向时不移动
    if (direction.x === 0 && direction.y === 0) return;
    
    // 计算新蛇头
    const newHead = { x: snake[0].x + direction.x, y: snake[0].y + direction.y };
    
    // 关键检测：先检查边界和自撞（二合一）
    if (!isPositionSafe(newHead)) {
        gameOver();
        return;
    }
    
    // 移动蛇身
    snake.unshift(newHead);
    
    // 检查是否吃到食物
    if (newHead.x === food.x && newHead.y === food.y) {
        score += 10;
        if (scoreElement) scoreElement.textContent = score;
        generateFood();
        
        // 加速（最低80ms）
        gameSpeed = Math.max(80, gameSpeed - 5);
        clearInterval(gameLoop);
        gameLoop = setInterval(gameStep, gameSpeed);
        
        // 更新最高分
        if (score > highScore) {
            highScore = score;
            if (highScoreElement) highScoreElement.textContent = highScore;
            localStorage.setItem('snakeHighScore', highScore);
        }
    } else {
        snake.pop();
    }
}

// 游戏循环
function gameStep() {
    update();
    draw();
}

// 开始游戏
function startGame() {
    snake = [{ x: 10, y: 10 }];
    direction = { x: 0, y: 0 };
    score = 0;
    gameSpeed = 150;
    if (scoreElement) scoreElement.textContent = score;
    gameRunning = true;
    if (startScreen) startScreen.classList.add('hidden');
    if (gameOverScreen) gameOverScreen.classList.add('hidden');
    
    if (autoMode) {
        initLoopState();
        direction = { x: 1, y: 0 };
    }
    
    generateFood();
    if (gameLoop) clearInterval(gameLoop);
    gameLoop = setInterval(gameStep, gameSpeed);
    draw();
}

// 游戏结束
function gameOver() {
    gameRunning = false;
    clearInterval(gameLoop);
    if (finalScoreElement) finalScoreElement.textContent = score;
    if (gameOverScreen) gameOverScreen.classList.remove('hidden');
}

// 改变方向（防止反向）
function changeDirection(newDirection) {
    if (newDirection.x === -direction.x && newDirection.y === -direction.y) return;
    if (gameRunning || (direction.x === 0 && direction.y === 0)) {
        direction = newDirection;
    }
}

// 键盘控制
document.addEventListener('keydown', (e) => {
    if (!gameRunning && e.key !== 'Enter' && e.key !== ' ') return;
    
    switch(e.key) {
        case 'ArrowUp': case 'w': case 'W':
            e.preventDefault();
            changeDirection({ x: 0, y: -1 });
            if (!gameRunning) startGame();
            break;
        case 'ArrowDown': case 's': case 'S':
            e.preventDefault();
            changeDirection({ x: 0, y: 1 });
            if (!gameRunning) startGame();
            break;
        case 'ArrowLeft': case 'a': case 'A':
            e.preventDefault();
            changeDirection({ x: -1, y: 0 });
            if (!gameRunning) startGame();
            break;
        case 'ArrowRight': case 'd': case 'D':
            e.preventDefault();
            changeDirection({ x: 1, y: 0 });
            if (!gameRunning) startGame();
            break;
    }
});

// 按钮控制
const directionMap = {
    'up': { x: 0, y: -1 },
    'down': { x: 0, y: 1 },
    'left': { x: -1, y: 0 },
    'right': { x: 1, y: 0 }
};

document.querySelectorAll('.control-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const dir = btn.getAttribute('data-direction');
        if (dir && directionMap[dir]) {
            changeDirection(directionMap[dir]);
            if (!gameRunning) startGame();
        }
    });
});

// 开始和重新开始按钮
if (startBtn) startBtn.addEventListener('click', startGame);
if (restartBtn) restartBtn.addEventListener('click', startGame);

// 自动模式按钮
if (autoModeBtn) {
    autoModeBtn.addEventListener('click', () => {
        autoMode = !autoMode;
        autoModeBtn.textContent = autoMode ? '⏸️ 关闭自动' : '🤖 自动模式';
        autoModeBtn.classList.toggle('active');
        if (autoMode && !gameRunning) startGame();
    });
}

// 触摸控制（移动设备）
let touchStartX = 0;
let touchStartY = 0;

if (canvas) {
    canvas.addEventListener('touchstart', (e) => {
        e.preventDefault();
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
    });

    canvas.addEventListener('touchend', (e) => {
        e.preventDefault();
        if (!gameRunning) {
            startGame();
            return;
        }
        
        const touchEndX = e.changedTouches[0].clientX;
        const touchEndY = e.changedTouches[0].clientY;
        
        const deltaX = touchEndX - touchStartX;
        const deltaY = touchEndY - touchStartY;
        
        if (Math.abs(deltaX) > Math.abs(deltaY)) {
            // 水平滑动
            changeDirection(deltaX > 0 ? { x: 1, y: 0 } : { x: -1, y: 0 });
        } else {
            // 垂直滑动
            changeDirection(deltaY > 0 ? { x: 0, y: 1 } : { x: 0, y: -1 });
        }
    });
}

// 初始绘制
if (canvas && ctx) {
    draw();
}