import { ContextRelationTable } from "../../../ContextRelations/ContextRelations";
import { DetailDialog } from "../../../DetailDialog/DetailDialog";
import { formatNumber } from "../../../../utils/formatNumber";
import type { DiagnosticsState } from "../../hooks/useRetrievalDiagnostics";
import { comboLabel, comboName } from "../../utils/comboLabels";
import { CandidateChunksDialog } from "../CandidateChunksDialog/CandidateChunksDialog";
import { CandidateDetailDialog } from "../CandidateDetailDialog/CandidateDetailDialog";
import { RankingDialog } from "../RankingDialog/RankingDialog";

export function DiagnosticsDialogs({ state }: { state: DiagnosticsState }) {
  const {
    lists,
    queries,
    config,
    graphRelations,
    rankOpen,
    setRankOpen,
    poolOpen,
    setPoolOpen,
    rerankPool,
    poolBreakdown,
    combos,
    comboOpen,
    setComboOpen,
    graphPoolMode,
    graphOnly,
    relationsOpen,
    setRelationsOpen,
    contextRelations,
    candidatesOpen,
    setCandidatesOpen,
    candidates,
    graph,
    returnedOpen,
    setReturnedOpen,
    returned,
    returnedChunks,
    funnelStage,
    setFunnelStage,
    passedChunks,
    beyondLimit,
    mergedCount,
  } = state;
  // 交给重排的候选池：每片一行，写清楚是哪几路找到的、在各路的排名表里第几。
  // 分数用 RRF 分（这一步的得分），原文按钮点开是伴随浮窗。
  const poolDialog = poolOpen && rerankPool.length > 0 && (
    <CandidateChunksDialog
      open
      title={`交给重排的 ${rerankPool.length} 个分片`}
      lead={`${poolBreakdown}，共 ${rerankPool.length} 个分片`}
      leadNote="按 RRF 得分排；每行写清楚这片是哪几路找到的、在各路的排名表里第几"
      candidates={rerankPool}
      queries={queries}
      relations={graphRelations}
      scoreKind="rrf"
      splitQuota
      rrfK={config.rrf_k}
      fusion={config.fusion}
      onClose={() => setPoolOpen(false)}
    />
  );

  // 「被哪几路找到」里点分片数量：这一组具体是哪些分片，每片在各路的排名表里第几。
  const comboGroup = comboOpen ? (combos.get(comboOpen) ?? []) : [];
  const comboByGraphRank =
    comboOpen === "graph" && graphPoolMode && graphOnly > 0;
  const comboDialog = comboOpen && comboGroup.length > 0 && (
    <CandidateChunksDialog
      // 换一组就重新翻到第一页。
      key={comboOpen}
      open
      title={`${comboName(comboOpen)}：${comboGroup.length} 个分片`}
      lead={`这 ${comboGroup.length} 个分片被${comboLabel(comboOpen)}找到`}
      leadNote={
        comboByGraphRank
          ? "按图检索的名次排（不比 RRF 名次），前 " +
            config.graph_pool_size +
            " 个进入重排；点「原文」看分片正文"
          : "按 RRF 得分排；每行写清楚这片是在哪张排名表里第几名，点「原文」看分片正文"
      }
      candidates={[...comboGroup].sort((a, b) =>
        comboByGraphRank
          ? (a.graph_only_rank ?? 0) - (b.graph_only_rank ?? 0)
          : (a.rrf_rank ?? 0) - (b.rrf_rank ?? 0),
      )}
      queries={queries}
      relations={graphRelations}
      scoreKind="rrf"
      rrfK={config.rrf_k}
      fusion={config.fusion}
      onClose={() => setComboOpen(null)}
    />
  );

  // 弹窗统一放在最后渲染：三个步骤分开显示时，入口在各自步骤里，弹窗本身不依赖当前步骤，
  // 不然从「重排」那步点「交给重排」会开了个没内容的窗。
  return (
    <>
      <RankingDialog
        open={rankOpen}
        lists={lists}
        queries={queries}
        rrfK={config.rrf_k}
        graphRelations={graphRelations}
        onClose={() => setRankOpen(false)}
      />
      {poolDialog}
      {relationsOpen && contextRelations && (
        <DetailDialog
          open
          title={`图检索留下的 ${contextRelations.items.length} 条关系`}
          onClose={() => setRelationsOpen(false)}
          size="table"
        >
          <ContextRelationTable
            items={contextRelations.items}
            reason={contextRelations.reason}
          />
        </DetailDialog>
      )}
      {comboDialog}
      {candidatesOpen && (
        <CandidateDetailDialog
          open
          title={`候选明细（${candidates.length} 个）`}
          candidates={candidates}
          minScore={config.min_score}
          queries={queries}
          relations={graphRelations}
          showGraph={Boolean(graph)}
          resetKey={config.rerank_query}
          rrfK={config.rrf_k}
          fusion={config.fusion}
          onClose={() => setCandidatesOpen(false)}
        />
      )}
      {returnedOpen && (
        <CandidateDetailDialog
          open
          title={`最终返回（${returned} 个）`}
          candidates={returnedChunks}
          minScore={config.min_score}
          queries={queries}
          relations={graphRelations}
          showGraph={Boolean(graph)}
          resetKey={config.rerank_query}
          rrfK={config.rrf_k}
          fusion={config.fusion}
          onClose={() => setReturnedOpen(false)}
        />
      )}
      {/* 漏斗里「相关性 ≥ 阈值」这一行点开：过了阈值的具体是哪些分片。 */}
      {funnelStage === "passed" && passedChunks.length > 0 && (
        <CandidateChunksDialog
          key="passed"
          open
          title={`过了相关性阈值的 ${passedChunks.length} 个分片`}
          lead={`重排分不低于 ${formatNumber(config.min_score, 2)} 的 ${passedChunks.length} 个分片`}
          leadNote={`其中 ${beyondLimit} 个超过上限没有返回${
            mergedCount > 0 ? `，${mergedCount} 个并入父块` : ""
          }，${returned} 条成了来源；按重排概率排，点「原文」看分片正文`}
          candidates={passedChunks}
          queries={queries}
          relations={graphRelations}
          scoreKind="rerank"
          rrfK={config.rrf_k}
          fusion={config.fusion}
          onClose={() => setFunnelStage(null)}
        />
      )}
      {/* 漏斗里「最终返回」这一行点开：交给回答模型的具体是哪些来源。 */}
      {funnelStage === "returned" && returnedChunks.length > 0 && (
        <CandidateChunksDialog
          key="returned"
          open
          title={`最终返回的 ${returnedChunks.length} 条来源`}
          lead={`交给回答模型的 ${returnedChunks.length} 条来源`}
          leadNote="按重排概率排；并入父块的分片不单独成源，点「原文」看分片正文"
          candidates={returnedChunks}
          queries={queries}
          relations={graphRelations}
          scoreKind="rerank"
          rrfK={config.rrf_k}
          fusion={config.fusion}
          onClose={() => setFunnelStage(null)}
        />
      )}
    </>
  );
}
