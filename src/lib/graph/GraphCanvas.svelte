<script lang="ts">
  import { onMount, createEventDispatcher, untrack } from 'svelte';
  import { SvelteFlow, Background, Controls, MiniMap, Panel } from '@xyflow/svelte';
  import '@xyflow/svelte/dist/style.css';

  import CustomNode from './components/CustomNode.svelte';
  import NodeToolbar from './components/NodeToolbar.svelte';
  import { GraphEngine } from './models/graphEngine';
  import BaseNodeModel from './models/baseNodeModel';
  import { pubsub } from './utils/pubsub';
  import { TOPICS } from './utils/topics';
  import { HistoryManager } from './utils/historyManager';
  import { StorageManager } from './utils/storage';
  import { VersionManager } from './utils/versionManager';
  import {
    xyFlowNodesToNodeModels,
    updateNodeModelsWithEdges
  } from './utils/adapters';
  import type { INodeConfig, ILinkRule } from './types';
  import type { Node, Edge } from '@xyflow/svelte';

  /**
   * 事件日志项接口
   */
  interface EventLogItem {
    id: string;
    message: string;
    timestamp?: string;
  }

  /**
   * Props
   */
  interface Props {
    nodes?: INodeConfig[];
    linkRule?: ILinkRule;
    layout?: string;
    eventLogs?: EventLogItem[] | string[];
    onClearLogs?: () => void;
  }

  let { nodes = [], linkRule = {}, layout = '', eventLogs = [], onClearLogs }: Props = $props();
  
  // 事件日志收起状态
  let logPanelCollapsed = $state(false);

  const dispatch = createEventDispatcher();

  // XYFlow 状态 - 使用 $state.raw 避免深度响应式追踪，防止视图自动调整
  let flowNodes = $state.raw([]);
  let flowEdges = $state.raw([]);
  
  // 画布容器引用
  let flowContainer = $state(null);

  // SvelteFlow 实例引用（用于坐标转换）
  let svelteFlowInstance = $state(null);

  // 图引擎
  let graphEngine = $state(null);

  // 节点配置映射
  let nodeConfigMap = $state(new Map());

  // 初始化的节点模型列表
  let initializedNodeModels = $state([]);

  // 自定义节点类型映射
  const nodeTypes = {
    default: CustomNode
  };

  // 历史记录管理器
  let historyManager = $state<HistoryManager | null>(null);

  // 存储管理器
  let storageManager = $state<StorageManager | null>(null);

  // 版本管理器
  let versionManager = $state<VersionManager | null>(null);

  // 撤销/重做状态
  let canUndo = $state(false);
  let canRedo = $state(false);

  // 节点拖拽结束防抖定时器
  let dragStopTimeout = null;

  /**
   * 初始化图引擎和节点
   */
  function initialize() {
    // 创建管理器
    historyManager = new HistoryManager(50);
    storageManager = new StorageManager();
    versionManager = new VersionManager();

    // 创建图引擎
    graphEngine = new GraphEngine(nodes, linkRule);

    // 创建节点配置映射
    nodeConfigMap.clear();
    nodes.forEach((nodeConfig) => {
      nodeConfigMap.set(nodeConfig.type, nodeConfig);

      // 注册自定义节点类型
      if (!nodeTypes[nodeConfig.type]) {
        nodeTypes[nodeConfig.type] = CustomNode;
      }
    });

    // 初始化需要直接渲染的节点
    const directRenderNodes = nodes.filter((config) => config.directRenderOnCanvas);
    const nodeModels = [];

    directRenderNodes.forEach((config) => {
      const NodeClass = config.nodeModelClass || BaseNodeModel;
      const nodeModel = new NodeClass(config);

      // 设置随机初始位置
      nodeModel.x = Math.random() * 500 + 100;
      nodeModel.y = Math.random() * 400 + 100;

      nodeModels.push(nodeModel);
    });

    // 如果有 layout 数据，导入布局
    if (layout && layout.trim()) {
      try {
        const layoutData = JSON.parse(layout);
        // 根据布局数据恢复节点
        layoutData.nodes.forEach((layoutNode) => {
          const config = nodeConfigMap.get(layoutNode.data.type);
          if (config) {
            const NodeClass = config.nodeModelClass || BaseNodeModel;
            const nodeModel = new NodeClass(config);
            nodeModel.id = layoutNode.id;
            nodeModel.x = layoutNode.position.x;
            nodeModel.y = layoutNode.position.y;
            const existingPluginData = nodeModel.pluginData || {};
            const newPluginData = (layoutNode.data.pluginData && typeof layoutNode.data.pluginData === 'object')
              ? layoutNode.data.pluginData as Record<string, any>
              : {};
            nodeModel.pluginData = {
              ...existingPluginData,
              ...newPluginData
            };
            nodeModels.push(nodeModel);
          }
        });
      } catch {
        // 布局数据解析失败，使用默认布局
      }
    }

    // 初始化图引擎
    graphEngine.initializeNodeModels(nodeModels);
    initializedNodeModels = nodeModels;

    // 更新 XYFlow 数据
    updateFlowData();

    // 初始化位置记录
    const initialPositions = new Map<string, { x: number; y: number }>();
    flowNodes.forEach((node) => {
      initialPositions.set(node.id, { x: node.position.x, y: node.position.y });
    });
    previousNodePositions = initialPositions;
    isPositionInitialized = true;

    // 保存初始状态到历史记录
    if (historyManager) {
      historyManager.push(flowNodes, flowEdges, '初始化', 'init');
      updateHistoryState();
    }

    // 触发初始化完成事件，并在初始化后执行一次fitView
    setTimeout(() => {
      dispatch('afterGraphRender', initializedNodeModels);
      pubsub.publish(TOPICS.AFTER_GRAPH_RENDER, initializedNodeModels);
      
      // 初始化后执行一次fitView
      if (svelteFlowInstance && typeof svelteFlowInstance.fitView === 'function') {
        setTimeout(() => {
          svelteFlowInstance.fitView({ padding: 0.2, duration: 0 });
        }, 200);
      }
    }, 100);
  }

  /**
   * 更新流程数据
   */
  function updateFlowData(saveHistory = false) {
    if (!graphEngine) return;

    const data = graphEngine.getXYFlowData();
    flowNodes = data.nodes;
    flowEdges = data.edges;

    // 保存到历史记录
    if (saveHistory && historyManager) {
      historyManager.push(flowNodes, flowEdges, undefined, 'move');
      updateHistoryState();
    }
  }

  /**
   * 更新历史记录状态
   */
  function updateHistoryState() {
    if (historyManager) {
      canUndo = historyManager.canUndo();
      canRedo = historyManager.canRedo();
    }
  }

  /**
   * 处理拖拽放置节点
   */
  function onDrop(event) {
    event.preventDefault();
    event.stopPropagation();

    if (!graphEngine || !flowContainer || !svelteFlowInstance) {
      console.error('graphEngine、flowContainer 或 svelteFlowInstance 未初始化');
      return;
    }

    try {
      const transferData = event.dataTransfer.getData('application/json');
      if (!transferData) {
        return; // 不是节点拖拽，忽略
      }

      const data = JSON.parse(transferData);
      const nodeConfig = nodeConfigMap.get(data.type);

      if (!nodeConfig) {
        console.error('未找到节点配置:', data.type);
        return;
      }

      // 使用SvelteFlow的坐标转换API，确保坐标转换正确
      let position;
      if (typeof svelteFlowInstance.screenToFlowPosition === 'function') {
        // 使用SvelteFlow的坐标转换API（考虑缩放和视图偏移）
        position = svelteFlowInstance.screenToFlowPosition({
          x: event.clientX,
          y: event.clientY
        });
      } else {
        // 降级方案：使用容器边界和视口信息计算
        const flowBounds = flowContainer.getBoundingClientRect();
        const viewport = svelteFlowInstance.getViewport?.() || { x: 0, y: 0, zoom: 1 };
        position = {
          x: (event.clientX - flowBounds.left - viewport.x) / viewport.zoom,
          y: (event.clientY - flowBounds.top - viewport.y) / viewport.zoom
        };
      }

      // 创建节点模型
      const NodeClass = nodeConfig.nodeModelClass || BaseNodeModel;
      const nodeModel = new NodeClass(nodeConfig);
      nodeModel.x = position.x;
      nodeModel.y = position.y;

      // 设置标志位，避免 $effect 记录移动历史（必须在更新 flowNodes 之前设置）
      isAddingOrDeletingNode = true;
      
      // 添加节点（不触发视图调整）
      const result = graphEngine.addNode(nodeModel, position);
      
      // 更新位置记录（在更新 flowNodes 之前，避免 $effect 误判）
      const currentPositions = new Map<string, { x: number; y: number }>();
      result.nodes.forEach((node) => {
        currentPositions.set(node.id, { x: node.position.x, y: node.position.y });
      });
      
      // 使用 untrack 批量更新，避免触发 $effect 中的历史记录逻辑
      untrack(() => {
        flowNodes = result.nodes;
        flowEdges = result.edges;
        // 在 untrack 内更新位置记录，避免触发额外的响应式更新
        previousNodePositions = currentPositions;
        isPositionInitialized = true;
      });

      // 保存到历史记录
      if (historyManager) {
        historyManager.push(result.nodes, result.edges, `添加节点: ${nodeModel.name}`, 'add');
        updateHistoryState();
      }
      
      // 延迟重置标志位，确保 $effect 已经处理完
      // 使用更长的延迟确保所有响应式更新完成
      setTimeout(() => {
        isAddingOrDeletingNode = false;
      }, 200);

      // 触发添加节点事件
      dispatch('addNode', {
        node: nodeModel,
        nodeList: graphEngine.getNodesModel()
      });
    } catch (error) {
      console.error('拖放节点失败:', error);
    }
  }

  /**
   * 处理拖拽经过
   */
  function onDragOver(event) {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }

  /**
   * 处理连线创建
   */
  function onConnect(connection) {
    if (!graphEngine) return;

    // 设置标志位，避免 $effect 记录移动历史
    isAddingOrDeletingNode = true;
    
    const result = graphEngine.addEdge({
      id: `edge-${Date.now()}`,
      source: connection.source,
      target: connection.target,
      type: 'default'
    });

    flowNodes = result.nodes;
    flowEdges = result.edges;

    // 保存到历史记录
    if (historyManager) {
      historyManager.push(flowNodes, flowEdges, '创建连线', 'connect');
      updateHistoryState();
    }
    
    // 延迟重置标志位，确保 $effect 已经处理完
    setTimeout(() => {
      isAddingOrDeletingNode = false;
    }, 0);

    // 触发更新图事件
    dispatch('updateGraph', graphEngine.getNodesModel());
  }

  // 高亮的边ID集合
  let highlightedEdgeIds = $state<Set<string>>(new Set());
  
  // 当前高亮的节点ID
  let highlightedNodeId = $state<string | null>(null);

  /**
   * 处理连接线高亮
   */
  function handleHighlightEdges(nodeId: string) {
    if (!nodeId || !flowEdges.length) return;

    // 如果点击的是同一个节点，则切换高亮（取消高亮）
    if (highlightedNodeId === nodeId) {
      highlightedNodeId = null;
      highlightedEdgeIds = new Set();
      flowEdges = flowEdges.map(edge => ({
        ...edge,
        class: '',
        style: undefined
      }));
      return;
    }

    // 找到所有与该节点相关的边
    const relatedEdgeIds = new Set(
      flowEdges
        .filter(edge => edge.source === nodeId || edge.target === nodeId)
        .map(edge => edge.id)
    );

    // 更新高亮状态
    highlightedNodeId = nodeId;
    highlightedEdgeIds = relatedEdgeIds;

    // 更新连接线的样式
    flowEdges = flowEdges.map(edge => {
      const isHighlighted = relatedEdgeIds.has(edge.id);
      return {
        ...edge,
        class: isHighlighted ? 'highlighted-edge' : '',
        style: isHighlighted 
          ? { 
              stroke: '#00ff88', 
              strokeWidth: 3
            }
          : undefined
      };
    });
  }

  /**
   * 处理节点删除
   */
  function handleNodeDelete(event) {
    if (!graphEngine) return;

    const { nodeId, nodeModel } = event.detail || event;
    
    // 如果没有nodeModel，从图引擎中获取
    const actualNodeModel = nodeModel || graphEngine.getNodesModel().find(n => n.id === nodeId);
    
    if (!actualNodeModel) {
      console.error('删除节点失败：未找到节点模型', nodeId);
      return;
    }

    // 设置标志位，避免 $effect 记录移动历史
    isAddingOrDeletingNode = true;
    
    const result = graphEngine.deleteNode(nodeId);

    flowNodes = result.nodes;
    flowEdges = result.edges;

    // 保存到历史记录
    if (historyManager) {
      historyManager.push(flowNodes, flowEdges, `删除节点: ${actualNodeModel.name}`, 'delete');
      updateHistoryState();
    }
    
    // 延迟重置标志位，确保 $effect 已经处理完
    setTimeout(() => {
      isAddingOrDeletingNode = false;
    }, 0);

    // 触发删除节点事件
    dispatch('deleteNode', {
      node: actualNodeModel,
      nodeList: graphEngine.getNodesModel()
    });
  }

  /**
   * 处理节点编辑
   */
  function handleNodeEdit(event) {
    const { nodeModel } = event.detail;
    pubsub.publish(TOPICS.NODE_EDIT, nodeModel);
  }

  // 记录上一次的节点位置，用于检测拖拽结束
  let previousNodePositions = $state<Map<string, { x: number; y: number }>>(new Map());
  
  // 标志位：是否正在添加/删除节点（避免在添加/删除节点时记录移动历史）
  let isAddingOrDeletingNode = $state(false);
  
  // 标志位：是否已经初始化了位置记录（避免首次加载时误判）
  let isPositionInitialized = $state(false);

  /**
   * 处理节点位置变化（通过响应式更新）
   * 注意：使用双向绑定后，SvelteFlow 会直接修改 flowNodes，需要同步到 GraphEngine
   */
  $effect(() => {
    if (!graphEngine || flowNodes.length === 0) return;

    // 如果正在添加/删除节点，只同步位置，不记录历史
    if (isAddingOrDeletingNode) {
      // 当节点位置变化时，同步到图引擎
      graphEngine.updateNodePositions(flowNodes);
      // 不更新 previousNodePositions，因为已经在 untrack 中更新了
      return;
    }

    // 当节点位置变化时，同步到图引擎
    // 使用双向绑定后，SvelteFlow 可能会直接修改节点位置，需要同步
    graphEngine.updateNodePositions(flowNodes);

    // 检测节点位置变化，用于记录历史（带防抖）
    const currentPositions = new Map<string, { x: number; y: number }>();
    flowNodes.forEach((node) => {
      currentPositions.set(node.id, { x: node.position.x, y: node.position.y });
    });

    // 如果位置记录还未初始化，初始化它（首次加载时）
    if (!isPositionInitialized) {
      previousNodePositions = new Map(currentPositions);
      isPositionInitialized = true;
      return;
    }

    // 检查节点数量是否变化（添加/删除节点）
    const nodeCountChanged = currentPositions.size !== previousNodePositions.size;
    
    // 如果节点数量变化，更新位置记录但不记录历史（这是添加/删除操作）
    if (nodeCountChanged) {
      previousNodePositions = new Map(currentPositions);
      return;
    }
    
    // 检查是否有位置变化（只检查已存在的节点）
    let hasPositionChanged = false;
    for (const [id, pos] of currentPositions) {
      const prevPos = previousNodePositions.get(id);
      if (prevPos && (prevPos.x !== pos.x || prevPos.y !== pos.y)) {
        hasPositionChanged = true;
        break;
      }
    }

    // 如果有位置变化（且节点数量没变），使用防抖记录历史
    // 边界条件：
    // 1. 只有在节点数量不变时才记录移动历史（添加/删除节点由各自的操作记录）
    // 2. 使用防抖机制避免频繁拖拽产生过多历史记录
    // 3. 在延迟期间再次检查节点数量，确保最终状态准确
    if (hasPositionChanged) {
      // 清除之前的定时器
      if (dragStopTimeout) {
        clearTimeout(dragStopTimeout);
      }
      
      // 延迟记录，避免频繁拖拽产生过多历史记录
      // 300ms 延迟确保用户在拖拽结束后才记录历史
      dragStopTimeout = setTimeout(() => {
        if (!historyManager || !graphEngine || isAddingOrDeletingNode) return;
        
        // 再次检查节点数量（防止在延迟期间节点被添加/删除）
        // 如果节点数量变化了，说明是添加/删除操作，不应该记录移动历史
        const checkPositions = new Map<string, { x: number; y: number }>();
        flowNodes.forEach((node) => {
          checkPositions.set(node.id, { x: node.position.x, y: node.position.y });
        });
        
        if (checkPositions.size !== previousNodePositions.size) {
          // 节点数量变化了，不记录历史（这是添加/删除操作，由各自的操作记录历史）
          previousNodePositions = new Map(checkPositions);
          return;
        }
        
        // 拖拽结束时记录历史状态
        // 此时确保节点数量没有变化，只记录位置变化
        historyManager.push(flowNodes, flowEdges, '移动节点', 'move');
        updateHistoryState();
        
        // 更新上一次的位置记录
        previousNodePositions = new Map(checkPositions);
      }, 300); // 300ms 延迟
    }
  });

  /**
   * 从工具栏添加节点
   */
  function handleToolbarAddNode(event) {
    if (!graphEngine || !flowContainer) return;

    const { nodeConfig } = event.detail;

    // 在画布中心创建节点（使用画布坐标系统）
    let center;
    if (svelteFlowInstance && typeof svelteFlowInstance.getViewport === 'function') {
      // 使用SvelteFlow的视口信息计算中心点
      const viewport = svelteFlowInstance.getViewport();
      const flowBounds = flowContainer.getBoundingClientRect();
      // 将屏幕中心转换为画布坐标
      const screenCenter = {
        x: flowBounds.width / 2,
        y: flowBounds.height / 2
      };
      if (typeof svelteFlowInstance.screenToFlowPosition === 'function') {
        center = svelteFlowInstance.screenToFlowPosition(screenCenter);
      } else {
        center = {
          x: screenCenter.x - viewport.x,
          y: screenCenter.y - viewport.y
        };
      }
    } else {
      // 降级方案
    const flowBounds = flowContainer.getBoundingClientRect();
      center = {
      x: flowBounds.width / 2,
      y: flowBounds.height / 2
    };
    }

    const NodeClass = nodeConfig.nodeModelClass || BaseNodeModel;
    const nodeModel = new NodeClass(nodeConfig);

    // 设置标志位，避免 $effect 记录移动历史
    isAddingOrDeletingNode = true;
    
    const result = graphEngine.addNode(nodeModel, center);
    
    // 使用批量更新，避免触发多次视图调整
    flowNodes = result.nodes;
    flowEdges = result.edges;

    // 保存到历史记录
    if (historyManager) {
      historyManager.push(flowNodes, flowEdges, `添加节点: ${nodeModel.name}`, 'add');
      updateHistoryState();
    }
    
    // 延迟重置标志位，确保 $effect 已经处理完
    setTimeout(() => {
      isAddingOrDeletingNode = false;
    }, 0);

    dispatch('addNode', {
      node: nodeModel,
      nodeList: graphEngine.getNodesModel()
    });
  }

  /**
   * 从历史记录恢复状态到 GraphEngine
   */
  function restoreStateFromHistory(historyItem: { nodes: Node[]; edges: Edge[] }) {
    if (!graphEngine || !nodeConfigMap) return;

    // 设置标志位，避免 $effect 记录移动历史
    isAddingOrDeletingNode = true;

    // 从历史记录恢复节点模型
    const restoredNodeModels = xyFlowNodesToNodeModels(historyItem.nodes);
    
    // 更新边的信息
    const updatedNodeModels = updateNodeModelsWithEdges(
      restoredNodeModels,
      historyItem.edges
    );

    // 同步到 GraphEngine
    graphEngine.initializeNodeModels(updatedNodeModels);

    // 更新 flowNodes 和 flowEdges
    flowNodes = historyItem.nodes;
    flowEdges = historyItem.edges;

    // 更新位置记录
    const currentPositions = new Map<string, { x: number; y: number }>();
    historyItem.nodes.forEach((node) => {
      currentPositions.set(node.id, { x: node.position.x, y: node.position.y });
    });
    previousNodePositions = currentPositions;
    isPositionInitialized = true;

    // 延迟重置标志位
    setTimeout(() => {
      isAddingOrDeletingNode = false;
    }, 0);
  }

  /**
   * 撤销操作
   */
  export function undo() {
    if (!historyManager || !canUndo) return;

    const historyItem = historyManager.undo();
    if (historyItem) {
      restoreStateFromHistory(historyItem);
      updateHistoryState();
      dispatch('updateGraph', graphEngine?.getNodesModel() || []);
    }
  }

  /**
   * 重做操作
   */
  export function redo() {
    if (!historyManager || !canRedo) return;

    const historyItem = historyManager.redo();
    if (historyItem) {
      restoreStateFromHistory(historyItem);
      updateHistoryState();
      dispatch('updateGraph', graphEngine?.getNodesModel() || []);
    }
  }


  /**
   * 保存草稿
   */
  export function saveDraft(name?: string) {
    if (!storageManager || !graphEngine) return;

    const layoutData = graphEngine.exportLayout();
    storageManager.saveDraft(layoutData, name);
    dispatch('draft-saved');
  }

  /**
   * 获取节点名称列表
   */
  export function getNodeNames(): string[] {
    if (!graphEngine) return [];
    return graphEngine.getNodesModel().map((model) => model.name);
  }

  /**
   * 获取撤销/重做状态
   */
  export function getHistoryState() {
    return {
      canUndo,
      canRedo
    };
  }

  // ========== 公开方法（通过 bind:this 暴露） ==========

  /**
   * 获取图实例
   */
  export function getGraphInstance() {
    return flowContainer;
  }

  /**
   * 搜索节点并聚焦
   */
  export function searchNode(searchText, searchType = 'name') {
    if (!graphEngine) return null;
    return graphEngine.searchNode(searchText, searchType);
  }

  /**
   * 重新排版
   */
  export function handleCompose() {
    if (!graphEngine) return;
    
    // 执行自动布局
    const result = graphEngine.handleCompose();
    
    // 更新节点和边的数据
    if (result) {
      flowNodes = result.nodes;
      flowEdges = result.edges;
      
      // 保存到历史记录
      if (historyManager) {
        historyManager.push(flowNodes, flowEdges, '一键排版', 'layout');
        updateHistoryState();
      }
    }
  }

  /**
   * 更新节点模型
   */
  export function updateModel(nodeModel) {
    if (!graphEngine) return;

    const result = graphEngine.updateNode(nodeModel);
    flowNodes = result.nodes;
    flowEdges = result.edges;

    dispatch('updateGraph', graphEngine.getNodesModel());
  }

  /**
   * 获取图布局数据
   */
  export function getGraphData() {
    if (!graphEngine) return '';
    return graphEngine.exportLayout();
  }

  /**
   * 获取图中所有节点数据
   */
  export function getNodesModel() {
    if (!graphEngine) return [];
    return graphEngine.getNodesModel();
  }

  // 订阅删除节点事件和连接线高亮事件
  onMount(() => {
    initialize();
    
    // 订阅删除节点事件
    const deleteSubId = pubsub.subscribe(TOPICS.DELETE_NODE, (data) => {
      if (data && data.nodeId) {
        handleNodeDelete({ detail: data });
      }
    });
    
    // 订阅连接线高亮事件
    const highlightSubId = pubsub.subscribe(TOPICS.HIGHLIGHT_EDGES, (data) => {
      if (data && data.nodeId) {
        handleHighlightEdges(data.nodeId);
      }
    });
    
    return () => {
      pubsub.unsubscribe(deleteSubId);
      pubsub.unsubscribe(highlightSubId);
      // 清理防抖定时器
      if (dragStopTimeout) {
        clearTimeout(dragStopTimeout);
        dragStopTimeout = null;
      }
    };
  });

  // 注意：连接线高亮现在通过点击高亮按钮触发，不再依赖节点选中状态
  
</script>

<div class="graph-canvas-container">
  <!-- 主画布区域 -->
  <div 
    bind:this={flowContainer}
    class="flow-container" 
    ondrop={onDrop} 
    ondragover={onDragOver} 
    role="application"
  >
    <SvelteFlow
      bind:this={svelteFlowInstance}
      {nodeTypes}
      bind:nodes={flowNodes}
      bind:edges={flowEdges}
      fitView={false}
      nodesDraggable={true}
      nodesConnectable={true}
      elementsSelectable={false}
      panOnDrag={[1, 2]}
      panOnScroll={true}
      onconnect={onConnect}
      autoPanOnConnect={false}
      autoPanOnNodeDrag={false}
      preventScrolling={true}
      connectionRadius={20}
    >
      <Background />
      <Controls />
      <MiniMap />

      <Panel position="top-right">
        <div class="info-panel">
          <div class="info-item">
            节点数: <strong>{flowNodes.length}</strong>
          </div>
          <div class="info-item">
            连线数: <strong>{flowEdges.length}</strong>
          </div>
        </div>
      </Panel>

      <!-- 事件日志面板（固定在节点数面板下方） -->
      <Panel position="top-right">
        <div class="event-log-panel" class:collapsed={logPanelCollapsed} style="margin-top: 80px;">
          <div class="log-header">
            <h3>事件日志</h3>
            <div class="log-header-actions">
              <button 
                type="button" 
                class="btn btn-small btn-toggle" 
                onclick={() => logPanelCollapsed = !logPanelCollapsed}
                title={logPanelCollapsed ? '展开' : '收起'}
              >
                {logPanelCollapsed ? '▼' : '▲'}
              </button>
              <button 
                type="button" 
                class="btn btn-small" 
                onclick={() => onClearLogs?.()}
              >
                清空
              </button>
            </div>
          </div>
          {#if !logPanelCollapsed}
            <div class="log-content">
              {#each eventLogs as logItem, index (
                typeof logItem === 'string' 
                  ? `${index}-${logItem}` 
                  : (logItem as EventLogItem).id
              )}
                <div class="log-item">
                  {typeof logItem === 'string' ? logItem : (logItem as EventLogItem).message}
                </div>
              {/each}
              {#if eventLogs.length === 0}
                <div class="log-empty">暂无事件日志</div>
              {/if}
            </div>
          {/if}
        </div>
      </Panel>
    </SvelteFlow>
  </div>

  <!-- 左侧节点工具栏（悬浮在画布上层） -->
      <NodeToolbar nodeConfigs={nodes} />
</div>

<style>
  .graph-canvas-container {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
  }

  .flow-container {
    width: 100%;
    height: 100%;
    position: relative;
    background: #f5f5f5;
  }

  .info-panel {
    background: rgba(255, 255, 255, 0.95);
    padding: 12px 16px;
    border-radius: 8px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    font-size: 13px;
    color: #2c3e50;
  }

  .info-item {
    margin-bottom: 6px;
  }

  /* 高亮连接线的样式 */
  :global(.svelte-flow__edge.highlighted-edge) {
    stroke: #00ff88 !important;
    stroke-width: 3 !important;
  }

  :global(.svelte-flow__edge.highlighted-edge path) {
    stroke: #00ff88 !important;
    stroke-width: 3 !important;
    filter: drop-shadow(0 0 4px rgba(0, 255, 136, 0.6));
    transition: all 0.3s ease;
  }

  :global(.svelte-flow__edge.highlighted-edge .svelte-flow__edge-path) {
    stroke: #00ff88 !important;
    stroke-width: 3 !important;
    filter: drop-shadow(0 0 4px rgba(0, 255, 136, 0.6));
  }

  /* 确保高亮连接线的标记（箭头）也高亮 */
  :global(.svelte-flow__edge.highlighted-edge marker path) {
    fill: #00ff88 !important;
    stroke: #00ff88 !important;
  }

  .info-item:last-child {
    margin-bottom: 0;
  }

  .info-item strong {
    color: #3498db;
    font-weight: 600;
  }

  /* 事件日志面板 */
  .event-log-panel {
    width: 300px;
    max-height: 400px;
    background: white;
    border: 1px solid #e8e8e8;
    border-radius: 8px;
    display: flex;
    flex-direction: column;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
    user-select: none;
  }

  .event-log-panel.collapsed {
    max-height: auto;
  }

  .log-header {
    padding: 12px 16px;
    border-bottom: 1px solid #e8e8e8;
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: #fafafa;
    border-radius: 8px 8px 0 0;
  }

  .log-header h3 {
    margin: 0;
    font-size: 16px;
    color: #2c3e50;
    flex: 1;
  }

  .log-header-actions {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  .log-content {
    flex: 1;
    overflow-y: auto;
    padding: 12px;
    font-family: 'Monaco', 'Courier New', monospace;
    font-size: 12px;
    max-height: 320px;
  }

  .event-log-panel.collapsed .log-content {
    display: none;
  }

  .log-item {
    padding: 6px 8px;
    margin-bottom: 4px;
    background: #f5f5f5;
    border-radius: 4px;
    color: #333;
    line-height: 1.5;
  }

  .log-empty {
    text-align: center;
    padding: 40px 20px;
    color: #999;
  }

  .btn {
    padding: 4px 12px;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    font-size: 12px;
    background: #f0f0f0;
    color: #333;
    transition: background 0.2s;
  }

  .btn:hover {
    background: #e0e0e0;
  }

  .btn-small {
    padding: 4px 8px;
    font-size: 11px;
  }

  .btn-toggle {
    min-width: 32px;
  }

  :global(.svelte-flow) {
    background: #fafafa;
  }

  /* Controls 位置 - 移到左侧 */
  :global(.svelte-flow__controls) {
    bottom: 20px !important;
    left: 20px !important;
    z-index: 200 !important; /* 高于面板的z-index */
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    border-radius: 4px;
    overflow: hidden;
  }

  /* svelte-ignore css-unused-selector */
  :global(.svelte-flow__controls button) {
    background: white;
    border: 1px solid #ddd;
    border-radius: 0;
  }

  /* svelte-ignore css-unused-selector */
  :global(.svelte-flow__controls button:first-child) {
    border-top-left-radius: 4px;
    border-top-right-radius: 4px;
  }

  /* svelte-ignore css-unused-selector */
  :global(.svelte-flow__controls button:last-child) {
    border-bottom-left-radius: 4px;
    border-bottom-right-radius: 4px;
  }

  /* svelte-ignore css-unused-selector */
  :global(.svelte-flow__controls button:hover) {
    background: #f0f0f0;
  }

  /* MiniMap 位置 - 右下角 */
  :global(.svelte-flow__minimap) {
    background: white;
    border: 1px solid #ddd;
    bottom: 20px !important;
    right: 20px !important;
    z-index: 200 !important; /* 高于面板的z-index */
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    border-radius: 4px;
    overflow: hidden;
  }
</style>
