<script lang="ts">
  import { Handle, Position } from '@xyflow/svelte';
  import { createEventDispatcher } from 'svelte';
  import { pubsub } from '../utils/pubsub';
  import { TOPICS } from '../utils/topics';

  interface Props {
    data: any;
    id: string;
    selected?: boolean;
  }

  let { data, id, selected = false }: Props = $props();

    const dispatch = createEventDispatcher();
    
    // 节点选中状态（从data中获取）
    let isSelected = $derived(data.selected || false);

    // 从 data 中提取节点信息
    const nodeModel = $derived(data.nodeModel);
    const nodeConfig = $derived(data.nodeConfig);
    const pluginData = $derived(data.pluginData || {});
    const label = $derived(data.label || '未命名节点');
    
    // 节点操作配置
    const nodeOperate = $derived(nodeConfig?.nodeOperate || ['link', 'edit', 'delete']);
    const canEdit = $derived(nodeOperate.includes('edit'));
    const canDelete = $derived(nodeOperate.includes('delete'));

    // 样式配置
    const nodeStyleConfig = $derived(nodeConfig?.nodeStyleConfig || {});
    const color = $derived(nodeConfig?.color || '#4ECDC4');
    const size = $derived(nodeConfig?.size || [166, 80]);
    
    // 节点边框颜色（根据类型区分）
    const borderColor = $derived(nodeConfig?.color || '#4ECDC4');

  // 处理编辑事件
  function handleEdit() {
    dispatch('edit', { nodeModel, nodeId: id });
  }

  // 处理删除事件
  function handleDelete(e?: MouseEvent) {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    // 使用pubsub发布删除事件，确保事件能正确传递
    pubsub.publish(TOPICS.DELETE_NODE, { nodeId: id, nodeModel });
    // 同时使用dispatch作为备用
    dispatch('delete', { nodeModel, nodeId: id });
  }
  
  // 处理连接线高亮
  function handleHighlightEdges() {
    // 使用pubsub发布高亮事件，确保事件能正确传递
    pubsub.publish(TOPICS.HIGHLIGHT_EDGES, { nodeId: id });
    // 同时使用dispatch作为备用
    dispatch('highlight-edges', { nodeId: id });
  }

</script>

<div
  class="custom-node"
  class:selected={isSelected}
  style="
        width: {size[0]}px; 
        --node-color: {color};
        --node-border-color: {borderColor};
    "
  role="button"
  tabindex="0"
>
  <!-- 输入连接点 -->
  <Handle
    type="target"
    position={Position.Left}
    style="background: #555; width: 10px; height: 10px;"
  />

  <!-- 节点头部（彩色背景） -->
  <div class="node-header" style="background: {color};">
    <div
      class="node-title"
      style={nodeStyleConfig.titleTextStyles
        ? Object.entries(nodeStyleConfig.titleTextStyles)
            .map(([k, v]) => `${k}: ${v}`)
            .join('; ')
        : ''}
    >
      {label}
    </div>
  </div>

  <!-- 节点主体（白色背景） -->
  <div class="node-body">
    <!-- 节点提示信息 -->
    <div class="node-tip">
      {pluginData.tip || '请至少连一条线'}
    </div>

    <!-- 节点操作按钮 -->
    <div class="node-actions">
      {#if canEdit}
        <button
          type="button"
          class="action-btn edit-btn"
          onclick={(e) => { e.stopPropagation(); handleEdit(); }}
          title="编辑"
        >
          ✎
        </button>
      {/if}
      {#if canDelete}
        <button
          type="button"
          class="action-btn delete-btn"
          onclick={(e) => handleDelete(e)}
          title="删除"
        >
          ✕
        </button>
      {/if}
    </div>
  </div>

  <!-- 浮动工具栏（节点上方） -->
  <div class="node-floating-toolbar">
    <button
      type="button"
      class="toolbar-icon"
      onclick={(e) => { e.stopPropagation(); handleHighlightEdges(); }}
      title="连接线高亮"
    >
      🔄
    </button>
    {#if canEdit}
      <button
        type="button"
        class="toolbar-icon"
        onclick={(e) => { e.stopPropagation(); handleEdit(); }}
        title="编辑"
      >
        ✎
      </button>
    {/if}
  </div>

  <!-- 输出连接点 -->
  <Handle
    type="source"
    position={Position.Right}
    style="background: #555; width: 10px; height: 10px;"
  />
</div>

<style>
  .custom-node {
    border-radius: 6px;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.12), 0 1px 3px rgba(0, 0, 0, 0.08);
    transition: all 0.2s ease;
    position: relative;
    border: 2px solid var(--node-border-color);
    cursor: move;
    overflow: visible;
    background: white;
    display: flex;
    flex-direction: column;
  }

  .custom-node:hover {
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.18), 0 2px 6px rgba(0, 0, 0, 0.12);
    transform: translateY(-1px);
  }

  .custom-node.selected {
    border-color: var(--node-border-color);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2), 0 0 0 2px rgba(0, 212, 255, 0.3);
  }


  /* 节点头部 */
  .node-header {
    padding: 10px 14px;
    border-radius: 6px 6px 0 0;
    color: white;
    display: flex;
    align-items: center;
    min-height: 36px;
  }

  .node-title {
    font-size: 14px;
    font-weight: 600;
    color: white;
    line-height: 1.4;
    letter-spacing: 0.2px;
    margin: 0;
  }

  /* 节点主体 */
  .node-body {
    padding: 10px 14px;
    background: white;
    border-radius: 0 0 6px 6px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-height: 44px;
  }


  .node-tip {
    font-size: 12px;
    color: #666;
    font-style: italic;
    margin: 0;
  }

  .node-actions {
    display: flex;
    gap: 6px;
    justify-content: flex-end;
    margin-top: auto;
  }

  .action-btn {
    background: rgba(0, 0, 0, 0.05);
    border: 1px solid rgba(0, 0, 0, 0.1);
    border-radius: 4px;
    color: #666;
    cursor: pointer;
    padding: 4px 8px;
    font-size: 14px;
    transition: all 0.15s ease;
    line-height: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 28px;
    height: 28px;
  }

  .action-btn:hover {
    background: rgba(0, 0, 0, 0.1);
    border-color: rgba(0, 0, 0, 0.2);
    transform: scale(1.05);
    color: #333;
  }

  .action-btn:active {
    transform: scale(0.95);
  }

  .edit-btn:hover {
    background: rgba(52, 152, 219, 0.15);
    border-color: rgba(52, 152, 219, 0.3);
    color: #3498db;
  }

  .delete-btn:hover {
    background: rgba(231, 76, 60, 0.15);
    border-color: rgba(231, 76, 60, 0.3);
    color: #e74c3c;
  }

  /* 浮动工具栏 */
  .node-floating-toolbar {
    position: absolute;
    top: -40px;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    gap: 4px;
    background: white;
    border: 1px solid #e8e8e8;
    border-radius: 6px;
    padding: 4px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
    opacity: 0;
    transition: opacity 0.2s ease;
    z-index: 100;
    pointer-events: none;
  }

  .custom-node:hover .node-floating-toolbar,
  .custom-node.selected .node-floating-toolbar {
    opacity: 1;
    pointer-events: all;
  }

  .toolbar-icon {
    background: transparent;
    border: none;
    border-radius: 4px;
    color: #666;
    cursor: pointer;
    padding: 4px 8px;
    font-size: 16px;
    transition: all 0.15s ease;
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 28px;
    height: 28px;
  }

  .toolbar-icon:hover {
    background: #f5f5f5;
    color: #1890ff;
  }

  .toolbar-icon:active {
    transform: scale(0.95);
  }
</style>
