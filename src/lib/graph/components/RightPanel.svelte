<script lang="ts">
  import { createEventDispatcher } from 'svelte';

  interface Props {
    show?: boolean;
  }

  let { show = false }: Props = $props();

  const dispatch = createEventDispatcher();

  // 面板收起/展开状态
  let isCollapsed = $state(false);

  // 面板切换
  let activeTab = $state<'variables' | 'global-nodes'>('variables');

  // 相关变量数据（通过 props 或事件获取）
  const variables = $state<Array<{ name: string; type: string; value: any }>>([]);

  // 全局节点数据（通过 props 或事件获取）
  const globalNodes = $state<Array<{ id: string; name: string; type: string }>>([]);

  function handleOneClickLayout() {
    dispatch('one-click-layout');
  }

  function handleRelatedVariables() {
    activeTab = 'variables';
    dispatch('show-variables');
  }

  function handleGlobalNodes() {
    activeTab = 'global-nodes';
    dispatch('show-global-nodes');
  }
</script>

{#if show}
  <div class="right-panel" class:collapsed={isCollapsed}>
    <!-- 收起/展开按钮 -->
    <button
      class="toggle-btn"
      onclick={() => (isCollapsed = !isCollapsed)}
      title={isCollapsed ? '展开' : '收起'}
      aria-label={isCollapsed ? '展开面板' : '收起面板'}
    >
      {isCollapsed ? '◀' : '▶'}
    </button>

    <!-- 顶部功能按钮 -->
    <div class="panel-header">
      <button
        type="button"
        class="panel-btn"
        onclick={handleOneClickLayout}
        title="一键排版"
      >
        📐 一键排版
      </button>
      <button
        type="button"
        class="panel-btn"
        class:active={activeTab === 'variables'}
        onclick={handleRelatedVariables}
        title="相关变量"
      >
        相关变量
      </button>
      <button
        type="button"
        class="panel-btn"
        class:active={activeTab === 'global-nodes'}
        onclick={handleGlobalNodes}
        title="全局节点"
      >
        🌐 全局节点
      </button>
    </div>

    <!-- 内容区域 -->
    <div class="panel-content">
      {#if activeTab === 'variables'}
        <div class="variables-panel">
          <h3 class="panel-title">相关变量</h3>
          {#if variables.length === 0}
            <div class="empty-state">
              <p>暂无变量</p>
            </div>
          {:else}
            <div class="variables-list">
              {#each variables as variable (variable.name)}
                <div class="variable-item">
                  <div class="variable-name">{variable.name}</div>
                  <div class="variable-type">{variable.type}</div>
                  <div class="variable-value">{String(variable.value)}</div>
                </div>
              {/each}
            </div>
          {/if}
        </div>
      {:else if activeTab === 'global-nodes'}
        <div class="global-nodes-panel">
          <h3 class="panel-title">全局节点</h3>
          {#if globalNodes.length === 0}
            <div class="empty-state">
              <p>暂无全局节点</p>
            </div>
          {:else}
            <div class="global-nodes-list">
              {#each globalNodes as node (node.id)}
                <div class="global-node-item">
                  <div class="node-name">{node.name}</div>
                  <div class="node-type">{node.type}</div>
                </div>
              {/each}
            </div>
          {/if}
        </div>
      {/if}
    </div>
  </div>
{/if}

<style>
  .right-panel {
    position: absolute;
    right: 20px;
    top: 80px;
    width: 280px;
    max-height: calc(100vh - 120px);
    height: auto;
    background: white;
    border: 1px solid #e8e8e8;
    border-radius: 8px;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    z-index: 100;
    transition: transform 0.3s ease;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
  }

  .right-panel.collapsed {
    transform: translateX(100%);
  }

  .toggle-btn {
    position: absolute;
    left: -32px;
    top: 12px;
    width: 32px;
    height: 32px;
    background: white;
    border: 1px solid #e8e8e8;
    border-right: none;
    border-radius: 4px 0 0 4px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    color: #2c3e50;
    transition: all 0.2s;
    z-index: 101;
    box-shadow: -2px 0 4px rgba(0, 0, 0, 0.1);
  }

  .toggle-btn:hover {
    background: #f5f5f5;
    color: #1890ff;
  }

  .right-panel.collapsed .toggle-btn {
    left: -32px;
    border-radius: 4px 0 0 4px;
  }

  .panel-header {
    padding: 12px;
    border-bottom: 1px solid #e8e8e8;
    display: flex;
    flex-direction: column;
    gap: 8px;
    background: #fafafa;
  }

  .panel-btn {
    padding: 8px 12px;
    border: 1px solid #d9d9d9;
    border-radius: 4px;
    background: white;
    cursor: pointer;
    font-size: 13px;
    text-align: left;
    transition: all 0.2s;
  }

  .panel-btn:hover {
    background: #f5f5f5;
    border-color: #40a9ff;
    color: #40a9ff;
  }

  .panel-btn.active {
    background: #e6f7ff;
    border-color: #1890ff;
    color: #1890ff;
  }

  .panel-content {
    flex: 1;
    overflow-y: auto;
    padding: 16px;
  }

  .panel-title {
    margin: 0 0 16px 0;
    font-size: 16px;
    font-weight: 600;
    color: #2c3e50;
  }

  .empty-state {
    padding: 40px 20px;
    text-align: center;
    color: #95a5a6;
  }

  .empty-state p {
    margin: 0;
    font-size: 13px;
  }

  .variables-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .variable-item {
    padding: 12px;
    background: #f8f9fa;
    border-radius: 6px;
    border-left: 3px solid #1890ff;
  }

  .variable-name {
    font-weight: 600;
    font-size: 14px;
    color: #2c3e50;
    margin-bottom: 4px;
  }

  .variable-type {
    font-size: 12px;
    color: #7f8c8d;
    margin-bottom: 4px;
  }

  .variable-value {
    font-size: 13px;
    color: #555;
    font-family: 'Monaco', 'Courier New', monospace;
  }

  .global-nodes-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .global-node-item {
    padding: 12px;
    background: #f8f9fa;
    border-radius: 6px;
    border: 1px solid #e8e8e8;
    cursor: pointer;
    transition: all 0.2s;
  }

  .global-node-item:hover {
    background: #e6f7ff;
    border-color: #1890ff;
  }

  .global-node-item .node-name {
    font-weight: 500;
    font-size: 13px;
    color: #2c3e50;
    margin-bottom: 4px;
  }

  .global-node-item .node-type {
    font-size: 11px;
    color: #7f8c8d;
  }

  /* 滚动条样式 */
  .panel-content::-webkit-scrollbar {
    width: 6px;
  }

  .panel-content::-webkit-scrollbar-track {
    background: transparent;
  }

  .panel-content::-webkit-scrollbar-thumb {
    background: #cbd5e0;
    border-radius: 3px;
  }

  .panel-content::-webkit-scrollbar-thumb:hover {
    background: #a0aec0;
  }
</style>
