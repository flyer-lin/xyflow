import { writable, derived, get } from 'svelte/store';
import type { Node, Edge } from '@xyflow/svelte';
import type { INodeModel, INodeConfig } from '../types';

/**
 * 节点模型列表 Store
 */
export const nodeModelsStore = writable<INodeModel[]>([]);

/**
 * 节点配置列表 Store
 */
export const nodeConfigsStore = writable<INodeConfig[]>([]);

/**
 * XYFlow 节点列表 Store
 */
export const xyFlowNodesStore = writable<Node[]>([]);

/**
 * XYFlow 边列表 Store
 */
export const xyFlowEdgesStore = writable<Edge[]>([]);

/**
 * 选中的节点ID Store
 */
export const selectedNodeIdStore = writable<string | null>(null);

/**
 * 选中的节点模型 Store（派生）
 */
export const selectedNodeModelStore = derived(
  [nodeModelsStore, selectedNodeIdStore],
  ([$nodeModels, $selectedNodeId]) => {
    if (!$selectedNodeId) return null;
    return $nodeModels.find((model) => model.id === $selectedNodeId) || null;
  }
);

/**
 * 图是否已渲染完成 Store
 */
export const graphRenderedStore = writable<boolean>(false);

/**
 * 连线规则 Store
 */
export const linkRuleStore = writable<Record<string, string[]>>({});

/**
 * Store 工具函数
 */
export const graphStoreUtils = {
  /**
   * 添加节点模型
   */
  addNodeModel(nodeModel: INodeModel) {
    nodeModelsStore.update((models) => [...models, nodeModel]);
  },

  /**
   * 删除节点模型
   */
  deleteNodeModel(nodeId: string) {
    nodeModelsStore.update((models) => models.filter((m) => m.id !== nodeId));
  },

  /**
   * 更新节点模型
   */
  updateNodeModel(updatedModel: INodeModel) {
    nodeModelsStore.update((models) =>
      models.map((m) => (m.id === updatedModel.id ? updatedModel : m))
    );
  },

  /**
   * 根据ID获取节点模型
   */
  getNodeModelById(nodeId: string): INodeModel | undefined {
    const models = get(nodeModelsStore);
    return models.find((m) => m.id === nodeId);
  },

  /**
   * 根据类型获取节点配置
   */
  getNodeConfigByType(nodeType: string): INodeConfig | undefined {
    const configs = get(nodeConfigsStore);
    return configs.find((c) => c.type === nodeType);
  },

  /**
   * 清空所有数据
   */
  clear() {
    nodeModelsStore.set([]);
    xyFlowNodesStore.set([]);
    xyFlowEdgesStore.set([]);
    selectedNodeIdStore.set(null);
    graphRenderedStore.set(false);
  }
};
