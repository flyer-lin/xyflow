import { v4 as uuidv4 } from 'uuid';
import type { IEdge, IEdgeConfig, INodeConfig, INodeModel } from '../types';

/**
 * 基础节点模型类
 * 用于创建和管理节点实例
 */
class BaseNodeModel implements INodeModel {
  public id: string;
  public name: string;
  public type: string;
  public shape: string;
  public size: number[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public pluginData: Record<string, any>;
  public edges: IEdge[];
  public linkEdges: IEdgeConfig[];
  public createIdMethod: string | (() => string);
  public x?: number;
  public y?: number;

  /**
   * 基础类构造函数
   * @param {INodeConfig} nodeConfig - 节点配置
   */
  constructor(nodeConfig: INodeConfig) {
    const {
      name,
      type,
      size,
      pluginData = {},
      linkEdges = [],
      createIdMethod = 'uuid'
    } = nodeConfig;

    // 初始化属性
    this.name = name;
    this.type = type;
    this.shape = type;
    this.size = size || [166, 80];
    this.linkEdges = linkEdges;
    this.createIdMethod = createIdMethod;
    this.edges = [];

    // 生成节点ID
    this.id = `${type}-${this.createId()}`;

    // 初始化插件数据
    this.pluginData = {
      ...pluginData,
      id: this.id,
      name: this.name,
      tip: '请至少连一条线'
    };

    // 初始化边
    this.linkEdges.forEach((edge) => {
      this.edges.push(this.createDefaultEdge(edge));
    });
  }

  /**
   * 创建ID的方法
   * @returns {string} 生成的ID
   */
  protected createId(): string {
    // 优先使用自定义方法
    if (this.createIdMethod && typeof this.createIdMethod === 'function') {
      const createdId = this.createIdMethod();
      if (createdId && typeof createdId === 'string') {
        return createdId;
      } else {
        // createIdMethod 返回值无效，使用 UUID
        return uuidv4();
      }
    }

    // 根据配置生成ID
    switch (this.createIdMethod) {
      case 'timestamp':
        return new Date().getTime().toString();
      default:
        return uuidv4();
    }
  }

  /**
   * 创建默认边
   * @param {IEdgeConfig} edge - 边配置
   * @returns {IEdge} 创建的边对象
   */
  protected createDefaultEdge(edge: IEdgeConfig): IEdge {
    return {
      name: edge.edgeName,
      edgeType: edge.edgeType,
      isDefault: true,
      id: `edge-${this.createId()}`,
      targetNodeId: ''
    };
  }

  /**
   * 更新边列表
   * @param {INodeModel} model - 节点实例
   * @returns {INodeModel} 更新后的节点实例
   */
  static updateEdges(model: INodeModel): INodeModel {
    return model;
  }

  /**
   * 转换为 XYFlow 节点格式
   * @returns XYFlow 节点对象
   */
  toXYFlowNode() {
    return {
      id: this.id,
      type: this.type,
      data: {
        label: this.name,
        nodeModel: this,
        pluginData: this.pluginData,
        edges: this.edges
      },
      position: {
        x: this.x || 0,
        y: this.y || 0
      },
      width: this.size[0],
      height: this.size[1]
    };
  }
}

export default BaseNodeModel;
