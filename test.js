// 单元测试 + 开始游戏流程测试 + AI回合测试（使用真实异步定时器）
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// 模拟 DOM
global.document = {
    documentElement: { setAttribute: () => {}, getAttribute: () => 'cyber' },
    getElementById: (id) => {
        const el = document.elements[id] || {
            classList: { add: () => {}, remove: () => {}, contains: () => false },
            addEventListener: () => {},
            innerHTML: '',
            textContent: '',
            style: {},
            disabled: false,
            value: 'human',
            appendChild: function(child) { return child; },
            scrollTop: 0,
            scrollHeight: 0,
            querySelector: () => null,
            querySelectorAll: () => []
        };
        if (!el.appendChild) el.appendChild = function(child) { return child; };
        if (!el.querySelector) el.querySelector = () => null;
        if (!el.querySelectorAll) el.querySelectorAll = () => [];
        return el;
    },
    querySelectorAll: () => [],
    createElement: (tag) => ({
        className: '',
        innerHTML: '',
        textContent: '',
        style: {},
        appendChild: function(child) { return child; },
        addEventListener: () => {},
        remove: function() {},
        scrollTop: 0,
        scrollHeight: 0
    }),
    head: { appendChild: () => {} },
    body: { style: {} },
    elements: {}
};
global.window = {
    addEventListener: () => {},
    game: null,
    innerWidth: 1200,
    innerHeight: 800
};
global.localStorage = {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {}
};
global.alert = console.log;
global.getComputedStyle = () => ({ getPropertyValue: () => 'rgba(0, 240, 255, 0.3)' });

// 模拟 Canvas
class MockCanvas {
    constructor() {
        this.width = 800;
        this.height = 800;
        this.style = {};
    }
    getContext() {
        return {
            clearRect: () => {},
            beginPath: () => {},
            arc: () => {},
            stroke: () => {},
            fill: () => {},
            save: () => {},
            restore: () => {},
            translate: () => {},
            rotate: () => {},
            fillText: () => {},
            moveTo: () => {},
            lineTo: () => {},
            quadraticCurveTo: () => {},
            closePath: () => {},
            setTransform: () => {},
            scale: () => {},
            rect: () => {},
            fillRect: () => {},
            ellipse: () => {},
            clip: () => {},
            createRadialGradient: () => ({
                addColorStop: () => {}
            }),
            createLinearGradient: () => ({
                addColorStop: () => {}
            }),
            getImageData: () => ({}),
            putImageData: () => {}
        };
    }
}

// 初始化 DOM 元素
const ids = [
    'main-menu', 'game-screen', 'game-over', 'board-canvas',
    'p1-type', 'p1-name', 'p2-type', 'p2-name', 'p3-type', 'p3-name', 'p4-type', 'p4-name',
    'win-condition', 'start-gold', 'theme-select',
    'season-badge', 'lap-info', 'current-player', 'timer',
    'players-panel', 'game-log', 'roll-dice', 'end-turn', 'use-item',
    'open-shop', 'shop-modal', 'shop-gold', 'shop-items', 'refresh-shop',
    'item-modal', 'inventory-items', 'event-modal', 'event-icon', 'event-title', 'event-desc', 'event-confirm',
    'winner-title', 'winner-reason', 'final-rank',
    'start-game', 'load-game', 'save-game', 'back-menu', 'theme-toggle', 'restart-game', 'back-to-menu'
];

ids.forEach(id => {
    let value;
    if (id.includes('type')) {
        if (id === 'p1-type') value = 'human';
        else if (id === 'p2-type') value = 'ai-easy';
        else value = 'none';
    } else if (id === 'win-condition') {
        value = 'bankrupt';
    } else if (id === 'start-gold') {
        value = '2000';
    } else if (id === 'theme-select') {
        value = 'cyber';
    } else {
        value = '';
    }
    document.elements[id] = {
        id: id,
        classList: { add: () => {}, remove: () => {}, contains: () => false },
        addEventListener: () => {},
        innerHTML: '',
        textContent: '',
        style: {},
        disabled: false,
        value: value,
        parentElement: { clientWidth: 800, clientHeight: 800 },
        appendChild: function(child) { return child; },
        scrollTop: 0,
        scrollHeight: 0,
        querySelector: function(selector) {
            if (selector === '.event-content') return this;
            return null;
        },
        querySelectorAll: () => [],
        remove: function() {}
    };
});

document.elements['board-canvas'] = new MockCanvas();
document.elements['board-canvas'].parentElement = { clientWidth: 800, clientHeight: 800 };

// 加载JS文件
const loadScript = (file) => {
    const code = fs.readFileSync(path.join(__dirname, file), 'utf-8');
    vm.runInThisContext(code, { filename: file });
};

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

(async () => {
    try {
        loadScript('js/player.js');
        loadScript('js/shop.js');
        loadScript('js/events.js');
        loadScript('js/dice.js');
        loadScript('js/board.js');
        loadScript('js/ai.js');
        loadScript('js/game.js');

        console.log('✅ 所有JS文件加载成功');

        const game = new Game();
        game.init = function() {
            this.bindMenuEvents();
            this.bindGameEvents();
            this.loadTheme();
            this.checkSavedGame();
        };
        game.init();
        console.log('✅ Game.init 成功');

        window.game = game;
        game.startNewGame();
        console.log('✅ startNewGame 执行完成');
        console.assert(game.gameStarted === true, 'gameStarted 应为 true');
        console.assert(game.players.length === 2, '应该有2个玩家');
        console.assert(game.board !== null, '棋盘未创建');

        // 等待棋盘延迟 resize
        await sleep(200);

        // 模拟多轮，看AI是否每次都行动
        console.log('🤖 模拟多轮游戏，检查AI行动...');
        
        let p2TotalMoves = 0;
        for (let round = 1; round <= 8; round++) {
            const p2StartPos = game.players[1].position;
            console.log(`\n--- 第 ${round} 轮 ---`);
            console.log(`当前玩家: ${game.getCurrentPlayer().name}, 玩家2位置: ${p2StartPos}`);
            
            if (game.currentPlayerIndex === 0) {
                // 人类玩家回合：摇骰子并结束
                game.rollDice();
                // 等待 rollDice 完成
                let waitCount = 0;
                while (game.rolling && waitCount < 50) {
                    await sleep(100);
                    waitCount++;
                }
                console.log(`  玩家1 rollDice 完成: currentPlayer=${game.currentPlayerIndex}, rolling=${game.rolling}`);
                if (game.currentPlayerIndex === 0) {
                    game.endTurn();
                    console.log(`  玩家1 endTurn 后: currentPlayer=${game.currentPlayerIndex}`);
                }
            } else {
                console.log(`  当前不是玩家1回合，currentPlayer=${game.currentPlayerIndex}`);
            }
            
            // 等待AI自动行动（包括额外回合）
            await sleep(6000);
            
            console.log(`轮次结束后当前玩家: ${game.getCurrentPlayer().name}`);
            console.log(`玩家2位置: ${game.players[1].position}, skipTurn: ${game.players[1].skipTurn}`);
            
            if (game.players[1].position !== p2StartPos) {
                p2TotalMoves++;
            }
        }
        
        console.log(`\n玩家2 总共移动了 ${p2TotalMoves} 次`);
        if (p2TotalMoves === 0) {
            console.log('❌ AI 玩家2 一直没有移动');
            process.exit(1);
        } else {
            console.log(`✅ AI 玩家2 成功移动了 ${p2TotalMoves} 次`);
        }

        console.log('\n🎉 所有测试通过！');
    } catch (err) {
        console.error('❌ 测试失败:', err.message);
        console.error(err.stack);
        process.exit(1);
    }
})();
