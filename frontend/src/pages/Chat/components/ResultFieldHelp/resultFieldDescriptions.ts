// 普通字段只保留名称和值，避免说明占满页面；这里只为需要排查的复杂字段提供解释。
export const RESULT_FIELD_HELP: Record<
  string,
  { meaning: string; use: string }
> = {
  answer_length: {
    meaning: "模型回答的字符长度",
    use: "判断回答是否过短或异常变长",
  },
  answer: {
    meaning: "工具或业务模块返回的文本结果",
    use: "查看工具实际返回内容",
  },
  answer_type: {
    meaning: "回答的类型，例如问候语",
    use: "确认是否走了固定回答分支",
  },
  ai_memory_sent: {
    meaning: "实际发送给模型的历史记忆",
    use: "核对模型使用了哪些上下文",
  },
  checkpoint_messages_before: {
    meaning: "进入当前处理前已保存的消息数量",
    use: "比较本轮处理前后的会话状态",
  },
  checkpoint_messages_sent: {
    meaning: "本轮发送给模型的消息数量",
    use: "确认模型实际接收了多少轮上下文",
  },
  candidates: {
    meaning: "意图分类得到的候选类别",
    use: "比较分类结果和备选意图",
  },
  classifier: {
    meaning: "实际使用的意图识别方式",
    use: "确认是规则、本地模型还是聊天模型",
  },
  classifier_confidence: {
    meaning: "意图分类的数值置信度",
    use: "判断分类结果是否可靠",
  },
  classifier_model: { meaning: "意图分类模型名称", use: "定位具体分类模型" },
  collection: {
    meaning: "Milvus 使用的向量集合名称",
    use: "排查索引是否连接到正确集合",
  },
  compressed_turns: {
    meaning: "本轮被摘要压缩的历史对话轮数",
    use: "判断记忆压缩覆盖了多少历史",
  },
  confidence: { meaning: "系统对意图判断的等级", use: "辅助判断路由可信度" },
  dense_hits: {
    meaning: "向量检索命中的数量",
    use: "判断语义召回是否找到候选",
  },
  dimension: {
    meaning: "每条向量包含的数字维度",
    use: "确认向量模型和 Milvus 索引结构匹配",
  },
  destination: {
    meaning: "Router 选择的下一个执行模块",
    use: "确认问题被交给哪个业务工具",
  },
  filtered: {
    meaning: "低于相关性阈值而被过滤的数量",
    use: "判断阈值是否排除了候选",
  },
  framework: {
    meaning: "调用所使用的框架或工具封装",
    use: "确认请求经过 LangChain Tool 或 Agent",
  },
  fused_candidates: {
    meaning: "向量和关键词结果去重后的候选数量",
    use: "判断融合后还剩多少候选",
  },
  fused_hits: {
    meaning: "融合阶段产生的结果数量",
    use: "核对多路检索融合规模",
  },
  hits: { meaning: "该阶段命中的结果数量", use: "核对检索或工具返回规模" },
  input_question: {
    meaning: "进入当前阶段的原始问题",
    use: "对照改写前后的问题变化",
  },
  id: {
    meaning: "当前记录或片段的唯一编号",
    use: "定位具体记录并关联检索过程",
  },
  intent: { meaning: "系统识别出的用户意图", use: "确认后续路由判断依据" },
  intent_confidence: { meaning: "意图分类置信度", use: "判断分类是否接近边界" },
  keyword_hits: {
    meaning: "BM25 关键词检索命中的数量",
    use: "判断字面匹配是否找到候选",
  },
  last_order: {
    meaning: "会话中最近一次订单号",
    use: "支持订单追问时补全订单对象",
  },
  managed_by: {
    meaning: "负责管理当前能力的组件",
    use: "定位记忆或摘要由谁控制",
  },
  memory_managed_by: {
    meaning: "负责管理记忆的组件",
    use: "确认摘要和历史记忆的管理者",
  },
  memory_mode: {
    meaning: "记忆功能的运行模式",
    use: "判断使用真实存储还是演示逻辑",
  },
  summary_characters: {
    meaning: "滚动摘要的字数",
    use: "确认较早的对话是否已被压缩成摘要",
  },
  memory_truncated: {
    meaning: "历史记忆是否被裁剪",
    use: "判断是否有上下文被主动省略",
  },
  model: { meaning: "返回结果中的模型名称", use: "定位实际使用的模型" },
  model_mode: {
    meaning: "模型运行模式，例如 openai 或 demo",
    use: "确认当前使用真实模型还是演示模式",
  },
  methods: {
    meaning: "该片段被哪些检索方式命中",
    use: "区分向量召回和 BM25 关键词召回",
  },
  min_score: {
    meaning: "相关性过滤使用的最低分数",
    use: "判断候选为何被阈值排除",
  },
  mysql_history: {
    meaning: "从 MySQL 读取的历史问答",
    use: "核对持久化历史是否被加载",
  },
  query: {
    meaning: "某一张排名表使用的检索词",
    use: "定位具体召回来自哪个问题",
  },
  queries: {
    meaning: "本次使用的多路检索词",
    use: "检查 Query Rewrite 是否覆盖不同检索角度",
  },
  reason: {
    meaning: "系统做出当前判断的原因",
    use: "解释为什么选择该意图或路由",
  },
  relevance_filter: {
    meaning: "是否执行相关性阈值过滤",
    use: "确认低分候选是否会被排除",
  },
  recent_turns: {
    meaning: "当前记忆中保留的最近问答轮数",
    use: "判断回答使用了多少历史对话",
  },
  rerank_candidates: {
    meaning: "交给重排模型的候选数量上限",
    use: "确认重排处理规模",
  },
  rerank_model: {
    meaning: "实际使用的重排模型名称",
    use: "定位 Cross-Encoder 重排模型",
  },
  rerank_query: {
    meaning: "交给重排模型判断的完整问题",
    use: "确认重排依据的问题文本",
  },
  reranked: {
    meaning: "实际完成重排的候选数量",
    use: "确认重排模型是否成功返回结果",
  },
  reranked_hits: { meaning: "重排后的结果集合", use: "查看重排输出" },
  rewritten_query: {
    meaning: "模型改写后的检索问题",
    use: "核对改写结果是否补全了上下文",
  },
  returned: {
    meaning: "最终交给回答模型的来源数量",
    use: "确认最终回答使用了多少来源",
  },
  return_limit: {
    meaning: "系统允许最终返回的最大来源数量",
    use: "解释为什么候选没有全部返回",
  },
  rolling_summary: {
    meaning: "历史对话的滚动摘要",
    use: "查看被压缩保留的长期上下文",
  },
  rrf_k: {
    meaning: "RRF 融合排名使用的常数参数",
    use: "解释多路检索分数如何合并",
  },
  route: {
    meaning: "本次请求最终走的业务路径",
    use: "确认进入知识库、订单或问候分支",
  },
  score: { meaning: "某条结果的排序或相关性分数", use: "比较结果的相对优先级" },
  session_id: {
    meaning: "当前会话的唯一标识",
    use: "定位同一会话的历史和状态",
  },
  source_characters: {
    meaning: "交给回答模型的来源总字符数",
    use: "判断上下文长度和输入规模",
  },
  source_count: {
    meaning: "交给回答模型的来源条数",
    use: "确认回答依据的资料数量",
  },
  sources: {
    meaning: "最终检索到并交给回答模型的来源",
    use: "查看回答引用的原始资料",
  },
  stats: {
    meaning: "检索过程的统计汇总",
    use: "快速查看召回、重排、过滤和返回数量",
  },
  standalone_query: {
    meaning: "补全上下文后的独立问题",
    use: "作为重排和最终检索语义的完整问题",
  },
  summary_updated: {
    meaning: "本轮是否更新了历史摘要",
    use: "确认是否触发了摘要模型",
  },
  title: { meaning: "文档或片段的标题", use: "快速识别检索来源属于哪份资料" },
  tool: { meaning: "实际调用的业务工具名称", use: "定位具体执行模块" },
  total_duration_ms: {
    meaning: "从接收问题到完成处理的总耗时",
    use: "评估整条链路性能",
  },
  vector_hits: { meaning: "向量检索结果数量", use: "核对语义召回规模" },
};
