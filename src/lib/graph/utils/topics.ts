/**
 * 事件主题枚举
 * 定义所有 PubSub 事件的常量
 */
export const TOPICS = {
  // 图渲染完成事件
  AFTER_GRAPH_RENDER: 'AFTER_GRAPH_RENDER',

  // 双击节点事件
  DBCLICK_NODE: 'DBCLICK_NODE',

  // 添加节点事件
  ADD_NODE: 'ADD_NODE',

  // 删除节点事件
  DELETE_NODE: 'DELETE_NODE',

  // 更新图事件
  UPDATE_GRAPH: 'UPDATE_GRAPH',

  // 节点位置变化事件
  NODE_POSITION_CHANGE: 'NODE_POSITION_CHANGE',

  // 连线创建事件
  EDGE_CREATE: 'EDGE_CREATE',

  // 连线删除事件
  EDGE_DELETE: 'EDGE_DELETE',

  // 节点选中事件
  NODE_SELECT: 'NODE_SELECT',

  // 节点编辑事件
  NODE_EDIT: 'NODE_EDIT',

  // 连接线高亮事件
  HIGHLIGHT_EDGES: 'HIGHLIGHT_EDGES'
} as const;

export type TopicType = (typeof TOPICS)[keyof typeof TOPICS];
