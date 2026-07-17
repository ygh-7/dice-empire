// AI 对手逻辑
const AI = {
    makeDecision(game) {
        const playerIndex = game.currentPlayerIndex;
        const player = game.getCurrentPlayer();
        if (!player || player.type === 'human' || player.eliminated) {
            return;
        }

        game.log(`${player.name} 正在思考...`, 'system');

        // 延迟模拟思考
        setTimeout(() => {
            this.decideActions(game, playerIndex);
        }, 600);
    },

    decideActions(game, playerIndex) {
        const player = game.players[playerIndex];
        game.log(`${player.name} 决定行动`, 'system');

        // 1. 使用道具
        this.useItems(game, player);

        // 2. 摇骰子
        setTimeout(() => {
            if (game.currentPlayerIndex === playerIndex && !game.rolling) {
                game.log(`${player.name} 准备摇骰子`, 'system');
                game.rollDice();
            } else {
                game.log('AI摇骰子条件不满足，跳过', 'system');
            }
        }, 300);
    },

    useItems(game, player) {
        const difficulty = player.type.split('-')[1]; // easy, normal, hard
        
        if (player.items.length === 0) return;

        // 简单AI：随机使用
        if (difficulty === 'easy') {
            if (Math.random() < 0.3) {
                this.useRandomItem(game, player);
            }
            return;
        }

        // 普通/困难AI：策略使用
        // 如果自己HP低，使用治疗
        if (player.hp < 40 && player.hasItem('heal')) {
            this.useItem(game, player, 'heal');
            return;
        }

        // 如果金币少，使用彩票或股票
        if (player.gold < 300) {
            if (player.hasItem('lottery')) {
                this.useItem(game, player, 'lottery');
                return;
            }
            if (player.hasItem('stock')) {
                this.useItem(game, player, 'stock');
                return;
            }
        }

        // 攻击型道具使用
        const attackItems = player.items.filter(i => {
            const item = ShopConfig.getItem(i.id);
            return item && item.type === 'attack';
        });

        if (attackItems.length > 0 && (difficulty === 'hard' || Math.random() < 0.6)) {
            const itemData = ShopConfig.getItem(attackItems[0].id);
            this.useAttackItem(game, player, itemData);
        }
    },

    useRandomItem(game, player) {
        const item = player.items[0];
        const itemData = ShopConfig.getItem(item.id);
        if (!itemData) return;

        if (itemData.target === 'self') {
            game.useItem(itemData.id);
        }
    },

    useItem(game, player, itemId) {
        game.useItem(itemId);
    },

    useAttackItem(game, player, itemData) {
        if (itemData.id === 'missile') {
            // 选择对手最高等级地产
            const targets = game.board.tiles.filter(t => 
                t.type === 'property' && t.owner !== null && t.owner !== player.id && t.level > 0
            );
            if (targets.length > 0) {
                targets.sort((a, b) => b.level - a.level);
                game.useItem('missile', targets[0]);
                return;
            }
        } else if (itemData.id === 'earthquake') {
            // 选择对手地产最多的区域
            const groupCounts = {};
            game.board.tiles.forEach(t => {
                if (t.type === 'property' && t.owner !== null && t.owner !== player.id) {
                    groupCounts[t.group] = (groupCounts[t.group] || 0) + 1;
                }
            });
            const bestGroup = Object.keys(groupCounts).sort((a, b) => groupCounts[b] - groupCounts[a])[0];
            if (bestGroup) {
                game.useItem('earthquake', bestGroup);
                return;
            }
        } else if (itemData.id === 'monster') {
            // 选择资产最多的对手
            const targets = game.players.filter(p => p.id !== player.id && !p.eliminated);
            if (targets.length > 0) {
                targets.sort((a, b) => b.totalAsset - a.totalAsset);
                game.useItem('monster', targets[0]);
                return;
            }
        }
    },

    // AI是否购买地产
    shouldBuyProperty(game, player, tile) {
        const difficulty = player.type.split('-')[1];
        
        if (!player.canAfford(tile.price)) return false;

        // 诅咒buff不能购买
        if (player.hasBuff('curse')) return false;

        if (difficulty === 'easy') {
            return Math.random() < 0.7;
        }

        // 普通/困难：策略购买
        // 优先购买能形成垄断的地产
        const groupTiles = game.board.getGroupTiles(tile.group);
        const ownedInGroup = groupTiles.filter(t => t.owner === player.id).length;
        const totalInGroup = groupTiles.length;

        if (ownedInGroup === totalInGroup - 1) {
            return true; // 可以垄断
        }

        // 困难AI更积极
        if (difficulty === 'hard') {
            if (player.gold > tile.price * 1.5) return true;
            if (ownedInGroup > 0) return true;
        }

        // 保留足够资金
        if (player.gold - tile.price < 200) return false;

        return Math.random() < 0.8;
    },

    // AI是否升级地产
    shouldUpgrade(game, player, tile) {
        const difficulty = player.type.split('-')[1];
        const upgradeCost = Math.floor(tile.price * 0.8);

        if (!player.canAfford(upgradeCost)) return false;
        if (tile.level >= 3) return false;

        if (difficulty === 'easy') {
            return Math.random() < 0.4;
        }

        if (player.gold - upgradeCost < 300) return false;

        return Math.random() < 0.7;
    },

    // AI商店购买策略
    shouldBuyItem(game, player, item) {
        const difficulty = player.type.split('-')[1];
        
        if (!player.canAfford(item.price)) return false;

        if (difficulty === 'easy') {
            return Math.random() < 0.5;
        }

        // 优先购买护盾和攻击道具
        if (item.id === 'shield' && player.shield === 0) return true;
        if (item.type === 'attack' && player.gold > item.price + 500) return true;

        if (player.gold - item.price < 300) return false;

        return Math.random() < 0.6;
    }
};
