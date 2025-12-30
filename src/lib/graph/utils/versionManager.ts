import { StorageManager, type IVersionData } from './storage';

/**
 * 版本管理器
 * 负责管理图的版本历史和发布功能
 */
export class VersionManager {
  private storage: StorageManager;

  constructor() {
    this.storage = new StorageManager();
  }

  /**
   * 创建新版本
   */
  createVersion(layout: string, name: string, description?: string): string {
    return this.storage.saveVersion(layout, name, description, false);
  }

  /**
   * 发布版本
   */
  publishVersion(versionId: string): boolean {
    return this.storage.publishVersion(versionId);
  }

  /**
   * 获取所有版本
   */
  getVersions(): IVersionData[] {
    return this.storage.getVersions();
  }

  /**
   * 获取指定版本
   */
  getVersion(versionId: string): IVersionData | null {
    return this.storage.getVersion(versionId);
  }

  /**
   * 删除版本
   */
  deleteVersion(versionId: string): boolean {
    return this.storage.deleteVersion(versionId);
  }

  /**
   * 获取已发布的版本
   */
  getPublishedVersion(): IVersionData | null {
    return this.storage.getPublishedVersion();
  }

  /**
   * 比较两个版本的差异
   */
  compareVersions(versionId1: string, versionId2: string): {
    added: string[];
    removed: string[];
    modified: string[];
  } {
    const version1 = this.storage.getVersion(versionId1);
    const version2 = this.storage.getVersion(versionId2);

    if (!version1 || !version2) {
      return { added: [], removed: [], modified: [] };
    }

    try {
      const layout1 = JSON.parse(version1.layout);
      const layout2 = JSON.parse(version2.layout);

      const nodes1 = new Set(layout1.nodes?.map((n: any) => n.id) || []);
      const nodes2 = new Set(layout2.nodes?.map((n: any) => n.id) || []);

      const added = Array.from(nodes2).filter((id) => !nodes1.has(id)) as string[];
      const removed = Array.from(nodes1).filter((id) => !nodes2.has(id)) as string[];
      const modified: string[] = [];

      // 检查修改的节点
      if (layout1.nodes && layout2.nodes) {
        layout1.nodes.forEach((node1: any) => {
          const node2 = layout2.nodes.find((n: any) => n.id === node1.id);
          if (node2 && JSON.stringify(node1) !== JSON.stringify(node2)) {
            modified.push(node1.id);
          }
        });
      }

      return { added, removed, modified };
    } catch {
      return { added: [], removed: [], modified: [] };
    }
  }
}
