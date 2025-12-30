<script lang="ts">
  import { createEventDispatcher } from 'svelte';
  import type { INodeConfig } from '../types';

  interface Props {
    nodeConfigs?: INodeConfig[];
  }

  let { nodeConfigs = [] }: Props = $props();

  const dispatch = createEventDispatcher();

  // 面板收起/展开状态
  let isCollapsed = $state(false);

  // 折叠状态
  let createNodeExpanded = $state(true);

  // 过滤出需要显示在工具栏的节点
  const visibleNodes = $derived(
    nodeConfigs.filter((config) => config.showOnLeftBar !== false)
  );


  /**
   * 开始拖拽节点
   */
  function onDragStart(event: DragEvent, nodeConfig: INodeConfig) {
    if (!event.dataTransfer) return;

    // 设置拖拽数据
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData(
      'application/json',
      JSON.stringify({
        type: nodeConfig.type,
        name: nodeConfig.name
      })
    );

    // 触发拖拽开始事件
    dispatch('dragstart', { nodeConfig });
  }

  // 移除点击添加节点功能，只允许拖拽添加

  /**
   * 切换折叠状态
   */
  function toggleSection() {
    createNodeExpanded = !createNodeExpanded;
  }
</script>

<div class="node-toolbar" class:collapsed={isCollapsed}>
  <!-- 收起/展开按钮 -->
  <button
    class="toggle-btn"
    onclick={() => (isCollapsed = !isCollapsed)}
    title={isCollapsed ? '展开' : '收起'}
    aria-label={isCollapsed ? '展开面板' : '收起面板'}
  >
    {isCollapsed ? '▶' : '◀'}
  </button>

  <!-- 节点列表 -->
  <div class="toolbar-section">
    <div
      class="section-header"
      onclick={toggleSection}
      role="button"
      tabindex="0"
      onkeydown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleSection();
        }
      }}
    >
      <span class="section-title">创建节点</span>
      <span class="section-toggle">{createNodeExpanded ? '▼' : '▶'}</span>
    </div>

    {#if createNodeExpanded}
      <div class="node-list">
        {#each visibleNodes as nodeConfig (nodeConfig.type)}
          <div
            class="node-item"
            draggable="true"
            ondragstart={(e) => onDragStart(e, nodeConfig)}
            style="border-left: 4px solid {nodeConfig.color || '#4ECDC4'};"
            role="button"
            tabindex="0"
            title="拖拽添加 {nodeConfig.name}"
          >
            <div class="node-item-content">
              <!-- 节点类型彩色圆点 -->
              <div
                class="node-dot"
                style="background-color: {nodeConfig.color || '#4ECDC4'};"
              ></div>
              <div class="node-info">
                <div class="node-name">{nodeConfig.name}</div>
                <div class="node-type-label">{nodeConfig.type}</div>
              </div>
            </div>
          </div>
        {/each}
      </div>
    {/if}
  </div>
</div>

<style>
  .node-toolbar {
    position: absolute;
    left: 20px;
    top: 20px;
    width: 250px;
    max-height: calc(100vh - 120px);
    height: auto;
    background: #f8f9fa;
    border: 1px solid #dee2e6;
    border-radius: 8px;
    display: flex;
    flex-direction: column;
    overflow-y: auto;
    overflow-x: hidden;
    z-index: 100;
    transition: transform 0.3s ease;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
  }

  .node-toolbar.collapsed {
    transform: translateX(-100%);
  }

  .toggle-btn {
    position: absolute;
    right: -32px;
    top: 12px;
    width: 32px;
    height: 32px;
    background: #f8f9fa;
    border: 1px solid #dee2e6;
    border-left: none;
    border-radius: 0 4px 4px 0;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    color: #2c3e50;
    transition: all 0.2s;
    z-index: 101;
    box-shadow: 2px 0 4px rgba(0, 0, 0, 0.1);
  }

  .toggle-btn:hover {
    background: #e9ecef;
    color: #1890ff;
  }

  .node-toolbar.collapsed .toggle-btn {
    right: -32px;
    border-radius: 0 4px 4px 0;
  }

  .toolbar-section {
    border-bottom: 1px solid #dee2e6;
  }

  .section-header {
    padding: 16px 20px;
    background: white;
    cursor: pointer;
    display: flex;
    justify-content: space-between;
    align-items: center;
    transition: background-color 0.2s;
    user-select: none;
  }

  .section-header:hover {
    background-color: #f5f5f5;
  }

  .section-title {
    font-size: 14px;
    font-weight: 600;
    color: #2c3e50;
  }

  .section-toggle {
    font-size: 12px;
    color: #7f8c8d;
  }

  .node-list {
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    background: #f8f9fa;
  }

  .node-item {
    background: white;
    border-radius: 6px;
    padding: 12px;
    cursor: move;
    transition: all 0.2s ease;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  }

  .node-item:hover {
    transform: translateY(-2px);
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
  }

  .node-item:active {
    transform: scale(0.98);
  }

  .node-item-content {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .node-dot {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    flex-shrink: 0;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
  }

  .node-info {
    flex: 1;
    min-width: 0;
  }

  .node-name {
    font-weight: 500;
    font-size: 13px;
    margin-bottom: 4px;
    color: #2c3e50;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .node-type-label {
    font-size: 11px;
    color: #7f8c8d;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }


  /* 滚动条样式 */
  .node-toolbar::-webkit-scrollbar {
    width: 6px;
  }

  .node-toolbar::-webkit-scrollbar-track {
    background: transparent;
  }

  .node-toolbar::-webkit-scrollbar-thumb {
    background: #cbd5e0;
    border-radius: 3px;
  }

  .node-toolbar::-webkit-scrollbar-thumb:hover {
    background: #a0aec0;
  }
</style>
