import { useState } from "react";
import { ArrowRight } from "lucide-react";

type Example = {
  heading?: string;
  label: string;
  steps: [string, string][];
  result: string;
};

// Each path describes one request. No student data or enterprise services are accessed.
const paths: Record<string, Example[]> = {
  "dosh-global": [
    {
      heading: "从商品上架到销售跟进",
      label: "地区选品",
      steps: [
        ["运营后台", "为市场选择在售商品"],
        ["关联表", "保存地区与商品的对应关系"],
        ["商品查询", "检查发布状态与地区可见性"],
        ["采购商", "查看该市场的款式和图片"],
      ],
      result: "比如某款瓷砖在两个市场上架，其中一个市场停售时，运营只要改当地的展示范围。另一个市场继续使用同一份规格和图片。",
    },
    {
      label: "收取邮件",
      steps: [
        ["FastAPI", "先将原信写入数据库"],
        ["后台进程", "分别调用翻译与提取服务"],
        ["SQLAlchemy", "逐条写入有效线索"],
        ["邮件通知", "合并结果并附上原信"],
      ],
      result: "翻译失败后仍会尝试提取。一次提取出多条线索时，每条写入都有独立的事务保存点，其中一条失败不会撤销之前成功写入的记录。",
    },
    {
      label: "分配询盘",
      steps: [
        ["提取服务", "返回采购需求和候选品牌"],
        ["原信校验", "核对主题和正文中的产品线索"],
        ["运营后台", "按所关联的品牌展示询盘"],
        ["销售", "按地区和联系进度筛选"],
      ],
      result: "只写了交期的邮件，即使模型给出品牌，也会被清空推荐，等运营确认。提到两个品牌的产品时，同一条询盘出现在两边的列表里。",
    },
  ],
  "dohx-main": [
    {
      heading: "从选中样板间到交付",
      label: "打开样板间",
      steps: [
        ["小程序", "请求当页的样板间卡片"],
        ["Java 目录服务", "按访问身份筛选和分页"],
        ["MySQL", "按图片顺序和编号取首图"],
        ["详情页", "打开后再加载完整图集"],
      ],
      result: "在测试数据里，每个样板间有 15 张图片。一页 10 张卡片原来需要取回 150 条图片记录，现在只返回各自的首图。没有图片的卡片仍返回空数组。",
    },
    {
      label: "提交订单",
      steps: [
        ["样板间详情", "显示套餐价或预估价"],
        ["订单服务", "锁定套餐并重读履约标签"],
        ["计价模块", "核对商品、数量和价格"],
        ["支付模块", "只为直接购买的套餐生成付款单"],
      ],
      result: "若门店改了套餐价格或上门方式，旧页面无法直接成交。需要量房的样板间先生成意向单，暂不收款。固定套餐已经含安装，不再追加安装费。",
    },
    {
      label: "验收付款",
      steps: [
        ["施工端", "提交施工节点和现场记录"],
        ["监理与业主", "验收后分别签字"],
        ["支付模块", "核对本期条件和应付余额"],
        ["业主端", "查看可付金额或待办事项"],
      ],
      result: "定制单到了进度款节点，只要验收没通过，或监理和业主有一人未签字，就不能支付这期款。选择整单结清也会再次核对条件和余额。",
    },
  ],
  "zhixing-code": [
    {
      heading: "从答题到出分",
      label: "交卷判题",
      steps: [
        ["学生端", "提交本题代码"],
        ["FastAPI", "核对作答权限"],
        ["PostgreSQL", "保存判题任务"],
        ["Worker", "在沙箱里跑隐藏用例"],
      ],
      result: "交卷后可以查回同一个判题任务。重复点击时，后台会先找有没有可以复用的记录。",
    },
    {
      label: "请求提示",
      steps: [
        ["学生端", "选择题目并提问"],
        ["FastAPI", "核对试卷和本题权限"],
        ["教学服务", "取出已发布的公开题面"],
        ["模型网关", "向指定助教提问"],
      ],
      result: "如果老师关闭了这道题的辅导，请求在权限检查这一步就结束。模型收不到问题。",
    },
    {
      label: "简答题复核",
      steps: [
        ["教师端", "打开学生原始答案"],
        ["教学服务", "核对教师权限"],
        ["模型网关", "返回得分点和建议分"],
        ["教师端", "复核并决定成绩"],
      ],
      result: "模型给出建议时不会直接改分。学生在这期间修改了答案，之前的建议就会失效。",
    },
  ],
  skillshub: [
    {
      heading: "一项技能如何到达企业助手",
      label: "同步技能",
      steps: [
        ["企业助手", "请求可用技能"],
        ["Node.js", "核对企业授权和归属"],
        ["版本服务", "选出已经启用的版本"],
        ["分发清单", "返回包地址和校验值"],
      ],
      result: "同一个公共版本可以出现在多家企业的清单里。私有技能只出现在所属企业的清单里。",
    },
    {
      label: "单独撤权",
      steps: [
        ["平台管理端", "选中企业和技能"],
        ["授权服务", "撤销这项授权"],
        ["目录服务", "重新筛选可用项"],
        ["企业助手", "下次同步新清单"],
      ],
      result: "这家企业的清单不再包含该技能。其他企业仍能使用同一公共版本。",
    },
    {
      label: "版本回滚",
      steps: [
        ["版本管理页", "选择历史版本"],
        ["Node.js", "核对发布方权限"],
        ["版本服务", "切回有效版本"],
        ["分发清单", "更新版本号和校验值"],
      ],
      result: "企业管理员可以回滚自己的私有技能。只有公共技能的使用权时，请求会停在权限检查这一步。",
    },
  ],
};

export function RequestWalk({ slug }: { slug: string }) {
  const [index, setIndex] = useState(0);
  if (!Object.hasOwn(paths, slug)) return null;
  const examples = paths[slug];
  const active = examples[index] || examples[0];
  return <section className="request-walk" aria-label="业务请求经过的模块">
    <h2>{examples[0].heading}</h2>
    <div className="request-choices" role="group" aria-label="选择业务操作">
      {examples.map((item, i) => <button type="button" key={item.label}
        aria-pressed={item === active} onClick={() => setIndex(i)}>{item.label}</button>)}
    </div>
    <div aria-live="polite" aria-atomic="true">
      <ol>{active.steps.map(([node, action], i) => <li key={i}>
        {i > 0 && <ArrowRight size={17} aria-hidden="true" />}
        <b>{node}</b><span>{action}</span>
      </li>)}</ol>
      <p>{active.result}</p>
    </div>
  </section>;
}
