<script lang="ts">
  import { GraphCanvas, BaseNodeModel } from '$lib/graph';
  import TopToolbar from '$lib/graph/components/TopToolbar.svelte';
  import { onMount } from 'svelte';

  // 定义自定义节点类（继承 BaseNodeModel）
  class StartNodeModel extends BaseNodeModel {}

  class EndNodeModel extends BaseNodeModel {}

  // 节点配置（只包含开始节点和结束节点，其他节点作为外部自定义节点）
  const nodeConfigs = [
    {
      name: '开始节点',
      type: 'start',
      linkEdges: [{ edgeName: '下一步', edgeType: 'default' }],
      canLinkNodes: ['end'],
      pluginData: {
        description: '流程开始'
      },
      nodeModelClass: StartNodeModel,
      color: '#52c41a',
      size: [160, 80],
      showOnLeftBar: true,
      directRenderOnCanvas: false,
      createIdMethod: 'uuid',
      nodeOperate: ['link', 'edit', 'delete'],
      nodeStyleConfig: {
        nodeStyles: {},
        titleTextStyles: {
          fontSize: '14px',
          fontWeight: 'bold'
        }
      }
    },
    {
      name: '结束节点',
      type: 'end',
      linkEdges: [],
      canLinkNodes: [],
      pluginData: {
        description: '流程结束'
      },
      nodeModelClass: EndNodeModel,
      color: '#f5222d',
      size: [160, 80],
      showOnLeftBar: true,
      directRenderOnCanvas: false,
      createIdMethod: 'uuid',
      nodeOperate: ['edit', 'delete'],
      nodeStyleConfig: {}
    }
  ];

  // 连线规则
  const linkRule = {
    start: ['end'],
    end: []
  };

  // 布局数据（可选，用于恢复已保存的布局）
  let layout = '';

  // GraphCanvas 实例引用
  let graphCanvasRef;

  // 工具栏状态
  let canUndo = $state(false);
  let canRedo = $state(false);

  // 日志信息（使用对象数组，每个对象有唯一 ID）
  interface LogItem {
    id: string;
    message: string;
    timestamp: string;
  }
  
  let logs = $state<LogItem[]>([]);
  

  function addLog(message: string) {
    const timestamp = new Date().toLocaleTimeString();
    logs = [...logs, {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      message: `[${timestamp}] ${message}`,
      timestamp
    }];
  }

  // 更新工具栏状态
  function updateToolbarState() {
    if (graphCanvasRef) {
      const historyState = graphCanvasRef.getHistoryState();
      canUndo = historyState.canUndo;
      canRedo = historyState.canRedo;
    }
  }

  // 事件处理函数
  function handleAfterGraphRender() {
    updateToolbarState();
    addLog('图渲染完成');
  }

  function handleDbclickNode(event: CustomEvent) {
    const node = event.detail;
    addLog(`双击节点: ${node.name} (${node.id})`);
  }

  function handleAddNode(event: CustomEvent) {
    const { node } = event.detail;
    addLog(`添加节点: ${node.name} (${node.type})`);
    updateToolbarState();
  }

  function handleDeleteNode(event: CustomEvent) {
    const { node } = event.detail;
    addLog(`删除节点: ${node.name} (${node.id})`);
    updateToolbarState();
  }

  function handleUpdateGraph() {
    updateToolbarState();
    addLog('图已更新');
  }

  // 工具栏事件处理
  function handleUndo() {
    if (graphCanvasRef) {
      graphCanvasRef.undo();
      updateToolbarState();
      addLog('撤销操作');
    }
  }

  function handleRedo() {
    if (graphCanvasRef) {
      graphCanvasRef.redo();
      updateToolbarState();
      addLog('重做操作');
    }
  }

  function handleSave() {
    if (graphCanvasRef) {
      const layoutData = graphCanvasRef.getGraphData();
      const blob = new Blob([layoutData], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `graph-layout-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      addLog('保存布局数据');
    }
  }


  function handleSaveDraft() {
    if (graphCanvasRef) {
      const name = prompt('请输入草稿名称（可选）:');
      graphCanvasRef.saveDraft(name || undefined);
      addLog(`保存草稿: ${name || '未命名'}`);
    }
  }

  function handlePublish() {
    if (graphCanvasRef) {
      const name = prompt('请输入版本名称:');
      if (name) {
        const layoutData = graphCanvasRef.getGraphData();
        // 这里可以调用版本管理器保存版本
        addLog(`发布版本: ${name}`);
        alert(`版本 "${name}" 已发布`);
      }
    }
  }

  function handleOneClickLayout() {
    if (graphCanvasRef) {
      graphCanvasRef.handleCompose();
      addLog('执行一键排版');
    }
  }

  function clearLogs() {
    logs = [];
  }

  // 键盘快捷键
  onMount(() => {
    function handleKeyDown(event: KeyboardEvent) {
      // Ctrl+Z: 撤销
      if (event.ctrlKey && event.key === 'z' && !event.shiftKey) {
        event.preventDefault();
        handleUndo();
      }
      // Ctrl+Y 或 Ctrl+Shift+Z: 重做
      if ((event.ctrlKey && event.key === 'y') || (event.ctrlKey && event.shiftKey && event.key === 'z')) {
        event.preventDefault();
        handleRedo();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  });
</script>

<svelte:head>
  <title>流程图编辑器 - XYFlow</title>
</svelte:head>

<div class="demo-container">
  <!-- 顶部工具栏 -->
  <TopToolbar
    title="流程图编辑器"
    {canUndo}
    {canRedo}
    on:undo={handleUndo}
    on:redo={handleRedo}
    on:save={handleSave}
    on:save-draft={handleSaveDraft}
    on:publish={handlePublish}
    on:one-click-layout={handleOneClickLayout}
  >
    <!-- 插槽示例：可以在这里添加自定义按钮 -->
    <!-- {@render children()} -->
  </TopToolbar>

  <!-- 主内容区 -->
  <div class="main-content">
    <!-- GraphCanvas 组件（占满整个空间） -->
    <div class="graph-wrapper">
      <GraphCanvas
        bind:this={graphCanvasRef}
        nodes={nodeConfigs as any}
        {linkRule}
        {layout}
        eventLogs={logs}
        onClearLogs={clearLogs}
        on:afterGraphRender={handleAfterGraphRender}
        on:dbclickNode={handleDbclickNode}
        on:addNode={handleAddNode}
        on:deleteNode={handleDeleteNode}
        on:updateGraph={handleUpdateGraph}
      />
    </div>

  </div>
</div>

<style>
  .demo-container {
    display: flex;
    flex-direction: column;
    height: 100vh;
    width: 100vw;
    overflow: hidden;
    background: #f0f2f5;
  }

  .main-content {
    flex: 1;
    position: relative;
    overflow: hidden;
  }

  .graph-wrapper {
    width: 100%;
    height: 100%;
    position: relative;
    overflow: hidden;
  }

  :global(body) {
    margin: 0;
    padding: 0;
  }
</style>
