<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { browser } from '$app/environment';

  // G6 相关类型
  let g6Graph: any = null;
  let g6Container: HTMLDivElement | null = null;

  // 加载 G6 CDN
  function loadG6FromCDN(): Promise<any> {
    return new Promise((resolve, reject) => {
      // 检查是否已经加载
      if ((window as any).G6) {
        console.log('G6 已加载，版本:', (window as any).G6?.version);
        resolve((window as any).G6);
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://unpkg.com/@antv/g6@5/dist/g6.min.js';
      script.onload = () => {
        const G6 = (window as any).G6;
        if (G6) {
          resolve(G6);
        } else {
          reject(new Error('G6 loaded but not available on window'));
        }
      };
      script.onerror = () => {
        reject(new Error('Failed to load G6 from CDN'));
      };
      document.head.appendChild(script);
    });
  }

  // 可配置的节点数量
  let nodeCount = $state(1000);
  let nodeCountInput = $state(1000);

  // 性能指标
  let nodes = $state<any[]>([]);
  let edges = $state<any[]>([]);
  let isLoading = $state(false);
  let initTime = $state(0);
  let renderTime = $state(0);
  let fps = $state(0);
  let memoryUsage = $state(0);
  
  // 性能监控
  let frameCount = $state(0);
  let lastFrameTime = $state(0);
  let fpsInterval = $state(0);
  let animationFrameId: number | null = null;
  let memoryUpdateInterval: number | null = null;
  
  // WebWorker 实例
  let dataWorker: Worker | null = null;

  // 初始化 WebWorker
  function initWorker() {
    if (!browser) return;

    try {
      dataWorker = new Worker(
        new URL('../../lib/workers/data-generator.worker.ts', import.meta.url),
        { type: 'module' }
      );

      dataWorker.onmessage = (event) => {
        const { type, data, error } = event.data;
        
        if (type === 'DATA_GENERATED') {
          initTime = performance.now();
          nodes = data.g6.nodes;
          edges = data.g6.edges;
          isLoading = false;
          
          // 等待下一帧确保容器已渲染，然后初始化 G6 图
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              initG6Graph();
            });
          });
        } else if (type === 'ERROR') {
          console.error('Data generation error:', error);
          isLoading = false;
        }
      };
    } catch (error) {
      console.error('Failed to initialize worker:', error);
    }
  }

  // 获取内存使用
  function getMemoryUsage() {
    if (!browser) return null;
    // @ts-ignore
    const memory = performance.memory;
    if (memory) {
      // 1048576 = 1024 * 1024 = 2^20，用于将字节转换为MB
      const BYTES_TO_MB = 1048576;
      return {
        used: Math.round(memory.usedJSHeapSize / BYTES_TO_MB), // MB
        total: Math.round(memory.totalJSHeapSize / BYTES_TO_MB), // MB
        limit: Math.round(memory.jsHeapSizeLimit / BYTES_TO_MB) // MB
      };
    }
    return null;
  }

  // FPS 监控
  function startFPSMonitoring() {
    if (!browser) return;

    const monitorFPS = () => {
      frameCount++;
      const currentTime = performance.now();
      fpsInterval = currentTime - lastFrameTime;

      if (fpsInterval >= 1000) {
        fps = Math.round((frameCount * 1000) / fpsInterval);
        frameCount = 0;
        lastFrameTime = currentTime;
      }

      animationFrameId = requestAnimationFrame(monitorFPS);
    };

    lastFrameTime = performance.now();
    animationFrameId = requestAnimationFrame(monitorFPS);
  }

  // 初始化 G6 图
  async function initG6Graph() {
    if (!browser || !g6Container) return;
    if (g6Graph) {
      g6Graph.destroy();
      g6Graph = null;
    }

    // 从 CDN 加载 G6（仅在客户端）
    let G6: any;
    try {
      G6 = await loadG6FromCDN();
    } catch (error) {
      console.error('Failed to load G6 from CDN:', error);
      return;
    }

    // 获取 Graph 类和 Rect 节点类型
    const Graph = G6.Graph;
    const Rect = G6.Rect;
    if (!Graph) {
      console.error('无法找到 G6 Graph 类');
      return;
    }
    
    // 如果 Rect 节点类型存在，确保它已注册
    if (Rect) {
      console.log('Rect 节点类型可用');
    }
    
    // 确保容器有有效的尺寸
    if (!g6Container || g6Container.clientWidth === 0 || g6Container.clientHeight === 0) {
      // 等待下一帧，确保容器已渲染
      await new Promise(resolve => requestAnimationFrame(resolve));
      if (!g6Container || g6Container.clientWidth === 0 || g6Container.clientHeight === 0) {
        console.warn('G6 container has invalid size, using default');
      }
    }
    
    const containerWidth = g6Container.clientWidth || g6Container.offsetWidth || window.innerWidth || 800;
    const containerHeight = g6Container.clientHeight || g6Container.offsetHeight || window.innerHeight || 600;
    
    // 确保尺寸有效
    if (containerWidth <= 0 || containerHeight <= 0) {
      console.error('Invalid container size:', containerWidth, containerHeight);
      return;
    }

    // 格式化数据为 G6 格式
    const formattedNodes = nodes.map((node: any) => {
      // 从 id 中提取 index，例如 "node-0" -> 0, "node-123" -> 123
      const match = String(node.id).match(/node-(\d+)/);
      const index = match ? match[1] : node.id;
      
      return {
        id: String(node.id),
        x: Number(node.x),
        y: Number(node.y),
        label: index, // 直接设置 label 为 index
        type: 'rect' // 显式指定节点类型为矩形
      };
    });

    const formattedEdges = edges.map((edge: any) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      data: edge.data || {}
    }));

    const g6Data = {
      nodes: formattedNodes,
      edges: formattedEdges
    };

    // 创建 G6 实例
    try {
      g6Graph = new Graph({
        container: g6Container,
        width: containerWidth,
        height: containerHeight,
        data: g6Data,
        layout: {
          type: 'force'
        },
        node: {
          type: 'rect',
          style: {
            fill: '#4ECDC4',
            stroke: '#333',
            lineWidth: 2,
            width: 120,
            height: 60
          },
          labelText: (d: any) => {
            // 从数据中获取 label，如果没有则从 id 提取
            return d.label || (d.id ? String(d.id).replace('node-', '') : '');
          },
          labelPlacement: 'center',
          labelFill: '#000',
          labelFontSize: 16,
          labelFontWeight: 'bold',
          labelBackground: {
            fill: '#fff',
            padding: [2, 4],
            radius: 2
          }
        },
        defaultEdge: {
          type: 'line',
          style: {
            stroke: '#b1b1b7',
            lineWidth: 1
          }
        },
        behaviors: ['drag-canvas', 'zoom-canvas', 'drag-element'],
        autoFit: 'view',
        animation: false
      });

      // 监听渲染完成事件
      g6Graph.on('afterrender', () => {
        renderTime = performance.now() - initTime;
        // 内存会在定时器中实时更新，这里不需要单独更新
        updateMemoryUsage();
      });


      // 如果构造函数中没有数据，使用 setData 设置
      const nodesAfterInit = g6Graph.getNodes?.() || [];
      if (nodesAfterInit.length === 0 && typeof g6Graph.setData === 'function') {
        g6Graph.setData(g6Data);
      }
      
      // 渲染图形
      g6Graph.render();
      
      // 适配视图
      setTimeout(() => {
        if (typeof g6Graph.fitView === 'function') {
          g6Graph.fitView();
        }
      }, 100);
    } catch (error) {
      console.error('G6 初始化失败:', error);
    }
  }

  // 生成数据
  function generateData() {
    if (!browser || !dataWorker) return;
    
    isLoading = true;
    nodes = [];
    edges = [];
    renderTime = 0;
    fps = 0;
    memoryUsage = 0;
    
    if (g6Graph) {
      g6Graph.destroy();
      g6Graph = null;
    }
    
    dataWorker.postMessage({ 
      type: 'GENERATE_DATA',
      nodeCount: nodeCountInput
    });
  }

  // 处理节点数量变化
  function handleNodeCountChange() {
    nodeCount = nodeCountInput;
    generateData();
  }

  // 更新内存使用
  function updateMemoryUsage() {
    const mem = getMemoryUsage();
    if (mem) {
      memoryUsage = mem.used;
    }
  }

  // 处理窗口大小变化
  function handleResize() {
    if (!browser) return;
    if (g6Graph && g6Container) {
      const containerWidth = g6Container.clientWidth || window.innerWidth || 800;
      const containerHeight = g6Container.clientHeight || window.innerHeight || 600;
      
      // 确保尺寸有效
      if (containerWidth > 0 && containerHeight > 0) {
        try {
          g6Graph.setSize([containerWidth, containerHeight]);
        } catch (error) {
          console.error('Error setting G6 size:', error);
        }
      }
    }
  }

  onMount(() => {
    if (!browser) return;
    
    initWorker();
    startFPSMonitoring();
    generateData();
    window.addEventListener('resize', handleResize);
    
    // 定期更新内存使用（每500ms更新一次）
    memoryUpdateInterval = window.setInterval(() => {
      updateMemoryUsage();
    }, 500);
  });

  onDestroy(() => {
    if (!browser) return;
    
    if (animationFrameId !== null) {
      cancelAnimationFrame(animationFrameId);
    }
    if (memoryUpdateInterval !== null) {
      clearInterval(memoryUpdateInterval);
    }
    if (dataWorker) {
      dataWorker.terminate();
    }
    if (g6Graph) {
      g6Graph.destroy();
    }
    window.removeEventListener('resize', handleResize);
  });
</script>

<svelte:head>
  <title>G6 性能测试</title>
</svelte:head>

<div class="performance-container">
  <!-- 控制面板 -->
  <div class="control-panel">
    <div class="control-group">
      <label for="nodeCount">节点数量:</label>
      <input
        id="nodeCount"
        type="number"
        min="100"
        max="10000"
        step="100"
        bind:value={nodeCountInput}
        onchange={handleNodeCountChange}
      />
      <button onclick={generateData}>重新生成</button>
    </div>
  </div>

  <!-- 主画布区域 -->
  <div class="graph-wrapper">
    {#if isLoading}
      <div class="loading">
        <h2>正在生成 {nodeCountInput} 个节点...</h2>
        <p>请稍候...</p>
      </div>
    {/if}

    <div bind:this={g6Container} class="g6-container"></div>

    <!-- 性能指标面板 -->
    <div class="metrics-panel">
      <div class="metrics-title">⚡ G6 性能指标</div>
      
      <div class="metrics-section">
        <div class="section-title">基础信息</div>
        <div class="metric-item">
          <div class="metric-label-row">
            <span>节点数: <strong class="metric-value">{nodes.length}</strong></span>
          </div>
          <div class="metric-formula">
            公式: nodes.length
          </div>
        </div>
        <div class="metric-item">
          <div class="metric-label-row">
            <span>边数: <strong class="metric-value">{edges.length}</strong></span>
          </div>
          <div class="metric-formula">
            公式: edges.length
          </div>
        </div>
      </div>

      <div class="metrics-section">
        <div class="section-title">渲染性能</div>
        <div class="metric-item">
          <div class="metric-label-row">
            <span>首次渲染时间: <strong class="metric-value">{renderTime.toFixed(2)}ms</strong></span>
          </div>
          <div class="metric-formula">
            公式: renderTime = afterrender时间 - initTime
          </div>
        </div>
        <div class="metric-item">
          <div class="metric-label-row">
            <span>FPS: <strong class="metric-value" class:low-fps={fps < 30} class:medium-fps={fps >= 30 && fps < 60}>{fps}</strong></span>
            {#if fps < 30}
              <span class="warning">⚠️ 卡顿</span>
            {:else if fps < 60}
              <span class="warning">⚠️ 轻微卡顿</span>
            {:else}
              <span class="success">✓ 流畅</span>
            {/if}
          </div>
          <div class="metric-formula">
            公式: FPS = (frameCount × 1000) / fpsInterval
          </div>
        </div>
        {#if memoryUsage > 0}
          <div class="metric-item">
            <div class="metric-label-row">
              <span>内存使用: <strong class="metric-value">{memoryUsage}MB</strong></span>
            </div>
            <div class="metric-formula">
              公式: memoryUsage = performance.memory<br/>.usedJSHeapSize /1048576  <br/>(1048576 = 1024 × 1024，字节转MB)
            </div>
          </div>
        {/if}
      </div>
    </div>
  </div>
</div>

<style>
  .performance-container {
    display: flex;
    flex-direction: column;
    height: 100vh;
    width: 100vw;
    overflow: hidden;
    background: #f0f2f5;
  }

  .control-panel {
    background: white;
    padding: 15px 20px;
    border-bottom: 2px solid #e8e8e8;
    display: flex;
    align-items: center;
    gap: 20px;
    z-index: 1000;
  }

  .control-group {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .control-group label {
    font-weight: 500;
    color: #555;
  }

  .control-group input {
    padding: 6px 12px;
    border: 1px solid #ddd;
    border-radius: 4px;
    font-size: 14px;
    width: 120px;
  }

  .control-group button {
    padding: 6px 16px;
    background: #1890ff;
    color: white;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    font-size: 14px;
    transition: background 0.3s;
  }

  .control-group button:hover {
    background: #40a9ff;
  }

  .graph-wrapper {
    flex: 1;
    position: relative;
    overflow: hidden;
  }

  .g6-container {
    width: 100%;
    height: 100%;
  }

  .loading {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    background: white;
    padding: 30px 40px;
    border-radius: 8px;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
    z-index: 1000;
    text-align: center;
  }

  .loading h2 {
    margin: 0 0 10px 0;
    color: #2c3e50;
  }

  .loading p {
    margin: 0;
    color: #7f8c8d;
  }

  .metrics-panel {
    position: absolute;
    top: 10px;
    left: 10px;
    background: rgba(255, 255, 255, 0.98);
    padding: 15px;
    border-radius: 8px;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
    font-size: 13px;
    z-index: 1000;
    min-width: 280px;
    max-height: 85vh;
    overflow-y: auto;
  }

  .metrics-title {
    font-weight: bold;
    margin-bottom: 15px;
    font-size: 16px;
    color: #2c3e50;
    border-bottom: 2px solid #1890ff;
    padding-bottom: 8px;
  }

  .metrics-section {
    margin: 12px 0;
    padding: 10px;
    background: #f8f9fa;
    border-radius: 6px;
  }

  .metrics-section:first-of-type {
    margin-top: 0;
  }

  .section-title {
    font-weight: 600;
    margin-bottom: 8px;
    color: #495057;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  .metric-item {
    margin: 8px 0;
    color: #555;
  }

  .metric-label-row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 4px;
  }

  .metric-formula {
    font-size: 11px;
    color: #888;
    font-family: 'Courier New', monospace;
    margin-top: 2px;
    padding-left: 4px;
  }

  .metric-value {
    color: #1890ff;
    font-weight: 600;
    font-size: 14px;
  }

  .metric-value.low-fps {
    color: #ff4d4f;
  }

  .metric-value.medium-fps {
    color: #faad14;
  }

  .warning {
    color: #ff4d4f;
    font-size: 11px;
  }

  .success {
    color: #52c41a;
    font-size: 11px;
  }

  :global(body) {
    margin: 0;
    padding: 0;
  }
</style>
