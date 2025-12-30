import type { INodeModel } from '../types';
import type { Node, Edge } from '@xyflow/svelte';

/**
 * 剪贴板数据接口
 */
export interface IClipboardData {
  nodes: Node[];
  edges: Edge[];
  offset: { x: number; y: number };
}

/**
 * 剪贴板管理器
 * 负责管理节点的复制/剪切/粘贴功能
 * 
 * TODO: 此功能尚未被使用，待实现复制/剪切/粘贴功能时启用
 */
export class ClipboardManager {
  private clipboardData: IClipboardData | null = null;
  private isCut: boolean = false;

  /**
   * 复制节点
   */
  copy(nodes: Node[], edges: Edge[], offset: { x: number; y: number }): void {
    this.clipboardData = {
      nodes: this.deepCloneNodes(nodes),
      edges: this.deepCloneEdges(edges),
      offset
    };
    this.isCut = false;
  }

  /**
   * 剪切节点
   */
  cut(nodes: Node[], edges: Edge[], offset: { x: number; y: number }): void {
    this.clipboardData = {
      nodes: this.deepCloneNodes(nodes),
      edges: this.deepCloneEdges(edges),
      offset
    };
    this.isCut = true;
  }

  /**
   * 粘贴节点
   */
  paste(offset: { x: number; y: number }): IClipboardData | null {
    if (!this.clipboardData) {
      return null;
    }

    // 计算偏移量
    const deltaX = offset.x - this.clipboardData.offset.x;
    const deltaY = offset.y - this.clipboardData.offset.y;

    // 生成新的节点 ID
    const idMap = new Map<string, string>();
    const newNodes = this.clipboardData.nodes.map((node) => {
      const newId = `${node.type}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      idMap.set(node.id, newId);

      return {
        ...node,
        id: newId,
        position: {
          x: node.position.x + deltaX,
          y: node.position.y + deltaY
        }
      };
    });

    // 更新边的源和目标 ID
    const newEdges = this.clipboardData.edges.map((edge) => {
      const newSourceId = idMap.get(edge.source) || edge.source;
      const newTargetId = idMap.get(edge.target) || edge.target;
      const newEdgeId = `edge-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      return {
        ...edge,
        id: newEdgeId,
        source: newSourceId,
        target: newTargetId
      };
    });

    return {
      nodes: newNodes,
      edges: newEdges,
      offset
    };
  }

  /**
   * 检查是否有剪贴板数据
   */
  hasData(): boolean {
    return this.clipboardData !== null;
  }

  /**
   * 检查是否是剪切操作
   */
  isCutOperation(): boolean {
    return this.isCut;
  }

  /**
   * 清空剪贴板
   */
  clear(): void {
    this.clipboardData = null;
    this.isCut = false;
  }

  /**
   * 深度克隆节点数组
   */
  private deepCloneNodes(nodes: Node[]): Node[] {
    return nodes.map((node) => ({
      ...node,
      position: { ...node.position },
      data: { ...node.data }
    }));
  }

  /**
   * 深度克隆边数组
   */
  private deepCloneEdges(edges: Edge[]): Edge[] {
    return edges.map((edge) => ({
      ...edge,
      data: edge.data ? { ...edge.data } : undefined
    }));
  }
}
