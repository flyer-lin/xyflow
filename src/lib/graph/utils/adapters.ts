import type { INodeModel, IEdge, INodeConfig } from '../types';
import type { Node, Edge } from '@xyflow/svelte';

/**
 * 将节点模型转换为 XYFlow 节点格式
 * @param nodeModel - 节点模型实例
 * @param nodeConfig - 节点配置（可选，用于获取样式等信息）
 * @returns XYFlow 节点对象
 */
export function nodeModelToXYFlowNode(nodeModel: INodeModel, nodeConfig?: INodeConfig): Node {
  // 提取节点编号（从名称中提取，如"开始节点 1" -> 1）
  const nameMatch = nodeModel.name.match(/\s+(\d+)$/);
  const nodeNumber = nameMatch ? parseInt(nameMatch[1], 10) : undefined;

  const node: Node = {
    id: nodeModel.id,
    type: nodeModel.type,
    data: {
      label: nodeModel.name,
      nodeModel: nodeModel,
      pluginData: {
        ...nodeModel.pluginData,
        nodeNumber
      },
      edges: nodeModel.edges,
      nodeConfig: nodeConfig,
      selected: false // 默认未选中，由SvelteFlow管理
    },
    position: {
      x: nodeModel.x || 0,
      y: nodeModel.y || 0
    },
    // 设置节点原点为中心，确保坐标计算准确（参考官网示例）
    origin: [0.5, 0.5]
  };

  // 添加样式配置
  if (nodeConfig) {
    const styles: string[] = [];
    if (nodeConfig.color) {
      styles.push(`background-color: ${nodeConfig.color}`);
    }
    if (nodeConfig.size) {
      styles.push(`width: ${nodeConfig.size[0]}px`);
      styles.push(`height: ${nodeConfig.size[1]}px`);
    }
    if (styles.length > 0) {
      node.style = styles.join('; ');
    }
  }

  return node;
}

/**
 * 将 XYFlow 节点转换为节点模型
 * @param xyFlowNode - XYFlow 节点对象
 * @returns 节点模型实例
 */
export function xyFlowNodeToNodeModel(xyFlowNode: Node): INodeModel | null {
  if (!xyFlowNode.data?.nodeModel) {
    // XYFlow 节点缺少 nodeModel 数据，返回 null
    return null;
  }

  const nodeModel = xyFlowNode.data.nodeModel as INodeModel;

  // 更新位置信息
  nodeModel.x = xyFlowNode.position.x;
  nodeModel.y = xyFlowNode.position.y;

  return nodeModel;
}

/**
 * 将边对象转换为 XYFlow 边格式
 * @param edge - 边实例
 * @param sourceNodeId - 源节点ID
 * @returns XYFlow 边对象
 */
export function edgeToXYFlowEdge(edge: IEdge, sourceNodeId: string): Edge {
  return {
    id: edge.id,
    source: sourceNodeId,
    target: edge.targetNodeId,
    type: edge.edgeType || 'default',
    data: {
      name: edge.name,
      edgeType: edge.edgeType,
      isDefault: edge.isDefault
    },
    animated: false
  };
}

/**
 * 批量转换节点模型列表为 XYFlow 节点数组
 * @param nodeModels - 节点模型列表
 * @param nodeConfigs - 节点配置列表（可选）
 * @returns XYFlow 节点数组
 */
export function nodeModelsToXYFlowNodes(
  nodeModels: INodeModel[],
  nodeConfigs?: INodeConfig[]
): Node[] {
  return nodeModels.map((model) => {
    const config = nodeConfigs?.find((c) => c.type === model.type);
    return nodeModelToXYFlowNode(model, config);
  });
}

/**
 * 批量转换 XYFlow 节点为节点模型列表
 * @param xyFlowNodes - XYFlow 节点数组
 * @returns 节点模型列表
 */
export function xyFlowNodesToNodeModels(xyFlowNodes: Node[]): INodeModel[] {
  return xyFlowNodes
    .map((node) => xyFlowNodeToNodeModel(node))
    .filter((model) => model !== null) as INodeModel[];
}

/**
 * 从节点模型列表中提取所有边，转换为 XYFlow 边数组
 * @param nodeModels - 节点模型列表
 * @returns XYFlow 边数组
 */
export function extractEdgesFromNodeModels(nodeModels: INodeModel[]): Edge[] {
  const edges: Edge[] = [];

  nodeModels.forEach((model) => {
    if (model.edges && model.edges.length > 0) {
      model.edges.forEach((edge) => {
        if (edge.targetNodeId) {
          edges.push(edgeToXYFlowEdge(edge, model.id));
        }
      });
    }
  });

  return edges;
}

/**
 * 根据 XYFlow 边更新节点模型中的边信息
 * @param nodeModels - 节点模型列表
 * @param xyFlowEdges - XYFlow 边数组
 * @returns 更新后的节点模型列表
 */
export function updateNodeModelsWithEdges(
  nodeModels: INodeModel[],
  xyFlowEdges: Edge[]
): INodeModel[] {
  // 创建一个映射表来快速查找节点
  const nodeMap = new Map<string, INodeModel>();
  nodeModels.forEach((model) => nodeMap.set(model.id, model));

  // 清空所有节点的非默认边
  nodeModels.forEach((model) => {
    model.edges = model.edges.filter((edge) => edge.isDefault);
  });

  // 根据 XYFlow 边更新节点模型
  xyFlowEdges.forEach((xyEdge) => {
    const sourceNode = nodeMap.get(xyEdge.source);
    if (sourceNode) {
      // 检查是否已存在该边
      const existingEdge = sourceNode.edges.find((e) => e.id === xyEdge.id);

      if (!existingEdge) {
        // 添加新边
        sourceNode.edges.push({
          id: xyEdge.id,
          name: String(xyEdge.data?.name || ''),
          edgeType: xyEdge.type || 'default',
          isDefault: false,
          targetNodeId: xyEdge.target
        });
      } else {
        // 更新现有边
        existingEdge.targetNodeId = xyEdge.target;
      }
    }
  });

  return nodeModels;
}
