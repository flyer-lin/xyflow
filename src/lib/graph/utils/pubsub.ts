import type { TopicType } from './topics';

/**
 * 订阅回调函数类型
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Callback = (_data?: any) => void;

/**
 * 订阅信息接口
 */
interface Subscription {
  id: string;
  callback: Callback;
}

/**
 * 发布订阅类
 * 用于实现组件间的解耦通信
 */
class PubSub {
  private subscribers: Map<TopicType, Subscription[]>;
  private nextId: number;

  constructor() {
    this.subscribers = new Map();
    this.nextId = 0;
  }

  /**
   * 订阅事件
   * @param topic - 事件主题
   * @param callback - 回调函数
   * @returns 订阅ID，用于取消订阅
   */
  subscribe(topic: TopicType, callback: Callback): string {
    const subscriptionId = `sub_${this.nextId++}`;

    if (!this.subscribers.has(topic)) {
      this.subscribers.set(topic, []);
    }

    const subscriptions = this.subscribers.get(topic)!;
    subscriptions.push({
      id: subscriptionId,
      callback
    });

    return subscriptionId;
  }

  /**
   * 取消订阅
   * @param subscriptionId - 订阅ID
   */
  unsubscribe(subscriptionId: string): void {
    for (const [topic, subscriptions] of this.subscribers.entries()) {
      const index = subscriptions.findIndex((sub) => sub.id === subscriptionId);
      if (index !== -1) {
        subscriptions.splice(index, 1);

        // 如果该主题没有订阅者了，删除该主题
        if (subscriptions.length === 0) {
          this.subscribers.delete(topic);
        }
        break;
      }
    }
  }

  /**
   * 取消某个主题的所有订阅
   * @param topic - 事件主题
   */
  unsubscribeAll(topic: TopicType): void {
    this.subscribers.delete(topic);
  }

  /**
   * 发布事件
   * @param topic - 事件主题
   * @param data - 事件数据
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  publish(topic: TopicType, data?: any): void {
    const subscriptions = this.subscribers.get(topic);

    if (!subscriptions || subscriptions.length === 0) {
      return;
    }

    // 异步执行回调，避免阻塞
    subscriptions.forEach((sub) => {
      try {
        setTimeout(() => sub.callback(data), 0);
      } catch {
        // 订阅者回调执行失败，忽略错误继续执行其他订阅者
      }
    });
  }

  /**
   * 同步发布事件（立即执行回调）
   * @param topic - 事件主题
   * @param data - 事件数据
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  publishSync(topic: TopicType, data?: any): void {
    const subscriptions = this.subscribers.get(topic);

    if (!subscriptions || subscriptions.length === 0) {
      return;
    }

    subscriptions.forEach((sub) => {
      try {
        sub.callback(data);
      } catch {
        // 订阅者回调执行失败，忽略错误继续执行其他订阅者
      }
    });
  }

  /**
   * 获取某个主题的订阅数量
   * @param topic - 事件主题
   * @returns 订阅数量
   */
  getSubscriberCount(topic: TopicType): number {
    const subscriptions = this.subscribers.get(topic);
    return subscriptions ? subscriptions.length : 0;
  }

  /**
   * 清空所有订阅
   */
  clear(): void {
    this.subscribers.clear();
  }
}

// 导出单例实例
export const pubsub = new PubSub();
export default pubsub;
