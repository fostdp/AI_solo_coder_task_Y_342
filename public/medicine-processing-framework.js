class AncientMedicineProcessingFramework {
    constructor(config = {}) {
        this.config = {
            initialGrooveDepth: config.initialGrooveDepth || 10,
            minGrooveDepth: config.minGrooveDepth || 1,
            criticalSpeed: config.criticalSpeed || 2.5,
            gravity: config.gravity || 9.8,
            baseFriction: config.baseFriction || 0.6,
            grooveWearRate: config.grooveWearRate || 0.001,
            initialFineness: config.initialFineness || 100,
            ...config
        };

        this.state = {
            wheelWeight: 10,
            pushPullSpeed: 1.0,
            frictionCoefficient: this.config.baseFriction,
            grooveDepth: this.config.initialGrooveDepth,
            grindingTime: 0,
            totalDistance: 0,
            direction: 1,
            wheelPosition: 0,
            wheelRotation: 0
        };

        this.results = {
            fineness: this.config.initialFineness,
            uniformity: 0,
            grindingForce: 0,
            workDone: 0,
            shearFactor: 1,
            effectiveFriction: this.config.baseFriction,
            isSlipping: false,
            slipRatio: 0,
            sizeDistribution: {
                '>150μm': 100,
                '106-150μm': 0,
                '75-106μm': 0,
                '53-75μm': 0,
                '<53μm': 0
            }
        };

        this.currentHerb = null;
        this.finenessHistory = [];
        this.maxHistoryLength = 200;

        this.HERB_DATABASE = [
            { id: 'danggui', name: '当归', hardness: 0.4, moisture: 0.15, targetFineness: 75, color: '#8B4513', source: '《神农本草经》', category: '根茎类', description: '补血活血，调经止痛' },
            { id: 'huangqi', name: '黄芪', hardness: 0.6, moisture: 0.1, targetFineness: 53, color: '#DAA520', source: '《神农本草经》', category: '根茎类', description: '补气固表，利尿托毒' },
            { id: 'gancao', name: '甘草', hardness: 0.3, moisture: 0.12, targetFineness: 75, color: '#D2B48C', source: '《神农本草经》', category: '根茎类', description: '补脾益气，清热解毒' },
            { id: 'fuling', name: '茯苓', hardness: 0.5, moisture: 0.08, targetFineness: 53, color: '#F5DEB3', source: '《神农本草经》', category: '菌核类', description: '利水渗湿，健脾宁心' },
            { id: 'baishao', name: '白芍', hardness: 0.7, moisture: 0.1, targetFineness: 75, color: '#FAEBD7', source: '《本草经集注》', category: '根茎类', description: '养血柔肝，缓中止痛' },
            { id: 'chuanxiong', name: '川芎', hardness: 0.5, moisture: 0.14, targetFineness: 75, color: '#A0522D', source: '《神农本草经》', category: '根茎类', description: '活血行气，祛风止痛' },
            { id: 'banxia', name: '半夏', hardness: 0.6, moisture: 0.1, targetFineness: 53, color: '#C4A882', source: '《神农本草经》', category: '块茎类', description: '燥湿化痰，降逆止呕' },
            { id: 'chenpi', name: '陈皮', hardness: 0.2, moisture: 0.08, targetFineness: 106, color: '#CD853F', source: '《本草纲目》', category: '果实类', description: '理气健脾，燥湿化痰' },
            { id: 'zhumu', name: '朱砂', hardness: 0.9, moisture: 0.01, targetFineness: 53, color: '#DC143C', source: '《本草纲目》', category: '矿物类', description: '清心镇惊，安神解毒' },
            { id: 'boru', name: '薄荷', hardness: 0.15, moisture: 0.06, targetFineness: 150, color: '#228B22', source: '《新修本草》', category: '全草类', description: '疏散风热，清利头目' }
        ];
    }

    reset() {
        this.state = {
            wheelWeight: 10,
            pushPullSpeed: 1.0,
            frictionCoefficient: this.config.baseFriction,
            grooveDepth: this.config.initialGrooveDepth,
            grindingTime: 0,
            totalDistance: 0,
            direction: 1,
            wheelPosition: 0,
            wheelRotation: 0
        };

        this.results = {
            fineness: this.config.initialFineness,
            uniformity: 0,
            grindingForce: 0,
            workDone: 0,
            shearFactor: 1,
            effectiveFriction: this.config.baseFriction,
            isSlipping: false,
            slipRatio: 0,
            sizeDistribution: {
                '>150μm': 100,
                '106-150μm': 0,
                '75-106μm': 0,
                '53-75μm': 0,
                '<53μm': 0
            }
        };

        this.finenessHistory = [];
    }

    setParameter(key, value) {
        if (key in this.state) {
            this.state[key] = value;
        }
    }

    getParameter(key) {
        return this.state[key];
    }

    selectHerb(herbId) {
        this.currentHerb = this.HERB_DATABASE.find(h => h.id === herbId) || null;
        return this.currentHerb;
    }

    getHerbDatabase() {
        return this.HERB_DATABASE;
    }

    getHerbHardnessFactor() {
        if (!this.currentHerb) return 1;
        return 0.5 + this.currentHerb.hardness;
    }

    getHerbMoistureFactor() {
        if (!this.currentHerb) return 1;
        return 1 + this.currentHerb.moisture * 2;
    }

    calculateShearFactor() {
        const grooveRatio = this.state.grooveDepth / this.config.initialGrooveDepth;
        return 0.3 + 0.7 * grooveRatio;
    }

    calculateSlipEffect() {
        const v = this.state.pushPullSpeed;
        const criticalV = this.config.criticalSpeed;

        if (v <= criticalV) {
            return { isSlipping: false, slipRatio: 0, effectiveFriction: this.state.frictionCoefficient };
        }

        const slipRatio = Math.min(0.7, (v - criticalV) / (criticalV * 2));
        const effectiveFriction = this.state.frictionCoefficient * (1 - slipRatio * 0.7);

        return { isSlipping: true, slipRatio, effectiveFriction };
    }

    calculateGrooveWear(deltaTime) {
        const wearAmount = this.config.grooveWearRate 
            * this.state.wheelWeight 
            * this.state.pushPullSpeed 
            * deltaTime / 1000;
        
        this.state.grooveDepth = Math.max(
            this.config.minGrooveDepth, 
            this.state.grooveDepth - wearAmount
        );

        return wearAmount;
    }

    calculateGrindingPhysics() {
        const w = this.state.wheelWeight;
        const v = this.state.pushPullSpeed;
        const t = this.state.grindingTime;
        const g = this.config.gravity;

        const shearFactor = this.calculateShearFactor();
        const slipEffect = this.calculateSlipEffect();

        const hardnessFactor = this.getHerbHardnessFactor();
        const moistureFactor = this.getHerbMoistureFactor();

        const effectiveSpeed = v * (1 - slipEffect.slipRatio * 0.5);
        const grindingForce = w * g * slipEffect.effectiveFriction * shearFactor;
        const workDone = grindingForce * effectiveSpeed * t * (1 - slipEffect.slipRatio * 0.3) / hardnessFactor;

        const finenessFactor = Math.exp(-0.001 * workDone * moistureFactor);
        const fineness = Math.max(1, this.config.initialFineness * (1 - (1 - finenessFactor) * shearFactor));
        const uniformity = Math.min(100, 100 * (1 - Math.exp(-0.0005 * workDone)) * (1 - slipEffect.slipRatio * 0.3));

        this.results = {
            fineness,
            uniformity,
            grindingForce,
            workDone,
            shearFactor,
            effectiveFriction: slipEffect.effectiveFriction,
            isSlipping: slipEffect.isSlipping,
            slipRatio: slipEffect.slipRatio,
            sizeDistribution: this.calculateSizeDistribution(fineness)
        };

        return this.results;
    }

    calculateSizeDistribution(fineness) {
        const dist = {};

        if (fineness > 150) {
            dist['>150μm'] = Math.min(100, (fineness - 150) / 50 * 100);
            dist['106-150μm'] = Math.max(0, 100 - (fineness - 150) / 50 * 100);
            dist['75-106μm'] = 0;
            dist['53-75μm'] = 0;
            dist['<53μm'] = 0;
        } else if (fineness > 106) {
            const ratio = (fineness - 106) / 44;
            dist['>150μm'] = 0;
            dist['106-150μm'] = 30 + ratio * 70;
            dist['75-106μm'] = 70 - ratio * 70;
            dist['53-75μm'] = 0;
            dist['<53μm'] = 0;
        } else if (fineness > 75) {
            const ratio = (fineness - 75) / 31;
            dist['>150μm'] = 0;
            dist['106-150μm'] = ratio * 30;
            dist['75-106μm'] = 40 + (1 - ratio) * 30;
            dist['53-75μm'] = 60 - ratio * 30;
            dist['<53μm'] = 0;
        } else if (fineness > 53) {
            const ratio = (fineness - 53) / 22;
            dist['>150μm'] = 0;
            dist['106-150μm'] = 0;
            dist['75-106μm'] = ratio * 40;
            dist['53-75μm'] = 40 + (1 - ratio) * 40;
            dist['<53μm'] = 60 - ratio * 40;
        } else {
            const ratio = Math.max(0, (53 - fineness) / 52);
            dist['>150μm'] = 0;
            dist['106-150μm'] = 0;
            dist['75-106μm'] = 0;
            dist['53-75μm'] = (1 - ratio) * 40;
            dist['<53μm'] = 60 + ratio * 40;
        }

        const sum = Object.values(dist).reduce((a, b) => a + b, 0);
        for (const key in dist) {
            dist[key] = Math.round(dist[key] / sum * 100 * 10) / 10;
        }

        return dist;
    }

    recordFinenessHistory() {
        this.finenessHistory.push({
            time: this.state.grindingTime,
            fineness: this.results.fineness,
            uniformity: this.results.uniformity,
            grooveDepth: this.state.grooveDepth,
            shearFactor: this.results.shearFactor
        });

        if (this.finenessHistory.length > this.maxHistoryLength) {
            this.finenessHistory.shift();
        }
    }

    getFinenessHistory() {
        return this.finenessHistory;
    }

    updateGrinding(deltaTime, trackLength, wheelWidth) {
        if (deltaTime <= 0) return;

        this.state.grindingTime += deltaTime / 1000;

        this.calculateGrooveWear(deltaTime);

        const effectiveSpeed = this.state.pushPullSpeed * (1 - this.results.slipRatio * 0.5);
        const moveSpeed = effectiveSpeed * 100;
        const moveAmount = this.state.direction * moveSpeed * deltaTime / 1000;

        this.state.wheelPosition += moveAmount;
        this.state.totalDistance += Math.abs(moveAmount);

        const maxPos = trackLength - wheelWidth / 2 - 20;
        const minPos = wheelWidth / 2 + 20;

        if (this.state.wheelPosition >= maxPos) {
            this.state.wheelPosition = maxPos;
            this.state.direction = -1;
        } else if (this.state.wheelPosition <= minPos) {
            this.state.wheelPosition = minPos;
            this.state.direction = 1;
        }

        const wheelRadius = 60;
        const angularVelocity = (effectiveSpeed * this.state.direction) / (wheelRadius / 100);
        this.state.wheelRotation += angularVelocity * deltaTime / 1000;

        this.calculateGrindingPhysics();

        if (this.finenessHistory.length === 0 || 
            this.state.grindingTime - this.finenessHistory[this.finenessHistory.length - 1].time >= 0.2) {
            this.recordFinenessHistory();
        }

        return this.results;
    }

    getSnapshotData() {
        return {
            state: { ...this.state },
            results: {
                ...this.results,
                sizeDistribution: { ...this.results.sizeDistribution }
            },
            currentHerb: this.currentHerb ? { ...this.currentHerb } : null,
            finenessHistory: [...this.finenessHistory],
            timestamp: Date.now()
        };
    }

    getProcessingQualityMetrics() {
        const finenessScore = Math.max(0, 100 - this.results.fineness);
        const uniformityScore = this.results.uniformity;
        const efficiencyScore = Math.max(0, 100 - this.results.slipRatio * 100);
        const wearScore = (this.state.grooveDepth / this.config.initialGrooveDepth) * 100;

        let herbScore = 0;
        if (this.currentHerb && this.results.fineness <= this.currentHerb.targetFineness) {
            herbScore = 100;
        } else if (this.currentHerb) {
            const diff = this.results.fineness - this.currentHerb.targetFineness;
            herbScore = Math.max(0, 100 - diff);
        }

        const overallScore = (finenessScore * 0.25 + uniformityScore * 0.25 + efficiencyScore * 0.15 + wearScore * 0.1 + herbScore * 0.25);

        return {
            finenessScore: Math.round(finenessScore * 10) / 10,
            uniformityScore: Math.round(uniformityScore * 10) / 10,
            efficiencyScore: Math.round(efficiencyScore * 10) / 10,
            wearScore: Math.round(wearScore * 10) / 10,
            herbScore: Math.round(herbScore * 10) / 10,
            overallScore: Math.round(overallScore * 10) / 10,
            grade: this.getQualityGrade(overallScore)
        };
    }

    getQualityGrade(score) {
        if (score >= 90) return { grade: '极品', color: '#ffd700' };
        if (score >= 80) return { grade: '上品', color: '#c0c0c0' };
        if (score >= 70) return { grade: '中品', color: '#cd7f32' };
        if (score >= 60) return { grade: '下品', color: '#8b4513' };
        return { grade: '不合格', color: '#666666' };
    }

    getTraditionalMedicineAdvice() {
        const advice = [];

        if (this.results.isSlipping) {
            advice.push({
                type: 'warning',
                title: '速度过快',
                content: '《雷公炮炙论》云："凡碾药，欲缓不欲速，速则药力不全"。建议降低速度以提高研磨质量。'
            });
        }

        if (this.state.grooveDepth < this.config.initialGrooveDepth * 0.5) {
            advice.push({
                type: 'warning',
                title: '沟槽磨损',
                content: '药碾沟槽已磨损严重，《本草纲目》记载："药碾用久槽浅，宜修治之"。建议修复沟槽。'
            });
        }

        if (this.currentHerb && this.results.fineness > this.currentHerb.targetFineness && this.state.grindingTime > 5) {
            advice.push({
                type: 'info',
                title: '未达目标细度',
                content: `${this.currentHerb.name}目标细度${this.currentHerb.targetFineness}μm，${this.currentHerb.source}载："${this.currentHerb.description}"。当前细度${this.results.fineness.toFixed(1)}μm，继续研磨。`
            });
        }

        if (this.state.wheelWeight < 10 && this.results.fineness > 50) {
            advice.push({
                type: 'info',
                title: '重量不足',
                content: '对于坚硬药材，《炮炙大法》建议："碾石宜重，重则药力易出"。可考虑增加碾轮重量。'
            });
        }

        if (this.currentHerb && this.results.fineness <= this.currentHerb.targetFineness && this.results.uniformity > 70) {
            advice.push({
                type: 'success',
                title: '炮制精良',
                content: `${this.currentHerb.name}已达目标细度（${this.currentHerb.targetFineness}μm），符合${this.currentHerb.source}标准，可入药矣！`
            });
        } else if (this.results.fineness < 20 && this.results.uniformity > 80) {
            advice.push({
                type: 'success',
                title: '炮制精良',
                content: '药粉细度均匀，符合《太平惠民和剂局方》"细如面，白如霜"的标准，可入药矣！'
            });
        }

        return advice;
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = AncientMedicineProcessingFramework;
}
