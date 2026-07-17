// 商店与道具配置
const ShopConfig = {
    refreshCost: 50,
    slotCount: 4,

    items: [
        {
            id: 'missile',
            name: '导弹',
            icon: '🚀',
            desc: '炸毁对手某地产一级',
            price: 300,
            type: 'attack',
            target: 'enemy_property',
            use: (game, user, target) => {
                if (!target || target.level <= 0) return false;
                target.level = Math.max(0, target.level - 1);
                game.log(`${user.name} 对 ${target.name} 使用导弹，地产降级！`, 'event');
                return true;
            }
        },
        {
            id: 'earthquake',
            name: '地震',
            icon: '🌋',
            desc: '某区域所有地产降级',
            price: 450,
            type: 'attack',
            target: 'enemy_area',
            use: (game, user, targetGroup) => {
                let count = 0;
                game.board.tiles.forEach(tile => {
                    if (tile.type === 'property' && tile.group === targetGroup && 
                        tile.owner !== null && tile.owner !== user.id && tile.level > 0) {
                        tile.level--;
                        count++;
                    }
                });
                game.log(`${user.name} 使用地震，${targetGroup}区 ${count} 个地产降级！`, 'event');
                return count > 0;
            }
        },
        {
            id: 'monster',
            name: '怪兽卡',
            icon: '🦹',
            desc: '强制对手后退3-6步',
            price: 250,
            type: 'attack',
            target: 'enemy_player',
            use: (game, user, targetPlayer) => {
                const steps = 3 + Math.floor(Math.random() * 4);
                game.movePlayer(targetPlayer, -steps);
                game.log(`${user.name} 对 ${targetPlayer.name} 使用怪兽卡，后退${steps}步！`, 'event');
                return true;
            }
        },
        {
            id: 'shield',
            name: '护盾',
            icon: '🛡️',
            desc: '免疫一次攻击',
            price: 200,
            type: 'defense',
            target: 'self',
            use: (game, user) => {
                user.shield++;
                game.log(`${user.name} 获得护盾，可免疫一次攻击！`, 'system');
                return true;
            }
        },
        {
            id: 'lottery',
            name: '彩票',
            icon: '🎫',
            desc: '50%几率获得200-600金币',
            price: 150,
            type: 'utility',
            target: 'self',
            use: (game, user) => {
                if (Math.random() < 0.5) {
                    const amount = 200 + Math.floor(Math.random() * 400);
                    user.addGold(amount);
                    game.log(`${user.name} 彩票中奖，获得${amount}金币！`, 'system');
                } else {
                    game.log(`${user.name} 彩票没中奖...`, 'system');
                }
                return true;
            }
        },
        {
            id: 'stock',
            name: '股票',
            icon: '📊',
            desc: '立即获得300金币，但下回合需支付100利息',
            price: 200,
            type: 'utility',
            target: 'self',
            use: (game, user) => {
                user.addGold(300);
                user.addBuff('stock_debt', 1, 100);
                game.log(`${user.name} 购买股票获得300金币，下回合支付利息`, 'system');
                return true;
            }
        },
        {
            id: 'teleport',
            name: '传送卡',
            icon: '✈️',
            desc: '传送到棋盘上任意地产位置',
            price: 350,
            type: 'utility',
            target: 'tile',
            use: (game, user, targetTile) => {
                if (!targetTile) return false;
                user.position = targetTile.id;
                game.log(`${user.name} 传送到 ${targetTile.name}！`, 'system');
                game.handleTileLanding(user);
                return true;
            }
        },
        {
            id: 'heal',
            name: '能量饮料',
            icon: '🥤',
            desc: '恢复30HP',
            price: 180,
            type: 'utility',
            target: 'self',
            use: (game, user) => {
                user.heal(30);
                game.log(`${user.name} 恢复30HP`, 'system');
                return true;
            }
        }
    ],

    getItem(id) {
        return this.items.find(i => i.id === id);
    },

    generateStock() {
        const stock = [];
        for (let i = 0; i < this.slotCount; i++) {
            const item = this.items[Math.floor(Math.random() * this.items.length)];
            stock.push({ ...item });
        }
        return stock;
    }
};

// 商店UI管理
const ShopUI = {
    shopStock: [],

    init(game) {
        this.game = game;
        this.shopStock = ShopConfig.generateStock();
        this.bindEvents();
    },

    bindEvents() {
        document.getElementById('open-shop').addEventListener('click', () => this.open());
        document.getElementById('refresh-shop').addEventListener('click', () => this.refresh());
        document.querySelectorAll('#shop-modal .modal-close').forEach(btn => {
            btn.addEventListener('click', () => this.close());
        });
    },

    open() {
        this.render();
        document.getElementById('shop-modal').classList.add('active');
    },

    close() {
        document.getElementById('shop-modal').classList.remove('active');
    },

    refresh() {
        const player = this.game.getCurrentPlayer();
        if (player.gold >= ShopConfig.refreshCost) {
            player.pay(ShopConfig.refreshCost);
            this.shopStock = ShopConfig.generateStock();
            this.game.log(`${player.name} 花费50金币刷新商店`, 'system');
            this.render();
            this.game.updateUI();
        } else {
            this.game.showEvent('金币不足', `刷新商店需要 ${ShopConfig.refreshCost} 金币`, '💸');
        }
    },

    render() {
        const player = this.game.getCurrentPlayer();
        document.getElementById('shop-gold').textContent = player.gold;
        const container = document.getElementById('shop-items');
        container.innerHTML = '';

        this.shopStock.forEach(item => {
            const div = document.createElement('div');
            div.className = `shop-item ${player.gold < item.price ? 'disabled' : ''}`;
            div.innerHTML = `
                <div class="item-icon">${item.icon}</div>
                <div class="item-name">${item.name}</div>
                <div class="item-desc">${item.desc}</div>
                <div class="item-price">${item.price}G</div>
            `;
            div.addEventListener('click', () => this.buyItem(item));
            container.appendChild(div);
        });
    },

    buyItem(item) {
        const player = this.game.getCurrentPlayer();
        if (player.gold >= item.price) {
            player.pay(item.price);
            player.addItem(item.id);
            this.game.log(`${player.name} 购买了 ${item.name}`, 'system');
            this.render();
            this.game.updateUI();
        }
    }
};
