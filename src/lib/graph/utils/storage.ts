/**
 * 存储键名常量
 */
const STORAGE_KEYS = {
  DRAFT: 'graph_draft',
  HISTORY: 'graph_history',
  VERSIONS: 'graph_versions'
};

/**
 * 草稿数据接口
 */
export interface IDraftData {
  layout: string;
  timestamp: number;
  name?: string;
}

/**
 * 版本数据接口
 */
export interface IVersionData {
  id: string;
  layout: string;
  timestamp: number;
  name: string;
  description?: string;
  isPublished: boolean;
}

/**
 * 存储管理器
 * 负责管理本地存储的草稿和版本数据
 */
export class StorageManager {
  /**
   * 保存草稿
   */
  saveDraft(layout: string, name?: string): void {
    const draft: IDraftData = {
      layout,
      timestamp: Date.now(),
      name
    };
    localStorage.setItem(STORAGE_KEYS.DRAFT, JSON.stringify(draft));
  }

  /**
   * 获取草稿
   */
  getDraft(): IDraftData | null {
    const draftStr = localStorage.getItem(STORAGE_KEYS.DRAFT);
    if (!draftStr) {
      return null;
    }
    try {
      return JSON.parse(draftStr);
    } catch {
      return null;
    }
  }

  /**
   * 删除草稿
   */
  deleteDraft(): void {
    localStorage.removeItem(STORAGE_KEYS.DRAFT);
  }

  /**
   * 保存版本
   */
  saveVersion(layout: string, name: string, description?: string, isPublished: boolean = false): string {
    const versions = this.getVersions();
    const version: IVersionData = {
      id: `version-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      layout,
      timestamp: Date.now(),
      name,
      description,
      isPublished
    };
    versions.push(version);
    localStorage.setItem(STORAGE_KEYS.VERSIONS, JSON.stringify(versions));
    return version.id;
  }

  /**
   * 获取所有版本
   */
  getVersions(): IVersionData[] {
    const versionsStr = localStorage.getItem(STORAGE_KEYS.VERSIONS);
    if (!versionsStr) {
      return [];
    }
    try {
      return JSON.parse(versionsStr);
    } catch {
      return [];
    }
  }

  /**
   * 获取指定版本
   */
  getVersion(versionId: string): IVersionData | null {
    const versions = this.getVersions();
    return versions.find((v) => v.id === versionId) || null;
  }

  /**
   * 删除版本
   */
  deleteVersion(versionId: string): boolean {
    const versions = this.getVersions();
    const index = versions.findIndex((v) => v.id === versionId);
    if (index !== -1) {
      versions.splice(index, 1);
      localStorage.setItem(STORAGE_KEYS.VERSIONS, JSON.stringify(versions));
      return true;
    }
    return false;
  }

  /**
   * 发布版本
   */
  publishVersion(versionId: string): boolean {
    const versions = this.getVersions();
    const version = versions.find((v) => v.id === versionId);
    if (version) {
      // 取消其他版本的发布状态
      versions.forEach((v) => {
        if (v.id !== versionId) {
          v.isPublished = false;
        }
      });
      version.isPublished = true;
      localStorage.setItem(STORAGE_KEYS.VERSIONS, JSON.stringify(versions));
      return true;
    }
    return false;
  }

  /**
   * 获取已发布的版本
   */
  getPublishedVersion(): IVersionData | null {
    const versions = this.getVersions();
    return versions.find((v) => v.isPublished) || null;
  }
}
