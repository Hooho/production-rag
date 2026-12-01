import type {
  InspectionCloseReason,
  InspectionFixType,
} from "../../../types/api/inspection";

export const CLOSE_REASON_OPTIONS: {
  key: InspectionCloseReason;
  label: string;
  hint: string;
}[] = [
  {
    key: "out_of_scope",
    label: "超出业务范围",
    hint: "闲聊、常识、和业务无关的问题，拒答是对的",
  },
  {
    key: "by_design_permission",
    label: "权限限制，按设计保密",
    hint: "资料存在，但提问人本来就不该看到",
  },
  {
    key: "not_covered",
    label: "不打算覆盖",
    hint: "和业务相关，但决定不在知识库里提供这类内容",
  },
  {
    key: "invalid_feedback",
    label: "反馈不成立",
    hint: "用户理解错了，内容本身没问题",
  },
  {
    key: "transient",
    label: "偶发问题",
    hint: "网络抖动、服务临时不可用等，之后没再出现",
  },
  { key: "other", label: "其他", hint: "需要在上面的备注里说明" },
];

export const FIX_TYPE_OPTIONS: {
  key: InspectionFixType;
  label: string;
  hint: string;
}[] = [
  { key: "add_content", label: "补了资料", hint: "上传了新文档，覆盖这类问题" },
  {
    key: "update_content",
    label: "改了资料",
    hint: "修正了文档里错误或过期的内容",
  },
  {
    key: "fix_parsing",
    label: "改了解析",
    hint: "换了文件格式、开了文字识别或调了解析方式后重新上传",
  },
  {
    key: "grant_permission",
    label: "调了权限",
    hint: "把文档共享给了提问人所在的部门",
  },
  {
    key: "tune_retrieval",
    label: "调了检索",
    hint: "改了分片、阈值、同义词等检索设置",
  },
  {
    key: "tune_routing",
    label: "调了分流",
    hint: "调整了意图识别的规则、小模型或提示词",
  },
  {
    key: "update_prompt",
    label: "改了提示词",
    hint: "调整了回答模型的提示词或换了模型",
  },
  {
    key: "fix_system",
    label: "修了系统配置",
    hint: "网络、代理、密钥、服务地址等",
  },
  { key: "other", label: "其他", hint: "需要在上面的备注里说明" },
];
