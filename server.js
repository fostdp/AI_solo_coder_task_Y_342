const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3088;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const DATA_FILE = path.join(__dirname, 'data.json');

function readData() {
    try {
        if (fs.existsSync(DATA_FILE)) {
            const data = fs.readFileSync(DATA_FILE, 'utf8');
            return JSON.parse(data);
        }
    } catch (err) {
        console.error('读取数据文件失败:', err);
    }
    return { params: [], snapshots: [], processingRecords: [] };
}

function writeData(data) {
    try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
        return true;
    } catch (err) {
        console.error('写入数据文件失败:', err);
        return false;
    }
}

function generateId() {
    return Date.now() + Math.random().toString(36).substr(2, 9);
}

function getCurrentTime() {
    return new Date().toISOString();
}

app.get('/api/params', (req, res) => {
    try {
        const data = readData();
        const params = data.params.sort((a, b) => 
            new Date(b.created_at) - new Date(a.created_at)
        );
        res.json(params);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/params/:id', (req, res) => {
    try {
        const data = readData();
        const param = data.params.find(p => p.id == req.params.id);
        if (!param) {
            return res.status(404).json({ error: '工艺参数不存在' });
        }
        res.json(param);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/params', (req, res) => {
    try {
        const { name, wheel_weight, push_pull_speed, friction_coefficient, initial_groove_depth } = req.body;
        if (!name || wheel_weight === undefined || push_pull_speed === undefined) {
            return res.status(400).json({ error: '缺少必要参数' });
        }
        
        const data = readData();
        const newParam = {
            id: generateId(),
            name,
            wheel_weight: parseFloat(wheel_weight),
            push_pull_speed: parseFloat(push_pull_speed),
            friction_coefficient: parseFloat(friction_coefficient) || 0.6,
            initial_groove_depth: parseFloat(initial_groove_depth) || 10,
            created_at: getCurrentTime()
        };
        
        data.params.push(newParam);
        writeData(data);
        
        res.json(newParam);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/params/:id', (req, res) => {
    try {
        const { name, wheel_weight, push_pull_speed, friction_coefficient, initial_groove_depth } = req.body;
        const data = readData();
        const index = data.params.findIndex(p => p.id == req.params.id);
        
        if (index === -1) {
            return res.status(404).json({ error: '工艺参数不存在' });
        }
        
        const existing = data.params[index];
        const updated = {
            ...existing,
            name: name || existing.name,
            wheel_weight: wheel_weight !== undefined ? parseFloat(wheel_weight) : existing.wheel_weight,
            push_pull_speed: push_pull_speed !== undefined ? parseFloat(push_pull_speed) : existing.push_pull_speed,
            friction_coefficient: friction_coefficient !== undefined ? parseFloat(friction_coefficient) : existing.friction_coefficient,
            initial_groove_depth: initial_groove_depth !== undefined ? parseFloat(initial_groove_depth) : existing.initial_groove_depth,
            updated_at: getCurrentTime()
        };
        
        data.params[index] = updated;
        writeData(data);
        
        res.json(updated);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/params/:id', (req, res) => {
    try {
        const data = readData();
        const index = data.params.findIndex(p => p.id == req.params.id);
        
        if (index === -1) {
            return res.status(404).json({ error: '工艺参数不存在' });
        }
        
        data.params.splice(index, 1);
        writeData(data);
        
        res.json({ message: '删除成功' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/snapshots', (req, res) => {
    try {
        const data = readData();
        const snapshots = data.snapshots
            .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
            .map(s => {
                const param = data.params.find(p => p.id == s.params_id);
                return {
                    ...s,
                    params_name: param ? param.name : null,
                    wheel_weight: param ? param.wheel_weight : null,
                    push_pull_speed: param ? param.push_pull_speed : null
                };
            });
        res.json(snapshots);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/snapshots/:id', (req, res) => {
    try {
        const data = readData();
        const snapshot = data.snapshots.find(s => s.id == req.params.id);
        if (!snapshot) {
            return res.status(404).json({ error: '快照不存在' });
        }
        
        const param = data.params.find(p => p.id == snapshot.params_id);
        const result = {
            ...snapshot,
            params_name: param ? param.name : null,
            wheel_weight: param ? param.wheel_weight : null,
            push_pull_speed: param ? param.push_pull_speed : null
        };
        
        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/snapshots', (req, res) => {
    try {
        const { 
            params_id, 
            fineness, 
            uniformity, 
            grinding_time, 
            powder_image,
            size_distribution,
            groove_depth,
            grinding_force,
            work_done,
            shear_factor,
            slip_ratio,
            quality_metrics,
            processing_state
        } = req.body;
        
        if (fineness === undefined || uniformity === undefined || grinding_time === undefined) {
            return res.status(400).json({ error: '缺少必要参数' });
        }
        
        const data = readData();
        const newSnapshot = {
            id: generateId(),
            params_id: params_id || null,
            fineness: parseFloat(fineness),
            uniformity: parseFloat(uniformity),
            grinding_time: parseFloat(grinding_time),
            powder_image: powder_image || null,
            size_distribution: size_distribution || null,
            groove_depth: groove_depth !== undefined ? parseFloat(groove_depth) : null,
            grinding_force: grinding_force !== undefined ? parseFloat(grinding_force) : null,
            work_done: work_done !== undefined ? parseFloat(work_done) : null,
            shear_factor: shear_factor !== undefined ? parseFloat(shear_factor) : null,
            slip_ratio: slip_ratio !== undefined ? parseFloat(slip_ratio) : null,
            quality_metrics: quality_metrics || null,
            processing_state: processing_state || null,
            created_at: getCurrentTime()
        };
        
        data.snapshots.push(newSnapshot);
        writeData(data);
        
        res.json(newSnapshot);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/snapshots/:id', (req, res) => {
    try {
        const data = readData();
        const index = data.snapshots.findIndex(s => s.id == req.params.id);
        
        if (index === -1) {
            return res.status(404).json({ error: '快照不存在' });
        }
        
        data.snapshots.splice(index, 1);
        writeData(data);
        
        res.json({ message: '删除成功' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/processing-records', (req, res) => {
    try {
        const { 
            params_id, 
            start_time, 
            end_time,
            initial_groove_depth,
            final_groove_depth,
            initial_fineness,
            final_fineness,
            size_distribution_history,
            total_distance,
            quality_metrics
        } = req.body;
        
        const data = readData();
        const record = {
            id: generateId(),
            params_id: params_id || null,
            start_time: start_time || getCurrentTime(),
            end_time: end_time || getCurrentTime(),
            initial_groove_depth: initial_groove_depth !== undefined ? parseFloat(initial_groove_depth) : null,
            final_groove_depth: final_groove_depth !== undefined ? parseFloat(final_groove_depth) : null,
            initial_fineness: initial_fineness !== undefined ? parseFloat(initial_fineness) : null,
            final_fineness: final_fineness !== undefined ? parseFloat(final_fineness) : null,
            size_distribution_history: size_distribution_history || [],
            total_distance: total_distance !== undefined ? parseFloat(total_distance) : null,
            quality_metrics: quality_metrics || null,
            created_at: getCurrentTime()
        };
        
        if (!data.processingRecords) {
            data.processingRecords = [];
        }
        data.processingRecords.push(record);
        writeData(data);
        
        res.json(record);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/processing-records', (req, res) => {
    try {
        const data = readData();
        const records = (data.processingRecords || [])
            .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        res.json(records);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/calculate', (req, res) => {
    try {
        const { 
            wheel_weight, 
            push_pull_speed, 
            friction_coefficient, 
            grinding_time, 
            initial_fineness,
            groove_depth,
            initial_groove_depth
        } = req.query;
        
        const w = parseFloat(wheel_weight) || 10;
        const v = parseFloat(push_pull_speed) || 1;
        const f = parseFloat(friction_coefficient) || 0.6;
        const t = parseFloat(grinding_time) || 0;
        const initialF = parseFloat(initial_fineness) || 100;
        const gd = parseFloat(groove_depth) || 10;
        const igd = parseFloat(initial_groove_depth) || 10;

        const grooveRatio = gd / igd;
        const shearFactor = 0.3 + 0.7 * grooveRatio;

        const criticalSpeed = 2.5;
        let effectiveFriction = f;
        let slipRatio = 0;
        let isSlipping = false;

        if (v > criticalSpeed) {
            isSlipping = true;
            slipRatio = Math.min(0.7, (v - criticalSpeed) / (criticalSpeed * 2));
            effectiveFriction = f * (1 - slipRatio * 0.7);
        }

        const effectiveSpeed = v * (1 - slipRatio * 0.5);
        const grindingForce = w * 9.8 * effectiveFriction * shearFactor;
        const workDone = grindingForce * effectiveSpeed * t * (1 - slipRatio * 0.3);
        const finenessFactor = Math.exp(-0.001 * workDone);
        const fineness = Math.max(1, initialF * (1 - (1 - finenessFactor) * shearFactor));
        const uniformity = Math.min(100, 100 * (1 - Math.exp(-0.0005 * workDone)) * (1 - slipRatio * 0.3));

        const sizeDistribution = calculateSizeDistribution(fineness);

        res.json({
            fineness: Math.round(fineness * 100) / 100,
            uniformity: Math.round(uniformity * 100) / 100,
            grinding_force: Math.round(grindingForce * 100) / 100,
            work_done: Math.round(workDone * 100) / 100,
            shear_factor: Math.round(shearFactor * 1000) / 1000,
            effective_friction: Math.round(effectiveFriction * 1000) / 1000,
            slip_ratio: Math.round(slipRatio * 1000) / 1000,
            is_slipping: isSlipping,
            size_distribution: sizeDistribution
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

function calculateSizeDistribution(fineness) {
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

app.get('/api/groove-depth-analysis', (req, res) => {
    try {
        const { initial_depth, wear_time, weight, speed } = req.query;
        
        const id = parseFloat(initial_depth) || 10;
        const wt = parseFloat(wear_time) || 0;
        const w = parseFloat(weight) || 10;
        const v = parseFloat(speed) || 1;
        
        const wearRate = 0.001 * w * v;
        const currentDepth = Math.max(1, id - wearRate * wt);
        const depthRatio = currentDepth / id;
        const shearFactor = 0.3 + 0.7 * depthRatio;
        const efficiencyLoss = (1 - shearFactor) * 100;
        
        res.json({
            initial_depth: id,
            current_depth: Math.round(currentDepth * 100) / 100,
            wear_rate: Math.round(wearRate * 10000) / 10000,
            depth_ratio: Math.round(depthRatio * 1000) / 1000,
            shear_factor: Math.round(shearFactor * 1000) / 1000,
            efficiency_loss: Math.round(efficiencyLoss * 10) / 10,
            recommended_maintenance: currentDepth < id * 0.5
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

const HERB_DATABASE = [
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

app.get('/api/herbs', (req, res) => {
    try {
        const { category, search } = req.query;
        let herbs = [...HERB_DATABASE];
        
        if (category) {
            herbs = herbs.filter(h => h.category === category);
        }
        if (search) {
            const s = search.toLowerCase();
            herbs = herbs.filter(h => 
                h.name.includes(s) || 
                h.description.includes(s) ||
                h.category.includes(s)
            );
        }
        
        res.json(herbs);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/herbs/:id', (req, res) => {
    try {
        const herb = HERB_DATABASE.find(h => h.id === req.params.id);
        if (!herb) {
            return res.status(404).json({ error: '药材不存在' });
        }
        res.json(herb);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/herbs-categories', (req, res) => {
    try {
        const categories = [...new Set(HERB_DATABASE.map(h => h.category))];
        res.json(categories);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/fineness-analysis', (req, res) => {
    try {
        const data = readData();
        const snapshots = data.snapshots || [];
        
        if (snapshots.length === 0) {
            return res.json({ 
                total_snapshots: 0, 
                message: '暂无快照数据可供分析' 
            });
        }
        
        const herbGroups = {};
        snapshots.forEach(s => {
            const herbName = s.herb_info?.name || '未指定';
            if (!herbGroups[herbName]) {
                herbGroups[herbName] = [];
            }
            herbGroups[herbName].push(s);
        });
        
        const herbAnalysis = {};
        for (const [name, items] of Object.entries(herbGroups)) {
            const finenessValues = items.map(s => s.fineness);
            const uniformityValues = items.map(s => s.uniformity);
            const targetReached = items.filter(s => s.herb_info?.targetFineness && s.fineness <= s.herb_info.targetFineness);
            
            herbAnalysis[name] = {
                count: items.length,
                avg_fineness: finenessValues.reduce((a, b) => a + b, 0) / finenessValues.length,
                min_fineness: Math.min(...finenessValues),
                max_fineness: Math.max(...finenessValues),
                avg_uniformity: uniformityValues.reduce((a, b) => a + b, 0) / uniformityValues.length,
                target_achieved_count: targetReached.length,
                target_achieved_rate: items.length > 0 ? (targetReached.length / items.length * 100) : 0
            };
        }
        
        const grooveCorrelation = snapshots
            .filter(s => s.groove_depth !== null && s.groove_depth !== undefined)
            .map(s => ({ groove: s.groove_depth, fineness: s.fineness }))
            .sort((a, b) => a.groove - b.groove);
        
        res.json({
            total_snapshots: snapshots.length,
            herb_analysis: herbAnalysis,
            groove_fineness_correlation: grooveCorrelation,
            best_result: snapshots.reduce((best, s) => {
                const score = (100 - s.fineness) * 0.5 + s.uniformity * 0.5;
                const bestScore = (100 - best.fineness) * 0.5 + best.uniformity * 0.5;
                return score > bestScore ? s : best;
            }, snapshots[0])
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

if (!fs.existsSync(DATA_FILE)) {
    writeData({ params: [], snapshots: [], processingRecords: [] });
}

app.listen(PORT, () => {
    console.log(`古代医药加工框架服务器运行在 http://localhost:${PORT}`);
    console.log(`数据文件: ${DATA_FILE}`);
});
