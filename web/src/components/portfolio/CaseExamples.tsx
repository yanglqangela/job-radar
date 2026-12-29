import { useState } from "react";
import { ArrowRight, Check, CircleDashed } from "lucide-react";

export const matchTest = "https://github.com/yanglqangela/job-radar/blob/main/tests/test_pipeline.py#L46-L59";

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
    result: "卫浴和瓷砖两组销售分别跟进，都能看到原信。" },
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
