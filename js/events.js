// 事件系统
const EventSystem = {
    // 厄运事件 (掷出1点触发)
    misfortunes: [
        {
            id: 'tax',
            name: '意外税务',
            icon: '💸',
            desc: '税务局突击检查，缴纳200金币！',
            effect: (player, game) => {
                const amount = Math.min(200, player.gold);
                player.pay(amount);
                return `缴纳了 ${amount} 金币税务`;
            }
        },
        {
            id: 'skip',
            name: '停牌调查',
            icon: '🚫',
            desc: '被商业监管部门调查，下回合暂停行动。',
            effect: (player, game) => {
                player.skipTurn = true;
                return '下回合暂停行动';
            }
        },
        {
            id: 'repair',
            name: '设备维修',
            icon: '🔧',
            desc: '你的地产需要紧急维修，支付150金币。',
            effect: (player, game) => {
                const amount = Math.min(150, player.gold);
                player.pay(amount);
                return `支付了 ${amount} 金币维修费`;
            }
        },
        {
            id: 'thief',
            name: '小偷光顾',
            icon: '🦹',
            desc: '小偷光顾！随机失去一个道具。',
            effect: (player, game) => {
                if (player.items.length > 0) {
                    const idx = Math.floor(Math.random() * player.items.length);
                    const item = player.items[idx];
                    player.removeItem(item.id);
                    const itemData = ShopConfig.items.find(i => i.id === item.id);
                    return `失去了 ${itemData ? itemData.name : '道具'}`;
                }
                return '没有道具可偷';
            }
        },
        {
            id: 'storm',
            name: '商业风暴',
            icon: '🌪️',
            desc: '商业风暴来袭，所有地产租金-50%持续2回合。',
            effect: (player, game) => {
                player.addBuff('rent_penalty', 2, 0.5);
                return '租金-50%，持续2回合';
            }
        }
    ],

    // 鸿运事件 (掷出6点触发)
    fortunes: [
        {
            id: 'free_upgrade',
            name: '免费升级',
            icon: '⬆️',
            desc: '获得一次免费地产升级机会！',
            effect: (player, game) => {
                if (player.properties.length > 0) {
                    const idx = Math.floor(Math.random() * player.properties.length);
                    const tileId = player.properties[idx];
                    const tile = game.board.tiles[tileId];
                    if (tile && tile.level < 3) {
                        tile.level++;
                        return `${tile.name} 免费升到了 Lv${tile.level}`;
                    }
                    return '没有可升级的地产';
                }
                return '没有地产可升级';
            }
        },
        {
            id: 'steal',
            name: '商业间谍',
            icon: '🕵️',
            desc: '从每个对手那里偷取100金币！',
            effect: (player, game) => {
                let total = 0;
                game.players.forEach(p => {
                    if (p.id !== player.id && !p.eliminated) {
                        const amount = Math.min(100, p.gold);
                        p.pay(amount);
                        player.addGold(amount);
                        total += amount;
                    }
                });
                return `偷取了共 ${total} 金币`;
            }
        },
        {
            id: 'gold_rain',
            name: '金币雨',
            icon: '🪙',
            desc: '天降金币，获得300金币！',
            effect: (player, game) => {
                player.addGold(300);
                return '获得300金币';
            }
        },
        {
            id: 'lottery',
            name: '彩票中奖',
            icon: '🎫',
            desc: '彩票中奖！获得随机200-500金币。',
            effect: (player, game) => {
                const amount = 200 + Math.floor(Math.random() * 300);
                player.addGold(amount);
                return `获得 ${amount} 金币`;
            }
        },
        {
            id: 'fragment',
            name: '骰子碎片',
            icon: '💎',
            desc: '发现稀有骰子碎片，获得3个！',
            effect: (player, game) => {
                player.fragments += 3;
                return '获得3个骰子碎片';
            }
        }
    ],

    // 随机棋盘事件
    randomEvents: [
        {
            id: 'market_boom',
            name: '市场繁荣',
            icon: '📈',
            desc: '市场繁荣，所有玩家获得200金币！',
            effect: (game) => {
                game.players.forEach(p => p.addGold(200));
                return '所有玩家获得200金币';
            }
        },
        {
            id: 'market_crash',
            name: '市场崩盘',
            icon: '📉',
            desc: '市场崩盘，所有玩家损失10%金币。',
            effect: (game) => {
                game.players.forEach(p => {
                    const loss = Math.floor(p.gold * 0.1);
                    p.pay(loss);
                });
                return '所有玩家损失10%金币';
            }
        },
        {
            id: 'treasure',
            name: '意外之财',
            icon: '💰',
            desc: '发现宝藏，当前玩家获得500金币！',
            effect: (game) => {
                const player = game.getCurrentPlayer();
                player.addGold(500);
                return `${player.name} 获得500金币`;
            }
        },
        {
            id: 'earthquake_warning',
            name: '地震预警',
            icon: '⚠️',
            desc: '地震预警！所有地产等级临时-1（最低1）。',
            effect: (game) => {
                game.board.tiles.forEach(tile => {
                    if (tile.type === 'property' && tile.level > 1) {
                        tile.level--;
                    }
                });
                return '所有地产等级-1';
            }
        }
    ],

    triggerMisfortune(player, game) {
        const event = this.misfortunes[Math.floor(Math.random() * this.misfortunes.length)];
        const result = event.effect(player, game);
        return { ...event, result };
    },

    triggerFortune(player, game) {
        const event = this.fortunes[Math.floor(Math.random() * this.fortunes.length)];
        const result = event.effect(player, game);
        return { ...event, result };
    },

    triggerRandomEvent(game) {
        const event = this.randomEvents[Math.floor(Math.random() * this.randomEvents.length)];
        const result = event.effect(game);
        return { ...event, result };
    }
};

// 季节配置
const SeasonConfig = {
    1: { name: '春季繁荣', icon: '🌸', effect: 'property_discount', value: 0.8, desc: '地产价格-20%' },
    2: { name: '夏季炎热', icon: '☀️', effect: 'hot_spring', value: 10, desc: '路过温泉地产恢复10HP' },
    3: { name: '秋季收获', icon: '🍂', effect: 'gold_bonus', value: 100, desc: '每圈额外获得100金币红包' },
    4: { name: '冬季严寒', icon: '❄️', effect: 'freeze', value: 0, desc: '未升级地产冻结，无法收租' }
};

// Buff/Debuff 配置
const BuffConfig = {
    'greed': { name: '贪婪', icon: '💰', type: 'buff', desc: '下3回合租金x2' },
    'bankruptcy_protection': { name: '破产保护', icon: '🛡️', type: 'buff', desc: '余额不会低于100' },
    'dice_control': { name: '骰子掌控', icon: '🎲', type: 'buff', desc: '下一次可自选骰子点数' },
    'curse': { name: '诅咒', icon: '💀', type: 'debuff', desc: '无法购买地产，持续2圈' },
    'rent_penalty': { name: '租金罚减', icon: '📉', type: 'debuff', desc: '租金-50%' },
    'rent_boost': { name: '租金加成', icon: '📈', type: 'buff', desc: '租金+50%' }
};
