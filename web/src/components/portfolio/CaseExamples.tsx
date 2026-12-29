import { useState } from "react";
import { ArrowRight, Check, CircleDashed, Link2, Link2Off, NotebookPen, PawPrint, RotateCcw } from "lucide-react";

export const matchTest = "https://github.com/yanglqangela/job-radar/blob/main/tests/test_pipeline.py#L46-L59";

export function NoteExample() {
  const [removed, setRemoved] = useState(false);
  const Icon = removed ? Link2Off : Link2;
  return <section className="case-trial" aria-labelledby="trial-title">
    <small><NotebookPen size={18} aria-hidden="true" /> 交互示例 · 两篇笔记</small>
    <h2 id="trial-title">这两条“评审延期”说的是同一件事吗？</h2>
    <div className="trial-notes" data-removed={removed}>
      <p>论文<mark>评审延期</mark>了，周四前补上实验记录。</p>
      <span><Icon size={17} aria-hidden="true" />{removed ? "已断开" : "模型推断"}</span>
      <p>原型<mark>评审延期</mark>到下周，先补退款流程。</p>
    </div>
    <div className="trial-actions">
      <button type="button" onClick={() => setRemoved(!removed)}>
        {removed ? <RotateCcw size={15} aria-hidden="true" /> : <Link2Off size={15} aria-hidden="true" />}
        {removed ? "重看示例" : "撤销推断"}
      </button>
      <output>{removed ? "原文都还在。同一版本不会再自动连回来。" : "一个说论文，一个说产品。可以只删掉这条线。"}</output>
    </div>
  </section>;
}

export function ReminderExample() {
  const [clicks, setClicks] = useState(0);
  const written = clicks > 0;
  return <section className="case-trial" aria-labelledby="trial-title">
    <small><PawPrint size={18} aria-hidden="true" /> 交互示例 · 布丁的档案</small>
    <h2 id="trial-title">如果家人也点了一次“今天做了”呢？</h2>
    <dl className="trial-record">
      <div><dt>本期驱虫提醒</dt><dd>{written ? "已完成" : "待确认"}</dd></div>
      <div><dt>点击次数</dt><dd>{clicks} 次</dd></div>
      <div><dt>档案新增</dt><dd>{Number(written)} 条</dd></div>
    </dl>
    <div className="trial-actions">
      <button type="button" onClick={() => setClicks(n => n + 1)}><Check size={16} aria-hidden="true" />今天做了</button>
      <output>{clicks > 1 ? "同一条提醒已处理，档案和下次日期保持不变。" : written
        ? "已记录一次。再点一下，看看档案里有几条。" : "模拟在同一台设备上重复操作。"}</output>
      {written && <button type="button" onClick={() => setClicks(0)} aria-label="重置示例"><RotateCcw size={16} aria-hidden="true" /></button>}
    </div>
  </section>;
}

// An illustrative comparison based on the public test fixture. No résumé data is sent.
export function MatchExample({ interactive = false }: { interactive?: boolean }) {
  const [included, setIncluded] = useState(false);
  return <div className="match-sample">
    <div className="match-paper">
      <div className="match-title"><strong>后端开发</strong><span>岗位比对示例</span></div>
      <div className="match-line"><Check size={16} aria-hidden="true" /><span>已匹配</span>
        <b>Python · FastAPI{included && " · Kubernetes"}</b></div>
      <div className="match-line" data-missing={!included}>
        {included ? <Check size={16} aria-hidden="true" /> : <CircleDashed size={16} aria-hidden="true" />}
        <span>{included ? "比对结果" : "未列出"}</span><b aria-live="polite">{included ? "三项技能都已列出" : "Kubernetes"}</b>
      </div>
      {interactive && <button type="button" aria-pressed={included} onClick={() => setIncluded(!included)}>
        {included ? "还原示例" : "换一份写了 Kubernetes 的简历"} <ArrowRight size={14} aria-hidden="true" />
      </button>}
    </div>
  </div>;
}


const inquiries = [
  { title: "两类产品", text: "Could you quote for 30 bathroom vanities and 200 m² of floor tiles?",
    result: "一条询盘同时关联卫浴和瓷砖，两组销售都能看到采购需求。" },
  { title: "只问瓷砖", text: "Could you quote for 200 m² of floor tiles?",
    result: "交给瓷砖销售跟进。卫浴团队无需重复联系客户。" },
  { title: "只问交期", text: "Can you deliver by the end of May?",
    result: "先留给运营核对。来信里没有产品或品牌，不能凭交期猜归属。" },
];

export function InquiryExample() {
  const [selected, setSelected] = useState(0);
  const example = inquiries[selected];
  return <section className="inquiry-example" id="case-example" tabIndex={-1} aria-labelledby="inquiry-title">
    <h3 id="inquiry-title">换一封来信，看谁来跟进</h3>
    <div role="group" aria-label="选择一封模拟来信">
      {inquiries.map(({ title }, index) =>
        <button type="button" key={title} aria-pressed={index === selected}
          onClick={() => setSelected(index)}>{title}</button>)}
    </div>
    <div aria-live="polite" aria-atomic="true">
      <small>模拟来信</small>
      <blockquote lang="en">{example.text}</blockquote>
      <div className="inquiry-result"><ArrowRight size={17} aria-hidden="true" />{example.result}</div>
    </div>
  </section>;
}

// These are small, local examples. They never submit forms or execute visitor-supplied code.
export function FormExample({ interactive = false }: { interactive?: boolean }) {
  const [filled, setFilled] = useState(!interactive);
  return <div className="match-sample form-example">
    <div className="match-paper">
      <div className="match-title"><strong>网申表</strong><span>预填示例</span></div>
      <div className="match-line">
        {filled ? <Check size={16} aria-hidden="true" /> : <CircleDashed size={16} aria-hidden="true" />}
        <span>姓名</span>
        <b>{filled ? "张三" : "待填写"}</b></div>
      <div className="match-line" data-missing={filled}>
        <CircleDashed size={16} aria-hidden="true" /><span>姓名 Name</span>
        <b>{filled ? "重复项，留空" : "待填写"}</b>
      </div>
      {interactive && <>
        <p aria-live="polite">{filled ? "同一个值只填一次。第二个框留给本人核对。" : "简历上只有一个姓名「张三」，试试系统会填几次。"}</p>
        <button type="button" aria-pressed={filled} onClick={() => setFilled(!filled)}>
          {filled ? "还原表格" : "试试自动预填"} <ArrowRight size={14} aria-hidden="true" />
        </button>
      </>}
    </div>
  </div>;
}

const couponCases = [
  { label: "先减 20 元", formula: "(200 − 20) × 80%", due: (200 - 20) * .8,
    note: "这笔订单先选减 20 元的券，再选八折券。复测时购物车与收银台都显示 144 元。" },
  { label: "先打八折", formula: "200 × 80% − 20", due: 200 * .8 - 20,
    note: "原来的模拟支付沿用了锁券顺序，把八折算在前面。只有顾客自己先选八折券，这个价格才符合预期。" },
  { label: "全额抵扣", formula: "200 − 200", due: 0,
    note: "实收都是 0 元。全额抵扣的订单还要核实余额、费用和核销记录，才能与未付款订单区分开。" },
];

export function CouponExample() {
  const [selected, setSelected] = useState(0);
  const order = couponCases[selected];
  return <section className="inquiry-example coupon-example" id="case-example" tabIndex={-1} aria-labelledby="coupon-title">
    <h3 id="coupon-title">零售订单 · 试算优惠</h3>
    <div role="group" aria-label="选择用券方式">
      {couponCases.map(({ label }, index) =>
        <button type="button" key={label} aria-pressed={index === selected}
          onClick={() => setSelected(index)}>{label}</button>)}
    </div>
    <div aria-live="polite" aria-atomic="true">
      <div className="coupon-formula">{order.formula} = {order.due} 元</div>
      <dl className="judge-io">
        <div><dt>原价</dt><dd>200 元</dd></div>
        <div><dt>优惠</dt><dd>{200 - order.due} 元</dd></div>
        <div><dt>应付</dt><dd>{order.due} 元</dd></div>
      </dl>
      <div className="inquiry-result"><ArrowRight size={17} aria-hidden="true" />{order.note}</div>
    </div>
    <small>取自零售交易测试。含安装的固定套餐按套餐价结算，不参与叠券。</small>
  </section>;
}

const stages = [
  { title: "运行样例", values: [3, 1, 5], initial: 0, note: "公开样例通过。学生能看到结果，这次运行不计分。" },
  { title: "交卷判题", values: [-3, -2, -5], initial: 0, note: "隐藏用例没有通过。全是负数时，最大值不可能是初始值 0。" },
  { title: "改后验证", values: [-3, -2, -5], initial: -3, note: "用第一个数初始化，再跑相同用例，结果就对了。" },
];

export function JudgingExample() {
  const [selected, setSelected] = useState(0);
  const step = stages[selected];
  const output = step.values.reduce((best, value) => Math.max(best, value), step.initial);
  const expected = Math.max(...step.values);
  return <section className="inquiry-example" id="case-example" tabIndex={-1} aria-labelledby="judging-title">
    <h3 id="judging-title">模拟判题 · 找出三个数中的最大值</h3>
    <div role="group" aria-label="切换判题步骤">
      {stages.map(({ title }, index) =>
        <button type="button" key={title} aria-pressed={index === selected}
          onClick={() => setSelected(index)}>{title}</button>)}
    </div>
    <div aria-live="polite" aria-atomic="true">
      <dl className="judge-io">
        <div><dt>输入</dt><dd>{step.values.join("　")}</dd></div>
        <div><dt>初始值</dt><dd>{step.initial}</dd></div>
        <div><dt>程序输出</dt><dd data-wrong={output !== expected}>{output}</dd></div>
        <div><dt>正确答案</dt><dd>{expected}</dd></div>
      </dl>
      <div className="inquiry-result"><ArrowRight size={17} aria-hidden="true" />{step.note}</div>
    </div>
    <small>为解释判题过程，这里展示了模拟数据。正式考试不会向考生公开隐藏用例。</small>
  </section>;
}
