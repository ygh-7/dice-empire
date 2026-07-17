class Board {
    constructor(canvasId, tileCount = 28, game = null) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.tileCount = tileCount;
        this.tiles = [];
        this.players = [];
        this.game = game;
        this.centerX = 0;
        this.centerY = 0;
        this.radius = 0;
        this.tileSize = 50;

        this.initTiles();
        this.resize();

        window.addEventListener('resize', () => this.resize());
    }

    initTiles() {
        // 地产组定义
        const groups = {
            restaurant: { color: '#ff6b6b', basePrice: 200, baseRent: 50, type: 'property', name: '餐厅', icon: '🍜', shape: 'building' },
            shop: { color: '#4ecdc4', basePrice: 250, baseRent: 60, type: 'property', name: '商店', icon: '🛒', shape: 'shop' },
            hotel: { color: '#45b7d1', basePrice: 300, baseRent: 80, type: 'property', name: '旅馆', icon: '🏨', shape: 'tower' },
            tech: { color: '#96ceb4', basePrice: 350, baseRent: 100, type: 'property', name: '科技', icon: '💻', shape: 'modern' },
            hot_spring: { color: '#feca57', basePrice: 400, baseRent: 120, type: 'property', name: '温泉', icon: '♨️', shape: 'round' },
            bank: { color: '#ff9ff3', basePrice: 500, baseRent: 150, type: 'property', name: '银行', icon: '🏦', shape: 'bank' }
        };

        // 特殊格子
        const specialTiles = [
            { id: 0, type: 'start', name: '起点', color: '#2ed573', icon: '🏁', shape: 'special' },
            { id: 7, type: 'buff', name: 'Buff', color: '#a29bfe', icon: '✨', shape: 'special' },
            { id: 14, type: 'shop', name: '商店', color: '#fd79a8', icon: '🏪', shape: 'special' },
            { id: 21, type: 'buff', name: 'Buff', color: '#a29bfe', icon: '✨', shape: 'special' },
            { id: 24, type: 'tax', name: '税务', color: '#e17055', icon: '🏛️', shape: 'special' }
        ];

        // 地产分布（仅非特殊格子，共23个）
        const propertyDistribution = [
            'restaurant', 'restaurant', 'shop', 'shop', 'hotel',
            'restaurant', 'hotel', 'tech', 'tech', 'shop',
            'hotel', 'shop', 'hot_spring', 'tech', 'bank',
            'hotel', 'restaurant', 'tech', 'bank', 'shop',
            'hot_spring', 'bank', 'tech'
        ];

        // 生成格子
        const groupCounters = {};
        let propertyIndex = 0;
        for (let i = 0; i < this.tileCount; i++) {
            const special = specialTiles.find(t => t.id === i);
            if (special) {
                this.tiles.push({
                    ...special,
                    owner: null,
                    level: 0,
                    price: 0,
                    rent: 0,
                    group: 'special',
                    originalPrice: 0,
                    originalRent: 0
                });
            } else {
                const groupKey = propertyDistribution[propertyIndex] || 'restaurant';
                propertyIndex++;
                const group = groups[groupKey];
                if (!group) {
                    console.error(`未知地产类型: ${groupKey}，使用默认值 restaurant`);
                    continue;
                }
                groupCounters[groupKey] = (groupCounters[groupKey] || 0) + 1;
                
                this.tiles.push({
                    id: i,
                    type: group.type,
                    name: `${group.name}${groupCounters[groupKey]}`,
                    group: groupKey,
                    color: group.color,
                    icon: group.icon,
                    shape: group.shape,
                    owner: null,
                    level: 1,
                    price: group.basePrice,
                    rent: group.baseRent,
                    originalPrice: group.basePrice,
                    originalRent: group.baseRent
                });
            }
        }
    }

    resize() {
        const wrapper = this.canvas.parentElement;
        let width = wrapper.clientWidth;
        let height = wrapper.clientHeight;

        // 如果容器还没有尺寸，使用窗口大小或默认值
        if (width === 0 || height === 0) {
            width = window.innerWidth || 800;
            height = window.innerHeight || 600;
            // 扣除两侧面板和顶部栏的估算尺寸
            width = Math.max(400, width - 560);
            height = Math.max(400, height - 80);
        }

        const size = Math.min(width, height);
        
        if (size > 0) {
            this.canvas.width = size * 2; // 高清渲染
            this.canvas.height = size * 2;
            this.canvas.style.width = size + 'px';
            this.canvas.style.height = size + 'px';
            this.ctx.setTransform(2, 0, 0, 2, 0, 0);

            this.centerX = size / 2;
            this.centerY = size / 2;
            this.radius = size * 0.43;
            // 根据圆周自动计算地块大小，保证地块间有间隙
            const circumference = 2 * Math.PI * this.radius;
            this.tileSize = Math.min(72, Math.max(55, circumference / this.tileCount - 10));

            this.draw();
        }
    }

    getTilePosition(index) {
        const angle = (index / this.tileCount) * Math.PI * 2 - Math.PI / 2;
        return {
            x: this.centerX + Math.cos(angle) * this.radius,
            y: this.centerY + Math.sin(angle) * this.radius,
            angle: angle
        };
    }

    draw() {
        const ctx = this.ctx;
        const size = this.canvas.width;

        // 尺寸检查
        if (!size || size <= 0) {
            console.warn('Canvas尺寸无效，跳过绘制');
            return;
        }

        // 清空画布
        ctx.clearRect(0, 0, size, size);

        // 绘制背景圆环
        ctx.beginPath();
        ctx.arc(this.centerX, this.centerY, this.radius + this.tileSize / 2 + 5, 0, Math.PI * 2);
        ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--border').trim();
        ctx.lineWidth = 3;
        ctx.stroke();

        // 绘制中心装饰
        const theme = document.documentElement.getAttribute('data-theme') || 'cyber';
        ctx.beginPath();
        ctx.arc(this.centerX, this.centerY, this.radius * 0.3, 0, Math.PI * 2);
        const gradient = ctx.createRadialGradient(
            this.centerX, this.centerY, 0,
            this.centerX, this.centerY, this.radius * 0.3
        );
        if (theme === 'ancient') {
            gradient.addColorStop(0, 'rgba(212, 165, 116, 0.3)');
            gradient.addColorStop(1, 'rgba(212, 165, 116, 0.05)');
        } else {
            gradient.addColorStop(0, 'rgba(0, 240, 255, 0.3)');
            gradient.addColorStop(1, 'rgba(0, 240, 255, 0.05)');
        }
        ctx.fillStyle = gradient;
        ctx.fill();

        // 绘制地块
        this.tiles.forEach((tile, i) => {
            this.drawTile(tile, i);
        });

        // 绘制玩家棋子
        this.drawPlayers();
    }

    drawTile(tile, index) {
        const pos = this.getTilePosition(index);
        const ctx = this.ctx;
        const w = this.tileSize;
        const h = this.tileSize * 1.5;
        const halfW = w / 2;
        const halfH = h / 2;

        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.rotate(pos.angle + Math.PI / 2);

        // 建筑形状路径
        this.drawBuildingShape(ctx, tile, -halfW, -halfH, w, h);

        // 保存路径用于 clip
        ctx.save();
        ctx.clip();

        // 填充建筑底色
        ctx.fillStyle = this.getTileColor(tile);
        ctx.fill();

        // 顶部高光（限制在建筑内）
        const gradient = ctx.createLinearGradient(0, -halfH, 0, halfH * 0.5);
        gradient.addColorStop(0, 'rgba(255,255,255,0.25)');
        gradient.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(-halfW, -halfH, w, h * 0.5);

        // 图标
        if (tile.icon) {
            ctx.font = `${Math.max(22, this.tileSize * 0.55)}px Arial`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(tile.icon, 0, -halfH * 0.25);
        }

        // 地块名称
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${Math.max(13, this.tileSize / 3.5)}px Microsoft YaHei`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,0.8)';
        ctx.shadowBlur = 2;
        ctx.fillText(tile.name, 0, halfH * 0.1);
        ctx.shadowBlur = 0;

        // 价格/租金
        if (tile.type === 'property') {
            ctx.font = `bold ${Math.max(12, this.tileSize / 4.5)}px Microsoft YaHei`;
            ctx.fillStyle = '#ffd700';
            ctx.fillText(`${tile.price}G`, 0, halfH * 0.45);
            ctx.font = `${Math.max(10, this.tileSize / 5.5)}px Microsoft YaHei`;
            ctx.fillStyle = '#f0f0f0';
            ctx.fillText(`Lv${tile.level} · 租${tile.rent}`, 0, halfH * 0.72);
        }

        ctx.restore(); // 恢复 clip 前状态

        // 描边（在建筑形状外）
        ctx.strokeStyle = tile.owner !== null ? this.getPlayerColor(tile.owner) : 'rgba(255,255,255,0.4)';
        ctx.lineWidth = tile.owner !== null ? 3 : 1.5;
        ctx.stroke();

        // 所有者标记 - 顶部圆点
        if (tile.owner !== null && tile.type === 'property') {
            const ownerColor = this.getPlayerColor(tile.owner);
            ctx.fillStyle = ownerColor;
            ctx.beginPath();
            ctx.arc(0, -halfH - 8, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.stroke();
        }

        // 等级显示 - 底部金色圆点
        if (tile.level > 1) {
            ctx.fillStyle = '#ffd700';
            const dotY = halfH + 10;
            for (let i = 0; i < tile.level - 1; i++) {
                ctx.beginPath();
                ctx.arc((i - (tile.level - 2) / 2) * 12, dotY, 4, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        ctx.restore();
    }

    drawBuildingShape(ctx, tile, x, y, w, h) {
        const shape = tile.shape || 'building';
        
        switch (shape) {
            case 'round': // 温泉 - 圆柱形
                ctx.beginPath();
                ctx.ellipse(x + w/2, y + h/2, w/2 - 2, h/2 - 2, 0, 0, Math.PI * 2);
                break;
            case 'tower': // 旅馆 - 高楼
                ctx.beginPath();
                ctx.moveTo(x + w/2, y);
                ctx.lineTo(x + w - 5, y + h * 0.15);
                ctx.lineTo(x + w - 5, y + h);
                ctx.lineTo(x + 5, y + h);
                ctx.lineTo(x + 5, y + h * 0.15);
                ctx.closePath();
                break;
            case 'bank': // 银行 - 带柱子
                ctx.beginPath();
                ctx.moveTo(x, y + h * 0.25);
                ctx.lineTo(x + w/2, y);
                ctx.lineTo(x + w, y + h * 0.25);
                ctx.lineTo(x + w, y + h);
                ctx.lineTo(x, y + h);
                ctx.closePath();
                break;
            case 'shop': // 商店 - 带遮阳篷
                ctx.beginPath();
                ctx.moveTo(x, y + h * 0.2);
                ctx.lineTo(x + w, y + h * 0.2);
                ctx.lineTo(x + w, y + h);
                ctx.lineTo(x, y + h);
                ctx.closePath();
                // 遮阳篷高光
                ctx.moveTo(x, y + h * 0.2);
                ctx.lineTo(x + w, y + h * 0.2);
                ctx.lineTo(x + w - 5, y + h * 0.05);
                ctx.lineTo(x + 5, y + h * 0.05);
                ctx.closePath();
                break;
            case 'modern': // 科技公司 - 现代建筑
                ctx.beginPath();
                ctx.moveTo(x + w * 0.15, y + h);
                ctx.lineTo(x + w * 0.15, y + h * 0.2);
                ctx.lineTo(x + w * 0.5, y);
                ctx.lineTo(x + w * 0.85, y + h * 0.2);
                ctx.lineTo(x + w * 0.85, y + h);
                ctx.closePath();
                break;
            case 'special': // 特殊格子 - 六边形
                ctx.beginPath();
                for (let i = 0; i < 6; i++) {
                    const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
                    const px = x + w/2 + Math.cos(angle) * (w/2 - 2);
                    const py = y + h/2 + Math.sin(angle) * (h/2 - 2);
                    if (i === 0) ctx.moveTo(px, py);
                    else ctx.lineTo(px, py);
                }
                ctx.closePath();
                break;
            case 'building':
            default: // 餐厅等 - 带屋顶的矩形建筑
                ctx.beginPath();
                ctx.moveTo(x, y + h * 0.18);
                ctx.lineTo(x + w/2, y);
                ctx.lineTo(x + w, y + h * 0.18);
                ctx.lineTo(x + w, y + h);
                ctx.lineTo(x, y + h);
                ctx.closePath();
                break;
        }
    }

    drawPlayers() {
        if (!this.players || this.players.length === 0) return;

        this.players.forEach((player, i) => {
            if (player.eliminated) return;
            const pos = this.getTilePosition(player.position);
            const offset = this.getPlayerOffset(i);
            
            this.ctx.save();
            this.ctx.translate(pos.x + offset.x, pos.y + offset.y);
            
            // 棋子光晕
            this.ctx.beginPath();
            this.ctx.arc(0, 0, 14, 0, Math.PI * 2);
            this.ctx.fillStyle = player.color + '40';
            this.ctx.fill();

            // 棋子
            this.ctx.beginPath();
            this.ctx.arc(0, 0, 10, 0, Math.PI * 2);
            this.ctx.fillStyle = player.color;
            this.ctx.fill();
            this.ctx.strokeStyle = '#ffffff';
            this.ctx.lineWidth = 2;
            this.ctx.stroke();

            // 玩家编号
            this.ctx.fillStyle = '#ffffff';
            this.ctx.font = 'bold 10px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            this.ctx.fillText((player.id + 1).toString(), 0, 0);

            this.ctx.restore();
        });
    }

    getPlayerOffset(index) {
        const offsets = [
            { x: -12, y: -12 },
            { x: 12, y: -12 },
            { x: -12, y: 12 },
            { x: 12, y: 12 }
        ];
        return offsets[index] || { x: 0, y: 0 };
    }

    getTileColor(tile) {
        if (tile.type === 'start') return 'rgba(46, 213, 115, 0.6)';
        if (tile.type === 'buff') return 'rgba(162, 155, 254, 0.6)';
        if (tile.type === 'shop') return 'rgba(253, 121, 168, 0.6)';
        if (tile.type === 'tax') return 'rgba(225, 112, 85, 0.6)';
        
        // 未拥有地产
        if (tile.owner === null) {
            return tile.color + '40';
        }
        
        // 已拥有地产
        return tile.color + '99';
    }

    getPlayerColor(playerId) {
        const player = this.players.find(p => p.id === playerId);
        return player ? player.color : '#ffffff';
    }

    roundRect(ctx, x, y, width, height, radius) {
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.lineTo(x + width - radius, y);
        ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
        ctx.lineTo(x + width, y + height - radius);
        ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
        ctx.lineTo(x + radius, y + height);
        ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
        ctx.lineTo(x, y + radius);
        ctx.quadraticCurveTo(x, y, x + radius, y);
        ctx.closePath();
    }

    // 获取某组地产
    getGroupTiles(group) {
        return this.tiles.filter(t => t.group === group);
    }

    // 检查是否形成垄断 (拥有同色全部地产)
    isMonopoly(playerId, group) {
        const groupTiles = this.getGroupTiles(group);
        if (groupTiles.length === 0) return false;
        return groupTiles.every(t => t.owner === playerId);
    }

    // 合成升级：3个同组Lv1 -> Lv2, 3个同组Lv2 -> Lv3
    checkMerge(player) {
        const groups = {};
        this.tiles.forEach(tile => {
            if (tile.owner === player.id && tile.type === 'property') {
                if (!groups[tile.group]) groups[tile.group] = [];
                groups[tile.group].push(tile);
            }
        });

        let merged = false;
        for (const group in groups) {
            const tiles = groups[group];
            // 检查Lv1->Lv2
            const lv1Tiles = tiles.filter(t => t.level === 1);
            while (lv1Tiles.length >= 3) {
                const toMerge = lv1Tiles.splice(0, 3);
                const target = toMerge[0];
                target.level = 2;
                target.rent = Math.floor(target.originalRent * 2);
                target.price = Math.floor(target.originalPrice * 2);
                
                // 其余两个重置为未拥有（合成消耗）
                toMerge[1].owner = null;
                toMerge[1].level = 1;
                toMerge[1].rent = toMerge[1].originalRent;
                toMerge[1].price = toMerge[1].originalPrice;
                toMerge[2].owner = null;
                toMerge[2].level = 1;
                toMerge[2].rent = toMerge[2].originalRent;
                toMerge[2].price = toMerge[2].originalPrice;
                
                player.properties = player.properties.filter(id => id !== toMerge[1].id && id !== toMerge[2].id);
                
                // 商业浪潮：周围地产租金+50%一回合
                this.applyCommercialWave(target);
                merged = true;
            }

            // 检查Lv2->Lv3
            const lv2Tiles = tiles.filter(t => t.level === 2);
            while (lv2Tiles.length >= 3) {
                const toMerge = lv2Tiles.splice(0, 3);
                const target = toMerge[0];
                target.level = 3;
                target.rent = Math.floor(target.originalRent * 4);
                target.price = Math.floor(target.originalPrice * 4);
                
                toMerge[1].owner = null;
                toMerge[1].level = 1;
                toMerge[1].rent = toMerge[1].originalRent;
                toMerge[1].price = toMerge[1].originalPrice;
                toMerge[2].owner = null;
                toMerge[2].level = 1;
                toMerge[2].rent = toMerge[2].originalRent;
                toMerge[2].price = toMerge[2].originalPrice;
                
                player.properties = player.properties.filter(id => id !== toMerge[1].id && id !== toMerge[2].id);
                
                this.applyCommercialWave(target);
                merged = true;
            }
        }

        return merged;
    }

    applyCommercialWave(centerTile) {
        // 周围3个地块租金+50%一回合
        const centerId = centerTile.id;
        for (let i = -1; i <= 1; i++) {
            const idx = (centerId + i + this.tileCount) % this.tileCount;
            const tile = this.tiles[idx];
            if (tile.type === 'property' && tile.owner !== null) {
                const owner = this.game && this.game.players.find(p => p.id === tile.owner);
                if (owner) {
                    owner.addBuff('rent_boost', 1, 1.5);
                }
            }
        }
    }

    // 季节效果应用
    applySeason(season) {
        const config = SeasonConfig[season];
        if (!config) return;

        this.tiles.forEach(tile => {
            if (tile.type === 'property') {
                if (config.effect === 'property_discount') {
                    tile.price = Math.floor(tile.originalPrice * config.value);
                } else {
                    tile.price = tile.originalPrice;
                }
            }
        });
    }

    // 计算租金 (考虑季节和buff)
    calculateRent(tile, season) {
        let rent = tile.rent;
        
        // 冬季严寒：未升级地产冻结，无法收租
        if (season === 4 && tile.level <= 1) {
            return 0;
        }

        // 垄断加成
        const owner = window.game.players.find(p => p.id === tile.owner);
        if (owner && this.isMonopoly(tile.owner, tile.group)) {
            rent = Math.floor(rent * 1.5);
        }

        return rent;
    }
}
