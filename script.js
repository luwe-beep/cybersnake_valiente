// =====================================================================
// CYBER SNAKE - Neon Edition
// A cyberpunk-themed Snake game with leaderboard functionality
// =====================================================================

// =====================================================================
// CANVAS AND GRAPHICS SETUP
// =====================================================================

// Get the canvas element and rendering context
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Define grid configuration for the game board
const GRID_SIZE = 20; // Size of each grid cell in pixels
const COLS = canvas.width / GRID_SIZE; // Number of columns on the grid
const ROWS = canvas.height / GRID_SIZE; // Number of rows on the grid

// =====================================================================
// GAME STATE AND CONFIGURATION
// =====================================================================

// Game configuration constants
const CONFIG = {
    BASE_SPEED: 100, // Base game speed in milliseconds (lower = faster)
    SPEED_INCREASE: 0.95, // Speed multiplier every 10 levels (95% of current = faster)
    LEVEL_THRESHOLD: 10, // Number of food pieces to advance one level
    LEADERBOARD_KEY: 'cyberSnakeLeaders', // Local Storage key for leaderboard
    MAX_LEADERBOARD_SIZE: 5 // Maximum number of scores to store
};

// Difficulty settings - configure speed and obstacle density per difficulty level
const DIFFICULTY_SETTINGS = {
    easy: {
        speedMultiplier: 1.0,
        obstacleSpawning: false,
        scoreMultiplier: 1.0,
        name: 'EASY'
    },
    normal: {
        speedMultiplier: 1.5,
        obstacleSpawning: true,
        obstacleChance: 0.05, // 5% chance to spawn obstacle per level
        scoreMultiplier: 1.5,
        name: 'NORMAL'
    },
    hard: {
        speedMultiplier: 2.0,
        obstacleSpawning: true,
        obstacleChance: 0.12, // 12% chance per level
        scoreMultiplier: 2.0,
        name: 'HARD'
    },
    insane: {
        speedMultiplier: 2.5,
        obstacleSpawning: true,
        obstacleChance: 0.20, // 20% chance per level
        scoreMultiplier: 2.5,
        name: 'INSANE'
    }
};

// Game state object - tracks all current game variables
const gameState = {
    snake: [{ x: 10, y: 10 }], // Array of snake segments, first is the head
    food: { x: 15, y: 15 }, // Current food position
    direction: { x: 1, y: 0 }, // Current snake direction (vectors for movement)
    nextDirection: { x: 1, y: 0 }, // Next direction (allows buffering input between frames)
    score: 0, // Current score
    foodCount: 0, // Number of food pieces consumed in current level
    level: 1, // Current level
    speed: CONFIG.BASE_SPEED, // Current game speed
    isPaused: false, // Whether the game is paused
    isRunning: false, // Whether the game is currently active
    gameOverTime: 0, // Timestamp when game ended
    difficulty: 'normal', // Current difficulty setting
    obstacles: [], // Array of obstacle positions
    comboCount: 0, // Number of consecutive food eaten without direction change
    lastDirectionChangeFood: 0 // Tracks when direction last changed for combo
};

// =====================================================================
// SCREEN MANAGEMENT
// =====================================================================

// Screen IDs for managing different game views
const SCREENS = {
    START: 'startScreen',
    DIFFICULTY: 'difficultyScreen',
    GAME: 'gameScreen',
    GAME_OVER: 'gameOverScreen',
    LEADERBOARD: 'leaderboardScreen'
};

/**
 * Switch to a specific game screen and hide others
 * @param {string} screenId - The ID of the screen to display
 */
function switchScreen(screenId) {
    // Remove 'active' class from all screens
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active');
    });
    
    // Add 'active' class to the target screen
    document.getElementById(screenId).classList.add('active');
    
    // Special handling for leaderboard screen
    if (screenId === SCREENS.LEADERBOARD) {
        displayLeaderboard();
    }
}

// =====================================================================
// LOCAL STORAGE - LEADERBOARD MANAGEMENT
// =====================================================================

/**
 * Load leaderboard data from Local Storage
 * @returns {Array} Array of score objects sorted by score (highest first)
 */
function loadLeaderboard() {
    try {
        const data = localStorage.getItem(CONFIG.LEADERBOARD_KEY);
        return data ? JSON.parse(data) : [];
    } catch (error) {
        console.error('Error loading leaderboard:', error);
        return [];
    }
}

/**
 * Save leaderboard data to Local Storage
 * @param {Array} leaderboard - Array of score objects to save
 */
function saveLeaderboard(leaderboard) {
    try {
        // Keep only the top scores
        const topScores = leaderboard.slice(0, CONFIG.MAX_LEADERBOARD_SIZE);
        localStorage.setItem(CONFIG.LEADERBOARD_KEY, JSON.stringify(topScores));
    } catch (error) {
        console.error('Error saving leaderboard:', error);
    }
}

/**
 * Add a new score to the leaderboard
 * @param {number} score - The score to add
 * @returns {boolean} True if the score made the leaderboard
 */
function addScoreToLeaderboard(score) {
    const leaderboard = loadLeaderboard();
    
    // Check if score qualifies for leaderboard or if there's room
    if (leaderboard.length < CONFIG.MAX_LEADERBOARD_SIZE || score > leaderboard[leaderboard.length - 1].score) {
        leaderboard.push({
            score: score,
            level: gameState.level,
            date: new Date().toLocaleDateString()
        });
        
        // Sort by score (highest first)
        leaderboard.sort((a, b) => b.score - a.score);
        
        // Keep only top scores
        leaderboard.splice(CONFIG.MAX_LEADERBOARD_SIZE);
        
        saveLeaderboard(leaderboard);
        
        // Return true if this is a new record (first place)
        return leaderboard[0].score === score;
    }
    
    return false;
}

/**
 * Display the leaderboard on the screen
 * Updates the leaderboard UI with current scores from Local Storage
 */
function displayLeaderboard() {
    const leaderboard = loadLeaderboard();
    const container = document.getElementById('leaderboardContent');
    
    if (leaderboard.length === 0) {
        container.innerHTML = '<p class="empty-message">No scores yet. Start playing!</p>';
        return;
    }
    
    // Create HTML for each leaderboard entry
    container.innerHTML = leaderboard.map((entry, index) => {
        const rank = index + 1;
        const medal = rank === 1 ? '👑' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : '';
        
        return `
            <div class="leaderboard-item">
                <div class="rank">${medal} #${rank}</div>
                <div class="score-info">
                    <div class="player-name">LEVEL ${entry.level}</div>
                    <small>${entry.date}</small>
                </div>
                <div class="score-value">${entry.score}</div>
            </div>
        `;
    }).join('');
}

// =====================================================================
// GAME INITIALIZATION AND RESET
// =====================================================================

/**
 * Initialize a new game
 * Resets all game state variables and starts the game loop
 * Must be called after difficulty has been set in gameState
 */
function initGame() {
    // Reset game state to initial values
    gameState.snake = [{ x: 10, y: 10 }];
    gameState.direction = { x: 1, y: 0 };
    gameState.nextDirection = { x: 1, y: 0 };
    gameState.score = 0;
    gameState.foodCount = 0;
    gameState.level = 1;
    gameState.comboCount = 0;
    gameState.obstacles = [];
    
    // Apply difficulty-specific settings
    const diffSettings = DIFFICULTY_SETTINGS[gameState.difficulty];
    gameState.speed = CONFIG.BASE_SPEED / diffSettings.speedMultiplier;
    
    gameState.isPaused = false;
    gameState.isRunning = true;
    
    // Generate initial food and switch to game screen
    generateFood();
    switchScreen(SCREENS.GAME);
    
    // Update UI displays
    updateUI();
    
    // Start the main game loop
    gameLoop();
}

/**
 * End the current game and show game over screen
 */
function endGame() {
    gameState.isRunning = false;
    gameState.gameOverTime = Date.now();
    
    // Check if score made the leaderboard and get new record status
    const isNewRecord = addScoreToLeaderboard(gameState.score);
    
    // Update game over screen with final stats
    document.getElementById('finalScore').textContent = gameState.score;
    document.getElementById('finalLevel').textContent = gameState.level;
    document.getElementById('foodConsumed').textContent = gameState.foodCount;
    
    // Show "new record" message if applicable
    const recordMsg = document.getElementById('newRecordMessage');
    recordMsg.style.display = isNewRecord ? 'block' : 'none';
    
    switchScreen(SCREENS.GAME_OVER);
}

/**
 * Reset the game and return to start screen
 */
function resetGame() {
    gameState.isRunning = false;
    gameState.isPaused = false;
    switchScreen(SCREENS.START);
}

// =====================================================================
// FOOD AND OBSTACLE GENERATION
// =====================================================================

/**
 * Generate a new food item at a random location on the grid
 * Ensures food doesn't spawn on the snake's body or obstacles
 */
function generateFood() {
    let newFood;
    let isValidPosition = false;
    
    // Keep generating random positions until we find one that's not on the snake or obstacles
    while (!isValidPosition) {
        newFood = {
            x: Math.floor(Math.random() * COLS),
            y: Math.floor(Math.random() * ROWS)
        };
        
        // Check if the position collides with any snake segment
        const onSnake = gameState.snake.some(
            segment => segment.x === newFood.x && segment.y === newFood.y
        );
        
        // Check if position collides with obstacles
        const onObstacle = gameState.obstacles.some(
            obs => obs.x === newFood.x && obs.y === newFood.y
        );
        
        isValidPosition = !onSnake && !onObstacle;
    }
    
    gameState.food = newFood;
}

/**
 * Generate random obstacles on the game board
 * Called when leveling up based on difficulty settings
 */
function generateObstacles() {
    const diffSettings = DIFFICULTY_SETTINGS[gameState.difficulty];
    
    // Only generate obstacles if enabled for this difficulty
    if (!diffSettings.obstacleSpawning) {
        return;
    }
    
    // Roll the dice to see if we should spawn an obstacle this level
    if (Math.random() < diffSettings.obstacleChance) {
        let newObstacle;
        let isValidPosition = false;
        
        // Generate a valid obstacle position
        while (!isValidPosition) {
            newObstacle = {
                x: Math.floor(Math.random() * COLS),
                y: Math.floor(Math.random() * ROWS)
            };
            
            // Ensure obstacle doesn't spawn on snake or food
            const onSnake = gameState.snake.some(
                s => s.x === newObstacle.x && s.y === newObstacle.y
            );
            const onFood = gameState.food.x === newObstacle.x && gameState.food.y === newObstacle.y;
            
            // Also check it's not too close to the snake head
            const headDistance = Math.hypot(
                gameState.snake[0].x - newObstacle.x,
                gameState.snake[0].y - newObstacle.y
            );
            
            isValidPosition = !onSnake && !onFood && headDistance > 5;
        }
        
        gameState.obstacles.push(newObstacle);
    }
}

// =====================================================================
// COLLISION DETECTION
// =====================================================================

/**
 * Check if the snake head has collided with food
 * @returns {boolean} True if snake head is at food position
 */
function checkFoodCollision() {
    const head = gameState.snake[0];
    return head.x === gameState.food.x && head.y === gameState.food.y;
}

/**
 * Check if the snake head has collided with an obstacle
 * @returns {boolean} True if collision occurred with any obstacle
 */
function checkObstacleCollision() {
    const head = gameState.snake[0];
    return gameState.obstacles.some(
        obs => obs.x === head.x && obs.y === head.y
    );
}

/**
 * Check if the snake has collided with itself, walls, or obstacles
 * @returns {boolean} True if a collision occurred
 */
function checkCollision() {
    const head = gameState.snake[0];
    
    // Check wall collision - snake goes out of bounds
    if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS) {
        return true;
    }
    
    // Check obstacle collision
    if (checkObstacleCollision()) {
        return true;
    }
    
    // Check self collision - snake hits its own body
    // Start from index 1 to skip the head itself
    for (let i = 1; i < gameState.snake.length; i++) {
        if (head.x === gameState.snake[i].x && head.y === gameState.snake[i].y) {
            return true;
        }
    }
    
    return false;
}

// =====================================================================
// SNAKE MOVEMENT AND GROWTH
// =====================================================================

/**
 * Move the snake one step in the current direction
 * This function:
 * - Creates a new head in the next direction
 * - Removes the tail (unless food was eaten)
 * - Handles collision detection
 * - Handles food consumption
 * - Updates combo system
 */
function moveSnake() {
    // Store previous direction to track combo
    const prevDirection = gameState.direction;
    
    // Update direction from the buffered next direction
    // This prevents the snake from reversing into itself
    gameState.direction = { ...gameState.nextDirection };
    
    // Calculate the new head position based on current direction
    const head = gameState.snake[0];
    const newHead = {
        x: head.x + gameState.direction.x,
        y: head.y + gameState.direction.y
    };
    
    // Add the new head to the front of the snake
    gameState.snake.unshift(newHead);
    
    // Check if the snake ate food
    if (checkFoodCollision()) {
        // Update combo counter - increases if direction didn't change
        if (prevDirection.x === gameState.direction.x && prevDirection.y === gameState.direction.y) {
            gameState.comboCount++;
        } else {
            gameState.comboCount = 1;
        }
        
        // Calculate base score with difficulty multiplier and combo bonus
        const diffSettings = DIFFICULTY_SETTINGS[gameState.difficulty];
        const baseScore = 10 * diffSettings.scoreMultiplier;
        const comboBonus = (gameState.comboCount - 1) * 2; // Extra points for combos
        const totalScore = Math.round(baseScore + comboBonus);
        
        gameState.score += totalScore;
        gameState.foodCount++;
        
        // Apply visual glitch effect when eating food
        triggerCanvasGlitch();
        
        // Check if we should level up (every 10 food pieces)
        if (gameState.foodCount % CONFIG.LEVEL_THRESHOLD === 0) {
            levelUp();
        }
        
        // Generate new food and DON'T remove the tail (snake grows)
        generateFood();
    } else {
        // Reset combo if not eating food
        gameState.comboCount = 0;
        
        // If no food eaten, remove the tail (snake doesn't grow)
        gameState.snake.pop();
    }
    
    // Check for collisions with walls, obstacles, or self
    if (checkCollision()) {
        endGame();
    }
}

/**
 * Increase the game level and speed
 * Called every 10 food pieces consumed
 * Also generates new obstacles on harder difficulties
 */
function levelUp() {
    gameState.level++;
    // Increase speed by multiplying by the speed increase factor
    gameState.speed = gameState.speed * CONFIG.SPEED_INCREASE;
    
    // Generate obstacles based on difficulty
    generateObstacles();
}

// =====================================================================
// UI UPDATES
// =====================================================================

/**
 * Update all UI elements with current game state
 * Updates score, level, speed, difficulty, combo, and obstacle count displays
 */
function updateUI() {
    document.getElementById('score').textContent = gameState.score;
    document.getElementById('level').textContent = gameState.level;
    // Display speed as a multiplier (e.g., "1.5x", "2x")
    const speedMultiplier = (CONFIG.BASE_SPEED / gameState.speed).toFixed(1);
    document.getElementById('speed').textContent = speedMultiplier + 'x';
    
    // Update difficulty display
    const diffSettings = DIFFICULTY_SETTINGS[gameState.difficulty];
    document.getElementById('difficultyDisplay').textContent = diffSettings.name;
    
    // Update combo display
    document.getElementById('combo').textContent = gameState.comboCount + 'x';
    
    // Update obstacle count display
    document.getElementById('obstacleCount').textContent = gameState.obstacles.length;
}

// =====================================================================
// VISUAL EFFECTS
// =====================================================================

/**
 * Trigger a glitch effect on the canvas
 * Creates a brief visual distortion when eating food or leveling up
 */
function triggerCanvasGlitch() {
    const canvas = document.getElementById('gameCanvas');
    canvas.style.animation = 'none';
    // Force reflow to restart animation
    setTimeout(() => {
        canvas.style.animation = 'canvas-glitch 0.2s';
    }, 10);
}

/**
 * Draw the game board grid background
 * Creates the cyberpunk grid effect
 */
function drawGrid() {
    // Set grid color to a dark cyan with transparency
    ctx.strokeStyle = 'rgba(0, 217, 255, 0.1)';
    ctx.lineWidth = 1;
    
    // Draw vertical lines
    for (let x = 0; x <= canvas.width; x += GRID_SIZE) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }
    
    // Draw horizontal lines
    for (let y = 0; y <= canvas.height; y += GRID_SIZE) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }
}

/**
 * Draw the snake on the canvas
 * Creates a snake-like appearance with:
 * - Direction-aware head that points in movement direction
 * - Connected body segments with tapering effect
 * - Eyes on the head for personality
 */
function drawSnake() {
    gameState.snake.forEach((segment, index) => {
        // Calculate pixel position from grid coordinates
        const x = segment.x * GRID_SIZE + GRID_SIZE / 2;
        const y = segment.y * GRID_SIZE + GRID_SIZE / 2;
        const size = GRID_SIZE - 4; // Slightly smaller for better visual flow
        
        if (index === 0) {
            // ===== DRAW HEAD =====
            ctx.save();
            
            // Calculate head rotation based on movement direction
            let rotation = 0;
            if (gameState.direction.x === 1) rotation = 0; // Right
            else if (gameState.direction.x === -1) rotation = Math.PI; // Left
            else if (gameState.direction.y === -1) rotation = -Math.PI / 2; // Up
            else if (gameState.direction.y === 1) rotation = Math.PI / 2; // Down
            
            ctx.translate(x, y);
            ctx.rotate(rotation);
            
            // Draw head as a pointed triangle/diamond pointing forward
            ctx.fillStyle = '#00ff88';
            ctx.shadowColor = '#00ff88';
            ctx.shadowBlur = 20;
            
            ctx.beginPath();
            ctx.moveTo(size / 2, 0); // Front point
            ctx.lineTo(-size / 2, -size / 2); // Top corner
            ctx.lineTo(-size / 3, 0); // Indent back
            ctx.lineTo(-size / 2, size / 2); // Bottom corner
            ctx.closePath();
            ctx.fill();
            
            // Draw head outline for definition
            ctx.strokeStyle = '#00ff88';
            ctx.lineWidth = 2;
            ctx.stroke();
            
            // Draw eyes for personality
            ctx.fillStyle = '#050812';
            ctx.shadowBlur = 0;
            
            // Left eye
            ctx.beginPath();
            ctx.arc(size / 4, -size / 6, 1.5, 0, Math.PI * 2);
            ctx.fill();
            
            // Right eye
            ctx.beginPath();
            ctx.arc(size / 4, size / 6, 1.5, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.restore();
        } else {
            // ===== DRAW BODY =====
            // Create tapering effect - segments get smaller towards tail
            const tapeFactor = 1 - (index / gameState.snake.length) * 0.4;
            const segmentSize = size * tapeFactor;
            const offset = (size - segmentSize) / 2;
            
            // Calculate alpha based on distance from head
            const alpha = Math.max(0.5, 1 - (index / gameState.snake.length) * 0.5);
            
            ctx.save();
            ctx.globalAlpha = alpha;
            
            // Determine segment color based on position
            if (index < 5) {
                // Neck segments - brighter
                ctx.fillStyle = '#00ff88';
                ctx.shadowColor = '#00ff88';
                ctx.shadowBlur = 12;
            } else if (index < gameState.snake.length - 3) {
                // Middle body - medium glow
                ctx.fillStyle = '#00dd77';
                ctx.shadowColor = '#00dd77';
                ctx.shadowBlur = 8;
            } else {
                // Tail segments - dimmer
                ctx.fillStyle = '#00bb66';
                ctx.shadowColor = '#00bb66';
                ctx.shadowBlur = 4;
            }
            
            // Draw body segment as rounded rectangle for smooth appearance
            ctx.beginPath();
            ctx.roundRect(
                x - segmentSize / 2,
                y - segmentSize / 2,
                segmentSize,
                segmentSize,
                segmentSize / 4
            );
            ctx.fill();
            
            // Add subtle outline
            ctx.strokeStyle = '#00ff88';
            ctx.lineWidth = 1;
            ctx.stroke();
            
            ctx.restore();
        }
    });
    
    // Reset shadow to avoid affecting other drawings
    ctx.shadowBlur = 0;
}

/**
 * Draw the food item on the canvas
 * Draws with neon pink color and pulsing animation
 */
function drawFood() {
    const x = gameState.food.x * GRID_SIZE;
    const y = gameState.food.y * GRID_SIZE;
    const size = GRID_SIZE - 2;
    
    // Create pulsing effect based on elapsed time
    const pulse = Math.sin(Date.now() * 0.003) * 0.3 + 0.7; // Oscillates between 0.7 and 1.0
    
    ctx.fillStyle = '#ff006e';
    ctx.shadowColor = '#ff006e';
    ctx.shadowBlur = 10 * pulse;
    
    // Draw food as a filled rectangle with slight rotation effect
    ctx.save();
    ctx.translate(x + size / 2, y + size / 2);
    ctx.rotate(Date.now() * 0.001); // Rotate based on time
    ctx.fillRect(-size / 2, -size / 2, size, size);
    ctx.restore();
    
    ctx.shadowBlur = 0;
}

/**
 * Draw obstacles on the canvas
 * Obstacles appear as warning-colored rotating hazards
 */
function drawObstacles() {
    gameState.obstacles.forEach(obstacle => {
        const x = obstacle.x * GRID_SIZE;
        const y = obstacle.y * GRID_SIZE;
        const size = GRID_SIZE - 2;
        
        // Draw obstacle with warning color (cyan/purple crosshatch)
        ctx.save();
        ctx.translate(x + size / 2, y + size / 2);
        ctx.rotate(Date.now() * 0.002); // Rotate continuously
        
        // Draw outer border - cyan
        ctx.strokeStyle = '#00d9ff';
        ctx.lineWidth = 2;
        ctx.shadowColor = '#00d9ff';
        ctx.shadowBlur = 10;
        ctx.strokeRect(-size / 2, -size / 2, size, size);
        
        // Draw inner X pattern
        ctx.strokeStyle = '#ff006e';
        ctx.lineWidth = 1.5;
        ctx.shadowColor = '#ff006e';
        ctx.shadowBlur = 5;
        ctx.beginPath();
        ctx.moveTo(-size / 2, -size / 2);
        ctx.lineTo(size / 2, size / 2);
        ctx.moveTo(size / 2, -size / 2);
        ctx.lineTo(-size / 2, size / 2);
        ctx.stroke();
        
        ctx.restore();
    });
    
    ctx.shadowBlur = 0;
}

/**
 * Clear the entire canvas
 * Fills with dark background color
 */
function clearCanvas() {
    ctx.fillStyle = '#050812';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
}

/**
 * Render the complete game frame
 * Combines all drawing functions to display the current game state
 */
function render() {
    clearCanvas();
    drawGrid();
    drawObstacles();
    drawSnake();
    drawFood();
}

// =====================================================================
// GAME LOOP
// =====================================================================

let lastMoveTime = 0;

/**
 * Main game loop - executed continuously
 * Handles:
 * - Frame timing (moves snake at appropriate speed)
 * - Updating UI
 * - Rendering the game
 * - Recursive loop scheduling
 */
function gameLoop() {
    const currentTime = Date.now();
    
    // Only move the snake when enough time has passed (based on current speed)
    // This creates the timed movement independent of frame rate
    if (currentTime - lastMoveTime >= gameState.speed) {
        if (!gameState.isPaused) {
            moveSnake();
            updateUI();
        }
        lastMoveTime = currentTime;
    }
    
    // Always render, even if not moving (shows pause state clearly)
    render();
    
    // Continue the game loop if the game is still running
    if (gameState.isRunning) {
        requestAnimationFrame(gameLoop);
    }
}

// =====================================================================
// INPUT HANDLING
// =====================================================================

/**
 * Handle keyboard input for snake direction and game controls
 * Supports both Arrow Keys and WASD for movement
 * Space key for pause/resume
 */
document.addEventListener('keydown', (event) => {
    if (!gameState.isRunning) return;
    
    const key = event.key.toLowerCase();
    
    // Prevent default behavior for arrow keys to avoid scrolling
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        event.preventDefault();
    }
    
    // Handle direction changes - validate that it's not a 180-degree turn
    // This prevents the snake from reversing into itself
    switch (key) {
        // Up movement
        case 'arrowup':
        case 'w':
            if (gameState.direction.y === 0) {
                gameState.nextDirection = { x: 0, y: -1 };
            }
            break;
        
        // Down movement
        case 'arrowdown':
        case 's':
            if (gameState.direction.y === 0) {
                gameState.nextDirection = { x: 0, y: 1 };
            }
            break;
        
        // Left movement
        case 'arrowleft':
        case 'a':
            if (gameState.direction.x === 0) {
                gameState.nextDirection = { x: -1, y: 0 };
            }
            break;
        
        // Right movement
        case 'arrowright':
        case 'd':
            if (gameState.direction.x === 0) {
                gameState.nextDirection = { x: 1, y: 0 };
            }
            break;
        
        // Pause toggle
        case ' ':
            event.preventDefault();
            togglePause();
            break;
    }
});

// =====================================================================
// PAUSE FUNCTIONALITY
// =====================================================================

/**
 * Toggle pause state on/off
 * Shows/hides the pause overlay when paused
 */
function togglePause() {
    if (!gameState.isRunning) return;
    
    gameState.isPaused = !gameState.isPaused;
    const pauseOverlay = document.getElementById('pauseOverlay');
    
    if (gameState.isPaused) {
        pauseOverlay.classList.add('active');
    } else {
        pauseOverlay.classList.remove('active');
        gameLoop(); // Resume the game loop
    }
}

// =====================================================================
// EVENT LISTENERS - UI BUTTONS
// =====================================================================

// Start button - switches to difficulty selection
document.getElementById('startBtn').addEventListener('click', () => {
    switchScreen(SCREENS.DIFFICULTY);
});

// Difficulty selection buttons
document.querySelectorAll('.difficulty-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        const difficulty = e.currentTarget.getAttribute('data-difficulty');
        gameState.difficulty = difficulty;
        initGame();
    });
});

// Back from difficulty button
document.getElementById('backToDifficultyBtn').addEventListener('click', () => {
    switchScreen(SCREENS.START);
});

// Leaderboard button - shows the leaderboard screen
document.getElementById('leaderboardBtn').addEventListener('click', () => {
    switchScreen(SCREENS.LEADERBOARD);
});

// Pause button - toggles pause state
document.getElementById('pauseBtn').addEventListener('click', togglePause);

// Resume button in pause overlay
document.getElementById('resumeBtn').addEventListener('click', togglePause);

// Restart button on game over screen
document.getElementById('restartBtn').addEventListener('click', () => {
    switchScreen(SCREENS.DIFFICULTY);
});

// Back to menu button on game over screen
document.getElementById('backToMenuBtn').addEventListener('click', resetGame);

// Close leaderboard button - returns to start screen
document.getElementById('closeLeaderboardBtn').addEventListener('click', () => {
    switchScreen(SCREENS.START);
});

// =====================================================================
// INITIALIZATION
// =====================================================================

// On page load, display the start screen
console.log('Cyber Snake initialized. Ready to play!');
