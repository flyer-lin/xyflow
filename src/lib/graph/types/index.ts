/**
 * 边配置接口
 */
export interface IEdgeConfig {
  edgeName: string;
  edgeType: string;
}

/**
 * 边实例接口
 */
export interface IEdge {
  name: string;
  edgeType: string;
  isDefault: boolean;
  id: string;
  targetNodeId: string;
}

/**
 * 节点样式配置接口
 */
export interface INodeStyleConfig {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  nodeStyles?: Record<string, any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  stateStyles?: Record<string, any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  titleTextStyles?: Record<string, any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  contentTextStyles?: Record<string, any>;
}

/**
 * 节点配置接口
 */
export interface INodeConfig {
  name: string;
  type: string;
  linkEdges?: IEdgeConfig[];
  canLinkNodes?: string[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  pluginData?: Record<string, any>;
  nodeModelClass: typeof BaseNodeModel;
  color?: string;
  size?: number[];
  showOnLeftBar?: boolean;
  directRenderOnCanvas?: boolean;
  createIdMethod?: string | (() => string);
  nodeOperate?: string[];
  nodeStyleConfig?: INodeStyleConfig;
}

/**
 * 节点模型接口
 */
export interface INodeModel {
  id: string;
  name: string;
  type: string;
  shape: string;
  size: number[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  pluginData: Record<string, any>;
  edges: IEdge[];
  linkEdges: IEdgeConfig[];
  createIdMethod: string | (() => string);
  x?: number;
  y?: number;
}

/**
 * 连线规则接口
 */
export interface ILinkRule {
  [nodeType: string]: string[];
}

/**
 * GraphCanvas 属性接口
 */
export interface IGraphCanvasProps {
  nodes: INodeConfig[];
  linkRule?: ILinkRule;
  layout?: string;
}

/**
 * 布局数据接口
 */
export interface ILayoutData {
  nodes: Array<{
    id: string;
    position: { x: number; y: number };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    data: any;
  }>;
  edges: Array<{
    id: string;
    source: string;
    target: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    data?: any;
  }>;
}

/**
 * 基础节点模型类（声明，实际实现在 baseNodeModel.ts）
 */
export class BaseNodeModel implements INodeModel {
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

  constructor(nodeConfig: INodeConfig) {
    this.name = nodeConfig.name;
    this.type = nodeConfig.type;
    this.shape = nodeConfig.type;
    this.size = nodeConfig.size || [166, 80];
    this.pluginData = nodeConfig.pluginData || {};
    this.linkEdges = nodeConfig.linkEdges || [];
    this.createIdMethod = nodeConfig.createIdMethod || 'uuid';
    this.edges = [];
    this.id = '';
  }

  protected createId(): string {
    return '';
  }

  protected createDefaultEdge(edge: IEdgeConfig): IEdge {
    return {
      name: edge.edgeName,
      edgeType: edge.edgeType,
      isDefault: true,
      id: '',
      targetNodeId: ''
    };
  }

  static updateEdges(model: INodeModel): INodeModel {
    return model;
  }
}
