<script lang="ts">
  import { createEventDispatcher } from 'svelte';

  interface Props {
    title?: string;
    canUndo?: boolean;
    canRedo?: boolean;
    children?: import('svelte').Snippet;
  }

  let {
    title = '流程图编辑器',
    canUndo = false,
    canRedo = false,
    children
  }: Props = $props();

  const dispatch = createEventDispatcher();

  function handleUndo() {
    dispatch('undo');
  }

  function handleRedo() {
    dispatch('redo');
  }

  function handleSave() {
    dispatch('save');
  }


  function handleSaveDraft() {
    dispatch('save-draft');
  }

  function handlePublish() {
    dispatch('publish');
  }

  function handleOneClickLayout() {
    dispatch('one-click-layout');
  }
</script>

<div class="top-toolbar">
  <!-- 左侧操作区 -->
  <div class="toolbar-left">
    <h2 class="toolbar-title">{title}</h2>

    <div class="toolbar-actions">
      <!-- 撤销 -->
      <button
        type="button"
        class="toolbar-btn"
        class:disabled={!canUndo}
        onclick={handleUndo}
        title="撤销 (Ctrl+Z)"
      >
        <span class="icon">↶</span>
      </button>

      <!-- 重做 -->
      <button
        type="button"
        class="toolbar-btn"
        class:disabled={!canRedo}
        onclick={handleRedo}
        title="重做 (Ctrl+Y)"
      >
        <span class="icon">↷</span>
      </button>

      <!-- 保存/快照 -->
      <button
        type="button"
        class="toolbar-btn"
        onclick={handleSave}
        title="保存/快照"
      >
        <span class="icon">💾</span>
      </button>

      <!-- 一键排版 -->
      <button
        type="button"
        class="toolbar-btn"
        onclick={handleOneClickLayout}
        title="一键排版"
      >
        <span class="icon">📐</span>
      </button>
    </div>
  </div>

  <!-- 右侧操作区 -->
  <div class="toolbar-right">
    {#if children}
      {@render children()}
    {/if}
    
    <button
      type="button"
      class="toolbar-btn-secondary"
      onclick={handleSaveDraft}
    >
      保存草稿
    </button>
    <button type="button" class="toolbar-btn-primary" onclick={handlePublish}>
      <span class="icon">✈</span>
      发布
    </button>
  </div>
</div>

<style>
  .top-toolbar {
    background: white;
    padding: 12px 24px;
    border-bottom: 1px solid #e8e8e8;
    display: flex;
    justify-content: space-between;
    align-items: center;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
    gap: 24px;
  }

  .toolbar-left {
    display: flex;
    align-items: center;
    gap: 16px;
    flex: 1;
  }

  .toolbar-title {
    margin: 0;
    font-size: 18px;
    font-weight: 600;
    color: #2c3e50;
    white-space: nowrap;
  }

  .toolbar-actions {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  .toolbar-btn {
    padding: 6px 12px;
    border: 1px solid #d9d9d9;
    border-radius: 4px;
    background: white;
    cursor: pointer;
    font-size: 16px;
    transition: all 0.2s;
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 32px;
    height: 32px;
  }

  .toolbar-btn:hover:not(.disabled) {
    background: #f5f5f5;
    border-color: #40a9ff;
    color: #40a9ff;
  }

  .toolbar-btn.disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .toolbar-btn .icon {
    font-size: 16px;
    line-height: 1;
  }

  .toolbar-right {
    display: flex;
    gap: 12px;
    align-items: center;
  }

  .toolbar-btn-secondary {
    padding: 6px 16px;
    border: 1px solid #d9d9d9;
    border-radius: 4px;
    background: white;
    cursor: pointer;
    font-size: 13px;
    transition: all 0.2s;
  }

  .toolbar-btn-secondary:hover {
    background: #f5f5f5;
    border-color: #40a9ff;
    color: #40a9ff;
  }

  .toolbar-btn-primary {
    padding: 6px 16px;
    border: none;
    border-radius: 4px;
    background: #1890ff;
    color: white;
    cursor: pointer;
    font-size: 13px;
    transition: all 0.2s;
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .toolbar-btn-primary:hover {
    background: #40a9ff;
    transform: translateY(-1px);
    box-shadow: 0 2px 8px rgba(24, 144, 255, 0.3);
  }

  .toolbar-btn-primary .icon {
    font-size: 14px;
  }
</style>
