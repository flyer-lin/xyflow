## GraphCanvas API

| **属性名** | **说明**                                                         | **类型** | **默认值** |
| ---------- | ---------------------------------------------------------------- | -------- | ---------- |
| nodes      | 画布中 node 配置项，<a href="#node-details">详情见 Node 配置</a> | Array    | []         |
| linkRule   | 画布中节点可连线至的节点集合                                     | Object   | {}         |
| layout     | 布局数据，一般将画布输出直接传入                                 | String   | ""         |

 <h3 id="node-details">Node 属性</h3>

| **属性名**           | **说明**                                                                  | **类型**                                 | **默认值**                  |
| -------------------- | ------------------------------------------------------------------------- | ---------------------------------------- | --------------------------- |
| name                 | 节点名称                                                                  | String（必填）                           | —                           |
| type                 | 节点类型                                                                  | String（必填）                           | —                           |
| linkEdges            | 节点所有的连线类型集合                                                    | Array<{edgeName:String,edgeType:string}> | []                          |
| canLinkNodes         | 节点能连接的节点类型集合                                                  | Array<nodeType>                          | []                          |
| pluginData           | 节点其他数据，用户传入，一般存储编辑节点的表单数据                        | Object                                   |
| nodeModelClass       | 实例化节点的类，继承 BaseNodeClass                                        | Class（必传）                            | —                           |
| color                | 节点专属色，颜色值，不传随机生成                                          | String                                   | —                           |
| size                 | 节点尺寸，【长，宽】                                                      | Array                                    | [166,80]                    |
| showOnLeftBar        | 节点是否展示在工具栏中，支持拖拽进画布                                    | Boolean                                  | true                        |
| directRenderOnCanvas | 节点在画布中默认存在，初始就渲染在画布中                                  | Boolean                                  | false                       |
| createIdMethod       | 生成节点 id 的方式，可选，uuid 或 timestamp 或自定义函数，函数返回 string | string，function()=>string               | 'uuid'                      |
| nodeOperate          | 节点操作                                                                  | Array                                    | `['link','edit','delete'] ` |
| nodeStyleConfig      | 节点样式配置，<a href="#style-config">详情见 NodeStyle Config</a>         | Object                                   | —                           |

<h3 id="style-config">NodeStyle Config 配置项</h3>

| **属性名**        | **说明**                                                                                                                         | **类型** | **默认值** |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------- | -------- | ---------- |
| nodeStyles        | 节点默认样式，参考https://g6-v4.antv.vision/manual/middle/elements/nodes/default-node#%E6%A0%B7%E5%BC%8F%E5%B1%9E%E6%80%A7-style | Object   | —          |
| stateStyles       | 节点状态样式，参考https://g6-v4.antv.vision/manual/middle/elements/nodes/default-node#%E6%A0%B7%E5%BC%8F%E5%B1%9E%E6%80%A7-style | Object   | —          |
| titleTextStyles   | 节点标题样式，参考https://g6-v4.antv.vision/api/shape-properties/#%E6%96%87%E6%9C%AC-text                                        | Object   | —          |
| contentTextStyles | 节点内容样式，参考https://g6-v4.antv.vision/api/shape-properties/#%E6%96%87%E6%9C%AC-text                                        | Object   | —          |

<h3 id="style-config">BaseNodeModel 设计</h3>

```typeScript
import { v4 as uuidv4 } from 'uuid';
import { IEdge, IEdgeConfig, INodeConfig, INodeModel } from '../types/processNode';

class BaseNodeModel {
    // 声明类的属性及其类型
    public id: string;
    public name: string;
    public type: string;
    public shape: string;
    public size: number[];
    public pluginData: Record<string, any>;
    public edges: IEdge[];
    public linkEdges: IEdgeConfig[];
    public createIdMethod: string | (() => string);

    /**
     * 基础类构造函数
     * @param {Object} nodeConfig - 节点配置
     */
    constructor(nodeConfig: INodeConfig) {
        const { name, type, size, pluginData = {}, linkEdges = [], createIdMethod = 'uuid' } = nodeConfig;
        // 初始化属性
        // 生成节点ID
        this.id = `${type}-${this.createId()}`;
        this.name = name;
        this.type = type;
        this.shape = type;
        this.size = size || [166, 80];
        this.pluginData = {...pluginData, id: this.id, name: this.name, tip: '请至少连一条线'};
        this.linkEdges = linkEdges;
        this.createIdMethod = createIdMethod;
        this.edges = [];

        // 初始化边
        this.linkEdges.forEach((edge) => {
            this.edges.push(this.createDefaultEdge(edge));
        });
    }

    /**
     * 创建ID的方法
     * @returns {string} 生成的ID
     */
    protected createId(): string {
        // 优先使用自定义方法
        if (this.createIdMethod && typeof this.createIdMethod === 'function') {
            const createdId = this.createIdMethod();
            if (createdId && typeof createdId === 'string') {
                return createdId;
            } else {
                console.error('createIdMethod 返回值必须是字符串');
                return uuidv4();
            }
        }

        // 根据配置生成ID
        switch (this.createIdMethod) {
            case 'timestamp':
                return new Date().getTime().toString();
            default:
                return uuidv4();
        }
    }

    /**
     * 创建默认边
     * @param {EdgeConfig} edge - 边配置
     * @returns {Edge} 创建的边对象
     */
    protected createDefaultEdge(edge: IEdgeConfig): IEdge {
        return {
            name: edge.edgeName,
            edgeType: edge.edgeType,
            isDefault: true,
            id: `edge-${this.createId()}`,
            targetNodeId: '',
        };
    }

    /**
     * 更新边列表
     * @param {INodeModel} model - 节点实例
     * @returns {INodeModel} 更新后的节点实例
     */
    static updateEdges(model: INodeModel): INodeModel {
        return model;
    }
}

export default BaseNodeModel;
```

### GraphCanvas 方法

| **方法名**       | **说明**             | **类型**                                      |
| ---------------- | -------------------- | --------------------------------------------- |
| getGraphInstance | 获取图实例           | `()=>graphInstance`                           |
| searchNode       | 查询节点并聚焦       | `(searchText:string,searchType:string)=>void` |
| handleCompose    | 重新排版             | `()=>void`                                    |
| updateModel      | 编辑节点信息后更新图 | `(node:INodeModel)=>void`                     |
| getGraphData     | 获取图布局数据       | `()=>layout`                                  |
| getNodesModel    | 获取图中所有节点数据 | `()=>nodeList:INodeModel[]`                   |

### GraphCanvas 事件

| **事件名**       | **说明**                              | **类型**                                             |
| ---------------- | ------------------------------------- | ---------------------------------------------------- |
| afterGraphRender | 初始化图渲染完成,获取当前图中节点集合 | `(nodeList:INodeModel[])=>void`                      |
| dbclickNode      | 双击节点事件                          | `(node: INodeModel)=>void`                           |
| addNode          | 新增节点事件                          | `({node: INodeModel, nodeList:INodeModel[]})=>void`  |
| deleteNode       | 删除节点事件                          | `({node: INodeModel, nodeList: INodeModel[]})=>void` |
| updateGraph      | 更新图事件                            | `(nodeList: INodeModel[])=>void`                     |

### 类型详情

| **类型**   | **详情**                                                                                                                                                                                                                                                                                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| INodeModel | <div style="font-family: monospace; background: #f5f5f5; padding: 10px; border-radius: 4px;">interface INodeModel {<br> id: string;<br> name: string;<br> type: string;<br> shape: string;<br> size: number[];<br> pluginData: Record<string, any>;<br> edges: IEdge[];<br> linkEdges: IEdgeConfig[];<br> createIdMethod: string、(() => string);<br>}</div> |

### 核心代码设计

| 目录/文件                     | 角色/职责           | 关联/说明                                                                                                                       |
| ----------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| graph/index.vue               | 主入口/应用协调中心 | 1. 接收所有配置参数。 <br/>2. 初始化流程：注册、引入插件、创建 Graph 实例，并将实例交由 graphEngine 管理。<br/> 3. 订阅图事件。 |
| graph/components/\*           | 子组件/UI           | 包含用户界面的独立组件，如节点目录栏（提供节点拖入）和画布缩略图。                                                              |
| graph/models/graphEngine.ts   | 画布逻辑处理        | 负责处理核心画布逻辑：增/删节点、边逻辑等。                                                                                     |
| graph/plugins/\*              | 插件/扩展           | 存放所有自定义的 G6 插件，如拖拽节点至画布，重写图命令等。                                                                      |
| graph/types/\*                | 数据类型定义        | 集中存放 TypeScript 接口 (INodeConfig, IEdgeConfig, ILinkRules)，确保代码强类型安全。                                           |
| graph/shape/\*                | G6 自定义图形       | 存放所有自定义的 G6 节点和边的定义和注册代码。                                                                                  |
| graph/behaviors/\*            | G6 自定义交互行为   | 存放所有自定义的 G6 交互逻辑（如拖拽、点击等）的定义和注册代码。                                                                |
| graph/utils/pubsub.ts         | 统一事件管理        | 封装 Pub/Sub 机制，供所有模块调用，实现模块间解耦通信。                                                                         |
| graph/utils/topics.ts         | 事件枚举            | 维护所有 Pub/Sub 事件的枚举常量，是事件通信的"合约"。                                                                           |
| graph/models/baseNodeModel.ts | 基础节点模型        | 定义所有自定义节点模型的基类，提供通用属性和方法。                                                                              |

![alt text](image.png)
