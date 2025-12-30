// 性能计算 Worker - 在后台线程计算性能指标和对比公式

interface PerformanceMetrics {
  renderTime: number;
  fps: number;
  memoryUsage?: number;
}

interface PerformanceComparison {
  renderTimeImprovement: number;
  fpsImprovement: number;
  overallScore: number;
  winner: string;
}

// FPS 计算器
class FPSCalculator {
  private frameCount = 0;
  private lastFrameTime = 0;
  private fpsInterval = 0;
  private currentFPS = 0;

  update() {
    this.frameCount++;
    const currentTime = performance.now();
    this.fpsInterval = currentTime - this.lastFrameTime;

    if (this.fpsInterval >= 1000) {
      this.currentFPS = Math.round((this.frameCount * 1000) / this.fpsInterval);
      this.frameCount = 0;
      this.lastFrameTime = currentTime;
      return this.currentFPS;
    }
    return null;
  }

  getFPS() {
    return this.currentFPS;
  }
}

const fpsCalculator = new FPSCalculator();

// 计算性能对比
function calculatePerformanceComparison(
  xyflowMetrics: PerformanceMetrics,
  g6Metrics: PerformanceMetrics
): PerformanceComparison {
  const xyflowTime = xyflowMetrics.renderTime || 1;
  const g6Time = g6Metrics.renderTime || 1;
  
  // 渲染时间对比（G6 相对于 XYFlow 的性能提升）
  const renderTimeImprovement = ((xyflowTime - g6Time) / xyflowTime) * 100;
  
  // FPS 对比
  const xyflowFpsValue = xyflowMetrics.fps || 1;
  const g6FpsValue = g6Metrics.fps || 1;
  const fpsImprovement = ((g6FpsValue - xyflowFpsValue) / xyflowFpsValue) * 100;
  
  // 综合性能分数（权重：渲染时间 70%，FPS 30%）
  const renderTimeScore = (xyflowTime / g6Time) * 70;
  const fpsScore = (g6FpsValue / xyflowFpsValue) * 30;
  const overallScore = renderTimeScore + fpsScore;
  
  return {
    renderTimeImprovement,
    fpsImprovement,
    overallScore,
    winner: g6Time < xyflowTime ? 'G6' : 'XYFlow'
  };
}

// 监听主线程消息
self.addEventListener('message', (event) => {
  const { type, payload } = event.data;

  if (type === 'UPDATE_FPS') {
    const fps = fpsCalculator.update();
    if (fps !== null) {
      self.postMessage({
        type: 'FPS_UPDATE',
        fps
      });
    }
  } else if (type === 'CALCULATE_COMPARISON') {
    try {
      const comparison = calculatePerformanceComparison(
        payload.xyflowMetrics,
        payload.g6Metrics
      );
      self.postMessage({
        type: 'COMPARISON_RESULT',
        comparison
      });
    } catch (error) {
      self.postMessage({
        type: 'ERROR',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  } else if (type === 'GET_FPS') {
    self.postMessage({
      type: 'FPS_RESULT',
      fps: fpsCalculator.getFPS()
    });
  }
});
