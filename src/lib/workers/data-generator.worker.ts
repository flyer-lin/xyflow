// 数据生成 Worker - 在后台线程生成节点和边的数据

const DEFAULT_NODE_COUNT = 100;
const GRID_SIZE = 200; // 节点间距

// 使用固定的随机种子确保数据一致性
let randomSeed = 12345;
function seededRandom() {
  randomSeed = (randomSeed * 9301 + 49297) % 233280;
  return randomSeed / 233280;
}

// 生成统一的数据结构
function generateSharedData(nodeCount: number) {
  randomSeed = 12345; // 重置种子
  const COLS = Math.ceil(Math.sqrt(nodeCount)); // 网格列数
  
  const nodes = [];
  const edges = [];
  let edgeId = 0;

  // 生成节点数据
  for (let i = 0; i < nodeCount; i++) {
    const col = i % COLS;
    const randomOffsetX = (seededRandom() - 0.5) * 50;
    const randomOffsetY = (seededRandom() - 0.5) * 50;
    
    const x = col * GRID_SIZE + randomOffsetX;
    const y = Math.floor(i / COLS) * GRID_SIZE + randomOffsetY;

    nodes.push({
      id: `node-${i}`,
      x,
      y,
      label: `节点 ${i}`,
      type: i === 0 ? 'input' : i === nodeCount - 1 ? 'output' : 'default'
    });
  }

  // 生成边数据
  for (let i = 0; i < nodeCount; i++) {
    const col = i % COLS;

    // 连接到右边的节点
    if (col < COLS - 1 && i + 1 < nodeCount) {
      edges.push({
        id: `edge-${edgeId++}`,
        source: `node-${i}`,
        target: `node-${i + 1}`,
        animated: seededRandom() > 0.95
      });
    }

    // 连接到下方的节点
    if (i + COLS < nodeCount) {
      edges.push({
        id: `edge-${edgeId++}`,
        source: `node-${i}`,
        target: `node-${i + COLS}`,
        animated: seededRandom() > 0.95
      });
    }

    // 添加对角线连接（右下）
    if (seededRandom() > 0.7 && col < COLS - 1 && i + COLS + 1 < nodeCount) {
      edges.push({
        id: `edge-${edgeId++}`,
        source: `node-${i}`,
        target: `node-${i + COLS + 1}`,
        animated: seededRandom() > 0.98
      });
    }

    // 添加对角线连接（左下）
    if (seededRandom() > 0.7 && col > 0 && i + COLS - 1 < nodeCount) {
      edges.push({
        id: `edge-${edgeId++}`,
        source: `node-${i}`,
        target: `node-${i + COLS - 1}`,
        animated: seededRandom() > 0.98
      });
    }

    // 随机长距离连接
    if (seededRandom() > 0.95) {
      const randomTarget = Math.floor(seededRandom() * nodeCount);
      if (randomTarget !== i) {
        edges.push({
          id: `edge-${edgeId++}`,
          source: `node-${i}`,
          target: `node-${randomTarget}`,
          animated: seededRandom() > 0.9
        });
      }
    }
  }

  return { nodes, edges };
}

// 转换为 XYFlow 格式
function convertToXYFlowFormat(data: { nodes: any[]; edges: any[] }) {
  return {
    nodes: data.nodes.map(node => ({
      id: node.id,
      type: node.type,
      data: {
        label: node.label
      },
      position: {
        x: node.x,
        y: node.y
      },
      draggable: true,
      selectable: true,
      style: {
        backgroundColor: '#4ECDC4',
        color: 'white',
        border: '2px solid #333',
        borderRadius: '8px',
        padding: '10px',
        fontSize: '12px',
        fontWeight: 'bold',
        width: 80,
        height: 40
      }
    })),
    edges: data.edges.map(edge => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      animated: edge.animated,
      style: {
        stroke: '#b1b1b7',
        strokeWidth: 1
      }
    }))
  };
}

// 转换为 G6 格式
function convertToG6Format(data: { nodes: any[]; edges: any[] }) {
  return {
    nodes: data.nodes.map(node => ({
      id: node.id,
      data: {
        label: node.label
      },
      // G6 5.0 需要 x, y 直接在节点对象上，而不是在 style 中
      x: node.x,
      y: node.y,
      style: {
        fill: '#fff',
        stroke: '#333',
        lineWidth: 2,
        radius: 8,
        width: 80,
        height: 40
      },
      draggable: true
    })),
    edges: data.edges.map(edge => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      data: {}
    }))
  };
}

// 监听主线程消息
self.addEventListener('message', (event) => {
  const { type, nodeCount } = event.data;

  if (type === 'GENERATE_DATA') {
    try {
      const count = nodeCount || DEFAULT_NODE_COUNT;
      const sharedData = generateSharedData(count);
      const xyflowData = convertToXYFlowFormat(sharedData);
      const g6Data = convertToG6Format(sharedData);

      self.postMessage({
        type: 'DATA_GENERATED',
        data: {
          shared: sharedData,
          xyflow: xyflowData,
          g6: g6Data
        }
      });
    } catch (error) {
      self.postMessage({
        type: 'ERROR',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
});
