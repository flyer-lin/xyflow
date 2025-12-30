import type { INodeModel } from '../types';
import type { Node, Edge } from '@xyflow/svelte';

/**
 * 操作类型
 */
export type HistoryActionType = 'init' | 'add' | 'delete' | 'move' | 'connect' | 'layout';

/**
 * 历史记录项接口
 */
export interface IHistoryItem {
  nodes: Node[];
  edges: Edge[];
  timestamp: number;
  description?: string;
  actionType?: HistoryActionType;
}

/**
 * 历史记录管理器
 * 负责管理图的撤销/重做功能
 */
export class HistoryManager {
  private history: IHistoryItem[] = [];
  private currentIndex: number = -1;
  private maxHistorySize: number = 50;

  constructor(maxSize: number = 50) {
    this.maxHistorySize = maxSize;
  }

  /**
   * 添加历史记录
   */
  push(
    nodes: Node[],
    edges: Edge[],
    description?: string,
    actionType?: HistoryActionType
  ): void {
    // 如果当前不在历史记录末尾，删除后面的记录
    if (this.currentIndex < this.history.length - 1) {
      this.history = this.history.slice(0, this.currentIndex + 1);
    }

    // 添加新记录
    const historyItem: IHistoryItem = {
      nodes: this.deepCloneNodes(nodes),
      edges: this.deepCloneEdges(edges),
      timestamp: Date.now(),
      description,
      actionType
    };

    this.history.push(historyItem);
    this.currentIndex = this.history.length - 1;

    // 限制历史记录数量
    if (this.history.length > this.maxHistorySize) {
      this.history.shift();
      this.currentIndex = this.history.length - 1;
    }
  }

  /**
   * 撤销
   */
  undo(): IHistoryItem | null {
    if (this.canUndo()) {
      this.currentIndex--;
      return this.history[this.currentIndex];
    }
    return null;
  }

  /**
   * 重做
   */
  redo(): IHistoryItem | null {
    if (this.canRedo()) {
      this.currentIndex++;
      return this.history[this.currentIndex];
    }
    return null;
  }

  /**
   * 是否可以撤销
   */
  canUndo(): boolean {
    return this.currentIndex > 0;
  }

  /**
   * 是否可以重做
   */
  canRedo(): boolean {
    return this.currentIndex < this.history.length - 1;
  }

  /**
   * 清空历史记录
   */
  clear(): void {
    this.history = [];
    this.currentIndex = -1;
  }

  /**
   * 获取当前历史记录
   */
  getCurrent(): IHistoryItem | null {
    if (this.currentIndex >= 0 && this.currentIndex < this.history.length) {
      return this.history[this.currentIndex];
    }
    return null;
  }

  /**
   * 获取历史记录数量
   */
  getHistoryCount(): number {
    return this.history.length;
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
