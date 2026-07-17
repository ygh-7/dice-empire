class Game {
    constructor() {
        this.players = [];
        this.currentPlayerIndex = 0;
        this.board = null;
        this.rolling = false;
        this.turnInProgress = false;
        this.winCondition = 'bankrupt';
        this.startGold = 2000;
        this.timer = 15 * 60;
        this.timerInterval = null;
        this.gameStarted = false;
        this.theme = 'cyber';
        this.pendingAction = null; // 等待玩家决策
        this.extraTurn = false;
    }

    init() {
        this.bindMenuEvents();
        this.bindGameEvents();
        this.loadTheme();
        this.checkSavedGame();
    }

    bindMenuEvents() {
        document.getElementById('start-game').addEventListener('click', () => this.startNewGame());
        document.getElementById('load-game').addEventListener('click', () => this.loadGame());
        document.getElementById('theme-select').addEventListener('change', (e) => {
            this.setTheme(e.target.value);
        });
    }

    bindGameEvents() {
        document.getElementById('roll-dice').addEventListener('click', () => this.rollDice());
        document.getElementById('end-turn').addEventListener('click', () => this.endTurn());
        document.getElementById('use-item').addEventListener('click', () => this.openItemModal());
        document.getElementById('save-game').addEventListener('click', () => this.saveGame());
        document.getElementById('back-menu').addEventListener('click', () => this.backToMenu());
        document.getElementById('theme-toggle').addEventListener('click', () => this.toggleTheme());
        document.getElementById('restart-game').addEventListener('click', () => this.startNewGame());
        document.getElementById('back-to-menu').addEventListener('click', () => this.backToMenu());
        document.getElementById('event-confirm').addEventListener('click', () => {
            document.getElementById('event-modal').classList.remove('active');
            if (this.pendingAction) {
                const action = this.pendingAction;
                this.pendingAction = null;
                action();
            }
        });

        document.querySelectorAll('#item-modal .modal-close').forEach(btn => {
            btn.addEventListener('click', () => document.getElementById('item-modal').classList.remove('active'));
        });
    }

    setTheme(theme) {
        this.theme = theme;
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('diceEmpireTheme', theme);
        if (this.board) this.board.draw();
    }

    loadTheme() {
        const saved = localStorage.getItem('diceEmpireTheme') || 'cyber';
        this.theme = saved;
        document.documentElement.setAttribute('data-theme', saved);
        document.getElementById('theme-select').value = saved;
    }

    toggleTheme() {
        const newTheme = this.theme === 'cyber' ? 'ancient' : 'cyber';
        this.setTheme(newTheme);
    }

    startNewGame() {
        // 读取设置
        this.winCondition = document.getElementById('win-condition').value;
        this.startGold = parseInt(document.getElementById('start-gold').value);
        this.theme = document.getElementById('theme-select').value;
        this.setTheme(this.theme);

        // 创建玩家
        this.players = [];
        for (let i = 0; i < 4; i++) {
            const type = document.getElementById(`p${i+1}-type`).value;
            const name = document.getElementById(`p${i+1}-name`).value || `玩家${i+1}`;
            if (type !== 'none') {
                const player = new Player(i, name, type, PLAYER_COLORS[i]);
                player.gold = this.startGold;
                this.players.push(player);
            }
        }

        if (this.players.length < 2) {
            alert('至少需要2名玩家！');
            return;
        }

        // 创建棋盘
        this.board = new Board('board-canvas', 28, this);
        this.board.players = this.players;

        // 初始化商店
        ShopUI.init(this);

        // 游戏状态
        this.currentPlayerIndex = 0;
        this.rolling = false;
        this.turnInProgress = false;
        this.gameStarted = true;
        this.timer = 15 * 60;
        this.extraTurn = false;

        // 启动计时器 (限时模式)
        if (this.timerInterval) clearInterval(this.timerInterval);
        if (this.winCondition === 'timed') {
            this.timerInterval = setInterval(() => this.tickTimer(), 1000);
        }

        // 切换界面
        document.getElementById('main-menu').classList.remove('active');
        document.getElementById('game-over').classList.remove('active');
        document.getElementById('game-screen').classList.add('active');

        this.log('游戏开始！祝大家财运亨通！', 'system');
        this.updateUI();
        this.board.draw();

        // 延迟再次调整画布尺寸，确保布局完成后正确渲染
        setTimeout(() => {
            if (this.board) {
                this.board.resize();
            }
        }, 100);

        // AI先手检查
        this.checkAITurn();
    }

    checkAITurn() {
        const player = this.getCurrentPlayer();
        if (player && player.type !== 'human' && !player.eliminated) {
            this.log(`切换到 ${player.name} 的AI回合`, 'system');
            AI.makeDecision(this);
        }
    }

    getCurrentPlayer() {
        return this.players[this.currentPlayerIndex];
    }

    rollDice() {
        if (this.rolling || this.turnInProgress) return;
        if (!this.gameStarted) return;

        const player = this.getCurrentPlayer();
        if (player.skipTurn) {
            this.log(`${player.name} 本回合被跳过`, 'system');
            player.skipTurn = false;
            this.endTurn();
            return;
        }

        this.rolling = true;
        document.getElementById('roll-dice').disabled = true;

        // 股票债务处理
        const stockDebt = player.buffs.find(b => b.type === 'stock_debt');
        if (stockDebt) {
            player.pay(stockDebt.value || 100);
            player.removeBuff('stock_debt');
            this.log(`${player.name} 支付股票利息 ${stockDebt.value || 100} 金币`, 'system');
        }

        const result = DiceSystem.roll(player);

        DiceSystem.animateDice(result.dice1, result.dice2, 1000, () => {
            this.handleDiceResult(result);
        });
    }

    handleDiceResult(result) {
        const player = this.getCurrentPlayer();
        this.log(`${player.name} 掷出 ${result.dice1} + ${result.dice2} = ${result.total}`, 'system');

        // 双骰额外行动
        this.extraTurn = result.isDouble;
        if (result.isDouble) {
            this.log(`${player.name} 掷出双骰，额外行动一次！`, 'event');
        }

        // 特殊面效果
        if (result.dice1 === 1 || result.dice2 === 1) {
            const event = EventSystem.triggerMisfortune(player, this);
            this.showEvent(event.name, `${event.desc}\n${event.result}`, event.icon);
            this.log(`${player.name} 触发厄运：${event.name} - ${event.result}`, 'event');
        }

        if (result.dice1 === 6 || result.dice2 === 6) {
            const event = EventSystem.triggerFortune(player, this);
            this.showEvent(event.name, `${event.desc}\n${event.result}`, event.icon);
            this.log(`${player.name} 触发鸿运：${event.name} - ${event.result}`, 'event');
        }

        // 移动玩家
        setTimeout(() => {
            this.movePlayer(player, result.total);
        }, 500);
    }

    movePlayer(player, steps) {
        const oldPos = player.position;
        const tileCount = this.board.tileCount;
        const newPos = (oldPos + steps + tileCount) % tileCount;
        
        // 检查是否完成一圈
        const crossedStart = steps > 0 && newPos < oldPos;
        const crossedStartBackward = steps < 0 && newPos > oldPos;
        
        player.position = newPos;
        this.board.draw();

        if (crossedStart) {
            const bonus = player.completeLap(this.getLapBonus());
            this.log(`${player.name} 完成第 ${player.laps} 圈，获得 ${bonus} 金币奖励！`, 'event');
            this.checkSeasonChange();
        }

        setTimeout(() => {
            this.handleTileLanding(player);
        }, 300);
    }

    getLapBonus() {
        const season = this.getCurrentSeason();
        if (season === 3) return 300; // 秋季收获额外金币
        return 200;
    }

    getCurrentSeason() {
        // 根据最高圈数决定季节
        const maxLaps = Math.max(...this.players.map(p => p.laps));
        return (maxLaps % 4) + 1;
    }

    checkSeasonChange() {
        const season = this.getCurrentSeason();
        const config = SeasonConfig[season];
        document.getElementById('season-badge').textContent = `${config.icon} ${config.name}`;
        this.board.applySeason(season);
        this.log(`季节变化：${config.name} - ${config.desc}`, 'system');
    }

    handleTileLanding(player) {
        const tile = this.board.tiles[player.position];

        if (tile.type === 'property') {
            if (tile.owner === null) {
                // 可购买
                if (player.hasBuff('curse')) {
                    this.log(`${player.name} 受诅咒影响，无法购买地产`, 'event');
                    this.finishTurnActions();
                    return;
                }

                const season = this.getCurrentSeason();
                const price = tile.price;
                
                if (player.type === 'human') {
                    this.pendingAction = () => this.finishTurnActions();
                    this.showEvent('购买地产', `是否购买 ${tile.name}？\n价格: ${price} 金币\n租金: ${tile.rent}`, '🏠', [
                        { text: '购买', action: () => this.buyProperty(player, tile) },
                        { text: '放弃', action: () => this.finishTurnActions() }
                    ]);
                } else {
                    if (AI.shouldBuyProperty(this, player, tile)) {
                        this.buyProperty(player, tile);
                    } else {
                        this.finishTurnActions();
                    }
                }
                return;
            } else if (tile.owner !== player.id) {
                // 支付租金
                const rent = this.board.calculateRent(tile, this.getCurrentSeason());
                if (rent > 0) {
                    const owner = this.players.find(p => p.id === tile.owner);
                    
                    // 护盾不防租金
                    const actualRent = player.pay(rent);
                    owner.addGold(actualRent);
                    
                    // 贪婪buff
                    if (owner.hasBuff('greed')) {
                        owner.addGold(Math.floor(actualRent));
                    }
                    // 租金加成
                    const rentBoost = owner.buffs.find(b => b.type === 'rent_boost');
                    if (rentBoost) {
                        owner.addGold(Math.floor(actualRent * 0.5));
                    }

                    this.log(`${player.name} 支付给 ${owner.name} ${actualRent} 金币租金`, 'system');
                }
                this.finishTurnActions();
                return;
            } else {
                // 自己的地产，可以升级
                const upgradeCost = Math.floor(tile.price * 0.8);
                if (tile.level < 3 && player.gold >= upgradeCost) {
                    if (player.type === 'human') {
                        this.pendingAction = () => this.finishTurnActions();
                        this.showEvent('升级地产', `是否升级 ${tile.name}？\n费用: ${upgradeCost} 金币`, '⬆️', [
                            { text: '升级', action: () => this.upgradeProperty(player, tile) },
                            { text: '放弃', action: () => this.finishTurnActions() }
                        ]);
                        return;
                    } else if (AI.shouldUpgrade(this, player, tile)) {
                        this.upgradeProperty(player, tile);
                        return;
                    }
                }
            }
        } else if (tile.type === 'buff') {
            this.triggerBuffTile(player);
        } else if (tile.type === 'shop') {
            this.log(`${player.name} 到达神秘商店，可以打开商店购买道具`, 'system');
        } else if (tile.type === 'tax') {
            const tax = Math.floor(player.gold * 0.1);
            player.pay(tax);
            this.log(`${player.name} 缴纳税务 ${tax} 金币`, 'event');
        } else if (tile.type === 'start') {
            player.addGold(100);
            this.log(`${player.name} 路过起点获得100金币`, 'system');
        }

        // 夏季炎热：路过温泉恢复HP
        const season = this.getCurrentSeason();
        if (season === 2 && tile.group === 'hot_spring') {
            player.heal(10);
            this.log(`${player.name} 在温泉恢复10HP`, 'system');
        }

        this.finishTurnActions();
    }

    buyProperty(player, tile) {
        if (player.gold >= tile.price) {
            player.pay(tile.price);
            tile.owner = player.id;
            player.properties.push(tile.id);
            this.log(`${player.name} 购买了 ${tile.name}`, 'system');
            
            // 检查合成
            if (this.board.checkMerge(player)) {
                this.log(`${player.name} 触发了地产合成升级！`, 'event');
            }

            this.updateUI();
            this.board.draw();
        }
        this.finishTurnActions();
    }

    upgradeProperty(player, tile) {
        const upgradeCost = Math.floor(tile.price * 0.8);
        if (player.gold >= upgradeCost && tile.level < 3) {
            player.pay(upgradeCost);
            tile.level++;
            tile.rent = Math.floor(tile.originalRent * (1 + (tile.level - 1) * 0.5));
            tile.price = Math.floor(tile.originalPrice * (1 + (tile.level - 1) * 0.5));
            this.log(`${player.name} 将 ${tile.name} 升级到 Lv${tile.level}`, 'system');
            this.updateUI();
            this.board.draw();
        }
        this.finishTurnActions();
    }

    triggerBuffTile(player) {
        const buffTypes = ['greed', 'bankruptcy_protection', 'dice_control', 'curse'];
        const type = buffTypes[Math.floor(Math.random() * buffTypes.length)];
        const durations = { 'greed': 3, 'bankruptcy_protection': 4, 'dice_control': 1, 'curse': 2 };
        
        player.addBuff(type, durations[type]);
        const config = BuffConfig[type];
        this.showEvent('Buff轨道', `你获得了 ${config.icon} ${config.name}\n${config.desc}`, config.icon);
        this.log(`${player.name} 获得 ${config.name}`, 'event');
    }

    finishTurnActions() {
        // 更新资产
        this.players.forEach(p => p.updateAsset());

        // 检查胜利条件
        if (this.checkWinCondition()) return;

        // 检查破产
        this.checkBankruptcy();

        this.rolling = false;
        this.updateUI();
        this.board.draw();

        // 自动安排结束回合
        this.scheduleEndTurn();
    }

    scheduleEndTurn() {
        // 如果有弹窗打开，设置 pendingAction 等关闭后自动结束回合
        const eventModal = document.getElementById('event-modal');
        if (eventModal && eventModal.classList.contains('active')) {
            this.pendingAction = () => this.endTurn();
            return;
        }

        const player = this.getCurrentPlayer();
        const delay = player.type === 'human' ? 1500 : 800;

        setTimeout(() => {
            // 再次检查弹窗
            const modal = document.getElementById('event-modal');
            if (modal && modal.classList.contains('active')) {
                this.pendingAction = () => this.endTurn();
                return;
            }
            this.endTurn();
        }, delay);
    }

    endTurn() {
        if (this.turnInProgress && this.getCurrentPlayer().type === 'human') return;

        const player = this.getCurrentPlayer();
        player.tickBuffs();

        if (this.extraTurn) {
            this.extraTurn = false;
            this.log(`${player.name} 获得额外回合`, 'system');
            this.updateUI();
            this.checkAITurn();
            return;
        }

        // 切换玩家
        do {
            this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
        } while (this.getCurrentPlayer().eliminated);

        this.turnInProgress = false;
        this.rolling = false;
        this.extraTurn = false;

        document.getElementById('roll-dice').disabled = false;
        document.getElementById('end-turn').disabled = true;
        document.getElementById('use-item').disabled = this.getCurrentPlayer().items.length === 0;

        this.updateUI();
        this.board.draw();

        this.checkAITurn();
    }

    checkBankruptcy() {
        this.players.forEach(player => {
            if (!player.eliminated && player.gold <= 0 && player.properties.length === 0) {
                this.log(`${player.name} 破产了！`, 'event');
                player.eliminated = true;
                player.properties = [];
            }
        });

        // 如果只剩一个玩家，结束游戏
        const alive = this.players.filter(p => !p.eliminated);
        if (alive.length === 1 && this.players.length > 1) {
            this.endGame(alive[0], '其他玩家全部破产');
        }
    }

    checkWinCondition() {
        if (this.winCondition === 'monopoly') {
            for (const player of this.players) {
                const groups = player.getPropertyGroups();
                const fullGroups = Object.values(groups).filter(tiles => 
                    this.board.isMonopoly(player.id, this.board.tiles[tiles[0]].group)
                );
                if (fullGroups.length >= 5) {
                    this.endGame(player, '率先拥有5套完整同色地产');
                    return true;
                }
            }
        } else if (this.winCondition === 'laps') {
            for (const player of this.players) {
                if (player.laps >= 10) {
                    this.endGame(player, '率先完成10圈');
                    return true;
                }
            }
        }
        return false;
    }

    tickTimer() {
        this.timer--;
        if (this.timer <= 0) {
            clearInterval(this.timerInterval);
            // 资产最高者胜
            const winner = [...this.players].sort((a, b) => b.totalAsset - a.totalAsset)[0];
            this.endGame(winner, '时间到！资产最高者获胜');
            return;
        }
        this.updateTimer();
    }

    updateTimer() {
        const minutes = Math.floor(this.timer / 60);
        const seconds = this.timer % 60;
        document.getElementById('timer').textContent = 
            `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }

    endGame(winner, reason) {
        if (this.timerInterval) clearInterval(this.timerInterval);
        
        document.getElementById('game-screen').classList.remove('active');
        document.getElementById('game-over').classList.add('active');
        document.getElementById('winner-title').textContent = `🎉 ${winner.name} 获胜！`;
        document.getElementById('winner-reason').textContent = reason;

        const rankContainer = document.getElementById('final-rank');
        rankContainer.innerHTML = '';
        
        const sorted = [...this.players].sort((a, b) => b.totalAsset - a.totalAsset);
        sorted.forEach((p, i) => {
            const div = document.createElement('div');
            div.className = 'rank-item';
            div.innerHTML = `
                <span>#${i+1} ${p.name} ${p.eliminated ? '(已破产)' : ''}</span>
                <span>${p.totalAsset} 资产</span>
            `;
            rankContainer.appendChild(div);
        });

        localStorage.removeItem('diceEmpireSave');
    }

    // 道具使用
    useItem(itemId, target) {
        const player = this.getCurrentPlayer();
        if (!player.hasItem(itemId)) return false;

        const item = ShopConfig.getItem(itemId);
        if (!item) return false;

        player.removeItem(itemId);
        const success = item.use(this, player, target);
        
        if (success) {
            this.updateUI();
            this.board.draw();
        }
        return success;
    }

    openItemModal() {
        const player = this.getCurrentPlayer();
        const container = document.getElementById('inventory-items');
        container.innerHTML = '';

        if (player.items.length === 0) {
            container.innerHTML = '<p style="color: var(--text-dim); text-align: center;">背包为空</p>';
        } else {
            player.items.forEach(item => {
                const itemData = ShopConfig.getItem(item.id);
                const div = document.createElement('div');
                div.className = 'inventory-item';
                div.innerHTML = `
                    <div class="item-icon">${itemData.icon}</div>
                    <div class="item-name">${itemData.name}</div>
                    <div class="item-desc">${itemData.desc}</div>
                    <div class="item-price">x${item.count}</div>
                `;
                div.addEventListener('click', () => this.selectItemTarget(itemData));
                container.appendChild(div);
            });
        }

        document.getElementById('item-modal').classList.add('active');
    }

    selectItemTarget(item) {
        document.getElementById('item-modal').classList.remove('active');
        const player = this.getCurrentPlayer();

        if (item.target === 'self') {
            this.useItem(item.id);
            return;
        }

        if (item.target === 'enemy_property') {
            // 选择对手地产
            const targets = this.board.tiles.filter(t => 
                t.type === 'property' && t.owner !== null && t.owner !== player.id && t.level > 0
            );
            if (targets.length === 0) {
                this.showEvent('无目标', '没有可攻击的对手地产', '🚫');
                return;
            }
            // 简化：选择最高等级
            targets.sort((a, b) => b.level - a.level);
            this.useItem(item.id, targets[0]);
            return;
        }

        if (item.target === 'enemy_area') {
            const groups = {};
            this.board.tiles.forEach(t => {
                if (t.type === 'property' && t.owner !== null && t.owner !== player.id) {
                    groups[t.group] = (groups[t.group] || 0) + 1;
                }
            });
            const group = Object.keys(groups).sort((a, b) => groups[b] - groups[a])[0];
            if (group) {
                this.useItem(item.id, group);
            }
            return;
        }

        if (item.target === 'enemy_player') {
            const targets = this.players.filter(p => p.id !== player.id && !p.eliminated);
            if (targets.length > 0) {
                // 选择资产最多的
                targets.sort((a, b) => b.totalAsset - a.totalAsset);
                this.useItem(item.id, targets[0]);
            }
            return;
        }

        if (item.target === 'tile') {
            const targets = this.board.tiles.filter(t => t.type === 'property');
            const tile = targets[Math.floor(Math.random() * targets.length)];
            this.useItem(item.id, tile);
        }
    }

    // 事件弹窗
    showEvent(title, desc, icon = '🎲', buttons = null) {
        const modal = document.getElementById('event-modal');
        const content = modal.querySelector('.event-content') || modal.firstElementChild;
        document.getElementById('event-icon').textContent = icon;
        document.getElementById('event-title').textContent = title;
        document.getElementById('event-desc').textContent = desc;

        // 自定义按钮
        const confirmBtn = document.getElementById('event-confirm');
        let customActions = document.getElementById('event-actions');
        
        if (buttons) {
            if (!customActions) {
                customActions = document.createElement('div');
                customActions.id = 'event-actions';
                if (content) content.appendChild(customActions);
            }
            customActions.innerHTML = '';
            buttons.forEach(btn => {
                const button = document.createElement('button');
                button.className = btn.primary ? 'btn-primary' : 'btn-secondary';
                button.textContent = btn.text;
                button.style.margin = '5px';
                button.addEventListener('click', () => {
                    modal.classList.remove('active');
                    // 清除 pendingAction，因为按钮 action 会自行安排结束回合
                    this.pendingAction = null;
                    btn.action();
                });
                customActions.appendChild(button);
            });
            confirmBtn.style.display = 'none';
        } else {
            confirmBtn.style.display = 'inline-block';
            if (customActions && customActions.remove) customActions.remove();
        }

        modal.classList.add('active');
    }

    // 日志
    log(message, type = '') {
        const logEl = document.getElementById('game-log');
        const entry = document.createElement('div');
        entry.className = `log-entry ${type}`;
        entry.textContent = message;
        logEl.appendChild(entry);
        logEl.scrollTop = logEl.scrollHeight;
    }

    // UI更新
    updateUI() {
        const player = this.getCurrentPlayer();
        document.getElementById('current-player').textContent = 
            `${player.name} ${player.type !== 'human' ? '(AI)' : ''} 回合`;
        document.getElementById('lap-info').textContent = `第 ${this.getCurrentSeason()} 季节`;

        if (this.winCondition === 'timed') {
            this.updateTimer();
        } else {
            document.getElementById('timer').textContent = '∞';
        }

        // 玩家面板
        const panel = document.getElementById('players-panel');
        panel.innerHTML = '';
        this.players.forEach(p => {
            const card = document.createElement('div');
            card.className = `player-card ${p.id === this.currentPlayerIndex ? 'active' : ''} ${p.eliminated ? 'eliminated' : ''}`;
            card.style.borderColor = p.id === this.currentPlayerIndex ? p.color : 'transparent';
            
            const buffsHtml = p.buffs.map(b => {
                const config = BuffConfig[b.type] || { name: b.type, icon: '✨', type: 'buff' };
                return `<span class="buff-tag ${config.type === 'debuff' ? 'debuff' : ''}">${config.icon} ${config.name}</span>`;
            }).join('');

            card.innerHTML = `
                <div class="player-header">
                    <span class="player-name" style="color: ${p.color}">${PLAYER_TOKENS[p.id]} ${p.name}</span>
                    <span class="player-type">${p.type === 'human' ? '人类' : 'AI'}</span>
                </div>
                <div class="player-gold">💰 ${p.gold}</div>
                <div class="player-stats">
                    <span>❤️ ${p.hp}/${p.maxHp}</span>
                    <span>🏠 ${p.properties.length}</span>
                    <span>🎒 ${p.items.reduce((a, i) => a + i.count, 0)}</span>
                    <span>🔄 ${p.laps}圈</span>
                </div>
                ${buffsHtml ? `<div class="player-buffs">${buffsHtml}</div>` : ''}
            `;
            panel.appendChild(card);
        });

        // 控制按钮状态
        const isAI = player.type !== 'human';
        document.getElementById('use-item').disabled = isAI || player.items.length === 0 || player.eliminated;
        document.getElementById('roll-dice').disabled = isAI || this.rolling || player.eliminated || player.skipTurn;
        document.getElementById('end-turn').disabled = isAI || this.rolling;
    }

    // 存档/读档
    saveGame() {
        if (!this.gameStarted) return;
        const saveData = {
            players: this.players.map(p => p.toJSON()),
            currentPlayerIndex: this.currentPlayerIndex,
            winCondition: this.winCondition,
            timer: this.timer,
            theme: this.theme,
            board: {
                tiles: this.board.tiles
            },
            shopStock: ShopUI.shopStock,
            extraTurn: this.extraTurn
        };
        localStorage.setItem('diceEmpireSave', JSON.stringify(saveData));
        this.log('游戏已保存', 'system');
        this.showEvent('保存成功', '游戏进度已保存到本地', '💾');
    }

    loadGame() {
        const saved = localStorage.getItem('diceEmpireSave');
        if (!saved) {
            this.showEvent('没有存档', '没有找到保存的游戏进度', '📭');
            return;
        }

        const data = JSON.parse(saved);
        this.players = data.players.map(p => Player.fromJSON(p));
        this.currentPlayerIndex = data.currentPlayerIndex;
        this.winCondition = data.winCondition;
        this.timer = data.timer;
        this.theme = data.theme || 'cyber';
        this.extraTurn = data.extraTurn || false;
        this.setTheme(this.theme);

        this.board = new Board('board-canvas', 28);
        this.board.players = this.players;
        if (data.board && data.board.tiles) {
            this.board.tiles = data.board.tiles;
        }

        ShopUI.init(this);
        if (data.shopStock) {
            ShopUI.shopStock = data.shopStock;
        }

        this.gameStarted = true;

        if (this.timerInterval) clearInterval(this.timerInterval);
        if (this.winCondition === 'timed') {
            this.timerInterval = setInterval(() => this.tickTimer(), 1000);
        }

        document.getElementById('main-menu').classList.remove('active');
        document.getElementById('game-over').classList.remove('active');
        document.getElementById('game-screen').classList.add('active');

        this.log('游戏已加载', 'system');
        this.updateUI();
        this.board.draw();
    }

    checkSavedGame() {
        const saved = localStorage.getItem('diceEmpireSave');
        document.getElementById('load-game').style.display = saved ? 'block' : 'none';
    }

    backToMenu() {
        if (this.timerInterval) clearInterval(this.timerInterval);
        document.getElementById('game-screen').classList.remove('active');
        document.getElementById('game-over').classList.remove('active');
        document.getElementById('main-menu').classList.add('active');
        this.checkSavedGame();
    }
}

// 启动游戏
window.addEventListener('DOMContentLoaded', () => {
    window.game = new Game();
    window.game.init();
});
