import type { Node, Edge, XYPosition } from '@xyflow/svelte';
import type { INodeModel, INodeConfig, ILinkRule, ILayoutData } from '../types';
import {
  nodeModelsToXYFlowNodes,
  extractEdgesFromNodeModels,
  updateNodeModelsWithEdges
} from '../utils/adapters';
import { pubsub } from '../utils/pubsub';
import { TOPICS } from '../utils/topics';
import dagre from 'dagre';

/**
 * 图引擎类
 * 负责处理核心画布逻辑
 */
export class GraphEngine {
  private nodeModels: INodeModel[] = [];
  private nodeConfigs: INodeConfig[] = [];
  private linkRule: ILinkRule = {};
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private xyFlowInstance: any = null;
  // 节点类型计数器
  private nodeTypeCounters: Map<string, number> = new Map();

  constructor(nodeConfigs: INodeConfig[], linkRule?: ILinkRule) {
    this.nodeConfigs = nodeConfigs;
    this.linkRule = linkRule || {};
    // 初始化计数器
    nodeConfigs.forEach((config) => {
      this.nodeTypeCounters.set(config.type, 0);
    });
  }

  /**
   * 设置 XYFlow 实例引用
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  setXYFlowInstance(instance: any) {
    this.xyFlowInstance = instance;
  }

  /**
   * 获取 XYFlow 实例
   */
  getXYFlowInstance() {
    return this.xyFlowInstance;
  }

  /**
   * 初始化节点模型列表
   */
  initializeNodeModels(nodeModels: INodeModel[]) {
    this.nodeModels = nodeModels;
    // 重新计算计数器
    this.nodeTypeCounters.clear();
    this.nodeConfigs.forEach((config) => {
      this.nodeTypeCounters.set(config.type, 0);
    });
    nodeModels.forEach((model) => {
      const count = this.nodeTypeCounters.get(model.type) || 0;
      this.nodeTypeCounters.set(model.type, count + 1);
    });
  }

  /**
   * 添加节点
   */
  addNode(nodeModel: INodeModel, position?: XYPosition): { nodes: Node[]; edges: Edge[] } {
    // 设置节点位置
    if (position) {
      nodeModel.x = position.x;
      nodeModel.y = position.y;
    }

    // 更新节点计数和名称
    const count = (this.nodeTypeCounters.get(nodeModel.type) || 0) + 1;
    this.nodeTypeCounters.set(nodeModel.type, count);
    
    // 更新节点名称，添加编号
    const baseName = nodeModel.name.split(/\s+\d+$/)[0]; // 移除已有编号
    nodeModel.name = `${baseName} ${count}`;
    if (nodeModel.pluginData) {
      nodeModel.pluginData.name = nodeModel.name;
    }

    // 添加到节点列表
    this.nodeModels.push(nodeModel);

    // 发布添加节点事件
    pubsub.publish(TOPICS.ADD_NODE, {
      node: nodeModel,
      nodeList: this.nodeModels
    });

    // 返回更新后的 XYFlow 数据
    return this.getXYFlowData();
  }

  /**
   * 删除节点
   */
  deleteNode(nodeId: string): { nodes: Node[]; edges: Edge[] } {
    const nodeIndex = this.nodeModels.findIndex((n) => n.id === nodeId);
    if (nodeIndex === -1) {
      // 节点不存在，返回当前数据
      return this.getXYFlowData();
    }

    const deletedNode = this.nodeModels[nodeIndex];

    // 删除节点
    this.nodeModels.splice(nodeIndex, 1);

    // 删除所有指向该节点的边
    this.nodeModels.forEach((node) => {
      node.edges = node.edges.filter((edge) => edge.targetNodeId !== nodeId);
    });

    // 发布删除节点事件
    pubsub.publish(TOPICS.DELETE_NODE, {
      node: deletedNode,
      nodeList: this.nodeModels
    });

    return this.getXYFlowData();
  }

  /**
   * 更新节点模型
   */
  updateNode(updatedModel: INodeModel): { nodes: Node[]; edges: Edge[] } {
    const index = this.nodeModels.findIndex((n) => n.id === updatedModel.id);
    if (index !== -1) {
      this.nodeModels[index] = updatedModel;

      // 发布更新图事件
      pubsub.publish(TOPICS.UPDATE_GRAPH, this.nodeModels);
    }

    return this.getXYFlowData();
  }

  /**
   * 验证是否可以创建连线
   */
  validateEdge(sourceNodeId: string, targetNodeId: string): boolean {
    const sourceNode = this.nodeModels.find((n) => n.id === sourceNodeId);
    const targetNode = this.nodeModels.find((n) => n.id === targetNodeId);

    if (!sourceNode || !targetNode) {
      return false;
    }

    // 不能连接到自己
    if (sourceNodeId === targetNodeId) {
      return false;
    }

    // 检查节点配置中的 canLinkNodes
    const sourceConfig = this.nodeConfigs.find((c) => c.type === sourceNode.type);
    if (sourceConfig?.canLinkNodes && sourceConfig.canLinkNodes.length > 0) {
      if (!sourceConfig.canLinkNodes.includes(targetNode.type)) {
        return false;
      }
    }

    // 检查全局连线规则
    if (this.linkRule[sourceNode.type]) {
      if (!this.linkRule[sourceNode.type].includes(targetNode.type)) {
        return false;
      }
    }

    return true;
  }

  /**
   * 添加边
   */
  addEdge(edge: Edge): { nodes: Node[]; edges: Edge[] } {
    // 验证连线
    if (!this.validateEdge(edge.source, edge.target)) {
      // 连线不符合规则，返回当前数据
      return this.getXYFlowData();
    }

    const sourceNode = this.nodeModels.find((n) => n.id === edge.source);
    if (sourceNode) {
      // 添加边到源节点
      sourceNode.edges.push({
        id: edge.id,
        name: String(edge.data?.name || ''),
        edgeType: edge.type || 'default',
        isDefault: false,
        targetNodeId: edge.target
      });

      // 发布边创建事件
      pubsub.publish(TOPICS.EDGE_CREATE, edge);
    }

    return this.getXYFlowData();
  }

  /**
   * 删除边
   */
  deleteEdge(edgeId: string): { nodes: Node[]; edges: Edge[] } {
    this.nodeModels.forEach((node) => {
      const edgeIndex = node.edges.findIndex((e) => e.id === edgeId);
      if (edgeIndex !== -1) {
        node.edges.splice(edgeIndex, 1);

        // 发布边删除事件
        pubsub.publish(TOPICS.EDGE_DELETE, edgeId);
      }
    });

    return this.getXYFlowData();
  }

  /**
   * 搜索节点并聚焦
   */
  searchNode(searchText: string, searchType: 'name' | 'type' | 'id' = 'name'): INodeModel | null {
    let foundNode: INodeModel | null = null;

    switch (searchType) {
      case 'name':
        foundNode = this.nodeModels.find((n) => n.name.includes(searchText)) || null;
        break;
      case 'type':
        foundNode = this.nodeModels.find((n) => n.type === searchText) || null;
        break;
      case 'id':
        foundNode = this.nodeModels.find((n) => n.id === searchText) || null;
        break;
    }

    if (foundNode && this.xyFlowInstance) {
      // 使用 XYFlow 的 fitView 聚焦到节点
      const nodePosition = { x: foundNode.x || 0, y: foundNode.y || 0 };
      this.xyFlowInstance.setCenter(nodePosition.x, nodePosition.y, { zoom: 1.5, duration: 800 });
    }

    return foundNode;
  }

  /**
   * 重新排版 - 使用 dagre 进行自动布局
   */
  handleCompose(): { nodes: Node[]; edges: Edge[] } {
    if (this.nodeModels.length === 0) {
      // 如果没有节点，只执行 fitView
      if (this.xyFlowInstance) {
        this.xyFlowInstance.fitView({ padding: 0.2, duration: 800 });
      }
      return this.getXYFlowData();
    }

    // 创建 dagre 图
    const g = new dagre.graphlib.Graph();
    g.setDefaultEdgeLabel(() => ({}));
    g.setGraph({
      rankdir: 'TB', // 从上到下布局 (Top to Bottom)
      nodesep: 50, // 节点水平间距
      ranksep: 80, // 层级间距
      marginx: 50, // 左边距
      marginy: 50 // 上边距
    });

    // 获取当前节点和边的数据
    const { nodes, edges } = this.getXYFlowData();

    // 获取节点配置，用于确定节点尺寸
    const getNodeSize = (nodeId: string): { width: number; height: number } => {
      const nodeModel = this.nodeModels.find(n => n.id === nodeId);
      if (nodeModel) {
        const config = this.nodeConfigs.find(c => c.type === nodeModel.type);
        if (config?.size) {
          return { width: config.size[0], height: config.size[1] };
        }
      }
      // 默认尺寸
      return { width: 166, height: 80 };
    };

    // 添加节点到 dagre 图
    nodes.forEach((node) => {
      const size = getNodeSize(node.id);
      g.setNode(node.id, {
        width: size.width,
        height: size.height
      });
    });

    // 添加边到 dagre 图
    edges.forEach((edge) => {
      g.setEdge(edge.source, edge.target);
    });

    // 执行布局计算
    dagre.layout(g);

    // 更新节点位置
    nodes.forEach((node) => {
      const dagreNode = g.node(node.id);
      if (dagreNode) {
        // dagre 返回的是中心点坐标，需要转换为左上角坐标
        const nodeModel = this.nodeModels.find(n => n.id === node.id);
        if (nodeModel) {
          nodeModel.x = dagreNode.x - dagreNode.width / 2;
          nodeModel.y = dagreNode.y - dagreNode.height / 2;
        }
      }
    });

    // 获取更新后的数据
    const result = this.getXYFlowData();

    // 执行 fitView 以适应新布局
    if (this.xyFlowInstance) {
      setTimeout(() => {
        this.xyFlowInstance.fitView({ padding: 0.2, duration: 800 });
      }, 100);
    }

    return result;
  }

  /**
   * 导出布局数据
   */
  exportLayout(): string {
    const layoutData: ILayoutData = {
      nodes: this.nodeModels.map((model) => ({
        id: model.id,
        position: { x: model.x || 0, y: model.y || 0 },
        data: {
          name: model.name,
          type: model.type,
          pluginData: model.pluginData
        }
      })),
      edges: []
    };

    // 收集所有边
    this.nodeModels.forEach((node) => {
      node.edges.forEach((edge) => {
        if (edge.targetNodeId) {
          layoutData.edges.push({
            id: edge.id,
            source: node.id,
            target: edge.targetNodeId,
            data: {
              name: edge.name,
              edgeType: edge.edgeType
            }
          });
        }
      });
    });

    return JSON.stringify(layoutData, null, 2);
  }

  /**
   * 导入布局数据
   */
  importLayout(layoutJson: string): { nodes: Node[]; edges: Edge[] } {
    try {
      const layoutData: ILayoutData = JSON.parse(layoutJson);

      // 更新节点位置
      layoutData.nodes.forEach((layoutNode) => {
        const nodeModel = this.nodeModels.find((n) => n.id === layoutNode.id);
        if (nodeModel) {
          nodeModel.x = layoutNode.position.x;
          nodeModel.y = layoutNode.position.y;
        }
      });

      // 更新边信息（简化处理，实际可能需要更复杂的逻辑）
      // 这里假设边信息已经在节点模型中正确设置

      return this.getXYFlowData();
    } catch {
      // 布局数据导入失败，返回当前数据
      return this.getXYFlowData();
    }
  }

  /**
   * 获取所有节点模型
   */
  getNodesModel(): INodeModel[] {
    return [...this.nodeModels];
  }

  /**
   * 更新节点位置（从 XYFlow 同步）
   */
  updateNodePositions(xyFlowNodes: Node[]) {
    xyFlowNodes.forEach((xyNode) => {
      const nodeModel = this.nodeModels.find((n) => n.id === xyNode.id);
      if (nodeModel) {
        nodeModel.x = xyNode.position.x;
        nodeModel.y = xyNode.position.y;
      }
    });
  }

  /**
   * 从 XYFlow 边同步到节点模型
   */
  syncEdgesFromXYFlow(xyFlowEdges: Edge[]) {
    this.nodeModels = updateNodeModelsWithEdges(this.nodeModels, xyFlowEdges);
  }

  /**
   * 获取当前的 XYFlow 数据（节点和边）
   */
  getXYFlowData(): { nodes: Node[]; edges: Edge[] } {
    const nodes = nodeModelsToXYFlowNodes(this.nodeModels, this.nodeConfigs);
    const edges = extractEdgesFromNodeModels(this.nodeModels);
    return { nodes, edges };
  }

  /**
   * 获取节点类型计数器
   */
  getNodeTypeCounter(nodeType: string): number {
    return this.nodeTypeCounters.get(nodeType) || 0;
  }

  /**
   * 获取下一个节点编号
   */
  getNextNodeNumber(nodeType: string): number {
    const count = (this.nodeTypeCounters.get(nodeType) || 0) + 1;
    return count;
  }
}
